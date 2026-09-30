import { describe, it, expect } from 'vitest';
import {
  filterScopedChannels,
  filterScopedAttempts,
  filterScopedBookmarks,
  filterScopedDailyGoals,
  resetSyllabusProgress,
} from '../userScope';
import type { SyllabusChapter } from '../../types';

/**
 * Scoping is now the ONLY thing standing between two accounts on one device.
 *
 * The app used to ship a seeded demo dataset, and half of this file existed to
 * keep those rows away from real users (`isDemoUser`, `isDemoRecord`,
 * `stripDemoRecords`, `DEMO_RECORD_IDS`). Nothing is bundled any more, so the
 * question is no longer "is this row fake?" but "does this row belong to the
 * signed-in account?" — which is what these tests pin down.
 */

const realStudent = {
  id: 'b3f1c2d4-0000-4000-8000-000000000001',
  name: 'Priya Patel',
  email: 'priya.patel@gmail.com',
  role: 'student' as const,
  accountType: 'independent' as const,
  schoolConnectId: 'SC-STU-4821',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const otherStudent = {
  ...realStudent,
  id: 'b3f1c2d4-0000-4000-8000-000000000002',
  name: 'Riya Verma',
  email: 'riya.verma@gmail.com',
  schoolConnectId: 'SC-STU-5522',
};

/** A curriculum definition as it arrives from platform content / an admin upload. */
const CURRICULUM: SyllabusChapter[] = [
  {
    id: 'ch_phy_optics',
    subject: 'Physics',
    name: 'Ray Optics & Optical Instruments',
    standardClass: 'Class 12',
    weightagePercent: 8,
    isHighYield: true,
    status: 'Completed',
    topics: [
      {
        id: 'top_opt_1',
        name: 'Reflection & Spherical Mirrors',
        completed: true,
        difficulty: 'Easy',
        weightageLevel: 'Medium',
        lastRevisedDate: '2026-02-01',
        confidenceLevel: 'High',
      },
      {
        id: 'top_opt_2',
        name: 'Refraction at Plane Surfaces & TIR',
        completed: false,
        difficulty: 'Medium',
        weightageLevel: 'High',
      },
    ],
  },
] as SyllabusChapter[];

describe('nothing is bundled with the app any more', () => {
  it('userScope exports no demo helpers or seed id registries', async () => {
    const mod = await import('../userScope');
    for (const gone of [
      'isDemoUser',
      'isDemoRecord',
      'stripDemoRecords',
      'DEMO_USER_IDS',
      'DEMO_EMAILS',
      'DEMO_RECORD_IDS',
    ]) {
      expect(mod, `${gone} must not come back`).not.toHaveProperty(gone);
    }
  });
});

describe('resetSyllabusProgress', () => {
  it('keeps the curriculum structure intact', () => {
    const reset = resetSyllabusProgress(CURRICULUM);
    expect(reset).toHaveLength(CURRICULUM.length);
    expect(reset[0].id).toBe(CURRICULUM[0].id);
    expect(reset[0].name).toBe(CURRICULUM[0].name);
    expect(reset[0].subject).toBe(CURRICULUM[0].subject);
    expect(reset[0].weightagePercent).toBe(CURRICULUM[0].weightagePercent);
    expect(reset[0].topics).toHaveLength(CURRICULUM[0].topics.length);
    expect(reset[0].topics[0].name).toBe(CURRICULUM[0].topics[0].name);
  });

  it('wipes every trace of the previous owner\'s progress', () => {
    // Assert the input really carries progress, so this cannot pass vacuously.
    expect(CURRICULUM.some((c) => c.status !== 'Not Started')).toBe(true);
    expect(CURRICULUM.some((c) => c.topics.some((t) => t.completed))).toBe(true);

    for (const chapter of resetSyllabusProgress(CURRICULUM)) {
      expect(chapter.status).toBe('Not Started');
      for (const topic of chapter.topics) {
        expect(topic.completed).toBe(false);
        expect(topic.lastRevisedDate).toBeUndefined();
        expect(topic.confidenceLevel).toBeUndefined();
      }
    }
  });

  it('does not mutate its input', () => {
    const before = CURRICULUM[0].status;
    const completedBefore = CURRICULUM[0].topics.map((t) => t.completed);
    resetSyllabusProgress(CURRICULUM);
    expect(CURRICULUM[0].status).toBe(before);
    expect(CURRICULUM[0].topics.map((t) => t.completed)).toEqual(completedBefore);
  });

  it('handles empty / nullish input', () => {
    expect(resetSyllabusProgress([])).toEqual([]);
    expect(resetSyllabusProgress(null)).toEqual([]);
    expect(resetSyllabusProgress(undefined)).toEqual([]);
  });
});

describe('a signed-in account only ever sees its own rows', () => {
  it('attempts are scoped to the student who sat them', () => {
    const rows = [
      { id: 'att_1', userId: realStudent.id },
      { id: 'att_2', userId: otherStudent.id },
    ] as never[];
    const mine = filterScopedAttempts(rows, realStudent as never);
    expect(mine).toHaveLength(1);
    expect((mine[0] as { userId: string }).userId).toBe(realStudent.id);
  });

  it('bookmarks and goals are scoped to their owner', () => {
    const bookmarks = [
      { id: 'bm_1', userId: realStudent.id },
      { id: 'bm_2', userId: otherStudent.id },
    ] as never[];
    const goals = [
      { id: 'dg_1', userId: realStudent.id },
      { id: 'dg_2', userId: otherStudent.id },
    ] as never[];
    expect(filterScopedBookmarks(bookmarks, realStudent as never)).toHaveLength(1);
    expect(filterScopedDailyGoals(goals, realStudent as never)).toHaveLength(1);
  });

  it('a signed-out shell (no id) resolves to nothing at all', () => {
    const rows = [{ id: 'att_1', userId: realStudent.id }] as never[];
    const guest = { id: '', role: 'student' } as never;
    expect(filterScopedAttempts(rows, guest)).toEqual([]);
    expect(filterScopedBookmarks(rows, guest)).toEqual([]);
    expect(filterScopedDailyGoals(rows, guest)).toEqual([]);
    expect(filterScopedChannels(rows, guest)).toEqual([]);
  });
});

describe('a brand-new account opens on an empty chat', () => {
  const someoneElsesChannel = {
    id: 'chan_theirs',
    type: '1-on-1',
    studentId: otherStudent.id,
    teacherId: 'user_tch_real',
    participantIds: [otherStudent.id, 'user_tch_real'],
  } as never;

  it('hides a channel the account is not a member of', () => {
    expect(filterScopedChannels([someoneElsesChannel], realStudent as never)).toHaveLength(0);
  });

  it('keeps a channel the account actually participates in', () => {
    const mine = {
      id: 'chan_mine',
      type: '1-on-1',
      studentId: realStudent.id,
      teacherId: 'user_tch_real',
      participantIds: [realStudent.id, 'user_tch_real'],
    } as never;
    expect(filterScopedChannels([someoneElsesChannel, mine], realStudent as never)).toEqual([mine]);
  });

  it('a shared role or institution is NOT membership', () => {
    // Mirrors `channel_member_select`: only participantIds / moderatorId count.
    const sameSchool = {
      id: 'chan_same_school',
      type: 'class_group',
      institutionId: 'inst_1',
      participantIds: ['someone_else'],
    } as never;
    const staff = { ...realStudent, role: 'teacher', institutionId: 'inst_1' } as never;
    expect(filterScopedChannels([sameSchool], staff)).toHaveLength(0);
  });
});
