/**
 * The app ships NO fake data. This file is the guard that keeps it that way.
 *
 * School Connect used to bundle a seed dataset (`src/data/mockData.ts`) and a
 * labelled sample scorecard (`src/data/sampleScorecard.ts`): showcase students,
 * teachers, parents, classes, chat channels, attempts, marketplace products, a
 * pre-filled syllabus and starter flashcards/mind maps. Because those fixtures
 * used School-Connect IDs drawn from the SAME `SC-STU-1000..9999` space
 * `authService` mints real ones from, a whole gating layer (`isDemoUser`,
 * `stripDemoRecords`, `DEMO_RECORD_IDS`) existed purely to keep them away from
 * real accounts.
 *
 * All of it is deleted. The product now starts every account empty and fills up
 * from real usage only. These tests fail loudly if any of it creeps back.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.join(process.cwd(), 'src');

const listSourceFiles = (dir: string, out: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === '__tests__' || entry === 'node_modules') continue;
      listSourceFiles(full, out);
      continue;
    }
    if (/\.(ts|tsx)$/.test(entry) && !/\.test\.tsx?$/.test(entry)) out.push(full);
  }
  return out;
};

const SOURCE_FILES = listSourceFiles(SRC);
const rel = (abs: string) => path.relative(process.cwd(), abs);
const read = (abs: string) => readFileSync(abs, 'utf8');

describe('the seed data modules are gone', () => {
  it.each(['src/data/mockData.ts', 'src/data/sampleScorecard.ts'])('%s does not exist', (p) => {
    expect(existsSync(path.join(process.cwd(), p)), `${p} must stay deleted`).toBe(false);
  });

  it('nothing imports them', () => {
    const offenders = SOURCE_FILES.filter((f) =>
      /from\s+['"][^'"]*data\/(mockData|sampleScorecard)['"]/.test(read(f))
    ).map(rel);
    expect(offenders).toEqual([]);
  });

});

describe('no fixture symbol survives anywhere in the app source', () => {
  /** Every export the deleted seed modules used to provide, plus its gating layer. */
  const BANNED = [
    'INITIAL_PROFILES',
    'INITIAL_SYLLABUS',
    'CLASSMATE_DIRECTORY',
    'TEACHERS_DIRECTORY',
    'STUDENT_PARENT_DIRECTORY',
    'TEACHER_CLASSES',
    'SAMPLE_QUESTIONS',
    'SAMPLE_SCORECARD_TEST',
    'SAMPLE_SCORECARD_ATTEMPT',
    'STARTER_CARDS',
    'STARTER_MAPS',
    'isDemoUser',
    'isDemoRecord',
    'stripDemoRecords',
    'DEMO_USER_IDS',
    'DEMO_EMAILS',
    'DEMO_RECORD_IDS',
    'isDemoSessionActive',
  ];

  it.each(BANNED)('%s is not referenced', (symbol) => {
    const pattern = new RegExp(`\\b${symbol}\\b`);
    const offenders = SOURCE_FILES.filter((f) => pattern.test(read(f))).map(rel);
    expect(offenders, `${symbol} came back in: ${offenders.join(', ')}`).toEqual([]);
  });
});

describe('no hard-coded person is embedded in the source', () => {
  /**
   * A School-Connect ID written as a property value or a bare array entry is a
   * fixture. IDs inside placeholder text, labels, error messages and comments
   * are documentation for the user and stay allowed.
   */
  const FIXTURE_ID = /(?::\s*|^\s*|\[\s*|,\s*)['"`]SC-(?:STU|TCH|PAR|INS)-\d{4}['"`]\s*[,;)\]}]?\s*$/;

  it('no SC-ID literal is assigned as data', () => {
    const offenders: string[] = [];
    for (const file of SOURCE_FILES) {
      read(file)
        .split('\n')
        .forEach((line, i) => {
          // Strip trailing line comments first: `// e.g. 'SC-STU-4821'` is docs.
          const text = line.replace(/\/\/.*$/, '').trim();
          if (!text || text.startsWith('*') || text.startsWith('/*')) return;
          if (FIXTURE_ID.test(text)) offenders.push(`${rel(file)}:${i + 1} ${text}`);
        });
    }
    expect(offenders, `hard-coded account ID(s):\n${offenders.join('\n')}`).toEqual([]);
  });

  it('the real ID generator still owns the whole 4-digit space', () => {
    // The fixtures used to collide with this range — that was the original
    // reason the gating layer existed. With nothing bundled, the range is free.
    const auth = read(path.join(SRC, 'services/authService.ts'));
    expect(auth).toMatch(/SC-STU-\$\{Math\.floor\(1000 \+ Math\.random\(\) \* 9000\)\}/);
  });
});

describe('a new account owns nothing until it creates something', () => {
  it('flashcards and mind maps initialise empty', () => {
    const study = read(path.join(SRC, 'context/StudyContext.tsx'));
    expect(study).not.toMatch(/seedCards\s*\(|seedMaps\s*\(/);
    // No bundled content means the only source of cards/maps is the user.
    expect(study).not.toMatch(/const\s+(STARTER|SEED|DEMO)_/);
  });

  it('the friend lookup always goes to the backend, never to a local table', () => {
    const study = read(path.join(SRC, 'context/StudyContext.tsx'));
    expect(study).toContain('findProfileBySchoolConnectId');
    expect(study).not.toMatch(/directory\s*\?\s*null\s*:/);
  });

  it('chat has no scripted auto-replies', () => {
    const app = read(path.join(SRC, 'context/AppContext.tsx'));
    expect(app).not.toMatch(/Auto-?Response Simulator/i);
  });
});
