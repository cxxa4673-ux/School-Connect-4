import { describe, expect, it } from 'vitest';
import physics from '../../../data/study-content/physics.json';
import type { ChapterKnowledge } from '../../data/chapterKnowledge';
import type { Question, TestAttempt } from '../../types';
import {
  buildLocalRevisionWeek,
  chapterCandidates,
  deriveWeakTopics,
  pickBoosterQuestions,
  readWeakPack,
  weakDeckName,
  weakTopicLabels,
  weakTopicPrompt,
} from '../weakTopics';

const knowledge = physics as unknown as ChapterKnowledge[];

const attempt = (over: Partial<TestAttempt> & { id: string }): TestAttempt =>
  ({
    testId: 't1',
    testTitle: 'JEE Main Mock 1',
    userId: 'u1',
    targetExam: 'JEE Main',
    completedAt: '2026-09-20T10:00:00.000Z',
    score: 40,
    maxScore: 100,
    accuracy: 40,
    correctAnswers: 10,
    incorrectAnswers: 5,
    unattempted: 0,
    ...over,
  }) as unknown as TestAttempt;

const q = (id: string, chapter: string, over: Partial<Question> = {}): Question =>
  ({
    id,
    examType: 'JEE Main',
    subject: 'Physics',
    chapter,
    topic: '',
    questionText: `Question ${id}`,
    options: ['a', 'b', 'c', 'd'],
    correctOptionIndex: 0,
    questionType: 'mcq',
    difficulty: 'Medium',
    ...over,
  }) as unknown as Question;

