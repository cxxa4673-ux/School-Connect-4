/**
 * @vitest-environment jsdom
 */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';

/**
 * "User ko dev text na dikhe" — iska permanent guard.
 *
 * Report tha: login page par `/api/auth/diagnostics` ka poora verdict render ho
 * raha tha — provider ke naam, Brevo sender address, OAuth client id, Supabase
 * callback URL, Firebase authorized domains, "Raw verdict", "Re-check". Wo sab
 * deployer ke liye likha gaya tha, visitor ke liye nahi.
 *
 * Ye test do tarah se rokta hai ki wo wapas na aaye:
 *
 *  A) STATIC SWEEP — `src/components/**` ke har rendered string literal ko
 *     dekhta hai. Jisme deployment ka internal ho (env var ka naam, `/api/…`,
 *     provider console ka URL, `.env`, `npm run`, `redirect_uri_mismatch`,
 *     "Authorized redirect URIs", vendor ka naam, "demo mode/inbox/purchase",
 *     "this deployment", reCAPTCHA, localhost) — wo string YA to dev gate ke
 *     andar honi chahiye, YA allowlist me reason ke saath.
 *
 *  B) RUNTIME — poora login page dev gate BAND karke render karta hai (production
 *     jaisa: `import.meta.env.DEV` false, koi `?dev` flag nahi) aur assert karta
 *     hai ki screen par ek bhi dev marker nahi, aur `/api/auth/diagnostics` call
 *     hi nahi hua.
 *
 * Gate kaise khulta hai: src/lib/devPanel.ts — local dev build, ya `?dev=1`.
 */

/* ========================================================================= */
/*  A) static sweep                                                          */
/* ========================================================================= */

const ROOT = path.resolve(__dirname, '../../..');
const COMPONENTS = path.join(ROOT, 'src/components');
/**
 * Doosri layer: services / context / lib. Yahan dev-facing strings legitimately
 * banti hain (authService ka redirect-URI guide, phoneAuthService ka console
 * walkthrough) — lekin tab hi theek hain jab render site sanitizer se guzarti ho
 * (`displayError` / `userFacingMessage` / `forViewer`) ya string sirf console me
 * jaati ho. Neeche wale file-markers wahi contract declare karte hain.
 */
const SOURCES = [
  'src/services',
  'src/context',
  'src/lib',
  'src/utils',
  'src/data',
  'src/server',
  'src', // root-level files: App.tsx, main.tsx, firebaseClient.ts, supabaseClient.ts…
].map((d) => path.join(ROOT, d));

/**
 * `@dev-text-gated-downstream` — is file ki dev copy UI tak sirf sanitizer se
 * pahunchti hai. Marker lagane wale ko reason likhna padta hai; bina reason ke
 * marker test fail karta hai.
 */
const DOWNSTREAM_MARKER = /@dev-text-gated-downstream\s*\n([^]*?)\*\//;

/**
 * Pinned list — ye wo files hain jo `@dev-text-gated-downstream` declare karti
 * hain. List jaan-boojh kar pin ki gayi hai: nayi file add karni ho to consciously
 * karni padegi, chup-chaap nahi.
 */
const DOWNSTREAM_FILES: string[] = [
  'src/firebaseClient.ts',
  'src/lib/authDiagnostics.ts',
  'src/lib/googleLoginCheck.ts',
  'src/lib/oauthErrors.ts',
  'src/lib/phoneOtpChannel.ts',
  'src/server/authCore.ts',
  'src/server/firebaseAuth.ts',
  'src/server/firebaseStorage.ts',
  'src/server/smsSender.ts',
  'src/services/authService.ts',
  'src/services/freeaiStudyService.ts',
  'src/services/phoneAuthService.ts',
];

/**
 * Poore-ke-poore developer-only files: ya to component gate band hone par `null`
 * return karta hai, ya module sirf ek aise diagnostic endpoint ka payload
 * banata hai jo production me `devDiagnosticsGate` ke peeche 404 deta hai.
 */
const PANEL_ONLY_FILES: string[] = [
  'src/components/auth/GoogleLoginDoctor.tsx',
  'src/server/authDiagnostics.ts',
  'src/server/chatDeliveryHealth.ts',
  'src/server/googleLoginCheck.ts',
];

/**
 * Gate aur sanitizer khud — inke andar dev markers ka hona zaroori hai
 * (userFacingError.ts ka poora kaam hi unhe pehchaanna hai), isliye ye sweep
 * se bahar hain.
 */
