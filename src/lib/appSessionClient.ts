/**
 * The server's app session, from the browser's side.
 *
 * `src/services/serverAuth.ts` used to hand out exactly one kind of credential:
 * a Supabase access token. A visitor who was signed in through any other door —
 * a backend-less (local) deployment, a Google/phone login that fell back to an
 * app session, or a JWT that expired while the tab slept — had nothing to send,
 * and every protected endpoint answered 401. That is the "Invalid or expired
 * session token." the site kept showing to people who were clearly logged in.
 *
 * So the server now signs its own session (see `src/server/appSession.ts`) for
 * every identity IT verified, and this module keeps that session alive in the
 * browser:
 *
 *   • `mintServerSession()`  — sign-up / sign-in / adopt / refresh, one call.
 *   • `ensureServerToken()`  — a valid access token, re-minting from the refresh
 *                              token when it is close to expiry.
 *   • `getServerTokenSync()` — the stored token without any network, for callers
 *                              that must not await (headers built synchronously).
 *
 * Nothing here is a security boundary on its own: in a backend-less deployment
 * the accounts live in this browser anyway. It exists so a signed-in user is
 * signed in *everywhere*, including the API.
 */

const KEY = 'sc_server_session';

/** Re-mint this long before expiry so a request never races the deadline. */
const REFRESH_SKEW_MS = 5 * 60 * 1000;

export interface StoredServerSession {
  /** The bearer token to send as `Authorization: Bearer …`. */
  token: string;
  /** Long-lived token used to mint a new `token` without asking for a password. */
  refreshToken?: string;
  /** Epoch ms when `token` stops being valid. */
  expiresAt?: number;
  userId?: string;
  email?: string;
  role?: string;
  /** Which login produced it — for diagnostics only. */
  source?: string;
  savedAt?: number;
}

const readFrom = (store: Storage | null): string | null => {
  try {
    return store?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
};

/** The stored server session (sessionStorage first, then localStorage). */
export function readStoredServerSession(): StoredServerSession | null {
  if (typeof window === 'undefined') return null;
  const raw = readFrom(window.sessionStorage) ?? readFrom(window.localStorage);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredServerSession;
    return parsed && typeof parsed.token === 'string' && parsed.token ? parsed : null;
  } catch {
    return null;
  }
}

/** Persist the server session. `remember: false` keeps it to this tab only. */
export function writeStoredServerSession(s: StoredServerSession, opts: { remember?: boolean } = {}): void {
  if (typeof window === 'undefined') return;
  const raw = JSON.stringify({ ...s, savedAt: Date.now() });
  const remember = opts.remember !== false;
  try {
    if (remember) {
      window.localStorage.setItem(KEY, raw);
      window.sessionStorage.removeItem(KEY);
    } else {
      window.sessionStorage.setItem(KEY, raw);
      window.localStorage.removeItem(KEY);
    }
  } catch {
    /* private mode / quota — the caller still gets the token in memory */
  }
  memorySession = { ...s, savedAt: Date.now() };
}

export function clearStoredServerSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(KEY);
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  memorySession = null;
}

/**
 * Tell the server this session is over.
 *
 * Signing out used to be a purely local act — the token was forgotten by this
 * browser and stayed valid everywere else for its full 12 hours (and its 30-day
 * refresh token could mint a new one after that). This revokes both server-side.
 *
 * Fire-and-forget by design: the user is signing out, so a network failure must
 * not hold the UI hostage. The local session is cleared either way, and the
 * server-side copy ages out on its own even if this call never lands.
 */
export async function revokeStoredServerSession(): Promise<void> {
  const s = current();
  if (!s?.token) return;
  try {
    await fetch('/api/auth/local/signout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.token}` },
      body: JSON.stringify(s.refreshToken ? { refreshToken: s.refreshToken } : {}),
      keepalive: true,
    });
  } catch {
    /* offline / blocked — the token simply expires as it always did */
  }
}

/** In-memory copy so a storage-blocked browser still authenticates this tab. */
let memorySession: StoredServerSession | null = null;

