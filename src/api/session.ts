import type { User } from '@/domain/types';

/** Mêmes clés que l'ancienne app : une session ouverte reste valable après la bascule. */
const ACCESS = 'access_token';
const REFRESH = 'refresh_token';
const USER_ID = 'user_id';
const EXPIRES_AT = 'access_token_expires_at';
/** Compte à rouvrir au prochain lancement. Effacé à la déconnexion. */
const REMEMBERED = 'remembered_user_id';
const refreshKey = (userId: string) => `refresh_token_${userId}`;
const userKey = (userId: string) => `budget_user_${userId}`;

export interface Tokens {
  access_token: string;
  refresh_token: string;
}

/** Le stockage local peut être plein ou bloqué : la session de l'onglet suffit alors. */
function setLocal(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    localStorage.removeItem(key);
  }
}

function expiryOf(token: string): number {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload)) as { exp?: number };
    if (exp) return exp * 1000;
  } catch {
    // Jeton illisible : durée par défaut de Supabase.
  }
  return Date.now() + 60 * 60 * 1000;
}

let closings = 0;

export const session = {
  /** Change à chaque fermeture : une réponse reçue après coup ne doit pas rouvrir la session. */
  closings: () => closings,
  accessToken: () => sessionStorage.getItem(ACCESS),
  userId: () => sessionStorage.getItem(USER_ID),
  expiresAt: () => Number(sessionStorage.getItem(EXPIRES_AT)) || 0,

  /**
   * Jetons à essayer. Le stockage local d'abord : il a le plus récent, tous onglets confondus.
   * Présenter un jeton déjà renouvelé peut faire révoquer toute la session par Supabase.
   */
  refreshTokens(): string[] {
    const userId = session.userId();
    const candidates = [
      userId && localStorage.getItem(refreshKey(userId)),
      sessionStorage.getItem(REFRESH),
    ];
    return [...new Set(candidates.filter((token): token is string => !!token))];
  },

  /** À la connexion seulement : un renouvellement tardif ne doit pas annuler une déconnexion. */
  remember(userId: string) {
    setLocal(REMEMBERED, userId);
  },

  /** Reprend le compte de la dernière connexion si l'app a été fermée. */
  restore(): string | null {
    const userId = session.userId() ?? localStorage.getItem(REMEMBERED);
    if (userId) sessionStorage.setItem(USER_ID, userId);
    return userId;
  },

  save(tokens: Tokens, userId: string) {
    sessionStorage.setItem(ACCESS, tokens.access_token);
    sessionStorage.setItem(REFRESH, tokens.refresh_token);
    sessionStorage.setItem(USER_ID, userId);
    sessionStorage.setItem(EXPIRES_AT, String(expiryOf(tokens.access_token)));
    setLocal(refreshKey(userId), tokens.refresh_token);
  },

  clear() {
    closings += 1;
    const userId = session.userId();
    for (const key of [ACCESS, REFRESH, USER_ID, EXPIRES_AT]) sessionStorage.removeItem(key);
    if (userId) {
      localStorage.removeItem(refreshKey(userId));
      localStorage.removeItem(userKey(userId));
      if (localStorage.getItem(REMEMBERED) === userId) localStorage.removeItem(REMEMBERED);
    }
  },

  saveUser(user: User) {
    setLocal(userKey(user.id), JSON.stringify(user));
  },

  cachedUser(): User | null {
    const userId = session.userId();
    const value = userId && localStorage.getItem(userKey(userId));
    if (!value) return null;
    try {
      return JSON.parse(value) as User;
    } catch {
      return null;
    }
  },
};
