import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import * as api from '@/api';
import type { Action } from '@/domain/reducer';
import type { AppState, User } from '@/domain/types';
import { startAutoBackup } from '@/sync/autoBackup';
import { startPolling } from '@/sync/polling';
import { BudgetStore, type SyncEvent } from '@/sync/store';

interface AppContextValue {
  state: AppState;
  dispatch: (action: Action) => void;
  store: BudgetStore;
  isSessionExpired: boolean;
  openAccount: (user: User) => Promise<void>;
  /** Change de ménage sur le serveur, puis relit le compte et toutes ses données. */
  changeHousehold: (action: () => Promise<unknown>) => Promise<void>;
  reconnect: (password: string) => Promise<void>;
  signout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function notify(event: SyncEvent) {
  switch (event) {
    case 'remote-changes':
      return toast.info('Nouvelles modifications synchronisées', { id: 'sync' });
    case 'conflict-merged':
      return toast.info("🔄 Données synchronisées avec l'autre appareil", { id: 'sync' });
    case 'save-failed-offline':
      return toast.error('Impossible de sauvegarder. Vérifiez votre connexion internet.', {
        id: 'save',
      });
    case 'save-failed':
      return toast.error('Impossible de sauvegarder. Vérifiez votre connexion.', { id: 'save' });
    case 'save-recovered':
      return toast.success('Modifications sauvegardées !', { id: 'save' });
    case 'load-failed':
      return toast.error('Impossible de charger les données. Vérifiez votre connexion.', {
        id: 'load',
      });
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new BudgetStore(api, notify));
  const { state, isSessionExpired } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const isConnected = !!state.user;

  useEffect(() => {
    if (!isConnected) return;
    const stopPolling = startPolling(store);
    const stopBackup = startAutoBackup(() => (store.state.isLoaded ? store.backupData() : null));
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (store.isDirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => {
      stopPolling();
      stopBackup();
      window.removeEventListener('beforeunload', warnBeforeLeaving);
    };
  }, [store, isConnected]);

  const openAccount = useCallback((user: User) => store.open(user), [store]);

  const changeHousehold = useCallback(
    async (action: () => Promise<unknown>) => {
      await store.switchData(action);
      const user = await api.getSession();
      if (user) await store.open(user);
      else store.close();
    },
    [store],
  );

  const reconnect = useCallback(
    async (password: string) => {
      const hadChanges = store.isDirty;
      await api.signin(store.state.user!.email, password);
      const isSaved = await store.resume();
      toast.success('Reconnexion réussie !');
      if (hadChanges && isSaved) toast.success('Modifications sauvegardées !', { id: 'save' });
    },
    [store],
  );

  const signout = useCallback(async () => {
    const wasExpired = store.getSnapshot().isSessionExpired;
    const isSaved = await store.flush();
    if (!isSaved && !wasExpired) {
      const leaves = window.confirm(
        '⚠️ Vous avez des modifications non sauvegardées !\n\nVoulez-vous continuer ?',
      );
      if (!leaves) return;
    }
    // La session locale se ferme avant l'affichage de l'écran de connexion.
    void api.signout();
    store.close();
  }, [store]);

  const value = useMemo(
    () => ({
      state,
      dispatch: store.dispatch,
      store,
      isSessionExpired,
      openAccount,
      changeHousehold,
      reconnect,
      signout,
    }),
    [state, store, isSessionExpired, openAccount, changeHousehold, reconnect, signout],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp doit être utilisé dans AppProvider');
  return context;
}
