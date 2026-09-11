/**
 * Raw exception text must never reach a JSX render expression unsanitized.
 *
 * This is the defect class behind most of the dev-text leak: a `catch` block
 * stored `err.message` verbatim into a state setter, and a `{error}` /
 * `{reportError}` / `{feedback.text}` expression printed it inside a
 * `role="alert"`. The thrown text belongs to whichever layer failed, so it can
 * name a missing `FREEAI_API_KEY`, a Supabase RLS denial, a table name or a
 * quota limit — deployer information a student cannot act on.
 *
 * Four sites were found ungated in the second audit pass:
 *   - AIStudyTools.tsx      setError(raw) -> `{error}` role="alert"
 *   - AIStudyTools.tsx      setError(`Audio nahi ban paya — ${raw}`)
 *   - ConnectAIAssistant.tsx raw cause interpolated into the chat bubble
 *   - ParentDashboard.tsx    setReportError(raw) -> "Report nahi ban paya — …"
 *   - FriendsView.tsx        setFeedback({text: `… ${raw}`}) -> `{feedback.text}`
 *
 * A capture is acceptable when EITHER the capture site is sanitized (forViewer /
 * displayError / userFacingMessage / dev panel gate) OR every render of the state
 * variable it feeds goes through a sanitizer. The second shape is how AuthForm
 * does it, so both count.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../../..');

/** Render layer: components + the two contexts that feed them. */
const SCAN_DIRS = ['src/components', 'src/context'];

