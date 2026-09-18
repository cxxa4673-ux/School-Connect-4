/**
 * The "dab ke" tail (weakness line, derived from the student's own rows) and the thread
 * memory that keeps a long chat coherent. Tested here rather than only through `server.ts`
 * because the whole point is a NEGATIVE guarantee: when nothing real matches the question,
 * the model must be told to say nothing — and that behaviour lives in these pure functions.
 */
import { describe, expect, it } from 'vitest';

import {
  buildWeaknessTail,
  digestThread,
  matchWeakness,
  recurringTailInstruction,
  threadDigestNote,
  weaknessTailInstruction,
} from '../answerTail';
import { recentMistakes } from '../studyKit';

const WRONG = [
  { subject: 'Physics', chapter: 'Rotational Motion', topic: 'Torque', snippet: 'A disc rolls down an incline, find its acceleration' },
  { subject: 'Physics', chapter: 'Rotational Motion', topic: 'Moment of inertia', snippet: 'MI of a rod about its end' },
  { subject: 'Maths', chapter: 'Definite Integration', topic: 'Properties', snippet: 'Evaluate the integral from 0 to pi/2' },
];

describe('matchWeakness', () => {
  it('connects the question being asked to the chapter it actually lost marks in', () => {
    const hits = matchWeakness('how do I find moment of inertia of a rod', WRONG);
    expect(hits).toHaveLength(1);
    expect(hits[0].label).toBe('Physics — Rotational Motion · Moment of inertia');
    expect(hits[0].howMany).toBe(1);
    expect(hits[0].example).toContain('MI of a rod');
  });

  it('counts repeated losses under one label', () => {
    const hits = matchWeakness('torque and angular acceleration', [
      WRONG[0],
      { ...WRONG[0], snippet: 'another torque question' },
    ]);
    expect(hits[0].howMany).toBe(2);
  });

  it('says nothing about an unrelated question', () => {
    expect(matchWeakness('who won the 2024 nobel prize in physics', WRONG)).toEqual([]);
    expect(matchWeakness('', WRONG)).toEqual([]);
  });

  it('does not treat unlabelled history as a weakness', () => {
    // A pile of rows with no chapter would otherwise match "everything" and every reply
    // would open with "you keep losing marks in Unlabelled questions".
    expect(matchWeakness('torque on a disc', [{ snippet: 'some question' }])).toEqual([]);
  });

  it('reads Hinglish the same way as English', () => {
    const hits = matchWeakness('rotational motion ka concept samjhao', WRONG);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].label).toContain('Rotational Motion');
  });
});

describe('weaknessTailInstruction', () => {
  it('gives the correction instead of asking permission', () => {
    const note = weaknessTailInstruction(matchWeakness('moment of inertia of a rod', WRONG))!;
    expect(note).toContain('**From your own mistakes:**');
    expect(note).toContain('Physics — Rotational Motion · Moment of inertia');
    expect(note).toContain('got wrong 1 time');
    // The exact thing the student complained about: an AI that ends by asking.
    expect(note).toContain('never end the reply by asking whether the student wants this');
    expect(note).toMatch(/one concrete correction step/);
  });

  it('returns null (silence) when nothing matched', () => {
    expect(weaknessTailInstruction([])).toBeNull();
  });
});

describe('recurringTailInstruction', () => {
  it('only speaks for a real cluster, and stays short', () => {
    expect(recurringTailInstruction([])).toBeNull();
    expect(recurringTailInstruction([{ label: 'Maths — Calculus', howMany: 1 }])).toBeNull();
    const note = recurringTailInstruction([{ label: 'Physics — Rotational Motion', howMany: 4 }])!;
    expect(note).toContain('**Pattern from your tests:**');
    expect(note).toContain('at most ONE line');
  });
});

describe('digestThread — memory without a summariser call', () => {
  const turns = [
    { role: 'user' as const, text: 'solve 3x + 5 = 20' },
    { role: 'assistant' as const, text: 'x = 5.\n\n✓ Answer verified.' },
    { role: 'user' as const, text: 'what is moment of inertia' },
    {
      role: 'assistant' as const,
      text: 'Some characters in your message could not be read (⊗).\n\nDo you want a 5-question drill?',
    },
  ];

  it('remembers what was asked and what was already solved', () => {
    const d = digestThread(turns);
    expect(d.asked.join(' ')).toContain('moment of inertia');
    expect(d.solved).toEqual(['3x + 5 = 20']);
    expect(d.caveats).toBe(1);
    expect(d.openThread).toContain('Do you want a 5-question drill?');
  });

  it('tells the model to extend, not re-explain — and never recite the list', () => {
    const note = threadDigestNote(digestThread(turns));
    expect(note).toContain('[THREAD MEMORY');
    expect(note).toContain('Already solved here: 3x + 5 = 20');
    expect(note).toContain('Never re-explain something already answered here');
    expect(note).toContain('Do not recite this list back');
  });

  it('is silent for a first message', () => {
    expect(threadDigestNote(digestThread([]))).toBe('');
    expect(digestThread([])).toEqual({ asked: [], solved: [], caveats: 0, openThread: undefined });
  });

  it('survives junk and an empty thread', () => {
    expect(() => digestThread([null as never, { role: 'user', text: '   ' } as never])).not.toThrow();
  });
});

