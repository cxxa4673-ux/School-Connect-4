/**
 * Ek hi darwaza — "ye screen developer ke liye hai ya user ke liye?"
 *
 * Is app me kai jagah aise panels/notes the jo deployment theek karne wale insaan
 * ke liye likhe gaye the (Google redirect-URI checklist, `/api/auth/diagnostics`
 * ka verdict, `VITE_FIREBASE_*` env-var instructions, "Demo inbox" chips). Wo sab
 * login page par har visitor ko dikh rahe the — jaise product ka hissa hon.
 *
 * Rule ab simple hai:
 *
 *   • Normal visitor  → sirf product copy. Koi endpoint naam, env var, provider
 *                       ka internal, console ka step-by-step, ya "demo" shabd nahi.
 *   • Developer        → wahi poora diagnostic panel, bilkul pehle jaisa.
 *
 * Developer kaun hai?
 *   1. Local dev build (`import.meta.env.DEV`) — `npm run dev` par sab khula.
 *   2. `?dev=1` (ya `?diagnostics=1` / `?debug=1`) — flag us tab ke liye yaad
 *      ho jata hai, `?dev=0` se band. Production me panel kholne ka tareeka yahi
 *      hai, aur ye kisi normal link me kabhi nahi hota.
 *   3. `?devkey=…` — server-side diagnostics (`/api/auth/diagnostics`) production
 *      me sirf isi key par jawab deta hai (`AUTH_DIAGNOSTICS_KEY` env se match).
 *      Key bundle me nahi hoti, isliye koi visitor use guess nahi kar sakta.
 *
 * Ye module jaan-boojh kar chhota aur side-effect-free hai (sivaay URL sync ke),
 * taaki ise kisi bhi component me bina circular-import ke use kiya ja sake.
 */

/** Per-tab flag: `?dev=1` se on, `?dev=0` se off. */
const PANEL_FLAG = 'sc_dev_panel';
/** Per-tab server key: `?devkey=…` se set. Kabhi bundle me nahi hoti. */
const DEV_KEY = 'sc_dev_key';

/** URL ke wo params jo panel kholte hain. */
const PANEL_PARAMS = ['dev', 'diagnostics', 'debug'] as const;

let panelCache: boolean | null = null;

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    /* private mode — in-memory flag hi kaafi hai */
  }
}

/**
 * Kya ye ek dev build hai?
 *
 * Production build me vite `import.meta.env.DEV` ko `false` par fold kar deta
 * hai, isliye wahan ye hamesha false hai.
 *
 * `globalThis.__SC_DEV_PANEL_FORCE__` sirf ek TEST seam hai: vitest me
 * `import.meta.env.DEV` hamesha true rehta hai (`vi.stubEnv` use badal nahi
 * pata), isliye "production jaisa" behaviour assert karne ke liye test ise
 * `false` set karta hai. App code me ise koi set nahi karta — browser me ye
 * undefined hi rahega, aur undefined ka matlab hai "jo build ka sach hai wahi".
 */
function isDevBuild(): boolean {
  const forced = (globalThis as { __SC_DEV_PANEL_FORCE__?: boolean }).__SC_DEV_PANEL_FORCE__;
  if (typeof forced === 'boolean') return forced;
  try {
    const env = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
    return Boolean(env?.DEV);
  } catch {
    return false;
  }
}

/**
 * URL se flag/key padh kar sessionStorage me utaar lo. App boot par ek baar
 * (`src/main.tsx`) aur har `isDevPanelEnabled()` call par lazily — taaki ek hi
 * tab me `?dev=1` kholne ke baad doosre page par bhi panel chalta rahe.
 */
export function syncDevPanelFromUrl(): void {
  if (typeof window === 'undefined') return;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(window.location.search);
  } catch {
    return;
  }

  for (const name of PANEL_PARAMS) {
    const raw = params.get(name);
    if (raw === null) continue;
    const on = raw === '1' || raw === 'true' || raw === 'yes' || raw === '';
    writeSession(PANEL_FLAG, on ? '1' : null);
    panelCache = on;
  }

  const key = params.get('devkey');
  if (key) writeSession(DEV_KEY, key);
}

/**
 * Diagnostic/dev panels dikhane hain ya nahi.
 *
 * Normal visitor ke liye hamesha `false` — production build me koi URL flag nahi,
 * koi session flag nahi, aur `import.meta.env.DEV` bhi false.
 */
export function isDevPanelEnabled(): boolean {
  if (panelCache !== null) return panelCache;
  if (typeof window === 'undefined') return isDevBuild();
  syncDevPanelFromUrl();
  if (panelCache !== null) return panelCache;
  panelCache = readSession(PANEL_FLAG) === '1' || isDevBuild();
  return panelCache;
}

/**
 * Server-side diagnostics ke liye dev key (production me zaroori).
 * Khali string matlab "koi key nahi" — server tab non-prod hi allow karega.
 */
export function devPanelKey(): string {
  if (typeof window === 'undefined') return '';
  return readSession(DEV_KEY) ?? '';
}

/** Panel explicitly kholo (kisi hidden dev button se, ya test se). */
export function enableDevPanel(): void {
  writeSession(PANEL_FLAG, '1');
  panelCache = true;
}

/** Panel band karo. */
export function disableDevPanel(): void {
  writeSession(PANEL_FLAG, null);
  panelCache = false;
}

/** Test-only: cached decision bhool jao (storage/URL badalne ke baad). */
export function resetDevPanelCache(): void {
  panelCache = null;
}
