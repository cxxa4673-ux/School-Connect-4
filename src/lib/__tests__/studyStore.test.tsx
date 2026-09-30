/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, cleanup, waitFor } from '@testing-library/react';
import { useStudy, mergeMindMaps } from '../../context/StudyContext';
import { isDue } from '../studyKit';

/**
 * Study store contract tests.
 *
 * These pin the two things the previous implementation got wrong, both invisible
 * to a render-only test:
 *
 *  1. Actions that ANSWER the caller (`addFlashcard`, `importQuestionAsCard`,
 *     `undoLastReview`, `stopFocus`) must return the truth *synchronously*. When
 *     they read a value assigned inside a `setState` updater, the updater has not
 *     run yet and the answer is the initial `null`/`false`/`0` — the bookmark
 *     queue then says "already a flashcard" about a card it had just created, and
 *     a finished focus block reports "0 minutes".
 *  2. A `setState` must not be called from inside another updater. StrictMode
 *     invokes updaters twice, so a review pushed two undo entries and a stopped
 *     timer logged its session twice.
 */

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

vi.mock('../../services/aiService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/aiService')>();
  return {
    ...actual,
    generateStudyContent: vi.fn(async () => ({
      ok: false,
      reason: 'no-provider',
      error: 'No provider configured',
      flashcards: [],
      mindmap: null,
    })),
  };
});

let clockOffset = 0;
const realNow = Date.now;

/**
 * The signed-in account these tests run as.
 *
 * The suite used to run as the seeded demo student (`sc_dev_demo` + the
 * bundled `user_stu_1` profile with starter cards and starter maps). Nothing
 * is bundled any more, so each test creates a REAL local account first — which
 * is also the honest setup: every id and storage key below is derived from it.
 */
let uid = '';

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  cleanup();
  clockOffset = 0;

  const auth = await import('../../services/authService');
  const email = `study.store.${realNow()}@local.test`;
  const res = await auth.signup({
    email,
    password: 'Str0ng!passw0rd',
    name: 'Study Student',
    role: 'student',
    accountType: 'independent',
    targetExam: 'JEE Main',
  });
  await auth.verifyEmailOtp(email, res.devOtp as string);
  uid = auth.restoreLocalSession()?.id || '';
  expect(uid).toBeTruthy();

  vi.spyOn(Date, 'now').mockImplementation(() => realNow() + clockOffset);
});

/** Per-account localStorage key: every collection is scoped to its owner. */
const stored = <T,>(key: string): T[] =>
  JSON.parse(localStorage.getItem(`sc_${key}_${uid}`) || '[]') as T[];

afterEach(() => {
  vi.restoreAllMocks();
});

const question = (id: string) =>
  ({
    id,
    subject: 'Physics',
    chapter: 'Ray Optics',
    examType: 'JEE Main',
    year: 2024,
    questionText: `Question ${id}`,
    options: ['a', 'b', 'c', 'd'],
    correctOptionIndex: 1,
    explanation: 'Because the lens formula says so.',
    difficulty: 'Medium',
  }) as any;

