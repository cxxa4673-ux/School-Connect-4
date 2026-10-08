import { describe, it, expect } from 'vitest';
import {
  isDemoUser,
  isDemoRecord,
  stripDemoRecords,
  filterScopedChannels,
  filterScopedMarketplace,
  DEMO_USER_IDS,
  DEMO_RECORD_IDS,
  resetSyllabusProgress,
} from '../userScope';
import { INITIAL_SYLLABUS, SAMPLE_QUESTIONS } from '../../data/mockData';

const realStudent = {
  id: 'b3f1c2d4-0000-4000-8000-000000000001',
  name: 'Priya Patel',
  email: 'priya.patel@gmail.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  schoolConnectId: 'SC-STU-4821',
  avatar: '',
};

const demoStudent = {
  id: 'user_stu_1',
  name: 'Aarav Sharma',
  email: 'aarav.sharma@gmail.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  schoolConnectId: 'SC-STU-1001',
  avatar: '',
};

describe('isDemoUser', () => {
  it('recognises every seeded demo id', () => {
    for (const id of DEMO_USER_IDS) {
      expect(isDemoUser({ id })).toBe(true);
    }
  });

  it('recognises demo accounts by email even with a fresh id', () => {
    expect(isDemoUser({ id: 'some-new-uuid', email: 'Aarav.Sharma@gmail.com' })).toBe(true);
  });

  it('treats a real registered user as NOT demo', () => {
    expect(isDemoUser(realStudent)).toBe(false);
  });

  it('is false for nothing at all', () => {
    expect(isDemoUser(null)).toBe(false);
    expect(isDemoUser(undefined)).toBe(false);
    expect(isDemoUser({})).toBe(false);
  });
});

describe('isDemoRecord', () => {
  it('catches rows owned by a demo user', () => {
    expect(isDemoRecord({ id: 'x', userId: 'user_stu_1' })).toBe(true);
    expect(isDemoRecord({ id: 'x', studentId: 'user_stu_1' })).toBe(true);
    expect(isDemoRecord({ id: 'x', authorId: 'user_tch_1' })).toBe(true);
  });

  it('catches seed rows that carry NO ownership field', () => {
    // These are the ones that used to leak: no userId/authorId to match on.
    expect(isDemoRecord({ id: 'test_jee_full_mock_1' })).toBe(true);
    expect(isDemoRecord({ id: 'prod_1' })).toBe(true);
    expect(isDemoRecord({ id: 'attempt_1' })).toBe(true);
    expect(isDemoRecord({ id: 'bm_1' })).toBe(true);
    expect(isDemoRecord({ id: 'dg_1' })).toBe(true);
    expect(isDemoRecord({ id: 'chan_stu_tch_phy' })).toBe(true);
    expect(isDemoRecord({ id: 'inst_apex_1' })).toBe(true);
    expect(isDemoRecord({ id: 'q_bio_1' })).toBe(true); // generic Biology demo seed
  });

  it('does NOT flag shared curriculum content', () => {
    // Stripping these would empty the syllabus tracker for real users.
    expect(isDemoRecord({ id: 'ch_phy_optics' })).toBe(false);
    expect(isDemoRecord({ id: 'top_opt_1' })).toBe(false);
    expect(isDemoRecord({ id: 'ncert_phy_11' })).toBe(false);
    expect(isDemoRecord({ id: 'class_12' })).toBe(false);
  });

  it('does NOT flag a real user\'s own rows', () => {
    expect(isDemoRecord({ id: 'att_real_1', userId: realStudent.id })).toBe(false);
    expect(isDemoRecord({ id: 'bm_real_1', userId: realStudent.id })).toBe(false);
  });

  it('is false for null / id-less records', () => {
    expect(isDemoRecord(null)).toBe(false);
    expect(isDemoRecord({})).toBe(false);
  });
});

