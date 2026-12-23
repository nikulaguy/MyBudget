import { ApiError } from '@/api/errors';
import type { ServerData } from '@/api';
import { isDirty, mergeData } from '@/domain/merge';
import { reducer, type Action } from '@/domain/reducer';
import type { AppState, BudgetData, User } from '@/domain/types';

const CURRENT_MONTH_KEY = 'mybudget_current_month';
const SAVE_DELAY = 100;
const QUIET_PERIOD = 3000;
const MAX_CONFLICTS = 5;

export interface SyncApi {
  getUserData(): Promise<ServerData | null>;
  saveUserData(data: ServerData): Promise<{ version: number }>;
  forceImport(data: ServerData): Promise<{ version: number }>;
}

export type SyncEvent =
  | 'remote-changes'
  | 'conflict-merged'
  | 'save-failed-offline'
  | 'save-failed'
  | 'save-recovered'
  | 'load-failed';

export interface StoreSnapshot {
  state: AppState;
  isSessionExpired: boolean;
}

const EMPTY: BudgetData = { budgetCategories: [], budgetReferences: [], monthlyBudgets: [] };

function pickData(data: BudgetData): BudgetData {
  const { budgetCategories, budgetReferences, monthlyBudgets } = data;
  return { budgetCategories, budgetReferences, monthlyBudgets };
}

function readData(data: ServerData | null): BudgetData {
  return {
    budgetCategories: data?.budgetCategories ?? [],
    budgetReferences: data?.budgetReferences ?? [],
    monthlyBudgets: (data?.monthlyBudgets ?? []).map((budget) =>
      budget.expenses ? budget : { ...budget, expenses: [] },
    ),
  };
}

function thisMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * État de l'app et synchronisation avec le serveur.
 *
 * Rien n'est enregistré avant un premier chargement réussi : un envoi sans version remplacerait
 * les données du serveur sans contrôle de conflit.
 */
export class BudgetStore {
  private snapshot: StoreSnapshot;
  private readonly listeners = new Set<() => void>();
  private base: BudgetData = EMPTY;
  private version = 0;
  /** Champs du serveur inconnus de l'app, renvoyés tels quels. */
  private serverFields: ServerData = {};
  private lastLocalChange = 0;
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private saving: Promise<boolean> | null = null;
  private saveFailed = false;
  /** Données restaurées sans accord pour les envoyer. Levé à la modification suivante. */
  private onHold = false;
  private closed = false;
  /** Vrai si le dernier échange avec le serveur a échoué. */
  lastRequestFailed = false;
  /** Change à chaque ouverture de compte : une réponse tardive est ignorée. */
  private generation = 0;

  constructor(
    private readonly api: SyncApi,
    private readonly notify: (event: SyncEvent) => void = () => {},
  ) {
    this.snapshot = {
      isSessionExpired: false,
      state: {
        ...EMPTY,
        user: null,
        currentMonth: localStorage.getItem(CURRENT_MONTH_KEY) || thisMonth(),
        currentView: 'home',
        isLoaded: false,
      },
    };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.snapshot;

  get state() {
    return this.snapshot.state;
  }

  get isDirty() {
    return this.state.isLoaded && isDirty(this.base, this.state);
  }

  private update(state: AppState, isSessionExpired = this.snapshot.isSessionExpired) {
    if (state === this.state && isSessionExpired === this.snapshot.isSessionExpired) return;
    this.snapshot = { state, isSessionExpired };
    this.listeners.forEach((listener) => listener());
  }

  dispatch = (action: Action) => {
    const previous = this.state;
    const next = reducer(previous, action);
    const changed = isDirty(previous, next);
    if (changed && !previous.isLoaded) return;
    if (next.currentMonth !== previous.currentMonth) {
      localStorage.setItem(CURRENT_MONTH_KEY, next.currentMonth);
    }
    this.update(next);
    if (changed) {
      this.onHold = false;
      this.lastLocalChange = Date.now();
      this.scheduleSave();
    }
  };

  /** Ouvre un compte et charge ses données, sans rien garder du précédent. */
  async open(user: User): Promise<void> {
    clearTimeout(this.saveTimer);
    this.generation += 1;
    this.closed = false;
    this.base = EMPTY;
    this.version = 0;
    this.serverFields = {};
    this.saveFailed = false;
    this.onHold = false;
    this.update({ ...this.state, ...EMPTY, user, isLoaded: false }, false);
    await this.load();
  }

  private async load(): Promise<void> {
    const { generation } = this;
    try {
      const data = await this.api.getUserData();
      if (generation !== this.generation || this.state.isLoaded) return;
      this.lastRequestFailed = false;
      this.base = readData(data);
      this.version = data?._version ?? 0;
      this.serverFields = data ?? {};
      this.update({ ...this.state, ...this.base, isLoaded: true });
    } catch (error) {
      if (generation !== this.generation) return;
      this.lastRequestFailed = true;
      if (!this.expireIfNeeded(error)) this.notify('load-failed');
    }
  }

  /** Reçoit une version du serveur et y reporte les modifications locales en attente. */
  private receive(data: ServerData) {
    const server = readData(data);
    const merged = mergeData(this.base, pickData(this.state), server);
    this.base = server;
    this.version = data._version ?? 0;
    this.serverFields = data;
    this.update({ ...this.state, ...merged });
  }

  /** Relève le serveur. Retourne vrai si une version plus récente a été reçue. */
  async refresh(): Promise<boolean> {
    if (this.closed || !this.state.user) return false;
    if (!this.state.isLoaded) {
      await this.load();
      return this.state.isLoaded;
    }
    const { generation } = this;
    try {
      const data = await this.api.getUserData();
      this.lastRequestFailed = false;
      if (generation !== this.generation || this.closed || this.saving || !data) return false;
      if ((data._version ?? 0) <= this.version) return false;
      this.receive(data);
      if (this.isDirty) this.scheduleSave();
      return true;
    } catch (error) {
      this.lastRequestFailed = true;
      if (generation === this.generation) this.expireIfNeeded(error);
      return false;
    }
  }

  /** Passage périodique : renvoie ce qui est en attente, sinon relève le serveur. */
  async poll(): Promise<void> {
    if (this.closed || this.onHold || this.snapshot.isSessionExpired || this.saving) return;
    if (Date.now() - this.lastLocalChange < QUIET_PERIOD) return;
    if (this.isDirty) {
      await this.flush();
    } else if ((await this.refresh()) && !this.snapshot.isSessionExpired) {
      this.notify('remote-changes');
    }
  }

  private scheduleSave() {
    if (this.onHold) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.flush(), SAVE_DELAY);
  }

