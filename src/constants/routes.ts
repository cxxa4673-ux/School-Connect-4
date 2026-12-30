import type { AppView } from '../context/AppContext';

export type PublicRoutePath = `/${string}`;

// Payment gateway KYC bots (Razorpay/Cashfree) crawl `/privacy-policy` and
// `/refund-policy` directly and reject `?view=` query URLs during onboarding.
const PUBLIC_ROUTES_MAP = {
  '/privacy-policy': 'privacy',
  '/privacy': 'privacy',
  '/terms-of-service': 'tos',
  '/terms': 'tos',
  '/refund-policy': 'refund',
  '/refund': 'refund',
  '/contact-us': 'contact',
  '/contact': 'contact',
  '/institutes': 'institutes',
} as const satisfies Record<PublicRoutePath, AppView>;

export const PUBLIC_PATH_TO_VIEW: Readonly<Record<string, AppView>> = PUBLIC_ROUTES_MAP;

export const KNOWN_SHELL_PATHS: ReadonlySet<string> = new Set([
  '',
  '/',
  '/index.html',
  '/landing.html',
  '/jee-mindmaps.html',
]);

export function normalizePathname(pathname: string): string {
  const trimmed = (pathname || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  return trimmed.replace(/\/+$/, '').toLowerCase();
}

export const isUnknownPublicPathname = (pathname: string): boolean => {
  const normalizedPath = normalizePathname(pathname);
  return !KNOWN_SHELL_PATHS.has(normalizedPath) && !(normalizedPath in PUBLIC_PATH_TO_VIEW);
};
