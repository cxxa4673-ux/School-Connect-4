/**
 * API response bodies must not name deployment internals.
 *
 * Sixteen endpoints used to answer with the deployer's fix instructions in the
 * very field clients render:
 *
 *     res.status(503).json({ error: 'Phone sign-in is not enabled on this server.
 *       Set FIREBASE_PROJECT_ID (the Firebase project id) in .env and restart…' })
 *
 * Two problems with that, and only the second is cosmetic:
 *
 *   1. Disclosure. Any signed-in client — including one that never renders the
 *      string — learns exactly which env vars the deployment is missing, which
 *      provider is absent, and which Supabase key would unlock account deletion
 *      and server-side scoring. That is a map of the attack surface.
 *   2. It reaches the screen. `src/services/freeaiService.ts` joins `error` +
 *      `detail` into the string it throws, and callers print that in a rendered
 *      alert, so `FREEAI_API_KEY is not configured on the server.` was read aloud
 *      to students.
 *
 * Each site now sends user-facing text in `error`/`message`, logs the cause with
 * `console.warn`, and echoes it as `detail` ONLY to a caller holding
 * AUTH_DIAGNOSTICS_KEY (via `deployerDetail()`).
 *
 * server.ts is Express wiring and is not unit-tested directly, so — like
 * devDiagnosticsGate.test.ts — this reads the source.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string): string =>
  fs.readFileSync(path.join(process.cwd(), file), 'utf8');

/** A machine code: one SCREAMING_SNAKE token, no spaces, no sentence. */
const isMachineCode = (t: string): boolean =>
  /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/.test(t.trim());

/**
 * An env-var / credential name. Case-SENSITIVE on purpose: these are always
 * UPPER_SNAKE, and matching them case-insensitively flagged ordinary generated
 * identifiers such as `user_devtest_${Date.now()}` in /api/dev-login.
 */
const ENV_VAR_TOKEN = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/;

/**
 * Deployer prose: names a credential file, tells the reader to edit config or
 * restart something, or walks them through a vendor console. Case-insensitive
 * because it is ordinary English. Deliberately does NOT match
 * SCREAMING_SNAKE_CASE machine codes (`SERVICE_UNAVAILABLE`,
 * `BACKEND_NOT_CONFIGURED`, `BAD_REQUEST`) — those are a good API contract.
 */
const DEPLOYER_PROSE = new RegExp(
  [
    '\\.env\\b',
    '\\bnpm (run|i|install)\\b',
    '\\brestart( the server| karna)?\\b',
    '\\bredeploy\\b',
    'Dashboard →',
    'console\\.(cloud|firebase)',
    '\\bis not configured on this server\\b',
    '\\bare not set either\\b',
    '\\bno .{0,30}credentials on the server\\b',
    // "Set FIREBASE_PROJECT_ID", "needs SUPABASE_SERVICE_ROLE_KEY", "add GEMINI_API_KEY"
    '\\b(?:set|needs|add|check|configure|missing)\\s+[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+',
  ].join('|'),
  'i'
);

/** True when a literal is deployer-facing rather than visitor-facing. */
const isDeployerText = (t: string): boolean => {
  if (isMachineCode(t)) return false;
  // A bare UPPER_SNAKE token inside a sentence ("… (EMAIL_API_KEY) …", "SUPABASE_URL
  // + SUPABASE_ANON_KEY") is a credential name; a sentence of plain prose is not.
  if (ENV_VAR_TOKEN.test(t) && /\s/.test(t.trim())) return true;
  return DEPLOYER_PROSE.test(t);
};

/**
 * Every literal message handed to an ApiError 5xx factory across the given
 * files — `ApiError.serviceUnavailable('…')` and `new ApiError(5xx, '…')`
 * (single/double/template literals, single-line). Each one must be
 * visitor-safe: the test asserts none of them is deployer prose.
 */