const SWEEP_EXEMPT_PATHS = new Set([
  'src/lib/userFacingError.ts',
  'src/lib/devPanel.ts',
]);

/**
 * Sirf ASLI env-var naam — ek generic `FOO_BAR` pattern `TOTAL_STEPS`,
 * `LEVEL_BG` jaise local constants ko bhi pakad leta tha (false positive).
 */
const ENV_VAR =
  /\b(?:VITE|SUPABASE|FIREBASE|EMAIL|TWILIO|BREVO|RESEND|SENDGRID|REDIS|GEMINI|FREEAI|NVIDIA|SMTP|NODE|GOOGLE|SMS|DEV|AUTH|PAYMENTS|SENTRY|ANALYTICS|CODECOV|ENABLE|OPENAI|ANTHROPIC|AZURE|AWS)_[A-Z0-9_]+\b/;

const MARKERS: Array<[string, RegExp]> = [
  ['env-var-name', ENV_VAR],
  ['dot-env-file', /\.env\b/],
  ['npm-command', /\bnpm (run|install|i)\b/],
  ['api-endpoint', /\/api\/[a-z0-9\-_/]+/i],
  [
    'provider-console-url',
    /(console\.cloud\.google\.com|supabase\.com\/dashboard|console\.firebase\.google\.com|dashboard\.brevo\.com|app\.resend\.com|console\.twilio\.com|firebase\.google\.com)/i,
  ],
  [
    'oauth-internals',
    /(redirect_uri_mismatch|redirect URI|Authorized redirect|Authorized JavaScript origins|Authorized domains|OAuth client|client secret|anon key|service[ _-]role key|callback URL|whitelisted)/i,
  ],
  // "Resend" jaan-boojh kar nahi: "Resend code" normal English hai, vendor nahi.
  // FIX(M12): the AI vendors were missing, which is exactly why the ungated
  // "Powered by free.ai (qwen7b)" footer in AIStudyTools.tsx shipped — this
  // sweep looked straight at it and found nothing.
  // Case-SENSITIVE on purpose: the brands are written capitalised in user-facing
  // copy, while `supabase`, `cfg.nvidia.key` and "nvidia returned an empty
  // completion" are ordinary code identifiers / server diagnostics. An /i flag
  // here flags type annotations and server error text, which is not rendered copy.
  ['vendor-name', /\b(Supabase|Firebase|Brevo|SendGrid|Twilio|Vercel|MessageBird|PostgREST|reCAPTCHA|free\.ai|qwen7b|Qwen|NVIDIA|Gemini)\b/],
  // Owner/deployer talk about where secrets live. Never user-facing.
  [
    'secret-handling-talk',
    /(key server par|surakshit hai|browser me kabhi nahi jati|\.env me set karke|server restart karna|API key)/i,
  ],
  [
    'deployment-talk',
    /\b(this deployment|is deployment|this build|is build|redeploy|deployment purani|env var|environment variable|localhost|127\.0\.0\.1)\b/i,
  ],
  [
    'demo-talk',
    /\b(demo mode|demo inbox|demo account|demo purchase|demo batch|demo data|demo directory|demo dashboards|Demo SMS|outside this demo)\b/i,
  ],
  [
    'diagnostic-plumbing',
    /\b(raw verdict|login diagnosis|re-check dabao|verdict nahi mil|storage mode|LOCAL mode|Supabase mode|demo inbox)\b/i,
  ],
];

/**
 * Dev text NAHI hain — har entry par reason zaroori hai, warna ye list dheere-
 * dheere wahi ban jaati hai jise rokna tha.
 */
