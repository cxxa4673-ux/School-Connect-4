/**
 * @dev-text-gated-downstream
 * ye module khud developer-only diagnostics panel ka client hai (endpoint naam zaroori hain) — ye sab DEPLOYER ke liye hai, visitor ke liye nahi.
 *
 * Contract: is file ki koi bhi dev-facing string UI tak SIRF sanitizer se
 * pahunchti hai — `displayError()` / `userFacingMessage()` / `forViewer()`
 * (src/lib/userFacingError.ts). Dev gate band hone par (normal visitor) wo
 * helper dev hissa hata kar saaf copy, ya diye gaye fallback, ko render karta
 * hai. Yahan detailed string add karna theek hai; use bina sanitizer ke render
 * karna nahi — src/lib/__tests__/devTextHidden.test.tsx pakad lega.
 */
/**
 * Browser side of the login-channel diagnostics
 * (GET /api/auth/diagnostics — see src/server/authDiagnostics.ts).
 *
 * Two things this module adds on top of a plain fetch:
 *
 * 1. The browser reports ITS OWN bundle state (`clientMode`, `clientSupabase`,
 *    `clientFirebase`). The server cannot see what was baked into the client
 *    build at deploy time, and that gap is precisely how a deployment ends up
 *    looking configured while the live site runs in local mode with no Supabase.
 *
 * 2. Tolerant parsing. An older deployment answers `/api/auth/google-check`
 *    shape only; a newer one nests that report inside `google`. Either is
 *    accepted, and a 404 (endpoint not deployed yet) resolves to `null` so the
 *    UI stays quiet instead of showing a broken panel.
 */

import { getStorageMode, isFirebaseConfigured, isSupabaseConfigured } from './config';
import { devPanelKey, isDevPanelEnabled } from './devPanel';
import type { AuthDiagnostics, ChannelCheck } from './authCheckTypes';
import type { GoogleLoginCheckReport } from './googleCheckTypes';
import { seedGoogleLoginCheckCache } from './googleLoginCheck';

const CACHE_KEY = 'sc_auth_diagnostics';
const TTL_MS = 10 * 60 * 1000;

/** What the panel renders: the Google report plus every channel verdict. */
export interface AuthPanel {
  google: GoogleLoginCheckReport | null;
  channels: ChannelCheck[];
  summary: string[];
  server?: AuthDiagnostics['server'];
  client?: AuthDiagnostics['client'];
  checkedAt?: string;
}

let memoryCache: { at: number; panel: AuthPanel } | null = null;
let inFlight: Promise<AuthPanel | null> | null = null;

/** The flags this build was compiled with. */
export function clientAuthFlags(): AuthDiagnostics['client'] {
  let storageMode = '';
  let supabase = false;
  let firebase = false;
  try {
    storageMode = getStorageMode();
    supabase = isSupabaseConfigured();
    firebase = isFirebaseConfigured();
  } catch {
    /* config unavailable — send nothing rather than a lie */
  }
  return { storageMode, supabase, firebase };
}

function queryFor(flags: AuthDiagnostics['client'], refresh: boolean): string {
  const params = new URLSearchParams();
  if (flags.storageMode) params.set('clientMode', flags.storageMode);
  if (typeof flags.supabase === 'boolean') params.set('clientSupabase', flags.supabase ? '1' : '0');
  if (typeof flags.firebase === 'boolean') params.set('clientFirebase', flags.firebase ? '1' : '0');
  if (refresh) params.set('refresh', '1');
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/** Accept either the diagnostics shape or a bare Google report. */
function toPanel(data: unknown): AuthPanel | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Partial<AuthDiagnostics> & { routes?: unknown };

  const channels = Array.isArray(obj.channels) ? (obj.channels as ChannelCheck[]) : [];
  const google =
    obj.google && typeof obj.google === 'object' && Array.isArray((obj.google as GoogleLoginCheckReport).routes)
      ? (obj.google as GoogleLoginCheckReport)
      : Array.isArray(obj.routes)
        ? (obj as unknown as GoogleLoginCheckReport) // older /api/auth/google-check payload
        : null;

  if (!channels.length && !google) return null;
  return {
    google,
    channels,
    summary: Array.isArray(obj.summary) ? obj.summary : [],
    server: obj.server,
    client: obj.client,
    checkedAt: obj.checkedAt,
  };
}

function readStored(): { at: number; panel: AuthPanel } | null {
  if (memoryCache && Date.now() - memoryCache.at < TTL_MS) return memoryCache;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; panel: AuthPanel };
    if (!parsed?.panel || !parsed.at || Date.now() - parsed.at > TTL_MS) return null;
    memoryCache = parsed;
    return parsed;
  } catch {
    return null;
  }
}

function store(panel: AuthPanel): void {
  const entry = { at: Date.now(), panel };
  memoryCache = entry;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    /* private mode — memory cache is enough */
  }
}

/** The cached panel, or null. Never performs I/O. Developer-only, like the fetch. */
export function getCachedAuthPanel(): AuthPanel | null {
  if (!isDevPanelEnabled()) return null;
  return readStored()?.panel ?? null;
}

/**
 * Fetch (or reuse) the diagnostics panel.
 *
 * Developer-only. A normal visitor never triggers this call at all: the report
 * names the deployment's email provider, sender address, OAuth client ids and
 * bundle storage mode, which is exactly what an outsider should not see on a
 * login page. `isDevPanelEnabled()` is the single gate (see src/lib/devPanel.ts).
 */
export async function fetchAuthPanel(options?: {
  refresh?: boolean;
  timeoutMs?: number;
}): Promise<AuthPanel | null> {
  if (!isDevPanelEnabled()) return null;

  const timeoutMs = options?.timeoutMs ?? 15000;
  const refresh = Boolean(options?.refresh);

  if (!refresh) {
    const cached = readStored();
    if (cached) return cached.panel;
    if (inFlight) return inFlight;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  const request = (async (): Promise<AuthPanel | null> => {
    try {
      // The dev key travels as a header (never a query param, so it does not end
      // up in proxy/server access logs). Production answers only with a key that
      // matches AUTH_DIAGNOSTICS_KEY — an anonymous visitor gets a 404 instead of
      // the deployment's provider, sender address and client ids.
      const headers: Record<string, string> = { Accept: 'application/json' };
      const key = devPanelKey();
      if (key) headers['x-dev-key'] = key;

      const res = await fetch(`/api/auth/diagnostics${queryFor(clientAuthFlags(), refresh)}`, {
        signal: controller?.signal,
        headers,
      });
      if (!res.ok) return null; // 404 on an older deployment, 429 when rate-limited
      const panel = toPanel(await res.json());
      if (panel) {
        store(panel);
        // The Google verdict inside this payload is the same one
        // signInWithGoogle() reads for its route decision — seed that cache so
        // the click handler never has to wait on the network.
        seedGoogleLoginCheckCache(panel.google);
      }
      return panel;
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
      inFlight = null;
    }
  })();

  inFlight = request;
  return request;
}

/** Drop the cached panel (after a config change, or in tests). */
export function clearAuthPanelCache(): void {
  memoryCache = null;
  inFlight = null;
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    /* ignore */
  }
}
