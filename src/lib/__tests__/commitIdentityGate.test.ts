/**
 * "Deployment was blocked" — the deploy gate is the commit AUTHOR.
 *
 * 2026-10-29: every fix of that day was authored as `Arena Agent
 * <agent@arena.ai>`. The build was fine, the tests passed, the PR merged — and
 * Vercel refused to deploy it, because the project sits on a Hobby account where
 * only the owner may deploy, and Vercel resolves the deploy permission from the
 * commit author's email. The failure surfaces 30 seconds after a merge, on
 * somebody else's dashboard, with no build log at all.
 *
 * `scripts/check-commit-identity.mjs` makes that failure local and immediate:
 * it reads the commits a branch would land and names any author Vercel will not
 * deploy for. These tests run the real script against throwaway git repos, so
 * the gate itself is verified rather than described.
 */
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OWNER_NAME = 'cxxa4673-ux';
const OWNER_EMAIL = '321337344+cxxa4673-ux@users.noreply.github.com';
const SCRIPT = path.resolve('scripts/check-commit-identity.mjs');

function gitAvailable(): boolean {
  try {
    execFileSync('git', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function makeRepo(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'commit-identity-'));
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: dir, stdio: 'ignore', env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' } });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', OWNER_NAME);
  git('config', 'user.email', OWNER_EMAIL);
  return dir;
}

function commit(dir: string, message: string, author: { name: string; email: string }) {
  execFileSync('git', ['commit', '-q', '--allow-empty', '-m', message], {
    cwd: dir,
    stdio: 'ignore',
    env: {
      ...process.env,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: author.name,
      GIT_AUTHOR_EMAIL: author.email,
      GIT_COMMITTER_NAME: author.name,
      GIT_COMMITTER_EMAIL: author.email,
    },
  });
}

/** Run the real gate; returns exit code + combined output. */
function runGate(dir: string, range: string): { code: number; out: string } {
  try {
    const out = execFileSync('node', [SCRIPT, '--range', range], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { code: e.status ?? 1, out: `${e.stdout || ''}${e.stderr || ''}` };
  }
}

describe.skipIf(!gitAvailable())('the Vercel deploy gate is a commit-author gate', () => {
  it('passes when the whole range is owner-authored', () => {
    const dir = makeRepo();
    try {
      commit(dir, 'first', { name: OWNER_NAME, email: OWNER_EMAIL });
      commit(dir, 'second', { name: OWNER_NAME, email: 'cxxa4673@gmail.com' });
      const { code, out } = runGate(dir, 'HEAD~1..HEAD');
      expect(out).toMatch(/owner-authored/);
      expect(code).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails loudly for an agent-authored commit — the exact 2026-10-29 case', () => {
    const dir = makeRepo();
    try {
      commit(dir, 'base', { name: OWNER_NAME, email: OWNER_EMAIL });
      commit(dir, 'fix by the agent', { name: 'Arena Agent', email: 'agent@arena.ai' });
      const { code, out } = runGate(dir, 'HEAD~1..HEAD');
      expect(code).toBe(1);
      expect(out).toMatch(/BLOCK the Vercel deploy/);
      expect(out).toContain('agent@arena.ai');
      expect(out).toMatch(/--reset-author/); // the fix is printed, not implied
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('names every offending commit, not just the first', () => {
    const dir = makeRepo();
    try {
      commit(dir, 'base', { name: OWNER_NAME, email: OWNER_EMAIL });
      commit(dir, 'one', { name: 'Arena Agent', email: 'agent@arena.ai' });
      commit(dir, 'two', { name: 'Some Bot', email: 'bot@example.com' });
      const { code, out } = runGate(dir, 'HEAD~2..HEAD');
      expect(code).toBe(1);
      expect(out).toMatch(/2 commit\(s\)/);
      expect(out).toContain('agent@arena.ai');
      expect(out).toContain('bot@example.com');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('does not punish GitHub’s own merge-commit committer', () => {
    const dir = makeRepo();
    try {
      commit(dir, 'base', { name: OWNER_NAME, email: OWNER_EMAIL });
      // A merge commit GitHub creates: owner author, GitHub committer.
      execFileSync('git', ['commit', '-q', '--allow-empty', '-m', 'Merge pull request #999'], {
        cwd: dir,
        stdio: 'ignore',
        env: {
          ...process.env,
          GIT_CONFIG_NOSYSTEM: '1',
          GIT_AUTHOR_NAME: OWNER_NAME,
          GIT_AUTHOR_EMAIL: OWNER_EMAIL,
          GIT_COMMITTER_NAME: 'GitHub',
          GIT_COMMITTER_EMAIL: 'noreply@github.com',
        },
      });
      expect(runGate(dir, 'HEAD~1..HEAD').code).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('the rule is written down where the next agent will read it', () => {
  it('CLAUDE.md pins the owner identity and the symptom to look for', () => {
    const doc = readFileSync('CLAUDE.md', 'utf8');
    expect(doc).toContain(OWNER_EMAIL);
    expect(doc).toMatch(/Deployment was blocked/i);
    expect(doc).toMatch(/check:commit-identity/);
  });

  it('the gate is wired as a package script so it cannot be forgotten', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['check:commit-identity']).toBe('node scripts/check-commit-identity.mjs');
  });
});
