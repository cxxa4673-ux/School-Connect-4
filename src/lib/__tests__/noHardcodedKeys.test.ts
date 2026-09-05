import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * "Use environment variables instead of hardcoded keys" — turned into something
 * the machine enforces, because the whole point of moving the Firebase config to
 * `VITE_FIREBASE_*` is that a later copy-paste cannot quietly undo it.
 *
 * Scope is deliberately narrow and lives only in this file: it scans `src/**`
 * excluding tests, and every rule is one that a real credential would match and a
 * comment would not. (A repo-wide "forbidden string" scan always ends up
 * flagging its own documentation, so the patterns stay here.)
 */

const SRC = path.join(process.cwd(), 'src');

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      sourceFiles(full, out);
    } else if (/\.tsx?$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Comments are stripped before scanning. Without this the rule "hits its own
 * documentation" — `firebaseClient.ts` explains why an inline
 * `initializeApp({ apiKey: '' })` is wrong, and a naive scan reports that
 * explanation as the offence.
 */
const code = (text: string): string =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\*)/.test(line))
    .join('\n');

const files = sourceFiles(SRC).map((file) => {
  const text = fs.readFileSync(file, 'utf8');
  return { file: path.relative(process.cwd(), file), text, code: code(text) };
});

const RULES: Array<{ name: string; pattern: RegExp; where?: (text: string) => boolean }> = [
  {
    name: 'a Google-shaped API key literal (AIza…)',
    pattern: /AIza[0-9A-Za-z_-]{25,}/,
  },
  {
    name: 'an inline `initializeApp({ … })` config object',
    pattern: /initializeApp\(\s*\{/,
  },
  {
    name: 'a hardcoded Firebase web config field',
    pattern: /\b(apiKey|authDomain|storageBucket|messagingSenderId|appId)\s*:\s*['"`][^'"`]{5,}['"`]/,
  },
  {
    name: 'a hardcoded Supabase URL in client code',
    pattern: /https:\/\/[a-z0-9]{15,}\.supabase\.(co|in)/,
  },
  {
    name: 'a service-role or secret Supabase key literal',
    pattern: /\bsb_secret_[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  },
  {
    name: 'a publishable/anon key baked into a module',
    pattern: /\bsb_publishable_[A-Za-z0-9_-]{10,}/,
  },
];

describe('no credentials are hardcoded in src/', () => {
  it('scans a non-empty set of source files', () => {
    // Guards the guard: a broken walker would make every rule below vacuous.
    expect(files.length).toBeGreaterThan(40);
    expect(files.some((f) => f.file === 'src/firebaseClient.ts')).toBe(true);
  });

  for (const rule of RULES) {
    it(`contains ${rule.name}`, () => {
      const hits = files
        .filter((f) => rule.pattern.test(f.code))
        .map((f) => {
          const line = f.code.split('\n').findIndex((l) => rule.pattern.test(l));
          return `${f.file}:${line + 1}`;
        });
      expect(hits, `${rule.name} found at ${hits.join(', ')}`).toEqual([]);
    });
  }

  it('reads Firebase config only through src/lib/config', () => {
    // Only *reads* count — UI copy legitimately names the variables it wants you
    // to set ("set VITE_FIREBASE_* in .env"), and that is not a second config path.
    const reads = /import\.meta\.env[?.]*\.?VITE_FIREBASE_/;
    const offenders = files
      .filter((f) => f.file !== 'src/lib/config.ts' && reads.test(f.code))
      .map((f) => f.file);
    // One place validates completeness and rejects placeholder text; a second
    // reader would silently disagree with it about "is Firebase configured?".
    expect(offenders).toEqual([]);
  });

  it('keeps Firebase initialisation lazy and memoised', () => {
    const client = files.find((f) => f.file === 'src/firebaseClient.ts');
    expect(client).toBeTruthy();
    const text = client?.code ?? '';
    // A module-body `initializeApp(...)` runs for demo-mode users too — with an
    // empty config it throws `auth/invalid-api-key` on import and takes the whole
    // app down. So the call may only appear inside the memoised loader.
    const loaderStart = text.indexOf('export async function loadFirebaseAuth');
    expect(loaderStart).toBeGreaterThan(-1);
    expect(text.slice(0, loaderStart)).not.toMatch(/initializeApp\(/);
    expect(text.slice(loaderStart)).toMatch(/initializeApp\(config\)/);
    expect(text).toMatch(/import\('firebase\/app'\)/); // kept out of the entry bundle
    expect(text).toMatch(/cachedModule = null/); // a failed load is not cached
  });
});

describe('.env stays out of version control', () => {
  it('is ignored by git', () => {
    const ignore = fs.readFileSync(path.join(process.cwd(), '.gitignore'), 'utf8');
    expect(/^\s*\.env\s*$/m.test(ignore)).toBe(true);
    let tracked: boolean | 'unknown' = 'unknown';
    try {
      // Exit code 1 from `git ls-files --error-unmatch` means "not in the index",
      // which is the state we want; success means it is tracked.
      const { execFileSync } = require('node:child_process') as typeof import('node:child_process');
      execFileSync('git', ['ls-files', '--error-unmatch', '.env'], { stdio: 'ignore' });
      tracked = true;
    } catch (err) {
      if ((err as { code?: number | string }).code === 'ENOENT') return; // no git here
      tracked = false;
    }
    expect(tracked, '.env is tracked — run `git rm --cached .env`').toBe(false);
  });
});