describe('deriveWeakTopics — only from the student’s own results', () => {
  it('returns nothing when there is no evidence', () => {
    expect(deriveWeakTopics({ attempts: [], knowledge })).toEqual([]);
  });

  it('ranks chapters by wrong answers and resolves bank names to bundled chapters (aliases included)', () => {
    const a = attempt({
      id: 'a1',
      incorrectDetails: [
        { subject: 'Physics', chapter: 'Rotational Motion', topic: 'Torque' },
        { subject: 'Physics', chapter: 'Rotational Motion', topic: 'Angular momentum' },
        { subject: 'Physics', chapter: 'Rotational Motion', topic: 'Torque' },
        { subject: 'Physics', chapter: 'Ray Optics', topic: 'Lens formula' },
      ],
    });
    const weak = deriveWeakTopics({ attempts: [a], knowledge, userId: 'u1' });
    expect(weak.map((w) => w.knowledgeId)).toEqual(['phy-rotational-motion', 'phy-ray-optics']);
    expect(weak[0].chapter).toBe('System of Particles and Rotational Motion');
    expect(weak[0].wrongCount).toBe(3);
    expect(weak[0].topics).toEqual(['Torque', 'Angular momentum']);
    expect(weakDeckName(weak[0])).toBe('Weak · System of Particles and Rotational Motion');
    expect(weakTopicPrompt(weak[0])).toContain('focus on: Torque, Angular momentum');
  });

  it('matches the AI analysis labels to chapters and boosts them', () => {
    const a = attempt({
      id: 'a1',
      incorrectDetails: [
        { subject: 'Physics', chapter: 'Gravitation' },
        { subject: 'Physics', chapter: 'Current Electricity' },
      ],
      aiAnalysis: {
        weakTopics: ['Physics — Current Electricity · Kirchhoff’s laws', 'Thermodynamics'],
        strengths: [],
        recommendation: '',
        speedInsight: '',
        suggestedRevisionQueue: [],
      },
    });
    const weak = deriveWeakTopics({ attempts: [a], knowledge, limit: 5 });
    expect(weak[0].knowledgeId).toBe('phy-current-electricity');
    expect(weak[0].aiFlagged).toBe(true);
    expect(weak[0].topics).toContain('Kirchhoff’s laws');
    // "Rotational Motion" is an alias of the chapter, not a sub-topic of it.
    const rot = deriveWeakTopics({
      attempts: [attempt({ id: 'a2', aiAnalysis: { weakTopics: ['Physics — Rotational Motion · Torque'], strengths: [], recommendation: '', speedInsight: '', suggestedRevisionQueue: [] } })],
      knowledge,
    });
    expect(rot[0].knowledgeId).toBe('phy-rotational-motion');
    expect(rot[0].topics).toEqual(['Torque']);
    expect(weak.map((w) => w.knowledgeId)).toContain('phy-thermodynamics');
    expect(weak.find((w) => w.knowledgeId === 'phy-gravitation')?.aiFlagged).toBe(false);
  });

  it('ignores sample scorecards and other users, and respects the subject scope', () => {
    const mine = attempt({ id: 'a1', incorrectDetails: [{ subject: 'Physics', chapter: 'Gravitation' }] });
    const sample = attempt({ id: 's1', isSample: true, incorrectDetails: [{ subject: 'Physics', chapter: 'Ray Optics' }] } as never);
    const other = attempt({ id: 'o1', userId: 'u2', incorrectDetails: [{ subject: 'Physics', chapter: 'Thermodynamics' }] });
    const weak = deriveWeakTopics({ attempts: [mine, sample, other], knowledge, userId: 'u1' });
    expect(weak.map((w) => w.knowledgeId)).toEqual(['phy-gravitation']);
    expect(deriveWeakTopics({ attempts: [mine], knowledge, subjects: ['Chemistry'] })).toEqual([]);
  });

  it('counts PYQ practice mistakes too, below mock mistakes', () => {
    const a = attempt({ id: 'a1', incorrectDetails: [{ subject: 'Physics', chapter: 'Gravitation' }, { subject: 'Physics', chapter: 'Gravitation' }] });
    const practiceWrong = [
      { question: q('p1', 'Laws of Motion', { topic: 'Friction' }), at: '2026-09-21T00:00:00.000Z', answer: 1, attempts: 1 },
      { question: q('p2', 'Laws of Motion', { topic: 'Friction' }), at: '2026-09-21T00:00:00.000Z', answer: 1, attempts: 1 },
    ];
    const weak = deriveWeakTopics({ attempts: [a], practiceWrong, knowledge });
    expect(weak.map((w) => w.knowledgeId)).toEqual(['phy-gravitation', 'phy-laws-of-motion']);
    expect(weak[1].practiceWrong).toBe(2);
    expect(weak[1].topics).toEqual(['Friction']);
  });

  it('keeps an unmatched chapter under its own name instead of dropping it', () => {
    const a = attempt({ id: 'a1', incorrectDetails: [{ subject: 'Chemistry', chapter: 'Coordination Compounds', topic: 'CFT' }] });
    const weak = deriveWeakTopics({ attempts: [a], knowledge: [] });
    expect(weak).toHaveLength(1);
    expect(weak[0].chapter).toBe('Coordination Compounds');
    expect(weak[0].knowledgeId).toBeUndefined();
    expect(weakTopicLabels(weak)).toEqual(['Chemistry — Coordination Compounds — focus on: CFT']);
  });
});

describe('chapterCandidates', () => {
  it('splits subject prefixes and sub-topic tails off an AI label', () => {
    const c = chapterCandidates('Physics — Rotational Motion · Torque (3 wrong)');
    expect(c.subject).toBe('Physics');
    expect(c.phrases[0]).toBe('Rotational Motion · Torque');
    expect(c.phrases).toContain('Rotational Motion');
    expect(c.phrases).toContain('Torque');
  });
});

