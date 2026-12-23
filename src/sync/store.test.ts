// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServerData } from '@/api';
import { ApiError } from '@/api/errors';
import { category, expense, monthly, reference } from '@/domain/fixtures';
import type { User } from '@/domain/types';
import { BudgetStore, type SyncApi, type SyncEvent } from './store';

const user: User = {
  id: 'u1',
  email: 'test@example.com',
  firstName: 'T',
  lastName: 'U',
  role: 'user',
};
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/** Reprend le contrôle de version de la fonction Supabase. */
class FakeServer implements SyncApi {
  data: ServerData | null;
  offline = false;
  loseNextResponse = false;
  saves = 0;
  downloads = 0;
  /** Faux pour une fonction Supabase qui ne connaît pas encore `since`. */
  knowsSince = true;

  constructor(data: ServerData | null) {
    this.data = data && clone({ _version: 5, ...data });
  }
  private check() {
    if (this.offline) throw new ApiError('network', 'hors ligne');
  }
  async getUserData(since = 0) {
    this.check();
    if (this.knowsSince && since && (this.data?._version ?? 0) <= since) return null;
    this.downloads += 1;
    return clone(this.data);
  }
  async saveUserData(data: ServerData) {
    this.check();
    const current = this.data?._version ?? 0;
    const incoming = data._version ?? 0;
    if (current > 0 && incoming > 0 && incoming < current) {
      throw new ApiError('conflict', 'Version conflict', { serverData: clone(this.data) });
    }
    this.saves += 1;
    this.data = clone({ ...data, _version: current + 1 });
    if (this.loseNextResponse) {
      this.loseNextResponse = false;
      throw new ApiError('network', 'réponse perdue');
    }
    return { version: current + 1 };
  }
  async forceImport(data: ServerData) {
    this.check();
    this.data = clone({ ...data, _version: (this.data?._version ?? 0) + 1 });
    return { version: this.data!._version! };
  }
}

const initial = (): ServerData => ({
  budgetCategories: [category({ allowCarryover: true })],
  budgetReferences: [reference(), reference({ id: 'b2', name: 'Loisirs' })],
  monthlyBudgets: [
    monthly('2026-01', 100),
    monthly('2026-02', 200),
    monthly('2026-01', 100, [], 'b2'),
  ],
});

async function openStore(server: FakeServer) {
  const events: SyncEvent[] = [];
  const store = new BudgetStore(server, (event) => events.push(event));
  await store.open(user);
  return { store, events };
}

const add = (store: BudgetStore, id: string, amount: number, over = {}) =>
  store.dispatch({
    type: 'ADD_EXPENSE',
    payload: expense({ id, amount, budgetMonth: '2026-01', ...over }),
  });

const amounts = (data: { monthlyBudgets?: { id: string; currentAmount: number }[] } | null) =>
  Object.fromEntries((data?.monthlyBudgets ?? []).map((item) => [item.id, item.currentAmount]));

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
});

describe('enregistrement', () => {
  it('ne perd aucun champ, connu ou non', async () => {
    const data = initial();
    data.lastBackupTimestamp = 42;
    data.budgetReferences![0] = { ...reference(), note: 'gardée' } as never;
    const server = new FakeServer(data);
    const { store } = await openStore(server);
    add(store, 'a', 10);
    expect(await store.flush()).toBe(true);
    expect(server.data).toMatchObject({ lastBackupTimestamp: 42, _version: 6 });
    expect(server.data?.budgetReferences?.[0]).toMatchObject({ note: 'gardée' });
    expect(store.isDirty).toBe(false);
  });

  it("n'écrit jamais avant un premier chargement réussi", async () => {
    const server = new FakeServer(initial());
    server.offline = true;
    const { store, events } = await openStore(server);
    expect(events).toEqual(['load-failed']);
    server.offline = false;
    store.dispatch({
      type: 'BATCH_ADD_BUDGET_DATA',
      payload: { categories: [category()], budgets: [] },
    });
    expect(await store.flush()).toBe(true);
    expect(server.saves).toBe(0);
    await store.refresh();
    expect(store.state.isLoaded).toBe(true);
    expect(store.state.monthlyBudgets).toHaveLength(3);
  });

  it('enregistre le premier budget d’un compte vide', async () => {
    const server = new FakeServer(null);
    const { store } = await openStore(server);
    store.dispatch({ type: 'ADD_BUDGET_REFERENCE', payload: reference() });
    await store.flush();
    expect(server.data?.budgetReferences).toHaveLength(1);
  });
});

