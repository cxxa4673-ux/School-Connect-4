/**
 * Local/demo-mode 6-digit code store.
 *
 * Demo deployments have no mailbox and (usually) no SMS sender, yet the flows
 * built on this store are REAL gates: a session/profile change only happens
 * after the correct code is entered. Codes expire (10 min) and die after five
 * wrong attempts. The UI surfaces the issued code as a "demo inbox" chip —
 * the same convention the server uses with `devOtp` for password resets.
 *
 * Keys are namespaced by the flow that minted the code, so a signup code can
 * never be spent on a contact-link or an SMS step:
 *   `confirm:<email>`  email confirmation after sign-up
 *   `link:<kind>:<v>`  linking a missing email/phone to a profile
 *   `sms:<phone>`      demo SMS fallback when no phone provider is configured
 */

const STORE_KEY = 'sc_pending_confirmation';
const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

interface PendingCode {
  code: string;
  expiresAt: number;
  attempts: number;
}

function readStore(): Record<string, PendingCode> {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, PendingCode> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, Partial<PendingCode>>)) {
      if (value && typeof value.code === 'string' && typeof value.expiresAt === 'number') {
        out[key] = { code: value.code, expiresAt: value.expiresAt, attempts: Number(value.attempts) || 0 };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeStore(map: Record<string, PendingCode>): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(map));
  } catch {
    /* private mode: the in-memory path of the current call still works */
  }
}

/** Mint (or re-mint) a 6-digit code under `key` and return it. */
export function issueLocalCode(key: string): string {
  // WebCrypto first: this store backs real gates (confirm/link/sms), so its
  // codes get real entropy even though demo mode also displays them.
  const c = (globalThis as { crypto?: Crypto }).crypto;
  const rand =
    c && typeof c.getRandomValues === 'function'
      ? c.getRandomValues(new Uint32Array(1))[0] / 0x100000000
      : Math.random();
  const code = String(Math.floor(100000 + rand * 900000));
  const map = readStore();
  map[key] = { code, expiresAt: Date.now() + CODE_TTL_MS, attempts: 0 };
  writeStore(map);
  return code;
}

/** Validate a code: wrong, expired and exhausted attempts are all rejected. */
export function checkLocalCode(
  key: string,
  code: string
): { ok: true } | { ok: false; error: string } {
  const map = readStore();
  const pending = map[key];
  if (!pending) {
    return { ok: false, error: 'No code was requested for this. Use "Send the code again".' };
  }
  if (Date.now() > pending.expiresAt) {
    delete map[key];
    writeStore(map);
    return { ok: false, error: 'That code has expired. Use "Send the code again" for a fresh one.' };
  }
  if (pending.code !== String(code || '').trim()) {
    pending.attempts += 1;
    if (pending.attempts >= MAX_ATTEMPTS) {
      delete map[key];
      writeStore(map);
      return { ok: false, error: 'Too many incorrect attempts. Use "Send the code again" for a fresh code.' };
    }
    writeStore(map);
    return { ok: false, error: 'Incorrect code. Check the 6 digits and try again.' };
  }
  delete map[key];
  writeStore(map);
  return { ok: true };
}

/** Drop a pending code without validating it (e.g. after the flow completed). */
export function clearLocalCode(key: string): void {
  const map = readStore();
  if (key in map) {
    delete map[key];
    writeStore(map);
  }
}

/**
 * Drop EVERY pending code (account deletion). A departing account must not
 * leave a live confirmation/linking code behind that a later session on the
 * same browser could spend.
 */
export function clearAllLocalCodes(): void {
  writeStore({});
}
