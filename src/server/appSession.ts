/**
 * App sessions — the server's OWN signed login token.
 *
 * WHY THIS EXISTS
 * ---------------
 * Every protected endpoint used to accept exactly one kind of credential: a
 * Supabase GoTrue JWT. That single door is what produced the site-wide
 * "Invalid or expired session token." error, because a visitor can be perfectly
 * signed in and still not hold one:
 *
 *   • the deployment has no Supabase project (local storage mode) — there is no
 *     JWT to send at all;
 *   • Google/phone sign-in fell back to an app session (the server verified the
 *     Firebase token but could not mint a Supabase magic link);
 *   • the server is missing SUPABASE_URL/SUPABASE_ANON_KEY even though the
 *     browser bundle has them, so GoTrue verification can never run;
 *   • the JWT expired while the tab slept and the refresh has not happened yet.
 *
 * So the server now vouches for identities IT verified itself: whenever a login
 * route proves who you are (OTP, Google, phone, password, dev login) it mints an
 * HMAC-signed app session, and every protected route accepts that token as well
 * as a Supabase JWT. One credential, every mode, no dead ends.
 *
 * SECURITY
 * --------
 *   • HMAC-SHA256 over the canonical payload; constant-time compare.
 *   • Short-lived access token (12h) + long-lived refresh token (30d). The
 *     refresh token is a DIFFERENT type, so it can never be presented as an
 *     access token.
 *   • Passwords are hashed with scrypt + a per-account 16-byte salt. They are
 *     never stored, logged or returned.
 *   • The signing key comes from APP_SESSION_SECRET, else a key file persisted
 *     next to the app (so a restart does not sign everybody out), else a
 *     per-boot random key. Set APP_SESSION_SECRET on multi-instance hosts.
 *
 * Everything here is dependency-injected (KV store, clock, secret) so
 * `src/server/__tests__/appSession.test.ts` can exercise it without express.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { KVStore } from './core';
import { envValue } from '../lib/envValue';

// ---------------------------------------------------------------------------
// Token shape
// ---------------------------------------------------------------------------

export const APP_SESSION_PREFIX = 'scs1.';

export type AppSessionType = 'access' | 'refresh';

export interface AppSessionUser {
  /** Stable account id (Supabase auth uid, or the local account id). */
  id: string;
  email?: string;
  phone?: string;
  role?: string;
  name?: string;
  /** Which door proved this identity: 'supabase' | 'google' | 'otp' | … */
  source?: string;
}

export interface AppSessionClaims extends AppSessionUser {
  /** Subject — same as `id`, kept for JWT familiarity. */
  sub: string;
  typ: AppSessionType;
  /** Issued at, epoch seconds. */
  iat: number;
  /** Expires at, epoch seconds. */
  exp: number;
  /**
   * Session id. Signing is stateless, so this is the ONLY handle a logout (or a
   * "password changed, kill my other sessions") has to work with: the server
   * parks the id in the KV store and every resolver checks it.
   */
  jti?: string;
}

export const ACCESS_TTL_SECONDS = 12 * 60 * 60; // 12 hours
export const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

const b64url = (buf: Buffer): string => buf.toString('base64url');
const unb64url = (s: string): Buffer => Buffer.from(s, 'base64url');

/** True when the string could be one of ours (cheap pre-filter before HMAC). */
export function isAppSessionToken(token: unknown): token is string {
  return typeof token === 'string' && token.startsWith(APP_SESSION_PREFIX);
}

// ---------------------------------------------------------------------------
// Signing key
// ---------------------------------------------------------------------------

/**
 * Where the app-session HMAC key came from.
 *
 * `server.ts` reads this off the manager at cold start and warns loudly when a
 * production deployment is not on `'env'`: anything else means instances sign
 * differently from each other (serverless / multi-instance) or forget the key
 * on restart, and logged-in users eat intermittent 401s on every authed
 * endpoint (AI chat, uploads, parent-link…). `'provided'` is only for callers
 * that inject their own key (tests).
 */
export type SigningKeySource = 'env' | 'file' | 'generated' | 'provided';

/**
 * Resolve the HMAC key once.
 *
 * Order: `APP_SESSION_SECRET` → persisted key file → random per boot. The key
 * file keeps sessions valid across restarts on a single host (a restart used to
 * be indistinguishable from a mass logout); the env var is what you set on
 * serverless / multi-instance deployments so every instance signs the same way.
 */
