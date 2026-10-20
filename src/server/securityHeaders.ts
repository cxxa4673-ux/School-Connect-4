/**
 * Security headers that depend on WHERE the app is deployed.
 *
 * WHY THIS MODULE EXISTS
 * ----------------------
 * `helmet` was enabled with its defaults in production, which means:
 *
 *   X-Frame-Options: SAMEORIGIN
 *   Content-Security-Policy: … frame-ancestors 'self' …
 *
 * Both say "only a page on this exact origin may put me in a frame". That is
 * the right default for a school platform — but it also means a deployment
 * embedded in a *preview* surface (Vercel's own preview chrome, the Arena
 * sandbox proxy at `*.e2b.app`, a staging portal) renders as an empty
 * "refused to connect" box. That is the "preview blocked" report.
 *
 * The rules below keep the safe default and make an embed opt-in:
 *
 *   • production, nothing configured   → `'self'` + X-Frame-Options (unchanged)
 *   • production, ALLOWED_FRAME_ANCESTORS set → `'self'` + those origins, and
 *     X-Frame-Options is REMOVED (it cannot express a list, and a stale
 *     SAMEORIGIN would override the CSP in some browsers)
 *   • Vercel PREVIEW deployment         → the same, plus `https://*.vercel.app`
 *     and `https://*.e2b.app` so the preview itself can be framed
 *   • non-production (dev)              → no framing restriction at all, which
 *     is what the previous `frameguard: false` did
 *
 * Deliberately pure so `__tests__/securityHeaders.test.ts` can pin every cell
 * without booting Express.
 */

export interface FramePolicyInput {
  /** True on a built/production server (`NODE_ENV=production`, Vercel, Docker). */
  production: boolean;
  /** Raw `ALLOWED_FRAME_ANCESTORS` env value: comma-separated origins. */
  allowedFrameAncestors?: string | null;
  /** Vercel sets `production` | `preview` | `development`. */
  vercelEnv?: string | null;
  /** Hosts an embeddable preview may come from. Overridable for tests. */
  previewHosts?: string[];
}

export interface FramePolicy {
  /** CSP `frame-ancestors` sources. Empty = the directive is omitted. */
  ancestors: string[];
  /** The legacy header, or null when the CSP list has to speak alone. */
  xFrameOptions: 'SAMEORIGIN' | null;
  /** Why this policy was chosen — logged once at boot. */
  reason: 'development' | 'default' | 'configured' | 'preview';
}

/** Preview-deployment ancestors: Vercel's preview UI and the Arena sandbox proxy. */
const DEFAULT_PREVIEW_HOSTS = ['https://*.vercel.app', 'https://*.e2b.app'];

/**
 * One CSP source expression: an exact https/http origin, or a wildcard
 * subdomain. Anything else (`*`, a bare path, `;`, a quote) is dropped —
 * a half-parsed value here silently disables protection.
 */
export function normaliseFrameAncestor(raw: unknown): string {
  return normaliseOrigin(raw, HTTP_PROTOCOLS);
}

/**
 * Same rules, but websocket schemes are legal too — a self-hosted Supabase
 * answers REST on `https://…` and realtime on `wss://…`, and dropping the wss
 * entry would leave a page that loads but never receives a live update.
 */
export function normaliseConnectOrigin(raw: unknown): string {
  return normaliseOrigin(raw, CONNECT_PROTOCOLS);
}

const HTTP_PROTOCOLS = ['http:', 'https:'] as const;
const CONNECT_PROTOCOLS = ['http:', 'https:', 'ws:', 'wss:'] as const;