function collectApiError5xxMessages(files: string[]): Array<{ file: string; line: number; message: string }> {
  const out: Array<{ file: string; line: number; message: string }> = [];
  for (const file of files) {
    const src = read(file);
    const re = /ApiError\.serviceUnavailable\(\s*(['"`])([\s\S]*?)\1|new ApiError\((5\d\d),\s*(['"`])([\s\S]*?)\4/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) {
      const message = m[2] ?? m[5] ?? '';
      const line = src.slice(0, m.index).split('\n').length;
      out.push({ file, line, message });
    }
  }
  return out;
}

/** Balanced-paren capture of every `res…json( … )` payload in a file. */
function responsePayloads(src: string): Array<{ line: number; payload: string }> {  const out: Array<{ line: number; payload: string }> = [];
  const re = /res(?:ponse)?\s*\.\s*(?:status\([^)]*\)\s*\.\s*)?json\s*\(/g;
  for (const m of src.matchAll(re)) {
    const line = src.slice(0, m.index!).split('\n').length;
    let i = src.indexOf('(', m.index! + m[0].length - 1);
    let depth = 0;
    let j = i;
    for (; j < src.length; j++) {
      if (src[j] === '(') depth++;
      else if (src[j] === ')') {
        depth--;
        if (depth === 0) break;
      }
    }
    out.push({ line, payload: src.slice(i, j + 1) });
  }
  return out;
}

// Drop line and block comments so prose inside a comment is not a finding.
// (Written as a line comment on purpose: a JSDoc block here would have to
// contain the very terminator sequence it is describing.)
function stripComments(code: string): string {
  return code
    .split('\n')
    .map((l) => {
      const t = l.trim();
      if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return '';
      const idx = l.indexOf('//');
      // Crude but adequate: no `//` inside the literals we care about here.
      return idx >= 0 && !/https?:/.test(l.slice(idx, idx + 10)) ? l.slice(0, idx) : l;
    })
    .join('\n');
}

/** The `deployerDetail(…)` argument is MEANT for the log/dev key — exclude it. */
function withoutDetailArg(payload: string): string {
  return payload.replace(/\.\.\.deployerDetail\([\s\S]*?\)\s*(?=,|\}\s*$|\}$)/g, '…');
}

