#!/usr/bin/env node
/**
 * check-commit-identity.mjs — the Vercel deploy gate is a COMMIT-AUTHOR gate.
 *
 * THE STAKES
 * ----------
 * The site deploys from GitHub `main` through Vercel's Git integration on the
 * owner's Hobby account. Hobby allows exactly one developer seat, so Vercel
 * refuses any deployment whose commit author is not that account:
 *
 *     "Deployment was blocked — the commit author does not have contributing
 *      access to the project on Vercel. Hobby teams do not support collaboration."
 *
 * The build itself is fine; it never starts. `main` silently stops deploying and
 * the only symptom is a red check on the pull request — which is exactly what
 * happened on 2026-10-29, when every fix of that day was authored as
 * `Arena Agent <agent@arena.ai>` and the production deploy was blocked.
 *
 * THE RULE
 * --------
 * Every commit that lands on `main` must be authored by the repository owner:
 *
 *     cxxa4673-ux <321337344+cxxa4673-ux@users.noreply.github.com>
 *
 * The owner also commits with `<cxxa4673@gmail.com>`; Vercel accepts both because
 * both addresses are verified on the same GitHub account. Nothing else is
 * accepted — no agent identity, no other teammate, no bot.
 *
 * WHAT THIS SCRIPT CHECKS (offline, no network)
 *   `--range` (default `origin/main..HEAD`, or `--range <a>..<b>`):
 *     every commit author + committer email in the range must be the owner.
 *   `--all` (opt-in): scans the whole history and reports the OLDEST offender
 *     per address. History before this rule is not re-written (that would need a
 *     force-push of `main`), so the check is advisory there and exits 0.
 *
 * Exit code 1 = a commit in the range would block the deploy.
 *
 *   node scripts/check-commit-identity.mjs
 *   node scripts/check-commit-identity.mjs --range origin/main..HEAD
 */
import { execFileSync } from 'node:child_process';

/** The only identities Vercel will deploy for (see CLAUDE.md → "Vercel deploy"). */
export const OWNER_IDENTITIES = [
  'cxxa4673-ux <321337344+cxxa4673-ux@users.noreply.github.com>',
  'cxxa4673-ux <cxxa4673@gmail.com>',
];
/** Emails Vercel accepts. `GitHub <noreply@github.com>` is the committer of every
 *  merge GitHub itself creates, so it is allowed as a COMMITTER (never as an
 *  author). */
const OWNER_EMAILS = new Set(OWNER_IDENTITIES.map((id) => id.slice(id.indexOf('<') + 1, -1)));
const GITHUB_MERGE_COMMITTER = 'noreply@github.com';

const emailOf = (identity) => (identity || '').slice((identity || '').indexOf('<') + 1, -1);

const args = process.argv.slice(2);
const rangeFlag = args.indexOf('--range');
const all = args.includes('--all');
const range = rangeFlag !== -1 ? args[rangeFlag + 1] : 'origin/main..HEAD';

function git(...cmdArgs) {
  return execFileSync('git', cmdArgs, { encoding: 'utf8' }).trim();
}

function commits(spec) {
  // `%ae` (author) and `%ce` (committer) are separate on purpose: a rebase can
  // keep an owner author while re-stamping the committer, and Vercel reads the
  // author — but a mismatched committer is a symptom of an agent that recorded
  // the wrong identity, so both are reported.
  const out = git('log', spec, '--format=%H%x00%an <%ae>%x00%cn <%ce>%x00%s');
  if (!out) return [];
  return out.split('\n').map((line) => {
    const [sha, author, committer, subject] = line.split('\0');
    return { sha, author, committer, subject };
  });
}

function offendersOf(list) {
  // The AUTHOR is what Vercel resolves against the linked GitHub account, so the
  // author is the hard gate. The committer is reported too (an agent that
  // records the wrong identity usually records it in both places), except for
  // GitHub's own merge commits, whose committer this repo cannot influence.
  return list.filter((c) => {
    const authorOk = OWNER_EMAILS.has(emailOf(c.author));
    const committerEmail = emailOf(c.committer);
    const committerOk = OWNER_EMAILS.has(committerEmail) || committerEmail === GITHUB_MERGE_COMMITTER;
    return !authorOk || !committerOk;
  });
}

try {
  git('rev-parse', '--verify', 'HEAD');
} catch {
  console.log('commit-identity: no git history here — skipped.');
  process.exit(0);
}

if (all) {
  const list = commits('--all');
  const bad = offendersOf(list);
  if (bad.length === 0) {
    console.log(`commit-identity: all ${list.length} commits are owner-authored. OK`);
    process.exit(0);
  }
  const seen = new Map();
  for (const c of bad) seen.set(c.author, seen.get(c.author) || c);
  console.log(`commit-identity: ${bad.length} of ${list.length} historical commits are not owner-authored.`);
  console.log('  (Historic commits are NOT rewritten — this is advisory. New commits must be owner-authored.)');
  for (const [author, c] of seen) console.log(`  ${c.sha.slice(0, 7)} ${author}`);
  process.exit(0);
}

let list;
try {
  list = commits(range);
} catch {
  console.log(`commit-identity: range "${range}" does not resolve (shallow clone?) — skipped.`);
  process.exit(0);
}

const bad = offendersOf(list);
if (bad.length === 0) {
  console.log(`commit-identity: ${list.length} commit(s) in ${range} are owner-authored. OK`);
  process.exit(0);
}

console.error(`commit-identity: ${bad.length} commit(s) in ${range} would BLOCK the Vercel deploy.`);
console.error('  Vercel Hobby deploys only for the repo owner (' + OWNER_IDENTITIES[0] + ').');
for (const c of bad) console.error(`  ${c.sha.slice(0, 7)}  author ${c.author}  committer ${c.committer}  — ${c.subject}`);
console.error(`
Fix (before pushing / merging):
  git config user.name  "cxxa4673-ux"
  git config user.email "321337344+cxxa4673-ux@users.noreply.github.com"
  git rebase --exec 'git commit --amend --no-edit --reset-author' origin/main
  git push --force-with-lease origin <branch>

Never force-push "main". See CLAUDE.md → "Vercel deploy: commit identity".`);
process.exit(1);
