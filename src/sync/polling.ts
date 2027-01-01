import type { BudgetStore } from './store';

const INTERVAL = 2000;
const MAX_INTERVAL = 60_000;
const IDLE_AFTER = 60_000;
const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const;

/** Une seule boucle : relève le serveur et renvoie les modifications en attente. */
export function startPolling(store: BudgetStore): () => void {
  let lastActivity = Date.now();
  let nextRun = 0;
  let delay = INTERVAL;
  let isRunning = false;

  const run = async () => {
    const now = Date.now();
    const isIdle = document.hidden || now - lastActivity > IDLE_AFTER;
    if (isRunning || now < nextRun || (isIdle && !store.isDirty)) return;
    isRunning = true;
    try {
      await store.poll();
    } finally {
      isRunning = false;
    }
    delay = store.lastRequestFailed ? Math.min(delay * 2, MAX_INTERVAL) : INTERVAL;
    nextRun = Date.now() + delay - INTERVAL;
  };

  const runNow = () => {
    nextRun = 0;
    void run();
  };
  const onActivity = () => {
    lastActivity = Date.now();
  };
  const onVisibility = () => {
    if (document.hidden) {
      void store.flush();
    } else {
      onActivity();
      runNow();
    }
  };

  const timer = setInterval(() => void run(), INTERVAL);
  ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('online', runNow);
  return () => {
    clearInterval(timer);
    ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, onActivity));
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('online', runNow);
  };
}
