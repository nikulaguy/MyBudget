import { useEffect, type RefObject } from 'react';

const isEditing = () =>
  !!document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');

/** Écart entre le bas de l'écran visible et celui que le navigateur utilise pour `fixed`. */
function bottomGap() {
  const viewport = window.visualViewport;
  // Écart normal : clavier ouvert ou page zoomée.
  if (!viewport || isEditing() || Math.abs(viewport.scale - 1) > 0.01) return 0;
  const gap = window.innerHeight - viewport.offsetTop - viewport.height;
  return Math.abs(gap) > 1 ? gap : 0;
}

/**
 * Garde un élément `fixed` au bas de l'écran visible. Sur iOS, le repère de `fixed` peut rester
 * décalé après la fermeture du clavier (https://bugs.webkit.org/show_bug.cgi?id=297779).
 */
export function useViewportAnchor(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let timer = 0;

    const align = () => {
      const gap = bottomGap();
      if (ref.current) ref.current.style.translate = gap ? `0 ${-gap}px` : '';
    };
    // Un défilement d'un pixel aller-retour fait recalculer le repère par iOS.
    const settle = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (bottomGap()) {
          const { scrollY } = window;
          window.scrollTo(0, scrollY > 0 ? scrollY - 1 : 1);
          window.scrollTo(0, scrollY);
        }
        align();
      }, 400); // Durée de fermeture du clavier.
    };

    align();
    viewport.addEventListener('resize', align);
    viewport.addEventListener('scroll', align);
    window.addEventListener('scroll', align, { passive: true });
    window.addEventListener('pageshow', settle);
    document.addEventListener('focusout', settle);
    document.addEventListener('visibilitychange', settle);
    return () => {
      window.clearTimeout(timer);
      viewport.removeEventListener('resize', align);
      viewport.removeEventListener('scroll', align);
      window.removeEventListener('scroll', align);
      window.removeEventListener('pageshow', settle);
      document.removeEventListener('focusout', settle);
      document.removeEventListener('visibilitychange', settle);
    };
  }, [ref]);
}
