/**
 * @vitest-environment jsdom
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Renders the real component, not just its helpers. What matters:
 *
 *   - the Subject dropdown comes from THIS user's data (syllabus + attempts),
 *     not from a hardcoded Physics/Chemistry/Maths list;
 *   - the student can add their own subject and it is selected immediately;
 *   - Generate sends the chosen tool/subject/level/topic to the server route;
 *   - a quiz result becomes interactive cards with an explanation on answer.
 */

const runStudyTool = vi.fn();
const role = vi.hoisted(() => ({ value: 'student' }));

vi.mock('../../../services/freeaiStudyService', () => ({
  runStudyTool: (...args: unknown[]) => runStudyTool(...(args as [])),
}));

vi.mock('../../../context/AppContext', () => {
  const context = {
    currentUser: {
      id: 'stu-1',
      get role() { return role.value; },
      name: 'Test Student',
      standardClass: 'Class 11',
      targetExam: 'JEE Main',
    },
    syllabus: [{ subject: 'Physics', standardClass: 'Class 11' }, { subject: 'Chemistry', standardClass: 'Class 11' }],
    testAttempts: [{ subjectScores: { Physics: {}, Biology: {} } }],
    questions: [{ subject: 'Mathematics' }],
    childMirror: {},
  };
  return { useApp: () => context };
});

vi.mock('../../../context/StudyContext', () => ({
  useStudy: () => ({ addFlashcard: vi.fn(() => ({ id: 'card-1' })) }),
}));

vi.mock('../../../services/freeaiService', () => ({
  freeaiTts: vi.fn(async () => new Blob(['audio'])),
}));

import { AIStudyTools } from '../AIStudyTools';
import { AIStudyTools as AIStudyToolsDesk } from '../AIStudyToolsDesk';
import { saveUserByokGeminiKey } from '../../../services/monetizationService';

beforeEach(() => {
  role.value = 'student';
  runStudyTool.mockReset();
  // jsdom has no matchMedia — `useReducedMotion()` needs it.
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    (window as any).matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
  }
  window.localStorage.clear();
  // jsdom does not implement media playback; the component relies on play().
  (window as any).HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  (window as any).HTMLMediaElement.prototype.pause = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The page asks /api/ai/status once so it can warn before the student waits. */
function stubAiStatus(payload: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: any) => {
      if (String(url).includes('/api/ai/status')) {
        return { ok: true, json: async () => payload } as unknown as Response;
      }
      throw new Error(`unexpected fetch: ${url}`);
    })
  );
}