function current(): StoredServerSession | null {
  return readStoredServerSession() ?? memorySession;
}

/** True when the stored access token is still usable (with a safety skew). */
export function serverTokenIsValid(s: StoredServerSession | null, now = Date.now()): boolean {
  if (!s?.token) return false;
  if (typeof s.expiresAt === 'number' && s.expiresAt > 0) return s.expiresAt - REFRESH_SKEW_MS > now;
  // No expiry recorded (older write): treat it as fresh for 12h from save time.
  const saved = typeof s.savedAt === 'number' ? s.savedAt : 0;
  return saved ? saved + 12 * 60 * 60 * 1000 > now : true;
}

/** The stored token if it is still valid — no network, no refresh. */
export function getServerTokenSync(): string | null {
  const s = current();
  return serverTokenIsValid(s) ? s!.token : null;
}

export interface MintInput {
  /** Create a backend-less account with a password. */
  signup?: { email: string; password: string; profile?: Record<string, unknown> };
  /** Sign in to a backend-less account. */
  signin?: { email: string; password: string };
  /** Exchange a refresh token for a new access token. */
  refreshToken?: string;
  /** Adopt the profile this device is already signed in as (backend-less only). */
  profile?: Record<string, unknown>;
  remember?: boolean;
}

export interface MintResult {
  ok: boolean;
  token?: string;
  code?: string;
  error?: string;
  /** The profile the server has on file (when it returned one). */
  profile?: Record<string, unknown>;
}