  /** Enregistre les modifications en attente. Retourne faux si elles n'ont pas pu partir. */
  flush = async (): Promise<boolean> => {
    clearTimeout(this.saveTimer);
    while (this.saving) await this.saving;
    if (!this.isDirty || this.onHold) return true;
    if (this.closed || this.snapshot.isSessionExpired) return false;
    this.saving = this.save();
    try {
      return await this.saving;
    } finally {
      this.saving = null;
      if (this.isDirty && !this.saveFailed) this.scheduleSave();
    }
  };

  private payload(data: BudgetData): ServerData {
    return {
      ...this.serverFields,
      ...data,
      currentMonth: this.state.currentMonth,
      _version: this.version,
    };
  }

  private async save(replace = false): Promise<boolean> {
    const { generation } = this;
    let merged = false;
    for (let attempt = 0; attempt < MAX_CONFLICTS; attempt += 1) {
      const sent = pickData(this.state);
      try {
        const { version } = await this.api.saveUserData(this.payload(sent));
        if (generation !== this.generation) return false;
        this.base = sent;
        this.version = version;
        this.lastRequestFailed = false;
        if (this.saveFailed) this.notify('save-recovered');
        this.saveFailed = false;
        if (merged) this.notify('conflict-merged');
        return true;
      } catch (error) {
        if (generation !== this.generation) return false;
        if (error instanceof ApiError && error.kind === 'conflict') {
          const server = error.body?.serverData as ServerData | undefined;
          if (server && replace) {
            this.version = server._version ?? 0;
            continue;
          }
          if (server) {
            this.receive(server);
            merged = true;
            if (this.isDirty) continue;
            this.notify('conflict-merged');
            return true;
          }
        }
        this.lastRequestFailed = true;
        if (this.expireIfNeeded(error)) return false;
        if (!this.saveFailed) {
          const offline = error instanceof ApiError && error.kind === 'network';
          this.notify(offline ? 'save-failed-offline' : 'save-failed');
        }
        this.saveFailed = true;
        return false;
      }
    }
    if (!this.saveFailed) this.notify('save-failed');
    this.saveFailed = true;
    return false;
  }

  private expireIfNeeded(error: unknown): boolean {
    if (!(error instanceof ApiError) || error.kind !== 'session') return false;
    this.update(this.state, true);
    return true;
  }

  /** Après reconnexion : envoie les modifications en attente ou relève le serveur. */
  async resume(): Promise<boolean> {
    this.update(this.state, false);
    if (this.isDirty) return this.flush();
    await this.refresh();
    return true;
  }

  /** Remplace les données affichées, sans les envoyer. */
  replaceLocally(data: ServerData) {
    this.onHold = true;
    clearTimeout(this.saveTimer);
    this.update({ ...this.state, ...readData(data) });
  }

  /** Remplace les données du serveur par celles qui sont affichées. */
  async saveReplacement(force = false): Promise<boolean> {
    while (this.saving) await this.saving;
    if (!force) {
      this.onHold = false;
      this.saving = this.save(true);
      try {
        return await this.saving;
      } finally {
        this.saving = null;
      }
    }
    const sent = pickData(this.state);
    const { version } = await this.api.forceImport(this.payload(sent));
    this.base = sent;
    this.version = version;
    this.onHold = false;
    return true;
  }

  /** Données complètes pour une sauvegarde locale ou un export. */
  backupData(): ServerData {
    return this.payload(pickData(this.state));
  }

  /** Change de jeu de données sur le serveur, sans qu'un envoi ou une relève ne s'intercale. */
  async switchData(action: () => Promise<unknown>): Promise<void> {
    if (!(await this.flush())) {
      throw new ApiError(
        'network',
        'Impossible de sauvegarder. Vérifiez votre connexion internet.',
      );
    }
    this.closed = true;
    try {
      await action();
    } catch (error) {
      this.closed = false;
      throw error;
    }
  }

  /** Ferme le compte et vide les données affichées. */
  close() {
    this.closed = true;
    this.generation += 1;
    clearTimeout(this.saveTimer);
    this.base = EMPTY;
    this.update(
      { ...this.state, ...EMPTY, user: null, currentView: 'home', isLoaded: false },
      false,
    );
  }
}
