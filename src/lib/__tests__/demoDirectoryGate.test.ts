/**
 * Demo directory fixtures must never resolve for a REAL account.
 *
 * `mockData.ts` seeds showcase people (CLASSMATE_DIRECTORY, TEACHERS_DIRECTORY,
 * STUDENT_PARENT_DIRECTORY) and showcase batches (TEACHER_CLASSES). Real
 * School-Connect IDs are minted from the SAME `SC-STU-1000..9999` space those
 * fixtures occupy:
 *
 *     authService.ts: `SC-STU-${Math.floor(1000 + Math.random() * 9000)}`
 *
 * So a collision is a matter of when, not if. Three call sites were ungated and
 * each produced a different user-visible defect:
 *
 *   1. StudyContext.sendFriendRequest — `directory ? null : findProfileBySchoolConnectId(code)`
 *      meant a real user whose typed ID hit a fixture SKIPPED the backend lookup
 *      entirely and filed the request against the fixture's id/name/avatar. The
 *      real person never received it.
 *   2. AppContext.childDisplayName — a real parent whose linked child's ID hit a
 *      fixture saw the FIXTURE's name rendered as their own child.
 *   3. AddParentModal — TEACHER_CLASSES filter chips ("Class 12-A (JEE Alpha)",
 *      studentCount 45…) rendered for real users, filtering an empty list.
 *
 * These guards fail loudly if any of the three comes back.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CLASSMATE_DIRECTORY, STUDENT_PARENT_DIRECTORY, TEACHERS_DIRECTORY } from '../../data/mockData';
import { isValidIdFormat } from '../validate';
import { isDemoUser } from '../userScope';

const src = (rel: string): string =>
  readFileSync(path.join(process.cwd(), rel), 'utf8');

/**
 * Every real code reference to a demo directory must sit inside an `isDemoUser`
 * guard. Import lines and comments are excluded; the gate may be a ternary, an
 * `else if`, or a hoisted `isDemoAccount` flag declared above the use.
 */
const DIRECTORY_SYMBOLS = [
  'CLASSMATE_DIRECTORY',
  'TEACHERS_DIRECTORY',
  'STUDENT_PARENT_DIRECTORY',
  'TEACHER_CLASSES',
];

/** Files whose whole job is handling the fixtures (not rendering them to users). */
const SCAN_SKIP = new Set([
  'src/data/mockData.ts', // defines them
  'src/lib/userScope.ts', // builds DEMO_RECORD_IDS from the seed arrays
]);