function stringLiterals(code: string): string[] {
  const out: string[] = [];
  const re = /'([^'\\]*(?:\\.[^'\\]*)*)'|"([^"\\]*(?:\\.[^"\\]*)*)"|`([^`]*)`/g;
  for (const m of code.matchAll(re)) {
    const t = [m[1], m[2], m[3]].find((x) => x !== undefined);
    if (t) out.push(t);
  }
  return out;
}

const SERVER_FILES = ['server.ts', 'src/server/parentLink.ts', 'src/server/freeaiStudy.ts'];

/**
 * A credential name inside a THROWN service-layer error whose only consumer is a
 * catch block that logs it and answers with neutral text. Cross-file masking is
 * not something a line scanner can see, so each entry is pinned by the exact
 * response that hides it — and `the pinned mask still exists` below fails if that
 * response ever changes, which is when this entry must be re-examined.
 */
const THROWN_TO_LOG_ONLY: Array<{ file: string; needle: string; maskedBy: string; why: string }> = [
  // Empty right now: the study-tools throw used to name FREEAI_API_KEY (masked
  // by the route's neutral 502), but the study tools now run through the
  // provider chain and their throw ('No AI provider could answer this
  // request.') names no credential — so no exemption is needed.
];

describe('API response bodies carry no deployment internals', () => {
  it.each(SERVER_FILES)('%s — every client-facing field is user-safe', (file) => {
    if (!fs.existsSync(path.join(process.cwd(), file))) return;
    const src = stripComments(read(file));
    const findings: string[] = [];

    for (const { line, payload } of responsePayloads(src)) {
      for (const lit of stringLiterals(withoutDetailArg(payload))) {
        if (isDeployerText(lit)) findings.push(`  line ${line}: ${lit.slice(0, 130)}`);
      }
    }

    expect(
      findings,
      `${file}: deployment internals in a client-facing response field. Move the cause into ` +
        `deployerDetail(req, tag, …) and leave the field saying what the VISITOR can do:\n` +
        findings.join('\n')
    ).toEqual([]);
  });

  it('the AI proxy endpoints no longer name FREEAI_API_KEY in the body', () => {
    const server = read('server.ts');
    expect(server).not.toContain("error: 'FREEAI_API_KEY is not configured on the server.'");
    // Two proxies answer with the neutral constant. It used to be four: the
    // image and translate proxies were removed with the "More AI tools" cards
    // (2026-10-23) and their 503 bodies went with them.
    expect(server.match(/res\.status\(503\)\.json\(\{ error: AI_NOT_CONFIGURED \}\)/g)?.length).toBe(2);
    expect(server).toContain("const AI_NOT_CONFIGURED = 'AI_SERVICE_UNAVAILABLE';");
  });

  it('the deployer cause is still logged, not silently dropped', () => {
    const server = read('server.ts');
    // deployerDetail warns first, then decides whether to echo.
    expect(server).toMatch(/const deployerDetail = \(req: Request, tag: string, detail: string\)[\s\S]{0,200}console\.warn/);
    expect(server).toMatch(/return devKeyMatches\(req\) \? \{ detail \} : \{\}/);
  });

  it('deployerDetail is only ever spread into a response (never assigned to error/message)', () => {
    const server = read('server.ts');
    const calls = server.match(/\.\.\.deployerDetail\(/g) || [];
    expect(calls.length, 'expected the sixteen refactored sites to use the helper').toBeGreaterThanOrEqual(14);
    // No `error: deployerDetail(...)` / `message: deployerDetail(...)` shape.
    expect(server).not.toMatch(/(error|message|note):\s*deployerDetail\(/);
  });

  it('the sixteen refactored sites keep a user-facing sentence', () => {
    const server = read('server.ts');
    const expected = [
      'Phone sign-in is not available on this server right now.',
      'Google sign-in is not available on this server right now.',
      'This server cannot text a code right now.',
      'Password reset is not available on this server right now.',
      'We could not send a reset code right now.',
      'We could not resend that verification email.',
      'Password checking is not available right now.',
      'Account deletion is not available on this server right now.',
      'Parent linking is not available on this server right now.',
      'Tests are not available on this server right now.',
      'Test scoring is not available on this server right now.',
      'Answer checking is not available on this server right now.',
      'AI generation is not available on this server right now.',
      'File uploads are not available on this server right now.',
    ];
    for (const sentence of expected) {
      expect(server, `missing user-facing copy: ${sentence}`).toContain(sentence);
    }
  });

  /**
   * Payload-scoped scanning is not enough: three `reply:` fields inside
   * `withoutProvider()` ended with "*(Connect an AI key on the server —
   * NVIDIA_API_KEY or GEMINI_API_KEY — for live OCR…)*". Those are chat message
   * BODIES — persisted to the database and rendered in the chat UI, so a parent
   * was told to go set an env var on a server they cannot see. They are not in a
   * `res.json(…)` literal, so the scan above never looked at them.
   *
   * This is the wider invariant: a credential name may appear in server source
   * ONLY where config is read, where the operator is told something in a log, or
   * inside a dev-key-gated `deployerDetail(…)`. Anywhere else it is on its way
   * to a user.
   */
  it('no credential name appears in server source outside config reads, logs and deployerDetail', () => {
    const CREDENTIAL =
      /\b(?:NVIDIA|GEMINI|FREEAI|EMAIL|SUPABASE|TWILIO|MESSAGEBIRD|FIREBASE|BREVO|RESEND|SENDGRID)_[A-Z0-9_]+\b|\bVITE_[A-Z0-9_]+\b/;

    for (const file of SERVER_FILES) {
      if (!fs.existsSync(path.join(process.cwd(), file))) continue;
      const lines = read(file).split('\n');
      const offenders: string[] = [];
      let inBlockComment = false;

      lines.forEach((raw, i) => {
        const text = raw.trim();

        if (inBlockComment) {
          if (text.includes('*/')) inBlockComment = false;
          return;
        }
        if (text.startsWith('/*') || text.startsWith('/**')) {
          if (!text.includes('*/')) inBlockComment = true;
          return;
        }
        if (text.startsWith('//') || text.startsWith('*')) return;

        const code = text.replace(/\/\/.*$/, '');

        // Only a credential name inside a STRING LITERAL can reach a user. A bare
        // identifier (`if (!FREEAI_API_KEY)`, `FREEAI_TIMEOUT_MS`) is code reading
        // its own config, which is correct. `${…}` interpolations are stripped for
        // the same reason: `Bearer ${FREEAI_API_KEY}` names the variable, it does
        // not put the NAME in the string (it goes to an upstream header anyway).
        const inLiteral = stringLiterals(code).some((lit) =>
          CREDENTIAL.test(lit.replace(/\$\{[^}]*\}/g, ' '))
        );
        // Reading config is the whole point of these names: `envValue('X')`,
        // `process.env.X`, `process.env['X']`.
        const isConfigRead =
          /envValue\(\s*['"`][A-Z0-9_]+['"`]/.test(code) ||
          /process\.env\s*[.[]/.test(code) ||
          /^\s*(?:const|let|var)\s+[A-Za-z0-9_]+\s*=\s*envValue\(/.test(code);
        if (isConfigRead) return;
        // …except a template literal that BUILDS a variable name in order to read
        // it: `const envName = `VITE_FIREBASE_${…}`; envValue(envName)`.
        const buildsNameToRead =
          /`[A-Z0-9_]*\$\{/.test(code) &&
          lines.slice(i, i + 3).join('\n').includes('envValue(');
        if (!inLiteral || buildsNameToRead) return;

        // Legitimate audiences for the operator's own text. `console.warn(`,
        // `deployerDetail(` and the composed variable they consume are usually
        // spread over several lines, so look at a window rather than this one
        // line — the same mistake made main.tsx's boot warning a false positive
        // in devTextHidden.test.tsx. The forward reach has to be long enough to
        // see a `deployerDetail(…)` that consumes a variable built ABOVE it.
        const window = lines.slice(Math.max(0, i - 10), i + 22).join('\n');
        const backWindow = lines.slice(Math.max(0, i - 6), i + 1).join('\n');
        const allowed =
          /console\.(warn|error|info|log|debug)\(/.test(window) ||
          /deployerDetail\(/.test(window) ||
          // core.ts's errorHandler masks EVERY 5xx message ("An unexpected error
          // occurred.") and logs the real one, so a 503 ApiError cannot reach a
          // client. The other six factories (400/401/403/404/413/429) send
          // `message` straight through and are NOT allowed. Checked on a BACKWARD
          // window because the call is usually multi-line: `throw
          // ApiError.serviceUnavailable(` opens two lines above its own arguments.
          /ApiError\.serviceUnavailable\(/.test(backWindow) ||
          // A job-queue worker throw drives retry/backoff and the queue log; it
          // is never an HTTP response body.
          /jobQueue\.register\(/.test(window) ||
          /CREDENTIAL|DEPLOYER_PROSE|ENV_VAR_TOKEN/.test(code);

        if (allowed) return;
        const pinned = THROWN_TO_LOG_ONLY.some(
          (e) => e.file === file && code.includes(e.needle)
        );
        if (!pinned) offenders.push(`  ${file}:${i + 1}: ${text.slice(0, 130)}`);
      });

      expect(
        offenders,
        `${file}: a credential name is on its way to a user. Config reads, console logs and ` +
          `deployerDetail() are the only places it may appear:\n` +
          offenders.join('\n')
      ).toEqual([]);
    }
  });

  it('errorHandler passes deliberate ApiError messages through but masks unexpected 5xx (why the rule above is narrow)', () => {
    const core = read('src/server/core.ts');
    // Unexpected 5xx: the client gets a fixed sentence; the real message only
    // goes to the log. Deliberate ApiError messages (even 503s like "Sign-in
    // service is temporarily unreachable…") are written FOR clients, so they
    // pass through — they are what lets a user act instead of staring at a
    // wall. The safety net below makes sure those ApiError texts never carry
    // deployer prose.
    expect(core).toMatch(/!isApiError && status >= 500[\s\S]{0,80}'An unexpected error occurred\.'/);
    expect(core).toMatch(/if \(status >= 500\) \{\s*console\.error/);
    // The security half of the same rule: EVERY ApiError 5xx message is
    // visitor-safe prose. No env-var names inside sentences, no deployer
    // instructions ("configure on the server", "restart", ".env") — the cause
    // belongs in console.warn (see the uploads/admin-overview routes).
    const fiveXxMessages = collectApiError5xxMessages(['server.ts', 'src/server/core.ts']);
    expect(fiveXxMessages.length).toBeGreaterThan(0);
    for (const { file, line, message } of fiveXxMessages) {
      expect(isDeployerText(message), `${file}:${line} leaks deployer text in an ApiError 5xx: "${message}"`).toBe(false);
      expect(message.length).toBeGreaterThan(5);
    }
  });

  it('every pinned log-only throw still has the mask that hides it', () => {
    const server = read('server.ts');
    for (const entry of THROWN_TO_LOG_ONLY) {
      // The throw itself must still be there (otherwise the entry is dead)…
      expect(read(entry.file), `${entry.file}: pinned throw changed — re-examine the entry`).toContain(
        entry.needle
      );
      // …and so must the response that replaces it on the way to the client.
      expect(
        server,
        `${entry.file}: the masking response is gone, so "${entry.needle}" now reaches a client. ` +
          `Remove the allowlist entry and sanitize the throw.`
      ).toContain(entry.maskedBy);
      expect(entry.why.length).toBeGreaterThan(30);
    }
    expect(THROWN_TO_LOG_ONLY.length).toBeLessThanOrEqual(3);
  });

  it('the persisted chat fallbacks no longer tell a user to set an AI key', () => {
    const server = read('server.ts');
    expect(server).not.toContain('Connect an AI key on the server');
    // They are chat BODIES (persisted + rendered), so the honesty has to stay —
    // the reply must still admit it did not actually read the image.
    const honest = server.match(/AI vision is not available on this server right now/g) || [];
    // One marker, not six: after the student sweep found the same fabricated
    // "analysis" in TWO places (the `withoutProvider()` fallback and `aiGuard`'s
    // own cache/budget fallback, the latter without even a disclaimer), all six
    // branches were collapsed into `imageNotReadableReply()` — so the sentence
    // lives in exactly one place and cannot drift out of five of them again.
    expect(honest.length, 'the single honest fallback carries the marker').toBe(1);
    const callSites = server.match(/reply: imageNotReadableReply\(/g) || [];
    expect(callSites.length, 'every fabricated image fallback must go through it').toBe(6);
    expect(server).not.toMatch(/\[Image Received & (Analyzed|Solved)\]/);
  });

  it('the no-provider fallbacks never quote invented batch/institution statistics', () => {
    const server = read('server.ts');
    // The parent branch was fixed in the 2026-09 sweep ("I cannot report
    // <child>'s numbers … anything I quoted would be invented") while the
    // teacher and institution-admin branches kept serving confident fake
    // figures to real faculty ("38 Active Aspirants", "72.4% … Term
    // Assessment", "91.4% submission rate") — data nobody measured, shown
    // exactly when no AI was available to give real data. The literals must
    // stay gone.
    expect(server).not.toContain('38 Active Aspirants');
    expect(server).not.toContain('72.4%');
    expect(server).not.toContain('88% of students mastered');
    expect(server).not.toContain('42% of students made sign mistakes');
    expect(server).not.toContain('6 students currently scoring below 60%');
    expect(server).not.toContain('Class 12 Alpha');
    expect(server).not.toContain('91.4% submission');
    expect(server).not.toContain('96% of student doubts cleared');
    // …and the honest replacements must still say the numbers are not
    // available in this mode, for BOTH role families.
    expect(server).toContain('No class-wide numbers are supplied to this mode');
    expect(server).toContain('per-student scores are not passed into this mode');
    expect(server).toContain('I will not quote them from here, because anything I named would be invented');
  });

  it('the freeai client gates the joined error+detail at its choke point', () => {
    const svc = read('src/services/freeaiService.ts');
    // `assertOk` joins server `error` + upstream `detail` and every caller throws
    // that into a rendered alert, so the gate belongs HERE, not at five call sites.
    expect(svc).toMatch(/const rawMessage = \[body\?\.error, body\?\.detail\]\.filter\(Boolean\)\.join\(' — '\)/);
    expect(svc).toMatch(/forViewer\(rawMessage, userFacingMessage\(rawMessage, AI_UNAVAILABLE\)\)/);
    // The 504 and generic paths must use the gated value, not the raw join.
    expect(svc).not.toMatch(/throw new Error\(\[body\?\.error, body\?\.detail\]/);
  });
});