const ALLOWLIST: Array<{ match: RegExp; why: string }> = [
  {
    match: /^Demo data is saved on this device only; it does not sync to your personal cloud account\.$/,
    why: 'Shown only for the explicitly selected demo persona, accurately describes local-only data isolation.',
  },
  {
    match: /AI Diagnostic|Weakness Diagnostic|Batch Performance Diagnosis|exam-trap diagnostics|diagnostic test distinctions|AI error diagnostics|AI weakness diagnosis/i,
    why: 'PRODUCT feature names — "diagnostic" yahan AI analysis ka naam hai, deployment ka nahi',
  },
  {
    // LoginPage: ye strings setOauthError() ko jaati hain aur render site par
    // `userFacingMessage()` se sanitize hoti hain (dev gate khula ho tab hi raw).
    match: /We also tried Firebase and it could not finish|Supabase did not finish the Google handshake in time/i,
    why: 'error SOURCE string — UI tak sirf userFacingMessage()/displayError() se pahunchti hai',
  },
  {
    // PhoneOtpForm ka OWNER setup guide (SmsOwnerSetup): tabhi render hoti hai
    // jab SMS ka KOI channel is deployment par kaam na kare (sendUnavailable) —
    // healthy login screen par kabhi nahi. Collapsed <details> hoti hai, aur
    // owner ko EXACT paste karne layak naam chahiye (env var + setting), warna
    // guide bekaar hai. Consciously allowlisted — visitor-facing dev text wapas
    // aane ka is entry se koi rasta nahi khulta.
    // "SMS API key" bhi usi guide ki line hai ("Login ke baad apni SMS API key
    // dashboard se copy kar lein") — widened secret-handling marker ne use
    // pakda, isliye yahan add kiya. Reason wahi purana hai.
    match: /TWOFACTOR_API_KEY|SMS_PROVIDER|Environment Variables|SMS API key/i,
    why: 'OWNER setup guide (SmsOwnerSetup) — sirf no-SMS-channel dead-end par dikhti hai; owner ko exact env naam paste karne hote hain',
  },
  {
    // These exact integration labels/details are rendered only inside the
    // protected Platform Admin health panel. Its server route requires an
    // authenticated identity plus the explicit Platform Admin email allowlist;
    // the public health endpoint does not return these diagnostics.
    match: /^(?:Supabase Auth config|Firebase Auth config|Razorpay config|Database and storage checks are protected metadata probes\. Supabase\/Firebase, payment gateways and email show configuration presence only—no user sign-in, real charge, message delivery, object listing or bank transfer is tested\.|Reports whether the server has Supabase URL and anon-key settings; no sign-in was attempted\.|Reports Firebase browser-config presence only; no user sign-in was attempted\.|Checks that both Razorpay server credentials are present; no payment or gateway request was made\.|No transactional email API key is configured; no message was sent\.)$/,
    why: 'Exact integration labels/status details for the authenticated, allowlisted Platform Admin diagnostics page only',
  },
];

/** Ye string code hai, copy nahi (harvester kabhi-kabhi JSX ke beech ka code utha leta hai). */
function looksLikeCode(text: string): boolean {
  return /useState\(|const \[|=>|\);\s|useEffect\(|setIs[A-Z]/.test(text);
}

/** Tailwind class list / single token — copy nahi. */
function isClassListOrToken(text: string): boolean {
  if (!/\s/.test(text)) return true;
  if (
    /^(text|bg|border|rounded|flex|grid|p-|m-|w-|h-|gap-|space-|items-|justify-|font-|shadow|animate|hover:|sm:|lg:|md:|xs:|absolute|relative|inline|block|hidden|overflow|truncate|whitespace|min-h|max-w|leading|tracking|opacity|transition|disabled:|custom-scrollbar)/.test(
      text
    )
  ) {
    return !/\b(the|and|for|with|you|your|is|are|not|karo|hai)\b/i.test(text);
  }
  return false;
}

function isAllowed(text: string): boolean {
  return ALLOWLIST.some((a) => a.match.test(text));
}

/** Block/line comments hatao; strings ko chhedo mat. */
function stripComments(src: string): string {
  let out = '';
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const c2 = src.slice(i, i + 2);
    if (c2 === '//') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }
    if (c2 === '/*') {
      i += 2;
      while (i < n && src.slice(i, i + 2) !== '*/') {
        out += src[i] === '\n' ? '\n' : ' ';
        i++;
      }
      i += 2;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c;
      out += c;
      i++;
      while (i < n) {
        if (src[i] === '\\') {
          out += src[i] + (src[i + 1] ?? '');
          i += 2;
          continue;
        }
        out += src[i] === '\n' ? '\n' : src[i];
        i++;
        if (src[i - 1] === q) break;
      }
      continue;
    }
    out += c === '\n' ? '\n' : c;
    i++;
  }
  return out;
}