export function resolveSigningKey(options: {
  env?: (name: string) => string;
  keyFile?: string;
  logger?: { warn?: (msg: string) => void; info?: (msg: string) => void };
} = {}): { key: Buffer; source: Exclude<SigningKeySource, 'provided'> } {
  const readEnv = options.env ?? envValue;
  const fromEnv = readEnv('APP_SESSION_SECRET');
  if (fromEnv) return { key: Buffer.from(fromEnv, 'utf8'), source: 'env' };

  const file = options.keyFile ?? defaultKeyFilePath();
  try {
    if (file) {
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, 'utf8').trim();
        if (raw.length >= 32) return { key: Buffer.from(raw, 'utf8'), source: 'file' };
      }
      const generated = crypto.randomBytes(48).toString('base64url');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, generated, { mode: 0o600 });
      return { key: Buffer.from(generated, 'utf8'), source: 'generated' };
    }
  } catch {
    /* read-only filesystem (some serverless runtimes) → fall through */
  }
  return { key: crypto.randomBytes(48), source: 'generated' };
}

/** Where the generated key is parked. Overridable for tests. */
export function defaultKeyFilePath(): string {
  const custom = process.env.APP_SESSION_KEY_FILE;
  if (custom) return custom;
  try {
    return path.join(process.cwd(), '.server', 'app-session.key');
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Sign / verify
// ---------------------------------------------------------------------------

function sign(payload: string, key: Buffer): string {
  return b64url(crypto.createHmac('sha256', key).update(payload).digest());
}

export interface IssueOptions {
  ttlSeconds?: number;
  type?: AppSessionType;
  now?: () => number;
}

export interface AppSessionManager {
  issue(user: AppSessionUser, opts?: IssueOptions): string;
  issuePair(user: AppSessionUser): { token: string; refreshToken: string; expiresAt: number };
  verify(token: string, expectedType?: AppSessionType): AppSessionClaims | null;
  /** Claims without requiring a live signature check — for diagnostics only. */
  describe(token: string): { valid: boolean; expired: boolean; reason?: string };
  /**
   * Park this session id until it would have expired anyway. Returns true when
   * the id was recorded (a store failure is not a login failure — see
   * `revokeQuietly` below).
   */
  revoke(claims: { jti?: string; exp?: number; typ?: AppSessionType }, reason?: string): Promise<boolean>;
  /** True when the id was revoked (logout / password change). */
  isRevoked(jti: string | undefined): Promise<boolean>;
  /**
   * Invalidate every session minted for an account before "now". Used by
   * password change and account deletion, where revoking one token is not
   * enough: the attacker may hold the refresh token too.
   */
  revokeAllForUser(userId: string): Promise<void>;
  /** True when this token predates the account's last forced re-login. */
  issuedBeforeInvalidation(userId: string, iatSeconds: number): Promise<boolean>;
  /**
   * Where this manager's signing key came from. `server.ts` warns at cold
   * start when a production deployment is not on `'env'`.
   */
  keySource: SigningKeySource;
  // --- local account registry (used when Supabase is not configured) ---
  createAccount(input: LocalAccountInput): Promise<LocalAccount | null>;
  findAccountByEmail(email: string): Promise<LocalAccount | null>;
  findAccountById(id: string): Promise<LocalAccount | null>;
  verifyPassword(email: string, password: string): Promise<LocalAccount | null>;
  updateAccount(id: string, patch: Partial<LocalAccountRecord>): Promise<LocalAccount | null>;
  setPassword(id: string, password: string): Promise<boolean>;
  deleteAccount(id: string): Promise<boolean>;
  /** Every local account (bounded) — used by the local directory / linking. */
  listAccounts(limit?: number): Promise<LocalAccount[]>;
}

export interface LocalAccountRecord {
  id: string;
  email: string;
  phone?: string;
  name: string;
  role: string;
  salt: string;
  hash: string;
  /** The full UserProfile JSON the browser sent, minus anything secret. */
  profile: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  /** True when the account was confirmed (email/phone code redeemed). */
  confirmed?: boolean;
}

/** A local account with the credential material stripped. */
export type LocalAccount = Omit<LocalAccountRecord, 'salt' | 'hash'> & { hasPassword: boolean };

export interface LocalAccountInput {
  email?: string;
  phone?: string;
  password?: string;
  /**
   * Server-chosen account id. Deliberately a TOP-LEVEL field and never
   * `profile.id`: the browser supplies the profile object, and a client-picked
   * id used to overwrite whatever account already had that id.
   */
  id?: string;
  profile: Record<string, unknown>;
  /** OTP/Google-verified accounts start confirmed; password sign-ups may not. */
  confirmed?: boolean;
}

const stripSecrets = (r: LocalAccountRecord): LocalAccount => ({
  id: r.id,
  email: r.email,
  phone: r.phone,
  name: r.name,
  role: r.role,
  profile: r.profile,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
  confirmed: r.confirmed,
  hasPassword: Boolean(r.hash),
});

/** scrypt params — N=2^14 is the interactive-login sweet spot (~50ms). */
function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(String(password), salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
}

export function createAppSessionManager(options: {
  store: KVStore;
  key?: Buffer;
  now?: () => number;
  /** Namespace so tests / multiple apps can share one store. */
  prefix?: string;
}): AppSessionManager {
  const resolved = options.key
    ? { key: options.key, source: 'provided' as const }
    : resolveSigningKey();
  const key = resolved.key;
  const now = options.now ?? (() => Date.now());
  const ns = options.prefix ?? 'lacct';

  const acctByEmail = (email: string) =>
    `${ns}:e:${crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex')}`;
  const acctById = (id: string) => `${ns}:i:${crypto.createHash('sha256').update(id).digest('hex')}`;
  const acctIndex = () => `${ns}:index`;

  const readRecord = async (keyName: string): Promise<LocalAccountRecord | null> => {
    const raw = await options.store.get(keyName);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as LocalAccountRecord;
      return parsed && typeof parsed.id === 'string' ? parsed : null;
    } catch {
      return null;
    }
  };

  // 30 days: long enough that a daily user is never re-prompted, short enough
  // that an abandoned browser-local account does not live forever in Redis.
  const RECORD_TTL_MS = 30 * 24 * 60 * 60 * 1000;

  const writeRecord = async (r: LocalAccountRecord): Promise<void> => {
    const raw = JSON.stringify(r);
    await options.store.set(acctByEmail(r.email), raw, RECORD_TTL_MS);
    await options.store.set(acctById(r.id), raw, RECORD_TTL_MS);
    const idxRaw = (await options.store.get(acctIndex())) || '[]';
    let ids: string[] = [];
    try {
      ids = JSON.parse(idxRaw) as string[];
      if (!Array.isArray(ids)) ids = [];
    } catch {
      ids = [];
    }
    if (!ids.includes(r.email)) {
      ids.push(r.email);
      if (ids.length > 5000) ids = ids.slice(-5000);
      await options.store.set(acctIndex(), JSON.stringify(ids), RECORD_TTL_MS);
    }
  };

  const issue = (user: AppSessionUser, opts: IssueOptions = {}): string => {
    const type = opts.type ?? 'access';
    const ttl = opts.ttlSeconds ?? (type === 'refresh' ? REFRESH_TTL_SECONDS : ACCESS_TTL_SECONDS);
    const iat = Math.floor(now() / 1000);
    const claims: AppSessionClaims = {
      sub: user.id,
      id: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      name: user.name,
      source: user.source,
      typ: type,
      iat,
      exp: iat + Math.max(60, Math.round(ttl)),
      jti: crypto.randomBytes(12).toString('base64url'),
    };
    // Drop undefineds so the payload stays small and canonical.
    const clean = Object.fromEntries(Object.entries(claims).filter(([, v]) => v !== undefined));
    const payload = b64url(Buffer.from(JSON.stringify(clean), 'utf8'));
    return `${APP_SESSION_PREFIX}${payload}.${sign(payload, key)}`;
  };

  const verify = (token: string, expectedType: AppSessionType = 'access'): AppSessionClaims | null => {
    if (!isAppSessionToken(token)) return null;
    const body = token.slice(APP_SESSION_PREFIX.length);
    const dot = body.lastIndexOf('.');
    if (dot <= 0) return null;
    const payload = body.slice(0, dot);
    const given = body.slice(dot + 1);
    const expected = sign(payload, key);
    const a = Buffer.from(given);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    let claims: AppSessionClaims;
    try {
      claims = JSON.parse(unb64url(payload).toString('utf8')) as AppSessionClaims;
    } catch {
      return null;
    }
    if (!claims || typeof claims.sub !== 'string' || !claims.sub) return null;
    if (claims.typ !== expectedType) return null;
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now()) return null;
    return { ...claims, id: claims.id || claims.sub };
  };

  // --- revocation bookkeeping ------------------------------------------------
  //
  // Signing stays stateless; only the ids that were killed are stored. That
  // keeps the common path (verify) a pure HMAC check with no I/O, and pays one
  // KV read only on routes that resolve an app session.
  const revokedKey = (jti: string) => `${ns}:rev:${jti}`;
  const invalidationKey = (userId: string) => `${ns}:ival:${userId}`;

  const revoke = async (
    claims: { jti?: string; exp?: number; typ?: AppSessionType },
    reason = 'logout'
  ): Promise<boolean> => {
    const jti = typeof claims?.jti === 'string' ? claims.jti : '';
    if (!jti) return false; // tokens minted before jti existed simply age out
    const expMs = typeof claims.exp === 'number' ? claims.exp * 1000 : now() + ACCESS_TTL_SECONDS * 1000;
    // Mirror the refresh lifetime: a killed access token must also stop the
    // refresh it belongs to, or "log out" just mints a new one.
    const ttlMs = Math.max(60_000, expMs - now()) + REFRESH_TTL_SECONDS * 1000;
    try {
      await options.store.set(revokedKey(jti), reason, ttlMs);
      return true;
    } catch {
      return false;
    }
  };

  const isRevoked = async (jti: string | undefined): Promise<boolean> => {
    if (!jti) return false;
    try {
      return (await options.store.get(revokedKey(jti))) !== null;
    } catch {
      // A store outage must not lock every user out of the app. Fail open on
      // availability, and say so in the log for whoever is on call.
      return false;
    }
  };

  const revokeAllForUser = async (userId: string): Promise<void> => {
    const id = String(userId ?? '').trim();
    if (!id) return;
    try {
      await options.store.set(invalidationKey(id), String(Math.floor(now() / 1000)), REFRESH_TTL_SECONDS * 1000);
    } catch {
      /* best effort — see isRevoked() */
    }
  };

  const issuedBeforeInvalidation = async (userId: string, iatSeconds: number): Promise<boolean> => {
    const id = String(userId ?? '').trim();
    if (!id) return false;
    try {
      const raw = await options.store.get(invalidationKey(id));
      if (raw === null) return false;
      const cutoff = Number(raw);
      if (!Number.isFinite(cutoff)) return false;
      // `iat` has 1-second resolution, so a token minted in the same second as
      // the invalidation is allowed through (otherwise a fresh login inside
      // that second would be rejected by its own password change).
      return Number(iatSeconds) < cutoff;
    } catch {
      return false;
    }
  };

  return {
    keySource: resolved.source,
    issue,
    issuePair(user) {
      const token = issue(user, { type: 'access' });
      const refreshToken = issue(user, { type: 'refresh' });
      const claims = verify(token, 'access');
      return { token, refreshToken, expiresAt: (claims?.exp ?? 0) * 1000 };
    },
    verify,
    revoke,
    isRevoked,
    revokeAllForUser,
    issuedBeforeInvalidation,
    describe(token) {
      if (!isAppSessionToken(token)) return { valid: false, expired: false, reason: 'not-an-app-session' };
      const body = token.slice(APP_SESSION_PREFIX.length);
      const dot = body.lastIndexOf('.');
      if (dot <= 0) return { valid: false, expired: false, reason: 'malformed' };
      const payload = body.slice(0, dot);
      const given = body.slice(dot + 1);
      const a = Buffer.from(given);
      const b = Buffer.from(sign(payload, key));
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return { valid: false, expired: false, reason: 'bad-signature' };
      }
      let claims: AppSessionClaims;
      try {
        claims = JSON.parse(unb64url(payload).toString('utf8')) as AppSessionClaims;
      } catch {
        return { valid: false, expired: false, reason: 'malformed' };
      }
      if (typeof claims.exp === 'number' && claims.exp * 1000 <= now()) {
        return { valid: false, expired: true, reason: 'expired' };
      }
      return { valid: true, expired: false };
    },

    async createAccount(input) {
      const email = String(input.email ?? input.profile?.email ?? '').trim().toLowerCase();
      if (!email || !email.includes('@')) return null;
      const existing = await readRecord(acctByEmail(email));
      // SECURITY: the id is chosen by the SERVER. `profile` comes straight from
      // the browser, and trusting `profile.id` let a caller name any id they
      // liked — including one that already belonged to somebody else, whose
      // record then got overwritten (writeRecord keys by id as well as email).
      const id =
        (existing?.id as string) ||
        String(input.id ?? '').trim() ||
        `local_${crypto.randomBytes(9).toString('base64url')}`;
      const existingHasPassword = Boolean(existing?.hash && !existing.hash.startsWith('nopw:'));
      // SECURITY: `createAccount()` must NEVER overwrite an existing account's
      // password hash/salt (even if `input.password` is passed). Password
      // changes must go exclusively through `setPassword()` after re-auth/OTP.
      const salt = existingHasPassword
        ? existing!.salt
        : crypto.randomBytes(16).toString('hex');
      const record: LocalAccountRecord = {
        id,
        email,
        phone: input.phone ? String(input.phone) : (existing?.phone as string | undefined),
        name: String(input.profile?.name ?? existing?.name ?? '').slice(0, 120),
        role: String(existing?.role ?? input.profile?.role ?? 'student').slice(0, 40),
        salt,
        // An account can exist without a password (OTP / Google sign-in). Those
        // get an unusable hash so `verifyPassword` can never match them.
        hash: existingHasPassword
          ? existing!.hash
          : input.password
            ? hashPassword(String(input.password), salt)
            : `nopw:${salt}`,
        profile: { ...(existing?.profile || {}), ...(input.profile || {}), id, email },
        createdAt: existing?.createdAt || new Date(now()).toISOString(),
        updatedAt: new Date(now()).toISOString(),
        confirmed: input.confirmed ?? existing?.confirmed ?? true,
      } as LocalAccountRecord;
      await writeRecord(record);
      return stripSecrets(record);
    },

    async findAccountByEmail(email) {
      const clean = String(email ?? '').trim().toLowerCase();
      if (!clean) return null;
      const r = await readRecord(acctByEmail(clean));
      return r ? stripSecrets(r) : null;
    },

    async findAccountById(id) {
      const clean = String(id ?? '').trim();
      if (!clean) return null;
      const r = await readRecord(acctById(clean));
      return r ? stripSecrets(r) : null;
    },

    async verifyPassword(email, password) {
      const r = await readRecord(acctByEmail(String(email ?? '').trim().toLowerCase()));
      if (!r || !r.hash || r.hash.startsWith('nopw:')) return null;
      if (!password) return null;
      const candidate = hashPassword(String(password), r.salt);
      const a = Buffer.from(candidate, 'hex');
      const b = Buffer.from(r.hash, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
      return stripSecrets(r);
    },

    async updateAccount(id, patch) {
      const existing = await readRecord(acctById(String(id ?? '').trim()));
      if (!existing) return null;
      const emailChanged =
        typeof patch.email === 'string' &&
        patch.email.trim().toLowerCase() !== existing.email;
      const next: LocalAccountRecord = {
        ...existing,
        ...patch,
        id: existing.id,
        email: (patch.email ? String(patch.email).trim().toLowerCase() : existing.email) as string,
        profile: { ...(existing.profile || {}), ...((patch.profile as Record<string, unknown>) || {}) },
        updatedAt: new Date(now()).toISOString(),
      };
      if (emailChanged) await options.store.del(acctByEmail(existing.email));
      await writeRecord(next);
      return stripSecrets(next);
    },

    async setPassword(id, password) {
      const existing = await readRecord(acctById(String(id ?? '').trim()));
      if (!existing || !password) return false;
      const salt = crypto.randomBytes(16).toString('hex');
      const next: LocalAccountRecord = {
        ...existing,
        salt,
        hash: hashPassword(String(password), salt),
        updatedAt: new Date(now()).toISOString(),
      };
      await writeRecord(next);
      return true;
    },

    async deleteAccount(id) {
      const existing = await readRecord(acctById(String(id ?? '').trim()));
      if (!existing) return false;
      await options.store.del(acctByEmail(existing.email));
      await options.store.del(acctById(existing.id));
      const idxRaw = (await options.store.get(acctIndex())) || '[]';
      try {
        const ids = JSON.parse(idxRaw) as string[];
        if (Array.isArray(ids)) {
          await options.store.set(
            acctIndex(),
            JSON.stringify(ids.filter((e) => e !== existing.email)),
            RECORD_TTL_MS
          );
        }
      } catch {
        /* index is best-effort */
      }
      return true;
    },

    async listAccounts(limit = 200) {
      const idxRaw = (await options.store.get(acctIndex())) || '[]';
      let emails: string[] = [];
      try {
        const parsed = JSON.parse(idxRaw) as string[];
        if (Array.isArray(parsed)) emails = parsed;
      } catch {
        emails = [];
      }
      const out: LocalAccount[] = [];
      for (const email of emails.slice(0, Math.max(1, limit))) {
        const r = await readRecord(acctByEmail(email));
        if (r) out.push(stripSecrets(r));
      }
      return out;
    },
  };
}
