/**
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import { classifyQuestion, styleForQuestion } from '../questionStyle';
import { answerHonestyNote, isFactLookup } from '../answerPolicy';

describe('classifyQuestion', () => {
  it('routes a multi-part maths problem to the full-derivation profile', () => {
    const q =
      'f (x + f (x)) = 4 f (x) and f (1) = 4. Find f (21). (a) solve (b) prove (c) find the value';
    const profile = styleForQuestion(q);
    expect(profile.style).toBe('math-solve');
    expect(profile.maxTokens).toBeGreaterThanOrEqual(4096);
    expect(profile.temperature).toBeLessThanOrEqual(0.2);
    expect(profile.guidance).toMatch(/every part/);
    expect(profile.guidance).toMatch(/substitute your result back/i);
    expect(profile.guidance).toMatch(/cannot solve/);
    expect(profile.guidance).not.toMatch(/under \d+ words/);
  });

  it('routes a one-line general-knowledge question to the short-answer profile', () => {
    const profile = styleForQuestion('Who is the current MP of Bhojpur?');
    expect(['current-affairs', 'definition-fact']).toContain(profile.style);
    expect(profile.maxTokens).toBeLessThanOrEqual(768);
    expect(profile.brief).toBe(true);
    expect(profile.guidance).toMatch(/No exam framing/i);
    expect(profile.guidance).toMatch(/training data|verify/);
  });

  it('does not turn a concept question into an essay either', () => {
    const profile = styleForQuestion('Explain the concept of rotational inertia for JEE');
    expect(profile.maxTokens).toBeLessThanOrEqual(1200);
    expect(profile.guidance).toMatch(/Two examples/i);
    expect(profile.guidance).toMatch(/How to remember it/i);
    expect(profile.guidance).toMatch(/Do not make these mistakes/i);
    expect(profile.guidance).toMatch(/Under 250 words/i);
  });

  it('treats a photo as its own style with room to transcribe', () => {
    const profile = styleForQuestion('solve this', true);
    expect(profile.style).toBe('image-task');
    expect(profile.guidance).toMatch(/transcribe/i);
    expect(profile.guidance).toMatch(/not legible/i);
    expect(styleForQuestion('', true).style).toBe('image-task');
  });

  it('keeps greetings and small talk cheap', () => {
    expect(classifyQuestion('hi')).toBe('general');
    expect(styleForQuestion('hi').maxTokens).toBeLessThanOrEqual(768);
  });

  it('routes the questions this bug report was about, and locks them', () => {
    const questions = [
      'Bhojpur ke MP kaun hain',
      'f(x+f(x))=4f(x) and f(1)=4. Find f(21). (a) solve (b) prove (c) find (d) evaluate (e) show',
      'Explain the concept of rotational inertia',
      'hi',
      'Calculate the value of current in the circuit with R=10 ohm and V=5V',
      'what is inertia',
    ];
    expect(questions.map((q) => classifyQuestion(q))).toEqual([
      'current-affairs',
      'math-solve',
      'explain-topic',
      'general',
      'numerical',
      'definition-fact',
    ]);
    // An attached photo always wins over the words typed with it.
    expect(classifyQuestion('solve this', true)).toBe('image-task');
  });

  it('never returns an unbounded budget', () => {
    for (const q of ['a', 'prove that x^2 is even for all integers', 'what is inertia', 'hi', 'strategy for maths']) {
      const p = styleForQuestion(q);
      expect(p.maxTokens).toBeGreaterThanOrEqual(384);
      expect(p.maxTokens).toBeLessThanOrEqual(4096);
      expect(p.guidance.length).toBeGreaterThan(20);
      expect(p.temperature).toBeGreaterThanOrEqual(0);
      expect(p.temperature).toBeLessThanOrEqual(1);
    }
  });
});

describe('answerPolicy', () => {
  it('detects questions whose answer can go stale', () => {
    expect(isFactLookup('Who is the current CM of Bihar?')).toBe(true);
    expect(isFactLookup('Define inertia.')).toBe(false);
  });

  it('forbids a confident guess and requires an explicit unknown', () => {
    const note = answerHonestyNote({ text: 'Who is the current MP of Bhojpur?', timeSensitive: true });
    expect(note).toMatch(/as of my training data/);
    expect(note).toMatch(/Do not guess names/);
    expect(note).toMatch(/board-exam answer sheet/);
  });

  it('does not tell a student to check a source for a pure maths proof', () => {
    const note = answerHonestyNote({ text: 'Prove that sqrt(2) is irrational.' });
    expect(note).not.toMatch(/news source/);
    expect(note).toMatch(/Never replace a missing fact/);
  });
});