function harvestStrings(code: string): Array<{ text: string; line: number }> {
  const found: Array<{ text: string; line: number }> = [];
  const lineAt = (idx: number) => code.slice(0, idx).split('\n').length;

  const strRe = /('((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`)/g;
  let m: RegExpExecArray | null;
  while ((m = strRe.exec(code))) {
    const text = (m[2] ?? m[3] ?? m[4] ?? '').replace(/\s+/g, ' ').trim();
    if (text) found.push({ text, line: lineAt(m.index) });
  }
  // The negated class already includes newlines. A second newline branch
  // makes unmatched JSX-like text catastrophically backtrack during this scan.
  const jsxRe = />([^<>{}]+)</g;
  while ((m = jsxRe.exec(code))) {
    const text = m[1].replace(/\s+/g, ' ').trim();
    if (/[A-Za-z]/.test(text)) found.push({ text, line: lineAt(m.index) });
  }
  return found;
}

/** `<DevOnly>` … `</DevOnly>` ki line ranges (JSX well-nested hai, stack se). */
function devOnlyRanges(lines: string[]): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  const stack: number[] = [];
  lines.forEach((l, i) => {
    const opens = (l.match(/<DevOnly[>\s]/g) || []).length;
    const closes = (l.match(/<\/DevOnly>/g) || []).length;
    for (let k = 0; k < opens; k++) stack.push(i);
    for (let k = 0; k < closes; k++) {
      const start = stack.pop();
      if (start !== undefined) ranges.push([start, i]);
    }
  });
  return ranges;
}

