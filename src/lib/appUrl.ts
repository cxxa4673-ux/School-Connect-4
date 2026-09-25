import { configuredValue, envValue } from './envValue';

/**
 * App ka public URL — ek jagah se.
 *
 * Pehle `whatsappShare.ts` me `const APP_URL = 'https://school-connect-4.vercel.app'`
 * hardcoded tha, aur wahi domain `pdfExport.ts` ke footer me bhi likha tha. Dono
 * USER ko dikhte hain: APP_URL har WhatsApp share/invite message ke end me jaata
 * hai (10 alag templates), aur footer har exported PDF me print hota hai.
 *
 * Matlab custom domain par deploy karte hi har invite link purane vercel.app
 * address par jaata — jo ya to 404 deta ya kisi aur ke project par le jaata.
 *
 * Ab URL us origin se banta hai jis par app sach me chal rahi hai. Loopback
 * (localhost / 127.0.0.1 / preview sandbox) par fallback use hota hai, kyunki
 * `http://localhost:3000` kisi dost ke WhatsApp me kisi kaam ka nahi.
 */

/**
 * Production domain fallback. `VITE_APP_URL` set ho to wahi jeetega — custom
 * domain par deploy karte waqt bas ye ek variable daalna hai.
 *
 * IMPORTANT (2026-09-12): the ACTUAL production deployment of this repository
 * lives at `school-connect-4-bvtv.vercel.app` — the Vercel project the GitHub
 * repo is connected to (team `scoll-connect-4`, project `school-connect-4-bvtv`;
 * Vercel added the `-bvtv` suffix because the bare name was already taken).
 * The old `school-connect-4.vercel.app` URL belongs to a DIFFERENT, stale
 * Vercel project with no backend — every `/api/*` 404s there, so no OTP
 * email/SMS can ever be sent from it. That is exactly why "Gmail par OTP jana
 * band" looked like a code bug when the real problem was the wrong URL.
 */
const FALLBACK_APP_URL = 'https://school-connect-4-bvtv.vercel.app';

/**
 * Build-time (`import.meta.env`) aur server-side (`process.env`) dono jagah se
 * padhta hai — repo ke existing `configuredValue`/`envValue` helpers ke saath,
 * taaki placeholder (`your_url`, `<paste>`…) values real na maani jaayein.
 */
function readEnv(name: string): string {
  let raw = '';
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    raw = configuredValue(env?.[name]);
  } catch {
    raw = '';
  }
  return (raw || envValue(name)).replace(/\/+$/, '');
}

function isLoopback(origin: string): boolean {
  return /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?/i.test(origin);
}

/** Trailing slash ke bina, share/print ke liye ready URL. */
export function getAppUrl(): string {
  const fromEnv = readEnv('VITE_APP_URL');
  if (fromEnv) return fromEnv;

  try {
    if (typeof window !== 'undefined' && window.location?.origin) {
      const origin = window.location.origin.replace(/\/+$/, '');
      // `null` origin (sandboxed iframe / file://) aur loopback par fallback.
      if (origin && origin !== 'null' && !isLoopback(origin)) return origin;
    }
  } catch {
    /* SSR ya private mode — fallback hi sahi */
  }
  return FALLBACK_APP_URL;
}

/** Bare host (PDF footer jaisi jagah `https://` ke bina chahiye hota hai). */
export function getAppHost(): string {
  return getAppUrl().replace(/^https?:\/\//, '');
}

/**
 * The known-good production address of THIS repository's deployment.
 *
 * Exposed for exactly one caller: the "is page par login server nahi hai" notice
 * (`src/components/auth/DeploymentNotice.tsx`). That notice only appears when
 * the boot probe got a 404 from the app's own config endpoint — a verdict that
 * the host serving this page has no backend at all, which is the stale-project
 * incident of 2026-09-12 ("Gmail/number par OTP band") in the wild. Telling a
 * visitor stuck on that page to "try again" would be a lie; pointing them at the
 * real deployment is the only useful thing to say.
 */
export function getProductionAppUrl(): string {
  return FALLBACK_APP_URL;
}

/** True when the page is being served from an origin other than the known-good one. */
export function isOnForeignOrigin(): boolean {
  try {
    if (typeof window === 'undefined' || !window.location?.origin) return false;
    const origin = window.location.origin.replace(/\/+$/, '');
    if (!origin || origin === 'null') return false;
    return origin !== FALLBACK_APP_URL;
  } catch {
    return false;
  }
}
