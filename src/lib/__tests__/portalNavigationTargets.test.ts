/**
 * Every navigation a portal offers must be a screen that portal's role can
 * actually open.
 *
 * The failure this prevents is quiet: a button looks alive, the click calls
 * `setCurrentView('study')`, the guard bounces a teacher/institute account to
 * its home, and a `BlockedViewNotice` flashes. Nothing throws, no test fails —
 * the button simply did nothing. The console and the desk were both audited
 * for this by hand; this suite keeps the answer true as screens are edited.
 *
 * HOW IT READS
 * ------------
 * The scan is source-level: every `setCurrentView('…')` / `onOpenView('…')`
 * literal inside the portal's own components. A literal is accepted when at
 * least one account that renders that component may open it —
 *
 *   • institution components: any designation (owner … administrator), because
 *     each rail item is already gated by that designation's capabilities;
 *   • faculty components: the `teacher` role map.
 *
 * So this cannot prove "this button is visible to the right person"; it proves
 * the stronger, cheaper half: no portal button points at a view that belongs
 * to another role entirely.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { canUserAccessView } from '../viewRoute';
import type { AppView } from '../../context/AppContext';

const root = join(__dirname, '..', '..', '..');

const filesUnder = (relative: string): string[] => {
  const start = join(root, relative);
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        if (entry === '__tests__' || entry === 'node_modules') continue;
        walk(full);
      } else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
        out.push(full);
      }
    }
  };
  walk(start);
  return out;
};

/** `setCurrentView('x')`, `onOpenView('x')`, `go('x')` is deliberately excluded. */
const targetsIn = (file: string): Array<{ view: string; line: number }> => {
  const text = readFileSync(file, 'utf8');
  const found: Array<{ view: string; line: number }> = [];
  const pattern = /(?:setCurrentView|onOpenView)\(\s*'([a-z][a-z-]*)'/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const line = text.slice(0, match.index).split('\n').length;
    found.push({ view: match[1], line });
  }
  return found;
};

const institutionAccounts = [
  'owner',
  'teacher',
  'director',
  'principal',
  'coordinator',
  'administrator',
].map((designation) => ({ role: 'institution_admin' as const, instituteDesignation: designation as never }));

describe('portal navigation targets', () => {
  it('the campus console never links to another role’s screen', () => {
    const offenders: string[] = [];
    for (const file of filesUnder('src/components/institution')) {
      for (const { view, line } of targetsIn(file)) {
        const reachable = institutionAccounts.some((account) => canUserAccessView(account, view as AppView));
        if (!reachable) offenders.push(`${file.replace(root + '/', '')}:${line} → ${view}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the faculty desk never links to another role’s screen', () => {
    // The desk is shared: a founder (an institution_admin whose designation
    // teaches) runs it too, and that is why "Switch to campus console" lives
    // in it. A target is therefore allowed if the plain teacher OR any
    // teaching designation may open it.
    const accounts = [{ role: 'teacher' as const }, ...institutionAccounts];
    const offenders: string[] = [];
    for (const file of filesUnder('src/components/teacher')) {
      for (const { view, line } of targetsIn(file)) {
        if (!accounts.some((account) => canUserAccessView(account, view as AppView))) {
          offenders.push(`${file.replace(root + '/', '')}:${line} → ${view}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the learner dashboards only link to learner screens', () => {
    const files = ['src/components/dashboard/StudentDashboard.tsx', 'src/components/dashboard/ParentDashboard.tsx'];
    const student = { role: 'student' as const };
    const parent = { role: 'parent' as const };
    const offenders: string[] = [];
    for (const file of files) {
      const account = file.includes('Parent') ? parent : student;
      for (const { view, line } of targetsIn(join(root, file))) {
        if (!canUserAccessView(account, view as AppView)) offenders.push(`${file}:${line} → ${view}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
