import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { advanced2025MultiMarks, advanced2025Schemes, isAdvanced2025Paper } from '../../lib/advanced2025Marking';
import { evaluateObjectiveAnswer } from '../../lib/multiCorrect';
import { isOfficialBonus } from '../../lib/officialBonus';
import { loadQuestionBank } from '../questionBanks';

const prefix = 'jee-adv-jee-advanced-2025-paper-';
function auditedRows(file: string, defaultSubject?: string) {
  const [header, ...lines] = readFileSync(`reports/pyq-migration/${file}`, 'utf8').trim().split(/\r?\n/);
  const names = header.split(',');
  return lines.map(line => {
    // The first four fields of these audit files are unquoted and comma-free.
    const values = line.split(',');
    return { id: values[names.indexOf('bank_id')], number: Number(values[names.indexOf('paper_question')]), subject: defaultSubject ?? values[names.indexOf('subject')] };
  });
}

describe('official JEE Advanced 2025 paper marking', () => {
  it.each([1, 2])('maps every paper %i question to its official section and 180 total', async (paper) => {
    const id = `${prefix}${paper}-online`;
    const bank = (await loadQuestionBank('jee-advanced-pyq-1978-2025'))!;
    const qs = bank.questions.filter(q => q.testId === id);
    const schemes = advanced2025Schemes(id, qs)!;
    expect(schemes.size).toBe(48);
    const rows = paper === 1
      ? [...auditedRows('advanced-2025-paper1-pcm-key-check.csv'), ...auditedRows('advanced-2025-paper1-chemistry-crosscheck.csv', 'Chemistry')]
      : auditedRows('advanced-2025-paper2-selected-key-check.csv');
    expect(rows).toHaveLength(48);
    for (const row of rows) {
      const multi = row.number >= 5 && row.number <= (paper === 1 ? 7 : 8);
      const numeric = row.number >= (paper === 1 ? 8 : 9) && (paper === 2 || row.number <= 13);
      const full = multi || numeric || (paper === 1 && row.number >= 14) ? 4 : 3;
      const negative = multi ? 2 : numeric ? 0 : 1;
      expect(schemes.get(row.id)).toEqual({ full, negative, multi });
      expect(qs.find(q => q.id === row.id)?.subject).toBe(row.subject);
    }
    for (const subject of ['Physics', 'Chemistry', 'Mathematics']) {
      expect(qs.filter(q => q.subject === subject).reduce((sum, q) => sum + schemes.get(q.id)!.full, 0)).toBe(60);
    }
    expect([...schemes.values()].reduce((sum, scheme) => sum + scheme.full, 0)).toBe(180);
    expect(bank.tests.find(t => t.id === id)?.totalMarks).toBe(180);
    const dbRows = qs.map(q => ({ id: q.id, subject: q.subject, question_type: q.questionType }));
    expect(advanced2025Schemes(id, dbRows)?.size).toBe(48);
    if (paper === 2) expect(schemes.get(`${id}-006`)).toEqual({ full: 3, negative: 1, multi: false });
    expect(advanced2025Schemes(id, qs.slice(1))).toBeNull();
    expect(advanced2025Schemes(id, [...qs.slice(0, 47), qs[0]])).toBeNull();
    expect(advanced2025Schemes(id, [{ ...qs[0], questionType: 'subjective' }, ...qs.slice(1)])).toBeNull();
    expect(advanced2025Schemes('practice_123', qs)).toBeNull();
  }, 30000);

  it('awards official multi-select full, subsets, wrong, and blank marks', () => {
    expect(advanced2025MultiMarks([], [0, 1])).toEqual({ outcome: 'unattempted', awarded: 0 });
    expect(advanced2025MultiMarks([0], [0])).toEqual({ outcome: 'correct', awarded: 4 });
    expect(advanced2025MultiMarks([0], [0, 1])).toEqual({ outcome: 'partial', awarded: 1 });
    expect(advanced2025MultiMarks([0, 1], [0, 1, 2])).toEqual({ outcome: 'partial', awarded: 2 });
    expect(advanced2025MultiMarks([0, 1, 2], [0, 1, 2, 3])).toEqual({ outcome: 'partial', awarded: 3 });
    expect(advanced2025MultiMarks([0, 3], [0, 1, 2])).toEqual({ outcome: 'wrong', awarded: -2 });
    expect(advanced2025MultiMarks([3], [0])).toEqual({ outcome: 'wrong', awarded: -2 });
    expect(advanced2025MultiMarks([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ outcome: 'correct', awarded: 4 });
  });
  it('uses zero penalty for numerical and +3 for the official bonus', () => {
    expect(Math.abs(evaluateObjectiveAnswer({ questionType: 'numerical', numericalAnswer: 2 }, { numericalAnswer: 1 }, { full: 4, negative: 0 }).awarded)).toBe(0);
    expect(isOfficialBonus(`${prefix}2-online-006`, 'single_correct', 1)).toBe(true);
    expect(isAdvanced2025Paper(`${prefix}2-online`)).toBe(true);
    expect(isAdvanced2025Paper(`${prefix}2-online-copy`)).toBe(false);
  });
});