describe('deux appareils', () => {
  it('garde les deux saisies simultanées et le report exact', async () => {
    const server = new FakeServer(initial());
    const [a, b] = [await openStore(server), await openStore(server)];
    add(a.store, 'a', 10);
    add(b.store, 'b', 20);
    await a.store.flush();
    await b.store.flush();
    expect(b.events).toContain('conflict-merged');
    const expected = { 'b1-2026-01': 70, 'b1-2026-02': 170, 'b2-2026-01': 100 };
    expect(amounts(server.data)).toEqual(expected);
    await a.store.refresh();
    expect(amounts(a.store.state)).toEqual(expected);
    expect(a.store.isDirty).toBe(false);
  });

  it('transmet une suppression sans la faire réapparaître', async () => {
    const data = initial();
    data.monthlyBudgets![0] = monthly('2026-01', 100, [expense()]);
    const server = new FakeServer(data);
    const [a, b] = [await openStore(server), await openStore(server)];
    a.store.dispatch({
      type: 'DELETE_EXPENSES',
      payload: { expenseIds: ['e1'], budgetReferenceId: 'b1', month: '2026-01' },
    });
    await a.store.flush();
    add(b.store, 'b', 5);
    await b.store.flush();
    expect(amounts(server.data)['b1-2026-01']).toBe(95);
  });

  it('garde une catégorie supprimée chez l’autre appareil', async () => {
    const server = new FakeServer(initial());
    const [a, b] = [await openStore(server), await openStore(server)];
    a.store.dispatch({ type: 'REMOVE_BUDGET_CATEGORY', payload: 'cat_courant' });
    await a.store.flush();
    add(b.store, 'b', 5);
    await b.store.flush();
    expect(server.data?.budgetCategories?.[0].deletedAt).toBeTypeOf('number');
  });

  it('ne compte pas deux fois un enregistrement dont la réponse est perdue', async () => {
    const server = new FakeServer(initial());
    const { store } = await openStore(server);
    server.loseNextResponse = true;
    add(store, 'a', 10);
    expect(await store.flush()).toBe(false);
    expect(await store.flush()).toBe(true);
    expect(amounts(store.state)).toMatchObject({ 'b1-2026-01': 90, 'b1-2026-02': 190 });
    expect(store.isDirty).toBe(false);
  });

  it('ne remplace jamais le mois affiché', async () => {
    const server = new FakeServer(initial());
    const { store } = await openStore(server);
    const month = store.state.currentMonth;
    server.data = { ...server.data, currentMonth: '2020-01', _version: 9 };
    await store.refresh();
    expect(store.state.currentMonth).toBe(month);
  });

  it('ne télécharge les données que si elles ont changé', async () => {
    const server = new FakeServer(initial());
    const { store } = await openStore(server);
    for (let i = 0; i < 5; i += 1) await store.poll();
    expect(server.downloads).toBe(1);
    server.data = { ...server.data, budgetReferences: [reference()], _version: 6 };
    await store.poll();
    await store.poll();
    expect(server.downloads).toBe(2);
    expect(store.state.budgetReferences).toHaveLength(1);
  });

  it('ignore une réponse plus ancienne', async () => {
    const server = new FakeServer(initial());
    server.knowsSince = false;
    const { store } = await openStore(server);
    add(store, 'a', 10);
    await store.flush();
    server.data = { ...initial(), _version: 5 };
    expect(await store.refresh()).toBe(false);
    expect(amounts(store.state)['b1-2026-01']).toBe(90);
  });
});

describe('pannes', () => {
  it('garde la saisie hors ligne, prévient une fois, puis renvoie', async () => {
    const server = new FakeServer(initial());
    const { store, events } = await openStore(server);
    server.offline = true;
    add(store, 'a', 10);
    await store.flush();
    await store.flush();
    expect(events).toEqual(['save-failed-offline']);
    expect(store.isDirty).toBe(true);
    server.offline = false;
    await store.flush();
    expect(events).toEqual(['save-failed-offline', 'save-recovered']);
    expect(amounts(server.data)['b1-2026-01']).toBe(90);
  });

  it('garde la saisie quand la session est révoquée, puis la renvoie', async () => {
    const server = new FakeServer(initial());
    const { store } = await openStore(server);
    const save = vi
      .spyOn(server, 'saveUserData')
      .mockRejectedValueOnce(new ApiError('session', 'Session expirée'));
    add(store, 'a', 10);
    await store.flush();
    expect(store.getSnapshot().isSessionExpired).toBe(true);
    save.mockRestore();
    expect(await store.resume()).toBe(true);
    expect(store.getSnapshot().isSessionExpired).toBe(false);
    expect(amounts(server.data)['b1-2026-01']).toBe(90);
  });
});

describe('restauration', () => {
  it('remplace les données, même si le serveur a avancé', async () => {
    const server = new FakeServer(initial());
    const { store } = await openStore(server);
    add(store, 'a', 10);
    await store.flush();
    server.data = { ...server.data, _version: 20 };
    await store.replaceData(initial());
    expect(amounts(server.data)['b1-2026-01']).toBe(100);
    expect(amounts(store.state)['b1-2026-01']).toBe(100);
    expect(store.isDirty).toBe(false);

    add(store, 'b', 5);
    expect(await store.flush()).toBe(true);
    expect(amounts(server.data)['b1-2026-01']).toBe(95);
  });

  it("ne change rien si l'envoi échoue", async () => {
    const server = new FakeServer(initial());
    const { store } = await openStore(server);
    add(store, 'a', 10);
    await store.flush();
    server.offline = true;
    await expect(store.replaceData(initial())).rejects.toThrow('hors ligne');
    expect(amounts(store.state)['b1-2026-01']).toBe(90);
    expect(store.isDirty).toBe(false);
  });
});
