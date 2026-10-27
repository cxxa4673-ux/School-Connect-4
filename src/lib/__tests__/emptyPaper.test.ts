import { describe, expect, it } from 'vitest';
import { hasNoPaperContent, isRenderablePaper, type PaperShape } from '../emptyPaper';

/**
 * The 2026-10-27 empty-paper guard must be driven by an EXPLICIT zero
 * `questionCount`, never by `questions: []` alone: in cloud mode the
 * `tests_readable` view hides the embedded paper, so every healthy published
 * test arrives in the browser with `questions: []`. Hiding those would empty
 * the whole student catalogue (caught by the full suite on the first attempt).
 */
describe('emptyPaper — only a confirmed zero-count paper is empty', () => {
  it('a published paper with questionCount = 0 and no embedded questions is empty', () => {
    expect(
      hasNoPaperContent({ questions: [], questionCount: 0, status: 'published' }),
    ).toBe(true);
  });

  it('an ABSENT questionCount is not evidence of an empty paper', () => {
    expect(hasNoPaperContent({ questions: [], questionCount: undefined, status: 'published' })).toBe(false);
    expect(hasNoPaperContent({ questions: [] })).toBe(false);
  });

  it('a real paper whose embedded questions are hidden by tests_readable stays visible', () => {
    expect(hasNoPaperContent({ questions: [], questionCount: 30, status: 'published' })).toBe(false);
    expect(
      isRenderablePaper({ questions: [], questionCount: 30, status: 'published' }, false),
    ).toBe(true);
  });

  it('a locally built paper with embedded questions is never empty', () => {
    expect(
      hasNoPaperContent({
        questions: [{ id: 'q1' } as never],
        questionCount: 1,
        status: 'published',
      }),
    ).toBe(false);
  });

  it('staff see empty papers (diagnosis) and drafts are never hidden', () => {
    const empty: PaperShape = { questions: [], questionCount: 0, status: 'published' };
    expect(isRenderablePaper(empty, false)).toBe(false);
    expect(isRenderablePaper(empty, true)).toBe(true);
    expect(isRenderablePaper({ questions: [], questionCount: 0, status: 'draft' }, false)).toBe(true);
  });
});
