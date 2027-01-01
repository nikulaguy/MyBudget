import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getSession } from '@/api';
import { Toaster } from '@/components/ui/sonner';
import { AuthPage } from '@/features/auth/AuthPage';
import { SessionExpiredModal } from '@/features/auth/SessionExpiredModal';
import { BudgetReferencesPage } from '@/features/budgets/BudgetReferencesPage';
import { PendingDebtsPage } from '@/features/debts/PendingDebtsPage';
import { AllExpensesPage } from '@/features/expenses/AllExpensesPage';
import { ExpenseListPage } from '@/features/expenses/ExpenseListPage';
import { UserGuidePage } from '@/features/guide/UserGuidePage';
import { HomePage } from '@/features/home/HomePage';
import { ErrorBoundary } from '@/features/layout/ErrorBoundary';
import { FloatingActionButton } from '@/features/layout/FloatingActionButton';
import { Header } from '@/features/layout/Header';
import { BudgetOverviewPage } from '@/features/overview/BudgetOverviewPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { AppProvider, useApp } from './AppContext';
import { focusPageTitle, type Page } from './navigation';

function Loader({ className }: { className: string }) {
  return (
    <div className={`flex items-center justify-center bg-page-background ${className}`}>
      <div className="text-center space-y-4" role="status">
        <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" aria-hidden="true" />
        <p className="text-muted-foreground">Chargement...</p>
      </div>
    </div>
  );
}

function CurrentPage({ page, onNavigate }: { page: Page; onNavigate: (page: Page) => void }) {
  switch (page) {
    case 'home':
      return <HomePage />;
    case 'expenses':
      return <AllExpensesPage />;
    case 'overview':
      return <BudgetOverviewPage />;
    case 'references':
      return <BudgetReferencesPage />;
    case 'settings':
      return <SettingsPage />;
    case 'guide':
      return <UserGuidePage onBack={() => onNavigate('settings')} />;
    case 'debts':
      return <PendingDebtsPage />;
  }
}

function ConnectedApp() {
  const { state } = useApp();
  const { isLoaded } = state;
  const [page, setPage] = useState<Page>('home');
  const isDetail = state.currentView === 'expense-list';
  const isFullPage = isDetail || page === 'guide';

  const navigate = (target: Page) => {
    if (target === page) focusPageTitle();
    setPage(target);
  };

  return (
    <div className="min-h-screen bg-page-background flex flex-col">
      {!isFullPage && (
        <a
          href="#contenu"
          onClick={(event) => {
            event.preventDefault();
            focusPageTitle();
          }}
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
        >
          Aller au contenu
        </a>
      )}
      {!isFullPage && <Header currentPage={page} onNavigate={navigate} />}
      <main
        id="contenu"
        className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:pb-[calc(5rem+env(safe-area-inset-bottom))]"
      >
        {!isLoaded && page !== 'guide' ? (
          <Loader className="min-h-[60vh]" />
        ) : isDetail ? (
          <ExpenseListPage />
        ) : (
          <CurrentPage page={page} onNavigate={navigate} />
        )}
      </main>
      {!isFullPage && isLoaded && <FloatingActionButton />}
      <SessionExpiredModal />
    </div>
  );
}

function AppContent() {
  const { state, openAccount } = useApp();
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    let isCurrent = true;
    void getSession().then((user) => {
      if (!isCurrent) return;
      if (user) void openAccount(user);
      setIsInitializing(false);
    });
    return () => {
      isCurrent = false;
    };
  }, [openAccount]);

  if (isInitializing) return <Loader className="min-h-screen" />;
  if (!state.user) return <AuthPage />;
  return <ConnectedApp key={state.user.id} />;
}

export function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
        <Toaster position="top-center" />
      </AppProvider>
    </ErrorBoundary>
  );
}
