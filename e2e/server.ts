import type { BrowserContext, Route } from '@playwright/test';
import type { BudgetData, Expense, MonthlyBudget, User } from '../src/domain/types';

type Blob = Partial<BudgetData> & { _version?: number; currentMonth?: string };
type Json = Record<string, unknown>;

export const PASSWORD = 'motdepasse';

const now = new Date();
const monthAt = (offset: number) => {
  const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};
export const MONTH = monthAt(0);
export const NEXT_MONTH = monthAt(1);

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

function token(userId: string, id: number) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const payload = Buffer.from(JSON.stringify({ sub: userId, exp, id })).toString('base64url');
  return `x.${payload}.x`;
}

/** Serveur en mémoire qui suit le contrat de la fonction Supabase. */
export class FakeServer {
  users: User[] = [
    {
      id: 'u1',
      email: 'camille@example.com',
      firstName: 'Camille',
      lastName: 'Test',
      role: 'user',
    },
    { id: 'u2', email: 'sacha@example.com', firstName: 'Sacha', lastName: 'Test', role: 'user' },
  ];
  data = new Map<string, Blob>();
  invitations: Json[] = [];
  backups: { key: string; timestamp: number; data: Blob }[] = [];
  failingCalls = new Set<string>();
  isOffline = false;
  /** Envois complets des données du ménage. */
  downloads = 0;
  unknownCalls: string[] = [];
  private refreshTokens = new Map<string, string>();
  private accessTokens = new Map<string, string>();
  private nextToken = 1;

  constructor(isShared = true) {
    if (isShared) this.users.forEach((user) => (user.householdId = 'h1'));
  }

  keyOf(user: User) {
    return user.householdId ?? user.id;
  }

  addBackup(data: Blob, timestamp: number) {
    const copy = JSON.parse(JSON.stringify(data)) as Blob;
    this.backups.unshift({ key: `household:h1:backup:${timestamp}`, timestamp, data: copy });
  }

  revokeSessions() {
    this.accessTokens.clear();
    this.refreshTokens.clear();
  }

  private openSession(user: User) {
    const id = this.nextToken++;
    const access = token(user.id, id);
    const refresh = `refresh-${id}`;
    this.accessTokens.set(access, user.id);
    this.refreshTokens.set(refresh, user.id);
    return { access_token: access, refresh_token: refresh };
  }

  async install(context: BrowserContext) {
    await context.route('https://supabase.test/**', (route) => this.handle(route));
  }

  private async handle(route: Route) {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (this.isOffline) return route.abort('internetdisconnected');
    const url = new URL(request.url());
    const path = url.pathname.replace('/functions/v1/make-server-861d23a6', '');
    const bearer = (request.headers().authorization ?? '').replace('Bearer ', '');
    const body = (request.postData() ? request.postDataJSON() : {}) as Json;
    const { status, json } = this.answer(
      `${request.method()} ${path}`,
      bearer,
      body,
      Number(url.searchParams.get('since')),
    );
    return route.fulfill({ status, json, headers: CORS });
  }

  private answer(
    call: string,
    bearer: string,
    body: Json,
    since = 0,
  ): { status: number; json: Json } {
    const ok = (json: Json) => ({ status: 200, json });
    const fail = (status: number, error: string) => ({ status, json: { error } });

    if (call === 'POST /auth/signin') {
      const user = this.users.find((item) => item.email === body.email);
      if (!user || body.password !== PASSWORD) return fail(400, 'Invalid login credentials');
      return ok({ user, session: this.openSession(user) });
    }
    if (call === 'POST /auth/signup') {
      const user = {
        id: `u${this.users.length + 1}`,
        email: body.email as string,
        firstName: body.firstName as string,
        lastName: body.lastName as string,
        role: 'user',
      };
      this.users.push(user);
      return ok({ user, session: this.openSession(user) });
    }
    if (call === 'POST /auth/refresh') {
      const refresh = body.refresh_token as string;
      const user = this.users.find((item) => item.id === this.refreshTokens.get(refresh));
      this.refreshTokens.delete(refresh);
      if (!user) return fail(401, 'Invalid Refresh Token: Refresh Token Not Found');
      return ok({ session: this.openSession(user) });
    }

    const user = this.users.find((item) => item.id === this.accessTokens.get(bearer));
    if (call === 'GET /auth/session') return ok({ user: user ?? null });
    if (!user) return fail(401, 'Unauthorized');
    const key = this.keyOf(user);
    if (this.failingCalls.has(call)) return fail(500, '');

    switch (call) {
      case 'GET /user/data': {
        const data = this.data.get(key) ?? null;
        const version = data?._version ?? 0;
        if (since > 0 && version > 0 && version <= since) return ok({ unchanged: true, version });
        this.downloads += 1;
        return ok({ data });
      }
      case 'POST /user/data': {
        const current = this.data.get(key);
        const version = current?._version ?? 0;
        const incoming = (body._version as number) ?? 0;
        if (version > 0 && incoming > 0 && incoming < version) {
          return {
            status: 409,
            json: { error: 'Version conflict', serverData: current, serverVersion: version },
          };
        }
        this.data.set(key, { ...(body as Blob), _version: version + 1 });
        return ok({ success: true, version: version + 1 });
      }
      case 'POST /user/data/force-import': {
        const current = this.data.get(key);
        if (current) this.addBackup(current, Date.now());
        const version = (current?._version ?? 0) + 1;
        this.data.set(key, { ...(body as Blob), _version: version });
        return ok({ success: true, version });
      }
      case 'GET /user/data/backups':
        return ok({ backups: this.backups.map(({ key, timestamp }) => ({ key, timestamp })) });
      case 'PUT /auth/change-password':
        if (body.currentPassword !== PASSWORD) {
          return fail(401, 'Le mot de passe actuel est incorrect');
        }
        return ok({ success: true });
      case 'DELETE /account/delete':
        if (body.password !== PASSWORD) return fail(400, 'Le mot de passe est incorrect');
        this.users = this.users.filter((item) => item !== user);
        return ok({ success: true });
      case 'POST /auth/signout':
        this.accessTokens.delete(bearer);
        return ok({ success: true });
      case 'GET /users':
        return ok({ users: this.users });
      case 'GET /invitations':
        return ok({
          sent: this.invitations.filter((item) => item.fromUserId === user.id),
          received: this.invitations.filter((item) => item.toEmail === user.email),
        });
      case 'POST /invitations':
        user.householdId ??= `h-${user.id}`;
        if (this.data.has(user.id)) this.data.set(user.householdId, this.data.get(user.id)!);
        this.invitations.push({
          id: `i${this.invitations.length}`,
          fromUserId: user.id,
          fromUserName: `${user.firstName} ${user.lastName}`,
          toEmail: body.toEmail,
          householdId: user.householdId,
          status: 'pending',
          createdAt: Date.now(),
        });
        return ok({ success: true });
      case 'POST /household/leave':
        user.householdId = null;
        return ok({ success: true });
      case `PUT /users/${user.id}`:
        user.firstName = body.firstName as string;
        user.lastName = body.lastName as string;
        return ok({ user });
    }
    const backup = this.backups.find(
      ({ timestamp }) => call === `GET /user/data/backups/${timestamp}`,
    );
    if (backup) return ok({ backup });
    const invitation = /^(POST|DELETE) \/invitations\/(\w+)(\/accept|\/decline)?$/.exec(call);
    if (invitation) {
      const [, , id, action] = invitation;
      const found = this.invitations.find((item) => item.id === id);
      this.invitations = this.invitations.filter((item) => item !== found);
      if (action === '/accept') user.householdId = found!.householdId as string;
      return ok({ success: true });
    }
    this.unknownCalls.push(call);
    return fail(404, `Not found: ${call}`);
  }
}

