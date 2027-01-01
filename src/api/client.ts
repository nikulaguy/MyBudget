import { ApiError } from './errors';
import { session, type Tokens } from './session';

const BASE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/make-server-861d23a6`;
const ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY;

const REFRESH_MARGIN = 10 * 60 * 1000;
/** Sans limite, une requête figée par une coupure bloquerait la synchronisation jusqu'au rechargement. */
const TIMEOUT = 30_000;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Faux pour les routes ouvertes avant connexion. */
  authenticated?: boolean;
}

interface Result {
  status: number;
  body: Record<string, unknown>;
}

const networkError = () =>
  new ApiError('network', 'Erreur de connexion au serveur. Vérifiez votre connexion internet.');

async function send(path: string, token: string, options: RequestOptions): Promise<Result> {
  const signal = AbortSignal.timeout(TIMEOUT);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal,
    });
  } catch {
    throw networkError();
  }
  try {
    return { status: response.status, body: await response.json() };
  } catch {
    if (signal.aborted) throw networkError();
    throw new ApiError('server', 'Réponse serveur invalide (JSON malformé)');
  }
}

const sessionExpired = () => new ApiError('session', 'Session expirée');

let refreshing: { closings: number; done: Promise<void> } | null = null;

async function renewSession(): Promise<void> {
  const userId = session.userId();
  if (!userId) throw sessionExpired();
  const closings = session.closings();
  for (const refreshToken of session.refreshTokens()) {
    const { status, body } = await send('/auth/refresh', ANON_KEY, {
      method: 'POST',
      body: { refresh_token: refreshToken, userId },
    });
    if (session.closings() !== closings) throw sessionExpired();
    const tokens = body.session as Tokens | undefined;
    if (status === 200 && tokens?.access_token && tokens.refresh_token) {
      session.save(tokens, userId);
      return;
    }
    if (status === 429 || status >= 500) throw new ApiError('server', 'Failed to refresh token');
  }
  throw sessionExpired();
}

/** Un seul renouvellement à la fois : un jeton de rafraîchissement ne sert qu'une fois. */
export function refreshSession(): Promise<void> {
  if (refreshing?.closings !== session.closings()) {
    const current = { closings: session.closings(), done: renewSession() };
    refreshing = current;
    const release = () => {
      if (refreshing === current) refreshing = null;
    };
    current.done.then(release, release);
  }
  return refreshing!.done;
}

/** Ferme la session locale tout de suite, puis prévient le serveur. */
export async function closeSession(): Promise<void> {
  const token = session.accessToken();
  session.clear();
  if (!token) return;
  try {
    await send('/auth/signout', token, { method: 'POST' });
  } catch {
    // La session locale est déjà fermée, même si le serveur ne répond pas.
  }
}

async function freshToken(): Promise<string> {
  const token = session.accessToken();
  const remaining = session.expiresAt() - Date.now();
  if (token && remaining > REFRESH_MARGIN) return token;
  try {
    await refreshSession();
  } catch (error) {
    // Le jeton actuel reste utilisable jusqu'à son expiration.
    if (!token || remaining <= 0) throw error;
  }
  return session.accessToken() ?? token!;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const authenticated = options.authenticated ?? true;
  let result = await send(path, authenticated ? await freshToken() : ANON_KEY, options);
  // Un 401 avec un autre message est un refus métier, comme un mot de passe actuel incorrect.
  const { error } = result.body;
  const isRefused = typeof error === 'string' && error !== 'Unauthorized';
  if (authenticated && result.status === 401 && !isRefused) {
    await refreshSession();
    result = await send(path, session.accessToken()!, options);
    if (result.status === 401) throw sessionExpired();
  }
  const { status, body } = result;
  if (status === 409) throw new ApiError('conflict', String(body.error), body);
  if (status < 200 || status >= 300) {
    throw new ApiError('server', typeof body.error === 'string' ? body.error : '', body);
  }
  return body as T;
}