describe('buildWeaknessTail', () => {
  it('prefers the direct hit and suppresses the weaker pattern claim', () => {
    const w = buildWeaknessTail('moment of inertia of a rod', WRONG, []);
    expect(w.tailInstruction).toContain('**From your own mistakes:**');
    expect(w.recurringInstruction).toBeNull();
  });

  it('falls back to the pattern claim only when this question did not match', () => {
    const w = buildWeaknessTail('define power of a lens', WRONG, []);
    expect(w.tailInstruction).toBeNull();
    // Nothing repeats twice here either, so the correct output is: say nothing.
    expect(w.recurringInstruction).toBeNull();
  });
});

describe('recentMistakes', () => {
  it('merges both storage shapes and keeps the newest first', () => {
    const attempts = [
      {
        testTitle: 'Mock 4',
        completedAt: '2026-01-09T10:00:00.000Z',
        incorrectDetails: [{ subject: 'Physics', chapter: 'Optics', topic: 'Prism', snippet: 'deviation through a prism' }],
        questionResponses: {},
      },
      {
        testTitle: 'Mock 5',
        completedAt: '2026-01-15T10:00:00.000Z',
        // A restored Supabase attempt: no `incorrectDetails` column, but the response rows
        // carry the topic because the engine wrote them at submit time.
        questionResponses: {
          q1: { isCorrect: false, chapter: 'Calculus', topic: 'Limits', snippet: 'lim x→0' },
          q2: { isCorrect: true, chapter: 'Calculus', topic: 'Limits' },
          q3: { isCorrect: false },
        },
      },
    ] as never as Parameters<typeof recentMistakes>[0];

    const rows = recentMistakes(attempts);
    expect(rows.map((r) => r.chapter)).toEqual(['Calculus', 'Optics']);
    // `isCorrect: false` without a chapter is not a weakness anyone can act on.
    expect(rows.some((r) => !r.chapter && !r.topic)).toBe(false);
  });

  it('returns nothing for an account with no attempts', () => {
    expect(recentMistakes([])).toEqual([]);
    expect(recentMistakes(undefined as never)).toEqual([]);
  });
});

describe('matchWeakness — an equation as a bare equation', () => {
  const ROWS = [{ subject: 'Maths', chapter: 'Algebra', topic: 'equation', snippet: 'solve for x when 2x-3=7' }];

  it('matches a chapter named in the question, singular or plural', () => {
    // The phrase signal exists because chapter names are multi-word: `linear equation`
    // (singular, in the student's sentence) must still reach `Linear equations…` (plural,
    // in the label), and neither form has to appear as a standalone keyword.
    const hits = matchWeakness('solve this linear equation for x', [
      { subject: 'Maths', chapter: 'Linear equations in one variable', topic: '' },
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].label).toBe('Maths — Linear equations in one variable');
    expect(matchWeakness('solve this linear equation please', ROWS)).toHaveLength(1);
  });

  it('does NOT claim a topic link for a bare equation with nothing to go on', () => {
    // `x/2 - 3 = 1` names no chapter and shares no surviving keyword. Pretending it
    // belongs to "Linear equations in one variable" would be a guess dressed as data,
    // so the app falls back to the pattern line below instead of a fake link.
    const bare = matchWeakness('x/2 - 3 = 1', [{ subject: 'Maths', chapter: 'Rotational motion' }]);
    expect(bare).toEqual([]);
    const w = buildWeaknessTail('x/2 - 3 = 1', [
      { subject: 'Maths', chapter: 'Algebra', topic: 'equation' },
      { subject: 'Maths', chapter: 'Algebra', topic: 'equation' },
    ], []);
    expect(w.matches).toEqual([]);
    // a REPEATED label is a fact about the records, so it may be said — as a pattern,
    // attributed to the tests rather than to this question
    expect(w.recurringInstruction).toContain('**Pattern from your tests:**');
    expect(w.offlinePattern).toMatch(/Algebra · equation — 2 wrong/);
    expect(w.offlinePattern).toContain('Not linked to this particular question');
  });

  it('does not turn a shared SUBJECT word into a weakness', () => {
    expect(matchWeakness('who won the 2024 nobel prize in physics', [{ subject: 'Physics', chapter: 'Rotational Motion' }])).toEqual([]);
  });

  it('needs a real phrase, not a substring of one', () => {
    expect(matchWeakness('define power of a lens', [{ chapter: 'ower', topic: 'ow' }])).toEqual([]);
  });
});