function normaliseOrigin(raw: unknown, protocols: readonly string[]): string {
  const value = String(raw ?? '').trim();
  if (!value || value === "'self'" || value === 'self') return "'self'";
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return '';
  if (/[;'",\s]/.test(value)) return '';
  try {
    const parsed = new URL(value);
    if (!protocols.includes(parsed.protocol)) return '';
    if (parsed.pathname !== '/' || parsed.search || parsed.hash) return '';
    // `https://*.vercel.app` parses fine; keep the wildcard host as written.
    if (!parsed.hostname || parsed.hostname === '*') return '';
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return '';
  }
}

/**
 * The websocket twin of an http(s) origin (`https://db.school.edu` →
 * `wss://db.school.edu`), so an operator who lists their REST origin gets
 * realtime with it instead of a page that loads but never updates.
 */
function websocketTwin(origin: string): string {
  if (origin.startsWith('https://')) return `wss://${origin.slice('https://'.length)}`;
  if (origin.startsWith('http://')) return `ws://${origin.slice('http://'.length)}`;
  return '';
}

/**
 * Read a comma-separated env value into validated origins.
 *
 * These lists must be read RAW. `envValue()` is strict on purpose — it treats
 * any whitespace in a value as "this was never a credential" — which is right
 * for a key and wrong for a list: the normal way to write one is
 * `https://a.example, https://b.example`, and running that through
 * `envValue()` returns '' so the setting silently did nothing and the app fell
 * back to the default policy. Validation happens per entry instead, which also
 * means one junk entry cannot discard the good ones beside it.
 */
export function readOriginListEnv(raw: string | null | undefined): string[] {
  return String(raw ?? '')
    .split(',')
    .map((entry) => normaliseFrameAncestor(entry))
    .filter((entry) => entry && entry !== "'self'");
}

/**
 * `readOriginListEnv` for connect-src values, where `wss://` is meaningful.
 *
 * Each http(s) entry also yields its websocket twin, because one host is one
 * deployment: listing `https://db.school.edu` and then having realtime
 * silently blocked (the app loads, nothing updates) is the exact failure this
 * avoids. Done here, at the env boundary, rather than inside the CSP builder —
 * the builder should render what it is given.
 */
export function readConnectOriginListEnv(raw: string | null | undefined): string[] {
  return Array.from(
    new Set(
      String(raw ?? '')
        .split(',')
        .map((entry) => normaliseConnectOrigin(entry))
        .filter((entry) => entry && entry !== "'self'")
        .flatMap((entry) => [entry, websocketTwin(entry)])
        .filter(Boolean),
    ),
  );
}

const parseList = readOriginListEnv;

/** Decide the framing policy for this deployment. */
export function resolveFramePolicy(input: FramePolicyInput): FramePolicy {
  if (!input.production) {
    return { ancestors: [], xFrameOptions: null, reason: 'development' };
  }

  const configured = parseList(input.allowedFrameAncestors);
  const isPreview = String(input.vercelEnv || '').toLowerCase() === 'preview';
  const previewHosts = (input.previewHosts || DEFAULT_PREVIEW_HOSTS)
    .map((entry) => normaliseFrameAncestor(entry))
    .filter((entry) => entry && entry !== "'self'");

  const extra = Array.from(new Set([...configured, ...(isPreview ? previewHosts : [])]));
  const ancestors = ["'self'", ...extra];

  if (extra.length) {
    return {
      ancestors,
      // X-Frame-Options cannot express a list; leaving SAMEORIGIN in place
      // would keep blocking exactly the embeds this setting exists to allow.
      xFrameOptions: null,
      reason: configured.length ? 'configured' : 'preview',
    };
  }
  return { ancestors, xFrameOptions: 'SAMEORIGIN', reason: 'default' };
}

export interface ContentSecurityPolicyInput {
  /** From `resolveFramePolicy`. */
  ancestors: string[];
  /** Extra connect-src origins (the project's Supabase URL, etc.). */
  connectOrigins?: string[];
  /**
   * Extra script-src origins. Only for SDKs the browser really loads —
   * Razorpay checkout (only when payment keys are configured) and the optional
   * analytics SDK. `'self'` stays first and everything is validated, so this
   * cannot be used to smuggle `'unsafe-inline'` or `*` into the policy.
   */
  scriptOrigins?: string[];
}

/**
 * The app's CSP.
 *
 * helmet's defaults are a sensible baseline, but two of them break a REAL
 * school deployment and look like "the site is blocked":
 *
 *   • `default-src 'self'` also governs `connect-src`. The browser talks to
 *     Supabase (REST + realtime) and to the Firebase/Google auth endpoints
 *     directly, so those requests were refused before they left the page.
 *   • `img-src 'self' data:` refused every avatar and uploaded PDF thumbnail,
 *     which is exactly why `crossOriginEmbedderPolicy` is off in server.ts.
 *
 * So the two directives are widened to the origins this app actually uses and
 * nothing else. `script-src` stays `'self'` — the page ships one bundled
 * script, and loosening it is what would make an XSS dangerous.
 */
export function buildContentSecurityPolicy(
  input: ContentSecurityPolicyInput,
): Record<string, string[] | null> {
  // Anything configured by an operator is validated the same way as a frame
  // ancestor: a real http(s) origin or a wildcard subdomain, nothing else.
  const extraScripts = (input.scriptOrigins || [])
    .map((origin) => normaliseFrameAncestor(origin))
    .filter((origin) => origin && origin !== "'self'");
  const extraConnect = Array.from(
    new Set(
      (input.connectOrigins || [])
        .map((origin) => normaliseConnectOrigin(origin))
        .filter((origin) => origin && origin !== "'self'"),
    ),
  );

  const connect = Array.from(
    new Set([
      'https://*.supabase.co',
      'wss://*.supabase.co',
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
      'https://www.googleapis.com',
      'https://firebasestorage.googleapis.com',
      ...extraConnect,
    ]),
  );

  return {
    'default-src': ["'self'"],
    'base-uri': ["'self'"],
    'font-src': ["'self'", 'https:', 'data:'],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
    'script-src': Array.from(new Set(["'self'", ...extraScripts])),
    'script-src-attr': ["'none'"],
    'style-src': ["'self'", 'https:', "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'media-src': ["'self'", 'blob:', 'https:'],
    // Documents the app itself puts in a frame: the NCERT reader (our own
    // `/api/ncert/book` proxy, plus the Internet Archive fallback), uploaded
    // PDFs (Supabase storage or a teacher-pasted https link), local blob: PDFs
    // and the Razorpay checkout. Without this line `frame-src` fell back to
    // `default-src 'self'` and every one of those rendered as an empty box —
    // the chapter reader and the mind-map viewer were blank in production.
    'frame-src': ["'self'", 'blob:', 'https:'],
    'connect-src': ["'self'", ...connect],
    // null removes helmet's default `frame-ancestors 'self'` when an embed is
    // allowed; a non-empty list replaces it.
    'frame-ancestors': input.ancestors.length ? input.ancestors : null,
    'upgrade-insecure-requests': [],
  };
}