const expense = (over: Partial<Expense>): Expense => ({
  id: 'e',
  budgetReferenceId: 'b1',
  description: 'Dépense',
  amount: 10,
  date: `${MONTH}-10T00:00:00.000Z`,
  budgetMonth: MONTH,
  userId: 'u1',
  userName: 'Camille Test',
  isAddition: false,
  lastModified: 1,
  ...over,
});

const monthly = (id: string, initialAmount: number, expenses: Expense[] = []): MonthlyBudget => ({
  id: `${id}-${MONTH}`,
  budgetReferenceId: id,
  month: MONTH,
  initialAmount,
  currentAmount: expenses.reduce(
    (sum, item) => sum + (item.isAddition ? item.amount : -item.amount),
    initialAmount,
  ),
  expenses,
});

/** Données fictives couvrant tous les états visibles. */
export function sampleData(): Blob {
  return {
    _version: 3,
    budgetCategories: [
      {
        id: 'cat_courant',
        name: 'Frais Fixes',
        type: 'courant',
        isDefault: true,
        color: '#3b82f6',
        allowCarryover: true,
      },
      { id: 'cat_mensuel', name: 'Frais Mensuels', type: 'mensuel', color: '#8b5cf6' },
      { id: 'cat_annuel', name: 'Frais Annuels', type: 'annuel', color: '#f59e0b' },
      { id: 'cat_sorties', name: 'Sorties', type: 'mensuel', parentId: 'cat_mensuel' },
      { id: 'cat_libre', name: 'Projets' },
    ],
    budgetReferences: [
      { id: 'b1', name: 'Alimentation', amount: 400, categoryId: 'cat_courant' },
      { id: 'b2', name: 'Transport', amount: 100, categoryId: 'cat_courant' },
      { id: 'b3', name: 'Spectacles', amount: 80, categoryId: 'cat_sorties' },
      { id: 'b4', name: 'Vacances', amount: 200, categoryId: 'cat_annuel' },
      { id: 'b5', name: 'Travaux', amount: 50, categoryId: 'cat_libre' },
      { id: 'b6', name: 'Santé', amount: 60, categoryId: 'cat_mensuel' },
    ],
    monthlyBudgets: [
      monthly('b1', 400, [
        expense({ id: 'e1', description: 'Marché', amount: 25.5 }),
        expense({ id: 'e2', description: 'Avoir magasin', amount: 5, isAddition: true }),
      ]),
      monthly('b2', 100, [
        expense({ id: 'e3', budgetReferenceId: 'b2', description: 'Train', amount: 120 }),
      ]),
      monthly('b3', 80, [
        expense({
          id: 'e4',
          budgetReferenceId: 'b3',
          description: 'Concert à trois',
          amount: 60,
          isGrouped: true,
          originalAmount: 60,
          remainingAmount: 60,
          groupedStatus: 'en_cours',
          reimbursements: [
            { id: 'r1', debtorUserId: '', debtorUserName: 'Louise', amountDue: 20, isPaid: false },
            { id: 'r2', debtorUserId: '', debtorUserName: 'Malik', amountDue: 20, isPaid: false },
          ],
        }),
      ]),
      monthly('b4', 200, [
        expense({ id: 'e5', budgetReferenceId: 'b4', description: 'Hôtel', amount: 90 }),
      ]),
      monthly('b5', 50, [
        expense({ id: 'e6', budgetReferenceId: 'b5', description: 'Peinture', amount: 35 }),
      ]),
      monthly('b6', 60),
    ],
  };
}