describe('AIStudyTools', () => {
  it('builds the subject list from the student’s own data', () => {
    render(<AIStudyTools />);
    const select = screen.getByLabelText('Subject') as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.value);

    // Physics + Chemistry from the syllabus, Biology from a test attempt,
    // Mathematics from the question bank — and the "+ Add" entry.
    expect(options).toContain('Physics');
    expect(options).toContain('Chemistry');
    expect(options).toContain('Biology');
    expect(options).toContain('Mathematics');
    expect(options).toContain('__add_new__');
  });

  it('explains how to enable Generate when no topic has been entered', () => {
    render(<AIStudyTools />);
    const generate = screen.getByRole('button', { name: 'Generate Explain' });
    expect((generate as HTMLButtonElement).disabled).toBe(true);
    expect(generate.getAttribute('aria-describedby')).toBe('ai-study-generate-help');
    expect(screen.getByText(/Pehle topic ya question likhein/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'Torque' } });
    expect((generate as HTMLButtonElement).disabled).toBe(false);
    expect(generate.hasAttribute('aria-describedby')).toBe(false);
  });

  it('starts in Auto, permits manual selection, and resets to Auto after a refresh', () => {
    const view = render(<AIStudyTools />);
    const subject = screen.getByLabelText('Subject') as HTMLSelectElement;
    expect(subject.value).toBe('');
    fireEvent.change(subject, { target: { value: 'Chemistry' } });
    expect(subject.value).toBe('Chemistry');
    fireEvent.change(subject, { target: { value: '' } });
    expect(subject.value).toBe('');
    fireEvent.change(subject, { target: { value: 'Physics' } });
    view.unmount();
    render(<AIStudyTools />);
    expect((screen.getByLabelText('Subject') as HTMLSelectElement).value).toBe('');
  });

  it.each([
    ['explain', 'Explain', 'What is photosynthesis?', 'Biology'],
    ['solve', 'Step-by-Step Solve', 'Solve 2x + 4 = 10', 'Mathematics'],
  ])('generates %s without forcing Physics and displays the detected subject', async (task, label, topic, subject) => {
    runStudyTool.mockResolvedValue({ task, kind: 'text', subject, text: '## Worked answer\nHere is the explanation.' });
    render(<AIStudyTools />);
    if (task === 'solve') fireEvent.click(screen.getByRole('button', { name: /Step-by-Step Solve/ }));
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: topic } });
    fireEvent.click(screen.getByRole('button', { name: `Generate ${label}` }));
    await screen.findByText('Worked answer');
    expect(runStudyTool).toHaveBeenCalledWith(
      expect.objectContaining({ task, topic, subject: '' }), expect.anything()
    );
    expect(screen.getAllByText(subject).some((node) => node.tagName === 'SPAN')).toBe(true);
    // Detection is not made sticky: the next question can be a different subject.
    expect((screen.getByLabelText('Subject') as HTMLSelectElement).value).toBe('');
  });

  it.each(['teacher', 'institution_admin'])('renders %s AI answers with theme-aware colors while preserving tool interaction', async (userRole) => {
    role.value = userRole;
    runStudyTool.mockResolvedValue({ task: 'explain', kind: 'text', subject: 'Physics', text: '## Worked answer\nGravity pulls objects.' });
    const { container } = render(<AIStudyTools />);
    expect(container.querySelector('[data-ai-study-form]')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'Gravity' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate Explain' }));
    await screen.findByText('Worked answer');
    const answer = container.querySelector('[data-ai-study-result] [data-ai-answer-body]');
    expect(answer?.className).toContain('dark:text-slate-100');
    expect(answer?.textContent).toContain('Gravity pulls objects.');
  });

  it('switching from Explain to Solve cancels a pending request and ignores its late answer', async () => {
    let finishOld!: (value: unknown) => void;
    runStudyTool.mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }));
    render(<AIStudyTools />);
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'Solve 2x = 6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate Explain' }));
    const oldSignal = runStudyTool.mock.calls[0][1].signal as AbortSignal;
    fireEvent.click(screen.getByRole('button', { name: /Step-by-Step Solve/ }));
    expect(oldSignal.aborted).toBe(true);
    expect((screen.getByLabelText('Topic / Question') as HTMLTextAreaElement).value).toBe('');
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'Solve 2x = 6' } });
    runStudyTool.mockResolvedValueOnce({ task: 'solve', kind: 'text', subject: 'Mathematics', text: '## Solution\nx = 3' });
    fireEvent.click(screen.getByRole('button', { name: 'Generate Step-by-Step Solve' }));
    await screen.findByText('Solution');
    await act(async () => finishOld({ task: 'explain', kind: 'text', text: 'Stale explanation' }));
    expect(screen.queryByText('Stale explanation')).toBeNull();
    expect(screen.getByText('Solution')).toBeTruthy();
  });

  it('builds the level list from the student’s class and exam', () => {
    render(<AIStudyTools />);
    const select = screen.getByLabelText('Level / Class') as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.value);
    expect(options).toContain('Class 11');
    expect(options).toContain('JEE Main');
  });

  it('lets the student add their own subject and selects it right away', async () => {
    render(<AIStudyTools />);
    const select = screen.getByLabelText('Subject') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: '__add_new__' } });

    const input = await screen.findByPlaceholderText('e.g. Computer Science');
    fireEvent.change(input, { target: { value: 'Computer Science' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => {
      const after = screen.getByLabelText('Subject') as HTMLSelectElement;
      expect(after.value).toBe('Computer Science');
      expect(Array.from(after.options).map((o) => o.value)).toContain('Computer Science');
    });
  });

  it('warns up front when no AI provider is configured on the server', async () => {
    stubAiStatus({ configured: false });
    render(<AIStudyTools />);
    await waitFor(() => expect(screen.getByText(/AI is server par abhi configured nahi hai/)).toBeTruthy());
  });

  it('stays quiet when a provider is configured', async () => {
    stubAiStatus({ configured: true, model: 'qwen7b' });
    render(<AIStudyTools />);
    // Give the status call a chance to land before asserting it said nothing.
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText(/AI is server par abhi configured nahi hai/)).toBeNull();
  });

  it('sends the chosen tool, subject, level and topic to the server route', async () => {
    runStudyTool.mockResolvedValue({
      task: 'explain',
      kind: 'text',
      subject: 'Physics',
      level: 'Class 11',
      model: 'qwen7b',
      provider: 'freeai',
      text: '## Idea\nTorque is $\\tau = rF$.',
    });

    render(<AIStudyTools />);
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Physics' } });
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'What is torque?' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate Explain/i }));

    await waitFor(() => expect(runStudyTool).toHaveBeenCalledTimes(1));
    expect(runStudyTool).toHaveBeenCalledWith(
      expect.objectContaining({ task: 'explain', subject: 'Physics', level: 'Class 11', topic: 'What is torque?' }),
      // Second argument carries the AbortController signal used to abandon a
      // stale request when the student asks for something else.
      expect.objectContaining({ signal: expect.anything() })
    );

    // The answer is rendered, heading and all.
    await waitFor(() => expect(screen.getByText('Idea')).toBeTruthy());
  });

  it('renders every study tool as an equal-sized selector tile and marks the active one', () => {
    render(<AIStudyTools />);

    const tiles = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-study-tool]'));
    expect(tiles).toHaveLength(10);
    tiles.forEach((tile) => {
      // The picker has one shared geometry, so long labels/descriptions cannot
      // turn a single tool into a differently sized button.
      expect(tile.className).toContain('h-full');
      expect(tile.className).toContain('min-h-28');
      expect(tile.className).toContain('w-full');
    });
    const explain = document.querySelector<HTMLButtonElement>('[data-study-tool="explain"]');
    const quiz = document.querySelector<HTMLButtonElement>('[data-study-tool="quiz"]');
    expect(explain).toBeTruthy();
    expect(quiz).toBeTruthy();
    expect(explain?.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(quiz as HTMLButtonElement);
    expect(explain?.getAttribute('aria-pressed')).toBe('false');
    expect(quiz?.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows the count control only for countable tools', () => {
    render(<AIStudyTools />);
    // Explain (default) is not countable…
    expect(screen.queryByText('Questions')).toBeNull();
    // …switch to Quiz and it appears.
    fireEvent.click(screen.getByRole('button', { name: /Quiz/ }));
    expect(screen.getByText('Questions')).toBeTruthy();
  });

  it('turns a quiz result into interactive cards with an explanation', async () => {
    runStudyTool.mockResolvedValue({
      task: 'quiz',
      kind: 'quiz',
      subject: 'Physics',
      level: 'Class 11',
      model: 'qwen7b',
      provider: 'freeai',
      questions: [
        {
          question: 'What is 2+2?',
          options: ['3', '4', '5', '6'],
          answerIndex: 1,
          explanation: 'basic addition',
        },
      ],
    });

    render(<AIStudyTools />);
    fireEvent.click(screen.getByRole('button', { name: /Quiz/ }));
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'arithmetic' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate Quiz/i }));

    await waitFor(() => expect(screen.getByText('What is 2+2?')).toBeTruthy());
    // Pick the wrong option (the "3" in the count dropdown is a different
    // element, so match the option button by its "A. 3" label).
    const wrong = screen
      .getAllByRole('button')
      .find((b) => (b.textContent || '').replace(/\s+/g, '').startsWith('A.3'));
    expect(wrong).toBeTruthy();
    fireEvent.click(wrong as HTMLElement);
    await waitFor(() => expect(screen.getByText(/Explanation:/)).toBeTruthy());
    expect(screen.getByText(/Score: 0\/1/)).toBeTruthy();
  });

  it('surfaces a provider error instead of leaving the student guessing', async () => {
    runStudyTool.mockRejectedValue(new Error('AI Study Tools is band hai: FREEAI_API_KEY server par set nahi hai.'));

    render(<AIStudyTools />);
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate Explain/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('FREEAI_API_KEY');
  });

  it('plays the clip after Sunen instead of leaving a silent player', async () => {
    stubAiStatus({ configured: true, model: 'qwen7b' });
    runStudyTool.mockResolvedValue({
      task: 'explain',
      kind: 'text',
      subject: 'Physics',
      level: 'Class 11',
      model: 'qwen7b',
      text: 'Torque is the turning effect of a force.',
    });

    render(<AIStudyTools />);
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'torque' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate Explain/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Sunen/i })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Sunen/i }));

    // "Listen" should actually start playback, not just mount a <audio> tag.
    await waitFor(() => expect((window as any).HTMLMediaElement.prototype.play).toHaveBeenCalled());
  });
});


