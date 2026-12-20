import type { AppView } from '../context/AppContext';

/**
 * Event names broadcast by the removed mobile bottom bar.
 *
 * Shared screens keep their listeners for backwards compatibility, but nothing
 * dispatches these any more: NewMobileShell owns every viewport below 768px.
 */
export const MOBILE_HOME_RESET_EVENT = 'sc:mobile-home-reset';
export const MOBILE_NAV_SELECT_EVENT = 'sc:mobile-nav-select';

export interface MobileNavSelectDetail {
  role: string;
  view: AppView | null;
  kind: 'tab' | 'ai';
  isHome: boolean;
}