const Harness = () => {
  const s = useStudy();
  const firstMap = s.mindMaps[0];
  const firstBranch = firstMap?.nodes.find((node) => node.parentId === 'root');
  return (
    <div>
      <span data-testid="cards">{s.flashcards.length}</span>
      <span data-testid="first-card-id">{s.flashcards[0]?.id || ''}</span>
      <span data-testid="undoable">{String(s.canUndo)}</span>
      <span data-testid="sessions">{s.studySessions.length}</span>
      <span data-testid="reps">{String(s.flashcards[0]?.repetitions ?? 'x')}</span>
      <span data-testid="probe-due">{s.flashcards.filter((c) => c.deck === 'Probe' && isDue(c)).length}</span>
      <span data-testid="other-due">{s.flashcards.filter((c) => c.deck !== 'Probe' && isDue(c)).length}</span>
      <span data-testid="maps">{s.mindMaps.length}</span>
      <span data-testid="newest-map-title">{s.mindMaps[0]?.title || ''}</span>
      <span data-testid="newest-map-root-note">{s.mindMaps[0]?.nodes.find((node) => node.parentId === null)?.note || ''}</span>
      <span data-testid="branch-note">{firstBranch?.note || ''}</span>
      <span data-testid="branch-label">{firstBranch?.label || ''}</span>
      <span data-testid="branch-name">{firstBranch?.name || ''}</span>
      <button onClick={() => { const c = s.addFlashcard({ front: 'F', back: 'B', deck: 'Probe' }); document.title = c ? `ok:${c.id}` : 'null'; }}>add</button>
      <button
        onClick={() => {
          const map = s.createMindMap({ title: 'Probe Map', subject: 'Physics', rootLabel: 'Probe Root' });
          s.addMindMapNode(map.id, 'root', 'Probe Branch');
        }}
      >
        seed map
      </button>
      <button onClick={() => s.resetScheduling('Probe')}>reset probe</button>
      <button
        onClick={() => {
          if (firstMap && firstBranch) s.updateMindMapNode(firstMap.id, firstBranch.id, { note: 'Persisted branch detail' });
        }}
      >
        save map note
      </button>
      <button
        onClick={() => {
          if (firstMap && firstBranch) s.updateMindMapNode(firstMap.id, firstBranch.id, { name: 'Renamed Branch Label' });
        }}
      >
        rename branch
      </button>
      <button
        onClick={() => {
          void s.generateMindMapWithAI('Ray Optics', 'Physics').then((result) => {
            document.title = `${result.ok}:${result.mapId || 'none'}:${result.message}`;
          });
        }}
      >
        generate map
      </button>
      <button
        onClick={() => {
          void s.generateMindMapWithAI('Zorbian Flux Theory', 'Physics').then((result) => {
            document.title = `${result.ok}:${result.mapId || 'none'}:${result.message}`;
          });
        }}
      >
        generate unknown map
      </button>
      <button
        onClick={() => {
          void s.importEditorialMindMap('chem-coordination').then((result) => {
            document.title = `${result.ok}:${result.mapId || 'none'}:${result.message}`;
          });
        }}
      >
        import editorial map
      </button>
      <button
        onClick={() => {
          const first = s.importQuestionAsCard(question('qq1'), 'Probe');
          const second = s.importQuestionAsCard(question('qq1'), 'Probe');
          document.title = `${first}:${second}`;
        }}
      >
        import
      </button>
      <button
        onClick={() => {
          const cards = [
            { key: 'f0', front: 'Lens formula?', back: '1/v − 1/u = 1/f', formula: '1/v − 1/u = 1/f', subject: 'Physics' as const, difficulty: 'High Yield' as const },
            { key: 'n0', front: 'Sign convention', back: '• Cartesian\n• Left negative', subject: 'Physics' as const, difficulty: 'Frequently Asked' as const },
          ];
          const first = s.importLibraryCards(cards, 'Ray Optics', 'lib_phy-ray-optics');
          const second = s.importLibraryCards(cards, 'Ray Optics', 'lib_phy-ray-optics');
          document.title = `${first.added}/${first.existing}:${second.added}/${second.existing}`;
        }}
      >
        import library
      </button>
      <span data-testid="library-ids">{s.flashcards.filter((c) => c.id.startsWith('fc_lib_')).map((c) => c.id).join(',')}</span>
      <span data-testid="hydrated">{String(s.cardsHydrated)}</span>
      <button
        onClick={() => {
          const target = s.flashcards[0];
          const res = target ? s.reviewFlashcard(target.id, 'good') : null;
          document.title = res ? `due:${res.intervalDays}` : 'none';
        }}
      >
        review
      </button>
      <button onClick={() => { document.title = String(s.undoLastReview()); }}>undo</button>
      <button
        onClick={() => {
          s.startFocus({ minutes: 45, topic: 'Optics' });
          clockOffset = 47 * 60_000; // 47 minutes on the clock
          const minutes = s.stopFocus();
          document.title = `min:${minutes}`;
        }}
      >
        focus
      </button>
    </div>
  );
};

