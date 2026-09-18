/**
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import {
  checkAnswerAgainstQuestion,
  extractClaimedAnswer,
  extractEquationCandidate,
  solveLinearEquation,
} from '../answerCheck';

/**
 * The rule this file exists to enforce: the checker may STAY SILENT, it may never be
 * confidently wrong. Every `ok: false` below is as important as the solves — a checker
 * that contradicts a correct answer over a question it mis-parsed would destroy the
 * value of the green tick.
 */
describe('solveLinearEquation', () => {
  it('solves the shapes a JEE/Board doubt reduces to', () => {
    expect(solveLinearEquation('3x+5=20')).toMatchObject({ ok: true, value: 5, variable: 'x' });
    expect(solveLinearEquation('2(x+3)=14')).toMatchObject({ ok: true, value: 4 });
    expect(solveLinearEquation('x/2-3=1')).toMatchObject({ ok: true, value: 8 });
    expect(solveLinearEquation('-4(x-1)=8')).toMatchObject({ ok: true, value: -1 });
    expect(solveLinearEquation('5x = 2x + 21')).toMatchObject({ ok: true, value: 7 });
    expect(solveLinearEquation('3 * x - 9 = 0')).toMatchObject({ ok: true, value: 3 });
  });

  it('refuses anything it would have to guess at', () => {
    const refuse = (src: string) => expect(solveLinearEquation(src), src).toMatchObject({ ok: false });
    refuse('x^2=4'); // not linear
    refuse('f(x)+2f(x)=15'); // a function, not a variable
    refuse('2x + 3y = 10'); // two unknowns
    refuse('sin x = 0.5'); // needs a solver, not arithmetic
    refuse('(x+1)(x-2)=0'); // not linear once expanded
    refuse('3x + 5'); // no equation at all
    refuse('x = 5 = 6'); // not one "="
    refuse('sqrt(x) = 4');
  });

  it('names a real identity instead of dividing by zero', () => {
    expect(solveLinearEquation('2x+2 = 2(x+1)')).toMatchObject({ ok: false, why: /identity/ });
    expect(solveLinearEquation('3x - 3x = 5')).toMatchObject({ ok: false, why: /contradiction/ });
  });

  it('never throws on garbage', () => {
    for (const junk of ['', '===', '(((', '0/0', 'x/(0)', '3**4', '٣x=٣', '  ', 'x=1e5x']) {
      expect(() => solveLinearEquation(junk)).not.toThrow();
    }
  });
});

describe('extractEquationCandidate', () => {
  it('isolates the equation from the sentence around it', () => {
    expect(extractEquationCandidate('Given: 3x + 5 = 20. Solve for x.')).toBe('3x + 5 = 20');
    expect(extractEquationCandidate('If 2(x+3) = 14 then x =')).toBe('2(x+3) = 14');
    expect(extractEquationCandidate('x/2 - 3 = 1')).toBe('x/2 - 3 = 1');
  });

  it('takes the WHOLE right-hand side — a short slice must not mean a wrong one', () => {
    // The slice used to be lazy, so `5x = 2x + 21` became `5x = 2x`, which is a perfectly
    // solvable equation with the wrong answer (x = 0). Truncating is a silent lie.
    expect(extractEquationCandidate('solve for x: 5x = 2x + 21')).toBe('5x = 2x + 21');
    expect(extractEquationCandidate('2x + 3 = x + 7, x = ?')).toBe('2x + 3 = x + 7');
    // `find` had no "solve" in front of it, and the sentence after the equation has to
    // stay out of the slice: both halves of that bug produced a refused or a WRONG solve.
    expect(extractEquationCandidate('find 5x = 2x + 21')).toBe('5x = 2x + 21');
    expect(solveLinearEquation(extractEquationCandidate('find 5x = 2x + 21'))).toMatchObject({ ok: true, value: 7 });
    expect(extractEquationCandidate('calculate 4y - 2 = 10 please')).toBe('4y - 2 = 10');
    expect(solveLinearEquation(extractEquationCandidate('solve for x: 5x = 2x + 21'))).toMatchObject({
      ok: true,
      value: 7,
    });
  });
});

describe('extractClaimedAnswer', () => {
  it('prefers an explicit Answer line, markup and all', () => {
    expect(extractClaimedAnswer('blah blah\n**Answer:** $20$')).toBe(20);
    expect(extractClaimedAnswer('Answer: x = -3.5')).toBe(-3.5);
  });

  it('reads a labelled value for the variable being solved', () => {
    expect(extractClaimedAnswer('So f(21) = 18 by substitution', 'f')).toBe(18);
    expect(extractClaimedAnswer('therefore x = 5', 'x')).toBe(5);
  });

  it('falls back to a final `= value` line and refuses ambiguous ones', () => {
    expect(extractClaimedAnswer('Step 1...\nStep 2...\n10 + 10 = 20')).toBe(20);
    // "either 18 or 20" has not committed: null means "do not show a tick", and a
    // checker that guessed here would be worse than no checker.
    expect(extractClaimedAnswer('the answer is either 18 or 20')).toBe(null);
    expect(extractClaimedAnswer('cannot solve: option (c) is missing')).toBe(null);
    expect(extractClaimedAnswer('')).toBe(null);
  });
});

describe('checkAnswerAgainstQuestion', () => {
  const question = 'Given: 3x + 5 = 20. Solve for x.';

  it('agrees when the model and the arithmetic match', () => {
    const check = checkAnswerAgainstQuestion(question, '3x = 15\n**Answer: 5**');
    expect(check).toMatchObject({ verdict: 'agree', serverValue: 5, modelValue: 5 });
    expect(check.detail).toContain('3x + 5 = 20');
  });

  it('flags a wrong answer with the equation it used', () => {
    const check = checkAnswerAgainstQuestion(question, '3x = 15\n**Answer: 6**');
    expect(check.verdict).toBe('mismatch');
    expect(check.detail).toMatch(/gives x = 5, but the answer printed 6/);
  });

  it('stays silent rather than inventing a verdict', () => {
    expect(checkAnswerAgainstQuestion('Prove that sqrt(2) is irrational.', 'Assume the opposite…').verdict).toBe('skip');
    expect(checkAnswerAgainstQuestion(question, 'cannot solve: the option list is missing').verdict).toBe('skip');
  });

  it('makes a dropped sub-part impossible to miss', () => {
    const check = checkAnswerAgainstQuestion('(a) find x\n(b) find y\n(c) prove it', 'for (a) x = 5\n(b) y = 6', ['a', 'b', 'c']);
    expect(check.verdict).toBe('mismatch');
    expect(check.detail).toMatch(/\(c\) is not answered/);
  });

  it('does not demand parts for a single-question message', () => {
    expect(checkAnswerAgainstQuestion(question, '**Answer: 5**', ['a']).verdict).toBe('agree');
  });
});