/** Catches `err.message`, `String(err …)`, `(err as Error)?.message`, `e.message`. */
const RAW_CAPTURE =
  /String\(\s*\(?err|\(err as Error\)\??\.(?:message|stack)|\berr\.message\b|\berr\.stack\b|\berror\.message\b|\berror\.stack\b|\be\.message\b/;

/** Anything that makes a string safe for a visitor. */
const SANITIZER =
  /forViewer|displayError|userFacingMessage|devDetail|hasDevDetail|isDevPanelEnabled|<DevOnly/;

const SETTER = /\b(?:write\(\s*)?set([A-Z]\w*)\s*[,(]/;

/**
 * Known-benign shapes. Pinned and capped so the list cannot grow quietly —
 * every entry needs a reason that explains why no visitor sees the raw text.
 */
const ALLOWLIST: Array<{ file: string; stateVar: string; why: string }> = [
  {
    file: 'src/components/AuthForm.tsx',
    stateVar: 'error',
    why: 'captured raw but rendered through displayError(error) at the only render site',
  },
  {
    file: 'src/components/AuthForm.tsx',
    stateVar: 'successMsg',
    why: 'captured raw but rendered through displayError(successMsg, NOTICE_OK)',
  },
  {
    file: 'src/context/AppContext.tsx',
    stateVar: 'reason',
    why: 'session-verification reason only ever reaches console.warn in hardSignOutDeadSession',
  },
];

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      walk(full, out);
    } else if (entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

function relOf(full: string): string {
  return path.relative(ROOT, full).split(path.sep).join('/');
}

function isComment(lines: string[], i: number): boolean {
  const t = lines[i].trim();
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('{/*')) return true;
  // Inside a block comment opened earlier?
  for (let j = i - 1; j >= 0 && j > i - 60; j--) {
    const p = lines[j].trim();
    if (p.includes('*/')) return false;
    if (p.startsWith('/*') || p.startsWith('{/*')) return true;
  }
  return false;
}

/** Every `{var}` / `{var.field}` render of a state variable in this file. */
function renderSites(lines: string[], stateVar: string): number[] {
  const re = new RegExp(`\\{\\s*${stateVar}(?:\\.\\w+)?\\s*\\}`);
  const out: number[] = [];
  lines.forEach((l, i) => {
    if (re.test(l) && !isComment(lines, i)) out.push(i);
  });
  return out;
}

function windowHas(lines: string[], i: number, span: number, re: RegExp): boolean {
  return re.test(lines.slice(Math.max(0, i - span), i + span + 1).join('\n'));
}

type Finding = { file: string; line: number; stateVar: string; text: string };

function scanFile(full: string): Finding[] {
  const rel = relOf(full);
  const src = fs.readFileSync(full, 'utf8');
  // Service-layer files legitimately keep detail strings for detection; their
  // display path is sanitized downstream and pinned in devTextHidden.test.tsx.
  if (src.includes('@dev-text-gated-downstream')) return [];

  const lines = src.split('\n');
  const findings: Finding[] = [];

  lines.forEach((line, i) => {
    if (!RAW_CAPTURE.test(line) || isComment(lines, i)) return;

    // Which state variable does this capture feed?
    const setterOnLine = line.match(SETTER);
    let vars: string[] = [];
    if (setterOnLine) {
      vars = [setterOnLine[1][0].toLowerCase() + setterOnLine[1].slice(1)];
    } else {
      // `const message = err.message` — find the setter it is handed to below.
      const local = line.match(/const\s+(\w+)\s*=/);
      if (local) {
        for (let j = i + 1; j < Math.min(lines.length, i + 20); j++) {
          const m = lines[j].match(SETTER);
          if (m && lines[j].includes(local[1])) {
            vars.push(m[1][0].toLowerCase() + m[1].slice(1));
          }
        }
      }
    }
    if (!vars.length) return; // no render path identified — not this rule's business

    const captureSanitized = windowHas(lines, i, 8, SANITIZER);

    for (const stateVar of vars) {
      if (captureSanitized) continue;

      const sites = renderSites(lines, stateVar);
      // No render site at all => never printed (e.g. only logged).
      if (!sites.length) continue;

      const allRenderSitesSanitized = sites.every((s) => windowHas(lines, s, 2, SANITIZER));
      if (allRenderSitesSanitized) continue;

      const allowed = ALLOWLIST.some((a) => a.file === rel && a.stateVar === stateVar);
      if (allowed) continue;

      findings.push({ file: rel, line: i + 1, stateVar, text: line.trim().slice(0, 120) });
    }
  });

  return findings;
}

describe('raw exception text never reaches a render expression unsanitized', () => {
  const files = SCAN_DIRS.flatMap((d) => walk(path.join(ROOT, d)));

  it('scan actually covers the render layer', () => {
    expect(files.length).toBeGreaterThan(60);
    expect(files.some((f) => relOf(f) === 'src/components/ai/AIStudyTools.tsx')).toBe(true);
    expect(files.some((f) => relOf(f) === 'src/context/AppContext.tsx')).toBe(true);
  });

  it('no unsanitized raw-error capture renders to a visitor', () => {
    const findings = files.flatMap(scanFile);
    expect(
      findings,
      'Raw exception text reaches the UI. Wrap the capture in forViewer(devText, userText) ' +
        'or render it through displayError():\n' +
        findings.map((f) => `  ${f.file}:${f.line} -> {${f.stateVar}}  ${f.text}`).join('\n')
    ).toEqual([]);
  });

  it('allowlist stays small and every entry is still load-bearing', () => {
    expect(ALLOWLIST.length).toBeLessThanOrEqual(4);
    // An allowlist entry whose file or state var no longer exists is dead weight
    // and hides nothing — remove it rather than let the list rot.
    for (const entry of ALLOWLIST) {
      const full = path.join(ROOT, entry.file);
      expect(fs.existsSync(full), `${entry.file} no longer exists — drop the allowlist entry`).toBe(true);
      expect(entry.why.length, `${entry.file}/${entry.stateVar} needs a real reason`).toBeGreaterThan(20);
    }
  });

  it('the four fixed sites keep their sanitizer', () => {
    const aiStudy = fs.readFileSync(path.join(ROOT, 'src/components/ai/AIStudyTools.tsx'), 'utf8');
    expect(aiStudy).toMatch(/setError\(forViewer\(raw, userFacingMessage\(raw, AI_UNAVAILABLE\)\)\)/);
    expect(aiStudy).toMatch(/forViewer\(\s*`Audio nahi ban paya — \$\{rawTts\}`/);

    const assistant = fs.readFileSync(
      path.join(ROOT, 'src/components/ai/ConnectAIAssistant.tsx'),
      'utf8'
    );
    expect(assistant).toMatch(/const why = forViewer\(rawWhy, userFacingMessage\(rawWhy/);

    const parent = fs.readFileSync(
      path.join(ROOT, 'src/components/dashboard/ParentDashboard.tsx'),
      'utf8'
    );
    expect(parent).toMatch(/setReportError\(\s*forViewer\(rawReportErr/);

    const friends = fs.readFileSync(path.join(ROOT, 'src/components/social/FriendsView.tsx'), 'utf8');
    expect(friends).toMatch(/text: forViewer\(/);
  });
});