const mount = async () => {
  const { AppProvider } = await import('../../context/AppContext');
  const { StudyProvider } = await import('../../context/StudyContext');
  let utils!: ReturnType<typeof render>;
  await act(async () => {
    utils = render(
      <React.StrictMode>
        <AppProvider>
          <StudyProvider>
            <Harness />
          </StudyProvider>
        </AppProvider>
      </React.StrictMode>
    );
  });
  return utils;
};

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('study store return contract', () => {
  it('imports library decks idempotently under deterministic per-user ids', async () => {
    await mount();
    expect(screen.getByTestId('hydrated').textContent).toBe('true');
    const before = Number(screen.getByTestId('cards').textContent);
    document.title = '';
    click('import library');
    await waitFor(() => expect(document.title).toBe('2/0:0/2'));
    expect(Number(screen.getByTestId('cards').textContent)).toBe(before + 2);
    const ids = screen.getByTestId('library-ids').textContent!.split(',');
    expect(ids).toEqual([`fc_lib_${uid}_lib_phy-ray-optics_f0`, `fc_lib_${uid}_lib_phy-ray-optics_n0`]);
    // A second click must not add anything (StrictMode double-invocation included).
    document.title = '';
    click('import library');
    await waitFor(() => expect(document.title).toBe('0/2:0/2'));
    expect(Number(screen.getByTestId('cards').textContent)).toBe(before + 2);
  });

  it('a brand-new account owns no flashcards and no mind maps', async () => {
    // The app used to hand every new account six starter cards and two starter
    // maps. A student's Revise screen must show only what the student made.
    await mount();
    expect(screen.getByTestId('cards').textContent).toBe('0');
    expect(screen.getByTestId('maps').textContent).toBe('0');
    expect(screen.getByTestId('first-card-id').textContent).toBe('');
  });

  it('every card a student creates is stored under that student\'s own key', async () => {
    await mount();
    click('add');

    const persisted = stored<{ id: string; userId: string }>('flashcards');
    expect(persisted.length).toBe(1);
    expect(persisted.every((card) => card.userId === uid)).toBe(true);
    // Nothing is written to the old device-wide key any more.
    expect(localStorage.getItem('sc_flashcards')).toBeNull();
  });

  it('addFlashcard hands back the card it saved', async () => {
    const { findByTestId } = await mount();
    const before = Number((await findByTestId('cards')).textContent);
    click('add');
    expect(document.title).toMatch(/^ok:fc_/);
    expect(Number(screen.getByTestId('cards').textContent)).toBe(before + 1);
  });

  it('resetScheduling resets only the requested deck and makes it zero-due until tomorrow', async () => {
    await mount();
    click('add');
    expect(screen.getByTestId('probe-due').textContent).toBe('1');
    const otherBefore = screen.getByTestId('other-due').textContent;

    click('reset probe');

    expect(screen.getByTestId('probe-due').textContent).toBe('0');
    expect(screen.getByTestId('other-due').textContent).toBe(otherBefore);
    const persisted = stored<{ deck: string; dueAt: string }>('flashcards');
    expect(persisted.find((c) => c.deck === 'Probe')?.dueAt).toBeTruthy();
  });

  it('persists edited mind-map branch details across a provider remount', async () => {
    const mounted = await mount();
    click('seed map');
    click('save map note');
    expect(screen.getByTestId('branch-note').textContent).toBe('Persisted branch detail');

    await waitFor(() => {
      const saved = stored<{ nodes: Array<{ note?: string }> }>('mindMaps');
      expect(saved.some((map) => map.nodes.some((node) => node.note === 'Persisted branch detail'))).toBe(true);
    });

    mounted.unmount();
    await mount();
    expect(screen.getByTestId('branch-note').textContent).toBe('Persisted branch detail');
  });

  it('persists renamed branch/name and node label across save and remount', async () => {
    const mounted = await mount();
    click('seed map');
    click('rename branch');
    expect(screen.getByTestId('branch-label').textContent).toBe('Renamed Branch Label');
    expect(screen.getByTestId('branch-name').textContent).toBe('Renamed Branch Label');

    await waitFor(() => {
      const saved = stored<{ nodes: Array<{ label?: string; name?: string }> }>('mindMaps');
      expect(
        saved.some((map) =>
          map.nodes.some((node) => node.label === 'Renamed Branch Label' && node.name === 'Renamed Branch Label')
        )
      ).toBe(true);
    });

    mounted.unmount();
    await mount();
    expect(screen.getByTestId('branch-label').textContent).toBe('Renamed Branch Label');
    expect(screen.getByTestId('branch-name').textContent).toBe('Renamed Branch Label');
  });

  it('mergeMindMaps prevents stale overwrite bug when older branch snapshot rehydrates', () => {
    const localMap = {
      id: 'mm_test_1',
      userId: 'u1',
      title: 'Thermodynamics',
      subject: 'Physics' as const,
      createdAt: '2026-03-05T09:00:00.000Z',
      updatedAt: '2026-03-05T12:00:00.000Z', // local edit at 12:00
      nodes: [
        { id: 'root', label: 'Thermodynamics', parentId: null },
        { id: 'b1', label: 'Carnot Cycle (Renamed)', name: 'Carnot Cycle (Renamed)', parentId: 'root' },
      ],
    };

    const staleRemoteSnapshot = {
      id: 'mm_test_1',
      userId: 'u1',
      title: 'Thermodynamics',
      subject: 'Physics' as const,
      createdAt: '2026-03-05T09:00:00.000Z',
      updatedAt: '2026-03-05T10:00:00.000Z', // older remote snapshot at 10:00
      nodes: [
        { id: 'root', label: 'Thermodynamics', parentId: null },
        { id: 'b1', label: 'Old Carnot', name: 'Old Carnot', parentId: 'root' },
      ],
    };

    const merged = mergeMindMaps([localMap], [staleRemoteSnapshot]);
    expect(merged).toHaveLength(1);
    expect(merged[0].nodes.find((n) => n.id === 'b1')?.label).toBe('Carnot Cycle (Renamed)');
    expect(merged[0].nodes.find((n) => n.id === 'b1')?.name).toBe('Carnot Cycle (Renamed)');
  });

  it('falls back to the bundled School-Connect chapter map when the AI provider fails for a known chapter', async () => {
    await mount();
    const before = Number(screen.getByTestId('maps').textContent);
    click('generate map');

    await waitFor(() => expect(document.title).toMatch(/^true:mm_/));
    // The title flips as soon as the store resolves; the rendered count lands
    // on the next commit. Under a loaded full-suite run those two are not the
    // same tick, which made this assertion flaky — wait for the count too.
    await waitFor(() => expect(Number(screen.getByTestId('maps').textContent)).toBe(before + 1));
    // "Ray Optics" has an editorial map, so the student gets real content, not a scaffold.
    expect(screen.getByTestId('newest-map-title').textContent).toBe('Ray Optics and Optical Instruments');
    expect(screen.getByTestId('newest-map-root-note').textContent).toMatch(/School-Connect editorial map/i);
    expect(document.title).toMatch(/School-Connect map/i);
  });

  it('opens a clearly labelled editable local map when the AI fails for an unknown topic', async () => {
    await mount();
    const before = Number(screen.getByTestId('maps').textContent);
    document.title = '';
    click('generate unknown map');

    await waitFor(() => expect(document.title).toMatch(/^true:mm_/));
    // The title flips as soon as the store resolves; the rendered count lands
    // on the next commit. Under a loaded full-suite run those two are not the
    // same tick, which made this assertion flaky — wait for the count too.
    await waitFor(() => expect(Number(screen.getByTestId('maps').textContent)).toBe(before + 1));
    expect(screen.getByTestId('newest-map-title').textContent).toBe('Zorbian Flux Theory — Local Starter');
    expect(screen.getByTestId('newest-map-root-note').textContent).toMatch(/local starter outline/i);
    expect(document.title).toMatch(/editable local starter map/i);
  });

  it('imports a bundled chapter map as a persisted, editable map with branch notes', async () => {
    await mount();
    const before = Number(screen.getByTestId('maps').textContent);
    document.title = '';
    click('import editorial map');

    await waitFor(() => expect(document.title).toMatch(/^true:mm_/));
    // The title flips as soon as the store resolves; the rendered count lands
    // on the next commit. Under a loaded full-suite run those two are not the
    // same tick, which made this assertion flaky — wait for the count too.
    await waitFor(() => expect(Number(screen.getByTestId('maps').textContent)).toBe(before + 1));
    expect(screen.getByTestId('newest-map-title').textContent).toBe('Coordination Compounds');
    expect(document.title).toMatch(/Coordination Compounds/);
  });

  it('importQuestionAsCard is true once and false for the duplicate', async () => {
    await mount();
    click('import');
    expect(document.title).toBe('true:false');
  });

  it('a review schedules, and one undo rolls exactly that review back', async () => {
    await mount();
    click('add');
    expect(screen.getByTestId('reps').textContent).toBe('0');

    click('review');
    expect(document.title).toBe('due:1'); // first "Good" => 1 day
    expect(screen.getByTestId('reps').textContent).toBe('1');
    expect(screen.getByTestId('undoable').textContent).toBe('true');

    click('undo');
    expect(document.title).toBe('true');
    expect(screen.getByTestId('reps').textContent).toBe('0');
    // one review must mean exactly one undo — StrictMode double-invocation used to
    // push the snapshot twice, leaving a phantom second undo behind.
    expect(screen.getByTestId('undoable').textContent).toBe('false');
    click('undo');
    expect(document.title).toBe('false');
  });

  it('a finished focus block reports its minutes and logs exactly one session', async () => {
    const { findByTestId } = await mount();
    const before = Number((await findByTestId('sessions')).textContent);
    click('focus');
    expect(document.title).toBe('min:47');
    const after = Number(screen.getByTestId('sessions').textContent);
    expect(after - before).toBe(1); // StrictMode would have made this 2
  });
});