describe('stripDemoRecords', () => {
  it('drops the generic Biology demo seed from real accounts without hiding verified NEET rows', () => {
    const fakeSeed = SAMPLE_QUESTIONS.find((q) => q.id === 'q_bio_1')!;
    expect(fakeSeed.examType).toBe('Other');
    expect(fakeSeed.shiftOrSet).toBeUndefined();
    expect(fakeSeed.tags).not.toContain('NEET High Yield');
    const real2024 = {
      ...fakeSeed,
      id: 'q_pf_verified_admin_2024',
      examType: 'NEET UG',
      shiftOrSet: '2024-05-05 | NEET-UG | Main',
    };
    expect(stripDemoRecords([fakeSeed, real2024], realStudent)).toEqual([real2024]);
    expect(stripDemoRecords([fakeSeed, real2024], demoStudent)).toHaveLength(2);
  });

  const mixed = [
    { id: 'test_jee_full_mock_1' }, // demo, no ownership field
    { id: 'attempt_1', userId: 'user_stu_1' }, // demo, owned
    { id: `attempt_${Date.now()}`, userId: realStudent.id }, // real, app-minted id
  ];

  it('removes every demo row for a real user', () => {
    expect(stripDemoRecords(mixed, realStudent)).toHaveLength(1);
    expect(stripDemoRecords(mixed, realStudent)[0].userId).toBe(realStudent.id);
  });

  it('keeps everything for a demo user (they are supposed to see the seed)', () => {
    expect(stripDemoRecords(mixed, demoStudent)).toEqual(mixed);
  });

  it('handles empty / nullish input without throwing', () => {
    expect(stripDemoRecords([], realStudent)).toEqual([]);
    expect(stripDemoRecords(null, realStudent)).toEqual([]);
    expect(stripDemoRecords(undefined, realStudent)).toEqual([]);
  });

  it('returns a real copy, never the same array reference, when filtering', () => {
    const out = stripDemoRecords(mixed, realStudent);
    expect(out).not.toBe(mixed);
  });
});

describe('resetSyllabusProgress', () => {
  it('keeps the curriculum structure intact', () => {
    const reset = resetSyllabusProgress(INITIAL_SYLLABUS);
    expect(reset).toHaveLength(INITIAL_SYLLABUS.length);
    // chapter identity, subject and weightage must survive
    expect(reset[0].id).toBe(INITIAL_SYLLABUS[0].id);
    expect(reset[0].name).toBe(INITIAL_SYLLABUS[0].name);
    expect(reset[0].subject).toBe(INITIAL_SYLLABUS[0].subject);
    expect(reset[0].weightagePercent).toBe(INITIAL_SYLLABUS[0].weightagePercent);
    expect(reset[0].topics).toHaveLength(INITIAL_SYLLABUS[0].topics.length);
    expect(reset[0].topics[0].name).toBe(INITIAL_SYLLABUS[0].topics[0].name);
  });

  it('wipes every trace of the demo student\'s progress', () => {
    // The seed really does carry progress — assert that first, so this test
    // cannot silently pass against a seed that was cleaned up separately.
    expect(INITIAL_SYLLABUS.some((c) => c.status !== 'Not Started')).toBe(true);
    expect(INITIAL_SYLLABUS.some((c) => c.topics.some((t) => t.completed))).toBe(true);

    const reset = resetSyllabusProgress(INITIAL_SYLLABUS);
    for (const chapter of reset) {
      expect(chapter.status).toBe('Not Started');
      for (const topic of chapter.topics) {
        expect(topic.completed).toBe(false);
        expect(topic.lastRevisedDate).toBeUndefined();
        expect(topic.confidenceLevel).toBeUndefined();
      }
    }
  });

  it('does not mutate the seed array', () => {
    const before = INITIAL_SYLLABUS[0].status;
    const topicsCompletedBefore = INITIAL_SYLLABUS[0].topics.map((t) => t.completed);
    resetSyllabusProgress(INITIAL_SYLLABUS);
    expect(INITIAL_SYLLABUS[0].status).toBe(before);
    expect(INITIAL_SYLLABUS[0].topics.map((t) => t.completed)).toEqual(topicsCompletedBefore);
  });

  it('handles empty / nullish input', () => {
    expect(resetSyllabusProgress([])).toEqual([]);
    expect(resetSyllabusProgress(null)).toEqual([]);
    expect(resetSyllabusProgress(undefined)).toEqual([]);
  });
});

