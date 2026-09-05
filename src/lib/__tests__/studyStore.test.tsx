/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { useStudy } from '../../context/StudyContext';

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

let clockOffset = 0;
const realNow = Date.now;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  sessionStorage.setItem('sc_dev_demo', '1');
  cleanup();
  clockOffset = 0;
  vi.spyOn(Date, 'now').mockImplementation(() => realNow() + clockOffset);
});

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
  return (
    <div>
      <span data-testid="cards">{s.flashcards.length}</span>
      <span data-testid="undoable">{String(s.canUndo)}</span>
      <span data-testid="sessions">{s.studySessions.length}</span>
      <span data-testid="reps">{String(s.flashcards[0]?.repetitions ?? 'x')}</span>
      <button onClick={() => { const c = s.addFlashcard({ front: 'F', back: 'B', deck: 'Probe' }); document.title = c ? `ok:${c.id}` : 'null'; }}>add</button>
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
  it('addFlashcard hands back the card it saved', async () => {
    const { findByTestId } = await mount();
    const before = Number((await findByTestId('cards')).textContent);
    click('add');
    expect(document.title).toMatch(/^ok:fc_/);
    expect(Number(screen.getByTestId('cards').textContent)).toBe(before + 1);
  });

  it('importQuestionAsCard is true once and false for the duplicate', async () => {
    await mount();
    click('import');
    expect(document.title).toBe('true:false');
  });

  it('a review schedules, and one undo rolls exactly that review back', async () => {
    await mount();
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