// `isDemoUser(` is a real gate, not a suggestion: ProfileModal's role-switcher
// bar renders the "Demo Mode" badge only when `canSwitchRoles() && isDemoUser(
// currentUser)`, so an account created in the app never sees it. `platformAdminPreview`
// is derived only for authenticated sessions in the explicit local dev demo.
// Counting both here keeps the sweep honest instead of allowlisting the copy.
const GATE_TOKEN = /isDevPanelEnabled|\bdevPanel\b|<DevOnly|<NotDev|DevOnly>|NotDev>|displayError|userFacingMessage|forViewer|isDemoUser\(|platformAdminPreview/;

/** Line dev gate ke andar hai? (DevOnly block, ya aas-paas gate ka token.) */
function isGated(lines: string[], lineIdx: number, ranges: Array<[number, number]>): boolean {
  if (ranges.some(([a, b]) => lineIdx >= a && lineIdx <= b)) return true;
  // A local demo alias is safe only where that same line uses it as a gate.
  if (/\b(?:const|let)\s+demo\s*=\s*isDemoUser\(/.test(lines.join('\n')) && /\bdemo\s*(?:\?|&&)/.test(lines[lineIdx])) return true;
  const from = Math.max(0, lineIdx - 14);
  const to = Math.min(lines.length, lineIdx + 15);
  return GATE_TOKEN.test(lines.slice(from, to).join('\n'));
}

/** Line console.log/warn/error par hai? — wo UI me render nahi hota. */
/**
 * Line console.* par hai? — wo screen par render nahi hota.
 * Window jaan-boojh kar ±8 hai: `console.warn('a' + 'b' + 'c')` jaisi multi-line
 * concatenation me string call se kai line door hoti hai (src/main.tsx ka
 * LOCAL-mode boot warning exactly aisa hi hai).
 */
function isConsoleLine(lines: string[], lineIdx: number): boolean {
  const from = Math.max(0, lineIdx - 8);
  const to = Math.min(lines.length, lineIdx + 3);
  return /(?:console|logger)\.(log|warn|error|info|debug)/.test(lines.slice(from, to).join('\n'));
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      walk(full, out);
    } else if (/\.tsx$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function walkSources(dir: string, out: string[] = [], depth = 0): string[] {
  const isSrcRoot = dir === path.join(ROOT, 'src');
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // `src` root sirf apni FILES ke liye list hua hai — uske sub-dirs
      // (components/services/…) alag se sweep hote hain, dobara nahi.
      if (isSrcRoot || entry.name === '__tests__') continue;
      walkSources(full, out, depth + 1);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.|\.spec\./.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = [
  ...new Set([...walk(COMPONENTS), ...SOURCES.flatMap((d) => walkSources(d))]),
];
const offenders: string[] = [];
const exemptFiles: string[] = [];
const downstreamFiles: string[] = [];

for (const file of files) {
  const rel = path.relative(ROOT, file);
  if (SWEEP_EXEMPT_PATHS.has(rel)) continue;
  const raw = fs.readFileSync(file, 'utf8');
  // Poora component hi dev-only ho sakta hai (jaise GoogleLoginDoctor, jo gate
  // band hone par `null` return karta hai). Wo file par marker se declare hota
  // hai — marker hataya to ye test phir uski har line check karega.
  if (/@dev-panel-only/.test(raw.slice(0, 800))) {
    exemptFiles.push(path.relative(ROOT, file));
    continue;
  }
  // Service/lib layer: dev copy allowed, lekin marker par reason likhna zaroori.
  const downstream = raw.includes('@dev-text-gated-downstream');
  if (downstream) {
    const reason = raw.match(DOWNSTREAM_MARKER)?.[1]?.replace(/^\s*\*\s?/gm, '').trim() || '';
    if (reason.length < 25) {
      offenders.push(`${path.relative(ROOT, file)}:0 [marker-without-reason] @dev-text-gated-downstream ka reason likho`);
      continue;
    }
    downstreamFiles.push(path.relative(ROOT, file));
    continue;
  }
  const code = stripComments(raw);
  const lines = code.split('\n');
  const ranges = devOnlyRanges(lines);

  for (const { text, line } of harvestStrings(code)) {
    if (text.length > 1200) continue;
    if (looksLikeCode(text)) continue;
    if (isClassListOrToken(text)) continue;
    if (isAllowed(text)) continue;
    const hit = MARKERS.find(([, re]) => re.test(text));
    if (!hit) continue;
    if (isConsoleLine(lines, line - 1)) continue;
    if (isGated(lines, line - 1, ranges)) continue;
    offenders.push(`${path.relative(ROOT, file)}:${line} [${hit[0]}] ${text.slice(0, 160)}`);
  }
}

describe('A) static sweep — deployment internals rendered copy me nahi', () => {
  it('poora src tree scan hua (test khali na ho jaaye)', () => {
    expect(files.length).toBeGreaterThan(120);
    // dev-panel-only files bhi pinned — nayi file chup-chaap exempt na ho jaaye.
    expect(exemptFiles.sort()).toEqual(PANEL_ONLY_FILES);
    // Downstream-gated files ki list bhi pinned: nayi file add karni ho to
    // consciously karni padegi, chup-chaap nahi.
    expect(downstreamFiles.sort()).toEqual(DOWNSTREAM_FILES);
  });

  it('har dev/deployment string dev gate ke andar hai (offenders khali honi chahiye)', () => {
    expect(offenders).toEqual([]);
  });

  it('allowlist chhoti rehti hai (dheere-dheere sab kuch exempt na ho jaaye)', () => {
    expect(ALLOWLIST.length).toBeLessThanOrEqual(5);
  });
});

/* ========================================================================= */
/*  B) runtime — visitor ko kya dikhta hai                                   */
/* ========================================================================= */

const mocks = vi.hoisted(() => ({
  appStub: {
    applyAuthResult: () => undefined,
    currentUser: null,
    isAuthenticated: false,
    switchRole: () => undefined,
    theme: 'dark',
  },
}));

vi.mock('../../context/AppContext', async () => {
  const ReactMod = await import('react');
  return {
    AppContext: ReactMod.createContext<unknown>(null),
    useApp: () => mocks.appStub,
    useOptionalApp: () => mocks.appStub,
  };
});

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

const BANNED_ON_LOGIN = [
  // Screenshot ki exact lines
  'Login check karo',
  'Login diagnosis',
  'Re-check',
  'Raw verdict',
  '/api/auth/diagnostics',
  'kaam kar raha hai',
  'redirect URI whitelisted',
  'Supabase mode',
  'accounts database me bante hain',
  'OAuth client:',
  'apps.googleusercontent.com',
  'supabase.co/auth/v1/callback',
  'firebaseapp.com/__/auth/handler',
  'Brevo API key',
  'Firebase Phone provider',
  'Authorized domains',
  'reCAPTCHA',
  'VITE_',
  'SMTP',
  'Demo inbox',
  'Google Cloud Console',
  'redirect_uri_mismatch',
  'Supabase Dashboard',
];

describe('B) runtime — login page jo visitor dekhta hai', () => {
  let fetchSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // vitest me import.meta.env.DEV hamesha true hota hai, isliye "production
    // build" simulate karne ka ek hi rasta hai — devPanel.ts ka documented seam.
    (globalThis as { __SC_DEV_PANEL_FORCE__?: boolean }).__SC_DEV_PANEL_FORCE__ = false;
    localStorage.clear();
    sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    fetchSpy = vi.fn(async () =>
      ({ ok: false, status: 404, json: async () => ({}), text: async () => '' }) as unknown as Response
    );
    vi.stubGlobal('fetch', fetchSpy);
  });

  afterEach(() => {
    cleanup();
    delete (globalThis as { __SC_DEV_PANEL_FORCE__?: boolean }).__SC_DEV_PANEL_FORCE__;
    vi.unstubAllGlobals();
  });

  it('poora login page clean hai aur /api/auth/diagnostics call hi nahi hota', async () => {
    const { resetDevPanelCache, isDevPanelEnabled } = await import('../devPanel');
    resetDevPanelCache();
    expect(isDevPanelEnabled()).toBe(false);

    const { LoginPage } = await import('../../components/auth/LoginPage');
    const { GoogleLoginDoctor } = await import('../../components/auth/GoogleLoginDoctor');

    render(<LoginPage />);
    render(<GoogleLoginDoctor />);
    await new Promise((r) => setTimeout(r, 40));

    const text = document.body.textContent || '';
    for (const banned of BANNED_ON_LOGIN) {
      expect(text, `login page par "${banned}" nahi dikhna chahiye`).not.toContain(banned);
    }

    // Login card khud render hua hai (page khaali nahi hai) — warna test jhootha pass hota.
    expect(text).toMatch(/Continue with Google/i);

    const calls = fetchSpy.mock.calls.map((c) => String(c[0]));
    expect(calls.some((u) => u.includes('/api/auth/diagnostics'))).toBe(false);

    // textContent akela kaafi nahi: kai dev line `title` / `placeholder` /
    // `aria-label` me chhupi thi (tooltip me env-var ka naam, placeholder me
    // API key). Attributes bhi wahi marker list se guzarte hain.
    const attrLeaks: string[] = [];
    const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
    document.querySelectorAll('*').forEach((el) => {
      for (const a of ATTRS) {
        const v = el.getAttribute(a);
        if (!v) continue;
        const hit = MARKERS.find(([, re]) => re.test(v));
        if (hit && !isAllowed(v)) attrLeaks.push(`${el.tagName}[${a}] [${hit[0]}] ${v.slice(0, 140)}`);
      }
    });
    expect(attrLeaks).toEqual([]);
  });

  it('deployer ke liye (?dev=1) poora panel wapas khul jaata hai', async () => {
    window.history.replaceState({}, '', '/?dev=1');
    const { resetDevPanelCache, isDevPanelEnabled } = await import('../devPanel');
    resetDevPanelCache();
    expect(isDevPanelEnabled()).toBe(true);

    // Pichhle test ka diagnostics cache (sessionStorage) is test ko corrupt
    // karta tha: fetchAuthPanel() fresh fetch ke bajaye PURANA panel lauta
    // deta, jisme rejected channel nahi tha → panel auto-open nahi hota.
    const { clearAuthPanelCache } = await import('../authDiagnostics');
    clearAuthPanelCache();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        ({
          ok: true,
          status: 200,
          json: async () => ({
            checkedAt: new Date().toISOString(),
            channels: [
              {
                channel: 'email',
                label: 'Email OTP (login / reset code)',
                provider: 'brevo',
                verdict: 'rejected',
                works: false,
                detail: 'Brevo API key sahi hai, lekin sender verified nahi hai.',
                fix: ['Brevo → Senders me verify karo.'],
              },
            ],
            google: null,
            summary: [],
          }),
          text: async () => '',
        }) as unknown as Response
      )
    );

    const { GoogleLoginDoctor } = await import('../../components/auth/GoogleLoginDoctor');
    render(<GoogleLoginDoctor />);
    await new Promise((r) => setTimeout(r, 40));

    expect(document.body.textContent).toContain('Login diagnosis');
    expect(document.body.textContent).toContain('Brevo');
  });

  it('?dev=0 panel ko band karta hai (flag galat chipak na jaaye)', async () => {
    sessionStorage.setItem('sc_dev_panel', '1');
    window.history.replaceState({}, '', '/?dev=0');
    const { resetDevPanelCache, syncDevPanelFromUrl, isDevPanelEnabled } = await import('../devPanel');
    resetDevPanelCache();
    syncDevPanelFromUrl();
    expect(isDevPanelEnabled()).toBe(false);
    expect(sessionStorage.getItem('sc_dev_panel')).toBeNull();
  });
});
