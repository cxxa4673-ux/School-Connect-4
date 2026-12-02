/**
 * Regression tests for BUG-AI-1 (2026-09-12 full-stack audit).
 *
 * The AI JSON routes must never hand the client a 200 whose required fields
 * are undefined — the mock upstream (`scripts/mock-freeai.mjs`) deliberately
 * replies with markdown prose to the JSON prompts, which used to produce
 * `progress-report → {}` and ParentDashboard's `keyStrengths.map` crash.
 */
import { describe, expect, it } from 'vitest';
import {
  asStringArray,
  asTrimmedString,
  normalizeExplanation,
  normalizeProgressReport,
  normalizeRevisionPlan,
} from '../aiResponse';

const localReport = () => ({
  reportTitle: 'Progress report from recorded attempts',
  generatedDate: 'Sep 12, 2026',
  executiveSummary: 'derived summary',
  attendanceAndEffort: '',
  keyStrengths: ['Physics: 8/10 correct'],
  areasNeedingSupport: [],
  parentActionableAdvice: 'revise',
  institutionRating: '',
});

describe('normalizeProgressReport', () => {
  it('rejects the empty object parseAiJson returns for prose output', () => {
    const out = normalizeProgressReport({}, localReport);
    expect(out.keyStrengths).toEqual(localReport().keyStrengths);
    expect(out.note).toMatch(/could not read as a report/);
    // every field the parent view touches is present and renderable
    expect(Array.isArray(out.keyStrengths)).toBe(true);
    expect(Array.isArray(out.areasNeedingSupport)).toBe(true);
    expect(typeof out.reportTitle).toBe('string');
  });

  it('rejects an object that has a title but no usable content', () => {
    const out = normalizeProgressReport({ reportTitle: 'x', executiveSummary: '   ', keyStrengths: 'nope' }, localReport);
    expect(out.note).toBeDefined();
  });

  it('accepts a well-formed model report and trims strings', () => {
    const out = normalizeProgressReport(
      {
        reportTitle: '  Term report  ',
        generatedDate: '2026-09-12',
        executiveSummary: 'solid progress',
        subjectInsights: [null, {subject: ' Physics ', strengths: ' Sound basics ', focus:'Practice', nextStep:'Review'}, {subject: '', focus:'ignore'}],
        attendanceAndEffort: ' good effort ',
        keyStrengths: [' Chemistry strong ', '', 42],
        areasNeedingSupport: ['Maths'],
        parentActionableAdvice: 'more PYQs',
        institutionRating: 'A',
      },
      localReport
    );
    expect(out.note).toBeUndefined();
    expect(out.reportTitle).toBe('Term report');
    expect(out.subjectInsights).toEqual([{subject:'Physics', strengths:'Sound basics', focus:'Practice', nextStep:'Review'}]);
    expect(out.attendanceAndEffort).toBe('good effort');
    expect(out.keyStrengths).toEqual(['Chemistry strong', '42']);
    expect(out.areasNeedingSupport).toEqual(['Maths']);
    expect(out.institutionRating).toBe('A');
  });
});

const fallbackExpl = {
  conceptTitle: 'Physics - Core Concept',
  intuition: 'general',
  stepByStepSolution: ['Step 1'],
  shortcutTrick: 'eliminate',
  commonPitfall: 'units',
};

describe('normalizeExplanation', () => {
  it('falls back when the model output was garbage', () => {
    const out = normalizeExplanation({}, fallbackExpl);
    expect(out.stepByStepSolution).toEqual(['Step 1']);
    expect(out.note).toMatch(/No AI explanation/i);
    const withNote = normalizeExplanation({}, { ...fallbackExpl, note: 'custom note' });
    expect(withNote.note).toBe('custom note');
  });

  it('keeps a valid model explanation', () => {
    const out = normalizeExplanation(
      { conceptTitle: 'Torque', intuition: 'cross product', stepByStepSolution: ['a', 'b'], shortcutTrick: 'limits', commonPitfall: 'sin vs cos' },
      fallbackExpl
    );
    expect(out.note).toBeUndefined();
    expect(out.conceptTitle).toBe('Torque');
    expect(out.stepByStepSolution).toEqual(['a', 'b']);
  });

  it('normalises a non-array stepByStepSolution into the fallback rather than a crash-shape', () => {
    const out = normalizeExplanation({ conceptTitle: 'X', stepByStepSolution: 'not-an-array' }, fallbackExpl);
    expect(Array.isArray(out.stepByStepSolution)).toBe(true);
  });
});

describe('normalizeRevisionPlan', () => {
  it('rejects missing/empty days', () => {
    expect(normalizeRevisionPlan({}).ok).toBe(false);
    expect(normalizeRevisionPlan({ days: [] }).ok).toBe(false);
    expect(normalizeRevisionPlan({ days: 'Day 1...' }).ok).toBe(false);
  });

  it('rejects rows that carry no topic', () => {
    expect(normalizeRevisionPlan({ days: [{ day: 'Day 1' }, {}] }).ok).toBe(false);
  });

  it('accepts and clamps a 7-day plan', () => {
    const days = Array.from({ length: 9 }, (_, i) => ({ day: `Day ${i + 1}`, subject: 'P', topic: `t${i}`, timeEstimate: '45 mins', taskType: 'PYQ' }));
    const res = normalizeRevisionPlan({ days, aiTip: 'space it out' });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.plan.days).toHaveLength(7);
      expect(res.plan.days[0].topic).toBe('t0');
      expect(res.plan.aiTip).toBe('space it out');
    }
  });
});

describe('string helpers', () => {
  it('asStringArray filters empties, coerces numbers, and caps length', () => {
    expect(asStringArray(['a', '', 5, null, {}, 'b', 'c'], 2)).toEqual(['a', '5']);
    expect(asStringArray(undefined, 3)).toEqual([]);
  });
  it('asTrimmedString caps length and trims', () => {
    expect(asTrimmedString('  hello  ', 3)).toBe('hel');
    expect(asTrimmedString(null, 5)).toBe('');
  });
});
