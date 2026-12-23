import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { closeSession, refreshSession } from './client';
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
