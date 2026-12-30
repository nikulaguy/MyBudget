import { useLayoutEffect, type RefObject } from 'react';

/** Cale un élément sur la zone visible de l'écran, au-dessus du clavier. */
export function useVisualViewportFrame(ref: RefObject<HTMLElement | null>, isActive: boolean) {
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !isActive) return;

    const fit = () => {
      const element = ref.current;
      if (!element) return;
      // Page zoomée : l'utilisateur se déplace dans l'écran, le cadre ne le suit pas.
      const isZoomed = Math.abs(viewport.scale - 1) > 0.01;
      element.style.top = `${isZoomed ? 0 : viewport.offsetTop}px`;
      element.style.height = `${viewport.height * viewport.scale}px`;
    };

    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  }, [ref, isActive]);
}
