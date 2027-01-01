import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { closeSession, refreshSession, request } from './client';
import { session } from './session';

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const tokens = (name: string) => ({ access_token: `a-${name}`, refresh_token: `r-${name}` });

beforeEach(() => {
  vi.stubGlobal('sessionStorage', memoryStorage());
  vi.stubGlobal('localStorage', memoryStorage());
});
afterEach(() => void vi.unstubAllGlobals());

it('ne rouvre pas une session fermée pendant son renouvellement', async () => {
  let answer = (_: Response) => {};
  vi.stubGlobal('fetch', (url: string) =>
    url.endsWith('/auth/refresh')
      ? new Promise<Response>((resolve) => (answer = resolve))
      : Promise.resolve(Response.json({ success: true })),
  );
  session.save(tokens('ancien'), 'u1');
  const refresh = refreshSession();
  await closeSession();
  expect(session.accessToken()).toBeNull();

  session.save(tokens('nouveau'), 'u1');
  answer(Response.json({ session: tokens('tardif') }));
  await expect(refresh).rejects.toThrow('Session expirée');
  expect(session.accessToken()).toBe('a-nouveau');
});

it("garde le message d'un refus 401 sans renouveler la session", async () => {
  const urls: string[] = [];
  vi.stubGlobal('fetch', (url: string) => {
    urls.push(url);
    return Promise.resolve(
      Response.json({ error: 'Le mot de passe actuel est incorrect' }, { status: 401 }),
    );
  });
  session.save(tokens('valide'), 'u1');
  await expect(request('/auth/change-password', { method: 'PUT' })).rejects.toMatchObject({
    kind: 'server',
    message: 'Le mot de passe actuel est incorrect',
  });
  expect(urls).toHaveLength(1);
});

it("présente d'abord le jeton renouvelé par un autre onglet", async () => {
  const sent: string[] = [];
  vi.stubGlobal('fetch', (_: string, init: RequestInit) => {
    sent.push(JSON.parse(init.body as string).refresh_token);
    return Promise.resolve(Response.json({ session: tokens('suivant') }));
  });
  session.save(tokens('ancien'), 'u1');
  localStorage.setItem('refresh_token_u1', 'r-autre-onglet');
  await refreshSession();
  expect(sent).toEqual(['r-autre-onglet']);
});

it('ne rouvre pas un compte déconnecté, même si un autre onglet renouvelle ses jetons', () => {
  session.save(tokens('un'), 'u1');
  session.remember('u1');
  const otherTab = sessionStorage;
  vi.stubGlobal('sessionStorage', memoryStorage());
  expect(session.restore()).toBe('u1');
  session.clear();

  vi.stubGlobal('sessionStorage', otherTab);
  session.save(tokens('deux'), 'u1');
  vi.stubGlobal('sessionStorage', memoryStorage());
  expect(session.restore()).toBeNull();
});

it('abandonne une requête sans réponse', async () => {
  const controller = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
  vi.stubGlobal(
    'fetch',
    (_: string, init: RequestInit) =>
      new Promise((_resolve, reject) =>
        init.signal!.addEventListener('abort', () => reject(new Error('délai dépassé'))),
      ),
  );
  const pending = request('/auth/signin', { method: 'POST', authenticated: false });
  controller.abort();
  await expect(pending).rejects.toMatchObject({ kind: 'network' });
  timeout.mockRestore();
});

it('garde la session si le serveur limite les renouvellements', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ error: '' }, { status: 429 })));
  session.save(tokens('valide'), 'u1');
  await expect(refreshSession()).rejects.toMatchObject({ kind: 'server' });
});
