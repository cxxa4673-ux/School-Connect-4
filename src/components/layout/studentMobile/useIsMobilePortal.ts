import React from 'react';

/**
 * Phone viewport, read in JS.
 *
 * WHY THIS EXISTS
 * ---------------
 * Tailwind can show or hide two branches with `md:` classes, but a screen that
 * renders *both* a desktop dashboard and a mobile portal still runs both sets of
 * hooks and data work. `useIsMobilePortal()` lets a page skip the mobile portal's
 * derived state entirely on a desktop, and lets the portal frame choose which
 * chrome to render (stock TopBar vs. the design's top bar).
 *
 * Breakpoint: 768px, the same one the design handoff names and the same one
 * Tailwind's `md:` uses — so the JS branch and the CSS branch can never
 * disagree at 767/768.
 *
 * Test behaviour: jsdom does not implement `matchMedia`, so the hook reports
 * `false` there. That is deliberate: the existing suites exercise the desktop
 * markup (as they did before the mobile designs landed), and the mobile markup
 * keeps its own explicit tests.
 */
export const MOBILE_PORTAL_QUERY = '(max-width: 767px)';

export function useIsMobilePortal(): boolean {
  const [isMobile, setIsMobile] = React.useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia(MOBILE_PORTAL_QUERY).matches;
  });

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(MOBILE_PORTAL_QUERY);
    const sync = () => setIsMobile(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  return isMobile;
}
