import React from 'react';

/**
 * True while the viewport is below the 768px mobile breakpoint.
 *
 * This mirrors the gate `AdminConsoleView` has used since the mobile shell
 * work: the mobile-only chrome is mounted/unmounted from the DOM based on
 * `window.innerWidth` and kept in sync on `resize`, so layout code and tests
 * that simulate a phone (390x844) with `innerWidth` + a `resize` event see
 * exactly one shell. Desktop-first default: when there is no window (SSR) or
 * no measurable width, nothing mobile is mounted.
 */
export function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = React.useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth > 0 && window.innerWidth < 768;
  });

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => setIsMobile(window.innerWidth > 0 && window.innerWidth < 768);
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  return isMobile;
}
