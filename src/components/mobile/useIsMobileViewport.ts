import { useEffect, useState } from 'react';

/** The one breakpoint that decides which product surface a visitor sees. */
const MOBILE_QUERY = '(max-width: 767px)';

/**
 * Reads the current value, tolerating environments without `matchMedia`
 * (jsdom, some test harnesses, non-browser renders). Those are never phones, so
 * they get `false` — the desktop tree — instead of throwing during render.
 */
function readIsMobile(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia(MOBILE_QUERY).matches === true;
  } catch {
    return false;
  }
}

export function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(readIsMobile);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches === true);
    setIsMobile(mq.matches === true);
    // Safari < 14 only has the deprecated listener API.
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return isMobile;
}

export default useIsMobileViewport;