async function postJson(path: string, body: Record<string, unknown>): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller?.signal,
    });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: res.status, data };
  } catch (err) {
    return { status: 0, data: { code: 'NETWORK_ERROR', error: String((err as Error)?.message || err || 'network') } };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function absorb(data: Record<string, unknown> | null, remember: boolean): MintResult {
  const token = typeof data?.appToken === 'string' ? data.appToken : '';
  if (!token) {
    return {
      ok: false,
      code: typeof data?.code === 'string' ? data.code : 'NO_TOKEN',
      error: typeof data?.error === 'string' ? data.error : undefined,
    };
  }
  const profile = (data?.user && typeof data.user === 'object' ? data.user : undefined) as
    | Record<string, unknown>
    | undefined;
  writeStoredServerSession(
    {
      token,
      refreshToken: typeof data?.appRefreshToken === 'string' ? data.appRefreshToken : undefined,
      expiresAt: typeof data?.appTokenExpiresAt === 'number' ? data.appTokenExpiresAt : undefined,
      userId: profile?.id ? String(profile.id) : undefined,
      email: profile?.email ? String(profile.email) : undefined,
      role: profile?.role ? String(profile.role) : undefined,
      source: typeof data?.source === 'string' ? data.source : undefined,
    },
    { remember }
  );
  return { ok: true, token, profile };
}

/**
 * Absorb the session a LOGIN route already returned.
 *
 * `/api/auth/google-session`, `/api/auth/phone-session`,
 * `/api/auth/verify-login-otp` and `/api/dev-login` all verify an identity
 * themselves and now hand back `appToken` / `appRefreshToken` alongside their
 * Supabase magic-link token. Storing it here is what keeps a Google or phone
 * user — whose Supabase exchange may have failed — authenticated to the API
 * instead of leaving every protected button at "Invalid or expired session
 * token." Returns true when a token was found and stored.
 */
export function absorbServerAuthPayload(
  payload: unknown,
  opts: { remember?: boolean; profile?: Record<string, unknown> | null } = {}
): boolean {
  const data = (payload && typeof payload === 'object' ? payload : null) as Record<string, unknown> | null;
  if (!data) return false;
  const token = typeof data.appToken === 'string' ? data.appToken : '';
  if (!token) return false;
  const profile = (data.user && typeof data.user === 'object' ? data.user : opts.profile ?? null) as
    | Record<string, unknown>
    | null;
  writeStoredServerSession(
    {
      token,
      refreshToken: typeof data.appRefreshToken === 'string' ? data.appRefreshToken : undefined,
      expiresAt: typeof data.appTokenExpiresAt === 'number' ? data.appTokenExpiresAt : undefined,
      userId: profile?.id ? String(profile.id) : undefined,
      email: profile?.email ? String(profile.email) : undefined,
      role: profile?.role ? String(profile.role) : undefined,
      source: typeof data.provider === 'string' ? data.provider : 'login',
    },
    { remember: opts.remember }
  );
  return true;
}

/**
 * Ask the server for a session. Tries the most specific route first and falls
 * back to device adoption, so one call works for every login flavour.
 *
 * Never throws: a backend that is unreachable leaves the app exactly as usable
 * as it was (local data still works), and the caller decides what to say.
 */
export async function mintServerSession(input: MintInput): Promise<MintResult> {
  const remember = input.remember !== false;

  if (input.refreshToken) {
    const { data } = await postJson('/api/auth/local/session', { refreshToken: input.refreshToken });
    const out = absorb(data, remember);
    if (out.ok) return out;
    // A dead refresh token is not recoverable here — the caller signs in again.
    return out;
  }

  if (input.signup) {
    const { status, data } = await postJson('/api/auth/local/signup', {
      email: input.signup.email,
      password: input.signup.password,
      profile: input.signup.profile ?? { email: input.signup.email },
    });
    const out = absorb(data, remember);
    if (out.ok) return out;
    // 409 = the account already exists → sign in instead of failing the user.
    if (status === 409) {
      const retry = await postJson('/api/auth/local/signin', {
        email: input.signup.email,
        password: input.signup.password,
      });
      const out2 = absorb(retry.data, remember);
      if (out2.ok) return out2;
      return out2.code ? out2 : out;
    }
    if (out.code === 'SUPERSEDED_BY_SUPABASE') return out; // Supabase owns this login
    // Fall through to adoption so the session is never left dead.
  } else if (input.signin) {
    const { data } = await postJson('/api/auth/local/signin', input.signin);
    const out = absorb(data, remember);
    if (out.ok) return out;
    if (out.code === 'SUPERSEDED_BY_SUPABASE') return out;
  }

  if (input.profile) {
    const { data } = await postJson('/api/auth/local/session', { profile: input.profile });
    const out = absorb(data, remember);
    if (out.ok) return out;
    if (out.code !== 'SUPERSEDED_BY_SUPABASE') return out;
  }

  return { ok: false, code: 'NO_PROFILE', error: 'Nothing to open a server session from.' };
}

/**
 * A valid access token, refreshing from the stored refresh token when the
 * current one is missing or about to expire. Returns null when there is no
 * server session at all (the caller then sends no Authorization header).
 */
export async function ensureServerToken(opts: { remember?: boolean } = {}): Promise<string | null> {
  const s = current();
  if (!s) return null;
  if (serverTokenIsValid(s)) return s.token;
  if (!s.refreshToken) return null;
  const out = await mintServerSession({ refreshToken: s.refreshToken, remember: opts.remember });
  return out.ok && out.token ? out.token : null;
}

/**
 * Drop-in recovery after a 401: force a refresh (or re-adopt the profile the
 * app is already showing) and return a new token if one could be minted.
 */
export async function recoverServerToken(
  profile?: Record<string, unknown> | null,
  opts: { remember?: boolean } = {}
): Promise<string | null> {
  const s = current();
  if (s?.refreshToken) {
    const out = await mintServerSession({ refreshToken: s.refreshToken, remember: opts.remember });
    if (out.ok && out.token) return out.token;
  }
  // No usable refresh token (a server restart with a fresh key, or a session
  // stored before refresh tokens existed). Fall back to the identity we already
  // hold — the caller's profile when it has one, else the stored session's own
  // user id / email. The server only honours this on a backend-less deployment.
  const adoptFrom =
    profile && (profile.id || profile.email)
      ? profile
      : s && (s.userId || s.email)
        ? { id: s.userId, email: s.email, role: s.role }
        : null;
  if (adoptFrom) {
    const out = await mintServerSession({ profile: adoptFrom, remember: opts.remember });
    if (out.ok && out.token) return out.token;
  }
  return null;
}
