import { evaluateMultiCorrect, normalizeIndices, type MarkResult } from './multiCorrect';

/** Official marking rules: https://jeeadv.ac.in/past_qps/2025_1_English.pdf
 * and https://jeeadv.ac.in/past_qps/2025_2_English.pdf. The bank IDs are not
 * paper question numbers; these lists map Q1..Q16 in each subject to IDs.
 * They contain no answer keys. Applies only to the complete named papers,
 * never to custom drills or other exams.
 */
const PREFIX = 'jee-adv-jee-advanced-2025-paper-';
const IDS: Record<1 | 2, Record<string, string>> = {
  1: {
    Physics: '011 010 004 013 005 014 016 012 006 009 008 015 003 007 001 002',
    Chemistry: '027 020 030 025 018 021 024 022 026 023 032 028 017 031 019 029',
    Mathematics: '045 044 038 041 033 037 034 042 048 043 040 036 035 046 039 047',
  },
  2: {
    Physics: '014 002 013 006 003 005 004 008 012 001 009 007 010 015 011 016',
    Chemistry: '029 027 019 017 021 028 023 018 030 026 032 022 031 025 024 020',
    Mathematics: '041 034 040 046 043 044 038 033 037 042 045 048 035 039 047 036',
  },
};

export interface AdvancedScheme { full: number; negative: number; multi: boolean }
export type PaperQuestion = { id: string; subject?: string | null; questionType?: string | null; question_type?: string | null };

export function isAdvanced2025Paper(testId: string): boolean {
  return testId === `${PREFIX}1-online` || testId === `${PREFIX}2-online`;
}

/** Returns null unless the complete, correctly typed paper is present. */
export function advanced2025Schemes(testId: string, questions: readonly PaperQuestion[]): Map<string, AdvancedScheme> | null {
  if (!isAdvanced2025Paper(testId) || questions.length !== 48) return null;
  const paper: 1 | 2 = testId === `${PREFIX}1-online` ? 1 : 2;
  const expected = new Map<string, { subject: string; type: string; scheme: AdvancedScheme }>();
  for (const [subject, suffixes] of Object.entries(IDS[paper])) {
    suffixes.split(' ').forEach((suffix, index) => {
      const number = index + 1;
      const multi = paper === 1 ? number >= 5 && number <= 7 : number >= 5 && number <= 8;
      const numerical = paper === 1 ? number >= 8 && number <= 13 : number >= 9;
      const type = multi ? 'multi_correct' : numerical ? 'numerical' : 'single_correct';
      const scheme = multi ? { full: 4, negative: 2, multi: true }
        : numerical ? { full: 4, negative: 0, multi: false }
        : { full: paper === 1 && number >= 14 ? 4 : 3, negative: 1, multi: false };
      expected.set(`${testId}-${suffix}`, { subject, type, scheme });
    });
  }
  const result = new Map<string, AdvancedScheme>();
  for (const q of questions) {
    const entry = expected.get(q.id);
    if (!entry || result.has(q.id) || q.subject !== entry.subject || (q.questionType ?? q.question_type) !== entry.type) return null;
    result.set(q.id, entry.scheme);
  }
  return result.size === 48 ? result : null;
}

/** For Advanced multi-select: a correct subset gets +1/+2/+3 for one/two/
 * three ticks; an incorrect tick gets -2; no ticks get 0. */
export function advanced2025MultiMarks(selected: unknown, key: unknown): MarkResult {
  const outcome = evaluateMultiCorrect(selected, key);
  if (outcome === 'unattempted') return { outcome, awarded: 0 };
  if (outcome === 'correct') return { outcome, awarded: 4 };
  if (outcome === 'wrong') return { outcome, awarded: -2 };
  return { outcome, awarded: normalizeIndices(selected).length };
}