describe('real user records are never mistaken for seed data', () => {
  it('keeps app-minted ids that share a prefix with the seed data', () => {
    // The app creates real rows as `${prefix}_${Date.now()}` — the SAME prefixes
    // the seed data uses. A prefix-based rule would delete a real user's own
    // bookmarks, goals and attempts. This is the regression guard.
    const real = [
      { id: `att_${Date.now()}`, userId: realStudent.id },
      { id: `bm_${Date.now()}`, userId: realStudent.id },
      { id: `dg_${Date.now()}`, userId: realStudent.id },
      { id: `msg_${Date.now()}`, userId: realStudent.id },
      { id: `test_fac_${Date.now()}`, authorId: realStudent.id },
      { id: `prod_${Date.now()}`, authorId: realStudent.id },
    ];
    expect(stripDemoRecords(real, realStudent)).toHaveLength(real.length);
  });
});

describe('DEMO_RECORD_IDS', () => {
  it('is derived from the seed arrays, so it cannot drift from mockData', () => {
    expect(DEMO_RECORD_IDS.size).toBeGreaterThan(0);
    expect(DEMO_RECORD_IDS.has('test_jee_full_mock_1')).toBe(true);
    expect(DEMO_RECORD_IDS.has('prod_1')).toBe(true);
    expect(DEMO_RECORD_IDS.has('inst_apex_1')).toBe(true);
  });

  it('never includes shared curriculum content', () => {
    expect(DEMO_RECORD_IDS.has('ch_phy_optics')).toBe(false);
    expect(DEMO_RECORD_IDS.has('top_opt_1')).toBe(false);
    for (const id of DEMO_RECORD_IDS) {
      expect(id.startsWith('ch_')).toBe(false);
      expect(id.startsWith('top_')).toBe(false);
      expect(id.startsWith('ncert_')).toBe(false);
    }
  });

  it('does not collide with the timestamp ids the app mints for real records', () => {
    // The app creates real rows as `${prefix}_${Date.now()}`. None of those can
    // ever equal a hand-written seed id like `att_1` / `bm_1`.
    const now = Date.now();
    for (const id of ['att_', 'bm_', 'dg_', 'msg_', 'test_fac_', 'prod_']) {
      expect(DEMO_RECORD_IDS.has(`${id}${now}`)).toBe(false);
    }
  });
});

describe('a brand-new real account sees an empty chat', () => {
  const demoChannel = {
    id: 'chan_stu_tch_phy',
    type: '1-on-1',
    studentId: 'user_stu_1',
    teacherId: 'user_tch_1',
    participantIds: ['user_stu_1', 'user_tch_1'],
  } as any;

  const freshRealStudent = {
    id: 'user_1717_new',
    name: 'Riya Verma',
    email: 'riya.verma@gmail.com',
    role: 'student',
  } as any;

  it('hides every demo channel from a fresh real user', () => {
    expect(filterScopedChannels([demoChannel], freshRealStudent)).toHaveLength(0);
  });

  it('keeps a channel the real user actually owns', () => {
    const mine = {
      id: 'chan_mine',
      type: '1-on-1',
      studentId: 'user_1717_new',
      teacherId: 'user_tch_real',
      participantIds: ['user_1717_new', 'user_tch_real'],
    } as any;
    expect(filterScopedChannels([demoChannel, mine], freshRealStudent)).toEqual([mine]);
  });

  it('still shows demo channels to the demo user (dev only)', () => {
    const demoUser = { id: 'user_stu_1', role: 'student' } as any;
    expect(filterScopedChannels([demoChannel], demoUser)).toHaveLength(1);
  });

  it('scopes school and institution marketplace items to the matching institution only', () => {
    const items: any[] = [
      { id: 'res_sch_1', title: 'School 1 Notes', audience: 'school', schoolId: 'inst_1' },
      { id: 'res_inst_1', title: 'Inst 1 Notes', audience: 'institution', institutionId: 'inst_1' },
      { id: 'res_sch_2', title: 'School 2 Notes', audience: 'school', schoolId: 'inst_2' },
      { id: 'res_glob', title: 'Global Notes', audience: 'global' },
    ];
    const stuSchool1: any = { id: 'stu_1', role: 'student', institutionId: 'inst_1' };
    const stuIndep: any = { id: 'stu_2', role: 'student' };
    expect(filterScopedMarketplace(items, stuSchool1).map((i) => i.id)).toEqual([
      'res_sch_1',
      'res_inst_1',
      'res_glob',
    ]);
    expect(filterScopedMarketplace(items, stuIndep).map((i) => i.id)).toEqual(['res_glob']);
  });
});