describe('pickBoosterQuestions — verified bank questions only, spread across weak chapters', () => {
  const weak = deriveWeakTopics({
    attempts: [
      attempt({
        id: 'a1',
        incorrectDetails: [
          { subject: 'Physics', chapter: 'Rotational Motion' },
          { subject: 'Physics', chapter: 'Rotational Motion' },
          { subject: 'Physics', chapter: 'Ray Optics' },
        ],
      }),
    ],
    knowledge,
  });
  const bank: Question[] = [
    ...Array.from({ length: 8 }, (_, i) => q(`rot${i}`, 'Rotational Motion')),
    ...Array.from({ length: 4 }, (_, i) => q(`opt${i}`, 'Ray Optics and Optical Instruments')),
    q('other', 'Gravitation'),
    q('neet', 'Rotational Motion', { examType: 'NEET UG' as Question['examType'] }),
  ];

  it('round-robins the chapters and caps per topic / total', () => {
    const pick = pickBoosterQuestions(bank, weak, knowledge, { exam: 'JEE Main', perTopic: 5, max: 15, seed: 7 });
    expect(pick.questions).toHaveLength(9); // 5 rotational + 4 optics
    expect(pick.perTopic).toEqual({ [weak[0].key]: 5, [weak[1].key]: 4 });
    expect(pick.questions.some((x) => x.id === 'other')).toBe(false);
    expect(pick.questions.some((x) => x.id === 'neet')).toBe(false);
    expect(pick.questions[0].chapter).toBe('Rotational Motion');
    expect(pick.questions[1].chapter).toBe('Ray Optics and Optical Instruments');
  });

  it('puts already-solved questions last', () => {
    const solved = new Set(['rot0', 'rot1', 'rot2', 'rot3', 'rot4', 'rot5']);
    const pick = pickBoosterQuestions(bank, weak, knowledge, { exam: 'JEE Main', perTopic: 3, max: 3, exclude: solved, seed: 1 });
    const rot = pick.questions.filter((x) => x.chapter === 'Rotational Motion');
    expect(rot.every((x) => x.id === 'rot6' || x.id === 'rot7')).toBe(true);
  });

  it('is deterministic for a seed', () => {
    const a = pickBoosterQuestions(bank, weak, knowledge, { exam: 'JEE Main', seed: 42 }).questions.map((x) => x.id);
    const b = pickBoosterQuestions(bank, weak, knowledge, { exam: 'JEE Main', seed: 42 }).questions.map((x) => x.id);
    expect(a).toEqual(b);
  });
});

describe('buildLocalRevisionWeek', () => {
  it('rotates the weak chapters through the week and ends with a mixed booster', () => {
    const weak = deriveWeakTopics({
      attempts: [attempt({ id: 'a1', incorrectDetails: [{ subject: 'Physics', chapter: 'Gravitation' }, { subject: 'Physics', chapter: 'Ray Optics' }] })],
      knowledge,
    });
    const plan = buildLocalRevisionWeek(weak, 'JEE Main');
    expect(plan.days).toHaveLength(7);
    expect(plan.source).toBe('local');
    expect(plan.days[0].topic).toContain(weak[0].chapter);
    expect(plan.days[1].topic).toContain(weak[1].chapter);
    expect(plan.days[6].topic.startsWith('Mixed:')).toBe(true);
    expect(plan.days.every((d) => d.taskType && d.timeEstimate)).toBe(true);
  });

  it('says plainly when it is a general plan', () => {
    const plan = buildLocalRevisionWeek([], 'NEET');
    expect(plan.aiTip).toMatch(/No weak topic is recorded yet/);
    expect(plan.days[0].topic).toContain('NEET');
  });
});

describe('readWeakPack', () => {
  it('reads only a well-formed latest pack row', () => {
    expect(readWeakPack([])).toBeNull();
    expect(readWeakPack([{ kind: 'weakpack', id: 'u1:weakpack:latest', data: { version: 2, items: [] } }])).toBeNull();
    const pack = { version: 1, builtAt: 'x', exam: 'JEE Main', basis: { attempts: 1, mockWrong: 1, practiceWrong: 0 }, items: [], aiUsed: false, log: [] };
    expect(readWeakPack([{ kind: 'weakpack', id: 'u1:weakpack:latest', data: pack }])?.exam).toBe('JEE Main');
    expect(readWeakPack([{ kind: 'practice', id: 'u1:practice:x', data: pack }])).toBeNull();
  });
});