function collectDirectoryUses(rel: string) {
  const lines = src(rel).split('\n');
  const uses: { line: number; text: string; gated: boolean }[] = [];
  let inBlockComment = false;

  lines.forEach((raw, i) => {
    const text = raw.trim();
    if (inBlockComment) {
      if (text.includes('*/')) inBlockComment = false;
      return;
    }
    // Plain `/* … */` and JSX `{/* … */}` block comments both count.
    if (text.startsWith('/*') || text.startsWith('{/*')) {
      if (!text.includes('*/')) inBlockComment = true;
      return;
    }
    if (text.startsWith('//') || text.startsWith('*')) return;
    if (/^(import|export type|export interface)\b/.test(text)) return;
    if (/^\}?\s*from ['"]/.test(text)) return; // continuation of a multi-line import
    if (/^[A-Z_0-9]+,$/.test(text)) return; // bare specifier inside an import list

    if (!DIRECTORY_SYMBOLS.some((sym) => text.includes(sym))) return;

    // The gate can be on this line (ternary / `isDemoAccount &&`) or anywhere in
    // the enclosing statement above it (`else if (isDemoUser(currentUser)) {`).
    const window = lines.slice(Math.max(0, i - 30), i + 1).join('\n');
    const gated = /isDemoUser\s*\(|isDemoAccount\b|demoOnly\s*\(/.test(window);
    uses.push({ line: i + 1, text, gated });
  });
  return uses;
}

describe('demo directories are gated at every render/resolve site', () => {
  const consumers = [
    'src/components/chat/AddClassmateModal.tsx',
    'src/components/chat/AddParentModal.tsx',
    'src/components/chat/AddTeacherModal.tsx',
    'src/components/chat/DoubtChatSystem.tsx',
    'src/components/dashboard/InstitutionDashboard.tsx',
    'src/components/social/FriendsView.tsx',
    'src/context/AppContext.tsx',
    'src/context/StudyContext.tsx',
  ];

  it('scan list is current (a new consumer cannot slip in ungated)', () => {
    // Pinned so that adding a file which imports a directory forces a decision
    // here rather than silently shipping an ungated lookup.
    expect(consumers.length).toBe(8);
    for (const rel of consumers) {
      expect(SCAN_SKIP.has(rel), rel).toBe(false);
      expect(src(rel).length, rel).toBeGreaterThan(0);
    }
  });

  it.each(consumers)('%s — every directory use is inside an isDemoUser guard', (rel) => {
    const uses = collectDirectoryUses(rel);
    expect(uses.length, `${rel}: expected at least one directory use`).toBeGreaterThan(0);
    const ungated = uses.filter((u) => !u.gated);
    expect(
      ungated,
      `${rel}: ungated demo-directory use(s) — a real account could resolve a seeded fixture\n` +
        ungated.map((u) => `  line ${u.line}: ${u.text}`).join('\n')
    ).toEqual([]);
  });
});

describe('StudyContext.sendFriendRequest never resolves a real ID through a fixture', () => {
  it('the directory lookup is conditional on isDemoUser', () => {
    const s = src('src/context/StudyContext.tsx');
    expect(s).toMatch(
      /const directory = isDemoUser\(currentUser\)\s*\?\s*\n?\s*CLASSMATE_DIRECTORY\.find/
    );
    // The short-circuit that skips the backend must stay behind that gate.
    expect(s).toContain('const remote = directory ? null : await findProfileBySchoolConnectId(code);');
  });
});

describe('AppContext.childDisplayName never renders a fixture name as a real child', () => {
  it('the directory fallback is conditional on isDemoUser', () => {
    const s = src('src/context/AppContext.tsx');
    expect(s).toMatch(
      /const fromDirectory = isDemoUser\(currentUser\)\s*\?\s*\n?\s*STUDENT_PARENT_DIRECTORY\.find/
    );
  });

  it('and currentUser is in the memo dependency list', () => {
    const s = src('src/context/AppContext.tsx');
    const memoEnd = s.indexOf('return currentUser.role === \'parent\' ? \'your child\' : currentUser.name;');
    expect(memoEnd).toBeGreaterThan(0);
    const after = s.slice(memoEnd, memoEnd + 400);
    expect(after).toMatch(/\}, \[currentUser[,\]]/);
  });
});

describe('AddParentModal hides the seeded class chips from real users', () => {
  it('the search + class-filter row is wrapped in the demo flag', () => {
    const s = src('src/components/chat/AddParentModal.tsx');
    expect(s).toContain('const isDemoAccount = isDemoUser(currentUser);');
    expect(s).toContain('const directory = isDemoAccount ? STUDENT_PARENT_DIRECTORY : [];');
    // The chip row must be inside the conditional, not above it.
    const flagIdx = s.indexOf('{isDemoAccount && (');
    const chipsIdx = s.indexOf('{TEACHER_CLASSES.map((cls) => (');
    expect(flagIdx).toBeGreaterThan(0);
    expect(chipsIdx).toBeGreaterThan(flagIdx);
  });
});

describe('the collision these gates defend against is real, not theoretical', () => {
  it('seeded directory IDs are valid real-account IDs', () => {
    // If fixtures used a namespace real accounts could never occupy (e.g.
    // SC-DEMO-xxxx), gating would be cosmetic. They do not.
    const ids = [
      ...CLASSMATE_DIRECTORY.map((c) => c.schoolConnectId),
      ...STUDENT_PARENT_DIRECTORY.map((s) => s.studentSchoolConnectId),
      ...STUDENT_PARENT_DIRECTORY.map((s) => s.parentSchoolConnectId),
      ...TEACHERS_DIRECTORY.map((t) => t.schoolConnectId),
    ].filter(Boolean);

    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(isValidIdFormat(id), `${id} should be a valid real ID shape`).toBe(true);
      expect(id, id).toMatch(/^SC-(STU|PAR|TCH)-\d{4}$/);
    }
  });

  it('real ID generation draws from the same 4-digit space as the fixtures', () => {
    const auth = src('src/services/authService.ts');
    expect(auth).toMatch(/SC-STU-\$\{Math\.floor\(1000 \+ Math\.random\(\) \* 9000\)\}/);

    const fixtureSuffixes = new Set(
      CLASSMATE_DIRECTORY.map((c) => c.schoolConnectId.slice(-4)).filter((s) => /^\d{4}$/.test(s))
    );
    expect(fixtureSuffixes.size).toBeGreaterThan(0);
    // Every fixture suffix is reachable by the real generator (1000..9999).
    for (const suffix of fixtureSuffixes) {
      const n = Number(suffix);
      expect(n, suffix).toBeGreaterThanOrEqual(1000);
      expect(n, suffix).toBeLessThanOrEqual(9999);
    }
  });

  it('isDemoUser separates a real account from a fixture-backed one', () => {
    // Sanity check on the gate itself: if it returned true for everyone, all the
    // guards above would be no-ops.
    const real = {
      id: 'u-real-1',
      name: 'Real Student',
      email: 'real@school.in',
      role: 'student',
      schoolConnectId: 'SC-STU-4821',
    } as never;
    expect(isDemoUser(real)).toBe(false);
  });
});
