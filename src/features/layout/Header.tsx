import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Coins,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  Receipt,
  Search,
  Settings,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { RemoveScroll } from 'react-remove-scroll';
import { useApp } from '@/app/AppContext';
import type { Page } from '@/app/navigation';
import { Button } from '@/components/ui/button';
import { formatMonthHeader } from '@/domain/dates';
import { SearchExpensesModal } from '@/features/search/SearchExpensesModal';

interface NavItem {
  id: Page;
  label: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Accueil', icon: Home },
  { id: 'expenses', label: 'Dépenses', icon: Receipt },
  { id: 'debts', label: 'Dettes', icon: Coins },
  { id: 'overview', label: "Vue d'ensemble", icon: BarChart3 },
  { id: 'references', label: 'Budgets', icon: BookOpen },
  { id: 'settings', label: 'Paramètres', icon: Settings },
];

const PAGES_WITH_MONTH: Page[] = ['home', 'expenses', 'overview'];

function NavButton({
  item: { label, icon: Icon },
  isActive,
  isMobile = false,
  onClick,
}: {
  item: NavItem;
  isActive: boolean;
  isMobile?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant={isActive ? 'default' : 'ghost'}
      onClick={onClick}
      className={isMobile ? 'w-full justify-start' : ''}
      title={isMobile ? undefined : label}
      aria-current={isActive ? 'page' : undefined}
    >
      <Icon className={isMobile ? 'mr-2 h-4 w-4' : 'h-4 w-4'} aria-hidden="true" />
      <span className={isMobile ? undefined : 'sr-only'}>{label}</span>
    </Button>
  );
}

export function Header({
  currentPage,
  onNavigate,
}: {
  currentPage: Page;
  onNavigate: (page: Page) => void;
}) {
  const { state, dispatch, signout } = useApp();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Le menu mobile disparaît sur grand écran : il ne doit pas y laisser le défilement bloqué.
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)');
    const close = () => desktop.matches && setIsMenuOpen(false);
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);

  const navigateFromMenu = (page: Page) => {
    onNavigate(page);
    setIsMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 sm:h-16 items-center justify-between px-3 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity cursor-pointer group"
            aria-label="MyBudget, retour à l'accueil"
          >
            <span className="text-lg sm:text-xl font-medium flex items-center gap-2">
              <span aria-hidden="true">💰</span>
              <span className="group-hover:underline">MyBudget</span>
            </span>
          </button>
          {state.user?.householdId && (
            <span role="img" aria-label="Ménage partagé" title="Ménage partagé">
              <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            </span>
          )}
        </div>

        <nav className="hidden md:flex items-center gap-2" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => (
            <NavButton
              key={item.id}
              item={item}
              isActive={currentPage === item.id}
              onClick={() => onNavigate(item.id)}
            />
          ))}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Rechercher une dépense"
            title="Rechercher une dépense"
          >
            <Search className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onNavigate('guide')}
            aria-label="Notice d'utilisation"
            title="Notice d'utilisation"
          >
            <HelpCircle className="h-4 w-4" />
          </Button>
          <Button variant="ghost" onClick={() => void signout()}>
            <LogOut className="h-4 w-4 mr-2" />
            Déconnexion
          </Button>
        </nav>

        <div className="md:hidden flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Rechercher une dépense"
          >
            <Search className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-label={isMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {PAGES_WITH_MONTH.includes(currentPage) && (
        <div className="border-t">
          <div className="container flex h-12 items-center justify-between px-3 sm:px-4">
            <Button
              onClick={() => dispatch({ type: 'PREV_MONTH' })}
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              aria-label="Mois précédent"
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center space-x-2" aria-live="polite">
              <Calendar className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span className="capitalize">{formatMonthHeader(state.currentMonth)}</span>
            </div>
            <Button
              onClick={() => dispatch({ type: 'NEXT_MONTH' })}
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              aria-label="Mois suivant"
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        </div>
      )}

      {isMenuOpen && (
        <RemoveScroll
          allowPinchZoom
          className={`md:hidden border-t bg-background overflow-y-auto overscroll-contain ${
            PAGES_WITH_MONTH.includes(currentPage)
              ? 'max-h-[calc(100dvh-6.75rem)] sm:max-h-[calc(100dvh-7.25rem)]'
              : 'max-h-[calc(100dvh-3.625rem)] sm:max-h-[calc(100dvh-4.125rem)]'
          }`}
        >
          <nav className="container px-3 py-3 space-y-2" aria-label="Navigation mobile">
            {NAV_ITEMS.map((item) => (
              <NavButton
                key={item.id}
                item={item}
                isActive={currentPage === item.id}
                isMobile
                onClick={() => navigateFromMenu(item.id)}
              />
            ))}
            <Button
              variant="ghost"
              onClick={() => navigateFromMenu('guide')}
              className="w-full justify-start"
            >
              <HelpCircle className="h-4 w-4 mr-2" />
              Notice d'utilisation
            </Button>
            <Button variant="ghost" onClick={() => void signout()} className="w-full justify-start">
              <LogOut className="h-4 w-4 mr-2" />
              Déconnexion
            </Button>
          </nav>
        </RemoveScroll>
      )}

      <SearchExpensesModal open={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </header>
  );
}