describe.each([['standard', AIStudyTools], ['desk', AIStudyToolsDesk]] as const)('%s study history sessions', (_name, Tools) => {
  it('prunes persisted expired results on entry without automatically opening a result', () => {
    const now = Date.now();
    const recent = { id: 'recent', task: 'explain', topic: 'Recent topic', subject: '', level: '', at: new Date(now).toISOString(), result: { task: 'explain', kind: 'text', text: 'Saved answer' } };
    localStorage.setItem('sc_ai_study_history_stu-1', JSON.stringify([
      recent, { ...recent, id: 'old', topic: 'Expired topic', at: new Date(now - 7 * 86400000).toISOString() },
    ]));
    render(<Tools />);
    expect(JSON.parse(localStorage.getItem('sc_ai_study_history_stu-1')!)).toEqual([recent]);
    expect(screen.queryByText('Saved answer')).toBeNull();
    expect((screen.getByLabelText('Topic / Question') as HTMLTextAreaElement).value).toBe('');
  });

  it('clicking even the currently selected tool starts a blank session', async () => {
    runStudyTool.mockResolvedValueOnce({ task: 'explain', kind: 'text', text: 'Previous answer' });
    render(<Tools />);
    fireEvent.change(screen.getByLabelText('Topic / Question'), { target: { value: 'Old question' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate Explain' }));
    await screen.findByText('Previous answer');
    fireEvent.click(screen.getByRole('button', { name: /^Explain /, pressed: true }));
    await waitFor(() => expect(screen.queryByText('Previous answer')).toBeNull());
    expect((screen.getByLabelText('Topic / Question') as HTMLTextAreaElement).value).toBe('');
    expect(JSON.parse(localStorage.getItem('sc_ai_study_history_stu-1')!)).toHaveLength(1);
  });
});


/**
 * "AI tool me bhi btao ki kon sa key use ho rha hai" (2026-10-27).
 *
 * The page spends the `aiTools` allowance and can be answered by the student's
 * own key, a community key, the campus key or the platform key — and it showed
 * none of that. Both layouts must carry the same badge the AI chat does.
 */
describe.each([['standard', AIStudyTools], ['desk', AIStudyToolsDesk]] as const)(
  '%s AI Study Tools key badge',
  (_name, Tools) => {
    it('names the student’s own key when one is saved', async () => {
      saveUserByokGeminiKey('stu-1', 'AIzaSyD-ownKeyForStudyTools1234567890abcdefgh');
      render(<Tools />);

      const chip = await waitFor(() => {
        const el = document.querySelector('[data-ai-key-source]');
        expect(el).toBeTruthy();
        return el as HTMLElement;
      });
      expect(chip.getAttribute('data-ai-key-source')).toBe('own');
      expect(chip.textContent).toMatch(/own key/i);
      // The meter is real, not a claim of "unlimited".
      expect(chip.getAttribute('title')).not.toMatch(/unlimited/i);
    });

    it('falls back to the platform key when no key of any kind is saved', async () => {
      render(<Tools />);
      const chip = await waitFor(() => {
        const el = document.querySelector('[data-ai-key-source]');
        expect(el).toBeTruthy();
        return el as HTMLElement;
      });
      expect(chip.getAttribute('data-ai-key-source')).toBe('platform');
      expect(chip.textContent).toMatch(/platform/i);
    });
  },
);
