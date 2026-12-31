import type { BudgetData, User } from '@/domain/types';
import { closeSession, refreshSession, request } from './client';
import { ApiError } from './errors';
import { session, type Tokens } from './session';

export { ApiError, errorMessage } from './errors';

/** Bloc enregistré sur le serveur. Peut contenir des champs que l'app ne connaît pas. */
export type ServerData = Partial<BudgetData> & {
  currentMonth?: string;
  _version?: number;
  [field: string]: unknown;
};

export interface Invitation {
  id: string;
  fromUserId: string;
  fromUserName: string;
  toEmail: string;
  householdId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: number;
}

interface AuthResult {
  user?: User | null;
  session?: Tokens;
}

/** Supabase enregistre les adresses en minuscules : « Jean@ » et « jean@ » sont le même compte. */
const normalizeEmail = (email: string) => email.trim().toLowerCase();

function openSession({ user, session: tokens }: AuthResult): User | null {
  if (!user || !tokens?.access_token) return null;
  session.save(tokens, user.id);
  session.saveUser(user);
  session.remember(user.id);
  return user;
}

const AUTH_MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'Email ou mot de passe incorrect',
  'Signin failed': 'Échec de la connexion',
  'Signup failed': "Échec de l'inscription",
};

function translateAuthError(error: unknown): never {
  if (error instanceof ApiError && AUTH_MESSAGES[error.message]) {
    throw new ApiError(error.kind, AUTH_MESSAGES[error.message]);
  }
  throw error;
}

export async function signin(email: string, password: string): Promise<User> {
  const result = await request<AuthResult>('/auth/signin', {
    method: 'POST',
    body: { email: normalizeEmail(email), password },
    authenticated: false,
  }).catch(translateAuthError);
  const user = openSession(result);
  if (!user) throw new ApiError('server', 'Échec de la connexion');
  return user;
}

/** Retourne `null` si le compte est créé sans session ouverte. */
export async function signup(form: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}): Promise<User | null> {
  const result = await request<AuthResult>('/auth/signup', {
    method: 'POST',
    body: { ...form, email: normalizeEmail(form.email) },
    authenticated: false,
  }).catch(translateAuthError);
  return openSession(result);
}

/** Compte de la session en cours, ou `null` s'il faut se connecter. */
export async function getSession(): Promise<User | null> {
  if (!session.restore()) return null;
  try {
    // Un jeton invalide donne `user: null` avec un statut 200.
    let { user } = await request<{ user: User | null }>('/auth/session');
    if (!user) {
      await refreshSession();
      ({ user } = await request<{ user: User | null }>('/auth/session'));
    }
    if (!user) {
      session.clear();
      return null;
    }
    session.saveUser(user);
    return user;
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'session') {
      session.clear();
      return null;
    }
    return session.cachedUser();
  }
}

export const signout = closeSession;

export async function deleteOwnAccount(password: string): Promise<void> {
  await request('/account/delete', { method: 'DELETE', body: { password } });
  session.clear();
}

export async function updateUserProfile(id: string, firstName: string, lastName: string) {
  const { user } = await request<{ user: User }>(`/users/${id}`, {
    method: 'PUT',
    body: { firstName, lastName },
  });
  session.saveUser(user);
  return user;
}

export const changePassword = (currentPassword: string, newPassword: string) =>
  request('/auth/change-password', { method: 'PUT', body: { currentPassword, newPassword } });

export const getUsers = async () => (await request<{ users: User[] }>('/users')).users;

/** Avec `since`, retourne null si le serveur n'a rien de plus récent que cette version. */
export const getUserData = async (since = 0) =>
  (await request<{ data?: ServerData | null }>(since ? `/user/data?since=${since}` : '/user/data'))
    .data ?? null;

export const saveUserData = (data: ServerData) =>
  request<{ version: number }>('/user/data', { method: 'POST', body: data });

export const forceImport = (data: ServerData) =>
  request<{ version: number }>('/user/data/force-import', { method: 'POST', body: data });

/** Sauvegarde automatique du serveur, commune au ménage. */
export interface Backup {
  id: string;
  timestamp: number;
}

export const getBackups = async (): Promise<Backup[]> => {
  const { backups } = await request<{ backups: { key: string; timestamp: number }[] }>(
    '/user/data/backups',
  );
  return backups.map(({ key, timestamp }) => ({ id: key.split(':').pop()!, timestamp }));
};

export const getBackup = async (id: string) =>
  (await request<{ backup: { data: ServerData } }>(`/user/data/backups/${id}`)).backup.data;

export const getInvitations = () =>
  request<{ sent: Invitation[]; received: Invitation[] }>('/invitations');

export const sendInvitation = (toEmail: string) =>
  request('/invitations', { method: 'POST', body: { toEmail: normalizeEmail(toEmail) } });

export const acceptInvitation = (id: string) =>
  request(`/invitations/${id}/accept`, { method: 'POST' });

export const declineInvitation = (id: string) =>
  request(`/invitations/${id}/decline`, { method: 'POST' });

export const cancelInvitation = (id: string) => request(`/invitations/${id}`, { method: 'DELETE' });

export const leaveHousehold = () => request('/household/leave', { method: 'POST' });
