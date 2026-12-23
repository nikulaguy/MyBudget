import { useEffect, type ComponentProps } from 'react';

export type Page = 'home' | 'expenses' | 'debts' | 'overview' | 'references' | 'settings' | 'guide';

let origin: { scrollY: number; elementId: string } | null = null;
let isReturning = false;

/** À appeler avant d'ouvrir le détail d'un budget, avec le bouton activé. */
export function leaveForDetail(elementId: string) {
  origin = { scrollY: window.scrollY, elementId };
}

export function returnFromDetail() {
  isReturning = true;
}

export function focusPageTitle() {
  document.querySelector<HTMLElement>('[data-page-title]')?.focus({ preventScroll: true });
}

/** Titre du document, position de défilement et focus à l'arrivée sur un écran. */
export function usePageEntry(title: string) {
  useEffect(() => {
    document.title = `${title} - MyBudget`;
    const element = isReturning && origin && document.getElementById(origin.elementId);
    window.scrollTo(0, isReturning && origin ? origin.scrollY : 0);
    if (element) element.focus({ preventScroll: true });
    else focusPageTitle();
    if (isReturning) {
      isReturning = false;
      origin = null;
    }
  }, [title]);
}

export function PageTitle(props: ComponentProps<'h1'>) {
  return <h1 tabIndex={-1} data-page-title="" style={{ outline: 'none' }} {...props} />;
}
