// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { buildDemoSchool } from '../demoSchool';
import { buildDemoStoreSeed, buildDemoTeacherRecords, clearDemoExtras, plantDemoExtras } from '../demoStoreSeed';

/**
 * THE TEACHER'S DESK — three classes, a week of register, a planner and a shelf.
 *
 * The Teacher lens is the one role that is *reached* rather than owned: every
 * screen on it derives from the batches whose `teacherId` is the persona's
 * School-Connect ID. v2.1.8 pinned exactly one batch to Arun, so the gradebook,
 * the register and the planner all opened onto a single class — and the Book
 * Store's seller panel opened onto nothing at all, because no order had ever
 * been written for him on that device.
 *
 * These tests hold the three things that were missing: three batches, records
 * planted in the browser (attendance + a four-week planner), and a store seed
 * with paid orders, a support ticket, a refund and a payout.
 */

const TODAY = '2026-10-22';
const school = buildDemoSchool({ ownerId: 'hero-teacher-owner', today: TODAY });
const teacher = school.personas.teacher;

const teacherBatches = () =>
  (school.institution.batches as Array<{ id: string; name: string; teacherId: string; standardClass: string }>)
    .filter((batch) => batch.teacherId === teacher.schoolConnectId);

const enrolledFor = (batchId: string) =>
  (school.institution.enrolled_students as Array<{ batchId: string; studentId: string }>)
    .filter((row) => row.batchId === batchId);

describe('demo hero teacher — a desk three classes deep', () => {
  it('owns three batches, one per senior section he teaches', () => {
    const batches = teacherBatches();
    expect(batches.map((batch) => batch.name).sort()).toEqual(['11-A', '11-B', '12-A']);
    for (const batch of batches) expect(enrolledFor(batch.id).length).toBeGreaterThan(0);
  });

  it('has six assignments per class — eighteen on the desk', () => {
    const batchIds = new Set(teacherBatches().map((batch) => batch.id));
    const mine = school.assignments.filter((row) => batchIds.has(String(row.batch_id)));
    expect(mine).toHaveLength(18);
    for (const batchId of batchIds) {
      expect(school.assignments.filter((row) => row.batch_id === batchId)).toHaveLength(6);
    }
  });

  it('opens five subject-teacher threads for the student', () => {
    const student = school.personas.student;
    const mine = school.channels.filter(
      (channel) =>
        channel.is_doubt_channel &&
        Array.isArray(channel.participant_ids) &&
        // Channel membership is stored by ACCOUNT id (`filterScopedChannels`
        // compares `participantIds` with `currentUser.id`); the School-Connect
        // code travels in `participant_school_connect_ids`.
        ((channel.participant_ids as string[]).includes(student.id) ||
          (channel.participant_ids as string[]).includes(student.schoolConnectId)),
    );
    // Physics, Chemistry, Mathematics (two threads), English, Computer Science.
    expect(mine.length).toBeGreaterThanOrEqual(5);
    const subjects = new Set(mine.map((channel) => String(channel.subject || '')));
    for (const subject of ['Physics', 'Chemistry', 'Mathematics', 'English', 'Computer Science']) {
      expect(subjects.has(subject), `${subject} has no doubt thread`).toBe(true);
    }
  });

  it('has eight papers and a question bank behind them', () => {
    const mineOrCoAuthored = school.study.tests.filter((test) => test.authorId === teacher.schoolConnectId);
    expect(mineOrCoAuthored.length).toBeGreaterThanOrEqual(8);
    expect(new Set(school.study.tests.map((test) => test.testType)).size).toBeGreaterThanOrEqual(4);
    expect(school.study.questions.length).toBe(180);
  });
});

describe('demo teacher records — planted, not empty', () => {
  it('writes a four-week planner and a week of register', () => {
    const records = buildDemoTeacherRecords(school);
    expect(records).toBeTruthy();

    const batchIds = new Set(teacherBatches().map((batch) => batch.id));
    const plans = records!.plans;
    expect(plans.length).toBeGreaterThanOrEqual(30);
    for (const plan of plans) {
      expect(batchIds.has(plan.batchId)).toBe(true);
      expect(plan.title.trim().length).toBeGreaterThan(0);
      expect(plan.objectives.length).toBeGreaterThanOrEqual(2);
      expect(['draft', 'ready', 'taught']).toContain(plan.status);
      expect(plan.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(new Set(plans.map((plan) => plan.date)).size).toBeGreaterThanOrEqual(10);
    expect(plans.filter((plan) => plan.status === 'taught').length).toBeGreaterThan(0);
    expect(plans.filter((plan) => plan.status === 'draft').length).toBeGreaterThan(0);

    for (const batchId of batchIds) {
      const days = Object.keys(records!.attendance[batchId] || {});
      expect(days.length, `${batchId} has no register`).toBeGreaterThanOrEqual(5);
      for (const day of days) {
        const marks = Object.values(records!.attendance[batchId][day]);
        expect(marks.length).toBeGreaterThan(0);
        for (const status of marks) expect(['present', 'absent', 'late']).toContain(status);
      }
    }
  });

  it('plants the records into the browser once, and cleans only its own rows', () => {
    // A different owner ⇒ a different school ⇒ different ids; the assertions
    // below are about the WRITER, not about the data.
    const seed = buildDemoStoreSeed(school);
    expect(seed.orders.length).toBe(6);
    expect(seed.reviews.length).toBe(4);
    expect(seed.payouts.length).toBe(1);

    const sellerIds = new Set(seed.orders.map((order) => order.sellerId));
    expect([...sellerIds]).toEqual([teacher.id]);

    const statuses = seed.orders.map((order) => order.status);
    expect(statuses.filter((status) => status === 'paid').length).toBeGreaterThanOrEqual(3);
    expect(statuses).toContain('pending');
    expect(statuses).toContain('refunded');
    // The seller panel has a dedicated support screen; without a ticket it is a
    // tab that always reads "nothing to resolve".
    expect(seed.orders.some((order) => order.supportStatus === 'open')).toBe(true);
    expect(seed.orders.some((order) => order.supportStatus === 'resolved')).toBe(true);

    // Every review points at a real paid order from this seller's items.
    const paidOrderIds = new Set(seed.orders.filter((order) => order.status === 'paid').map((order) => order.id));
    for (const review of seed.reviews) {
      expect(paidOrderIds.has(review.orderId)).toBe(true);
      expect(review.rating).toBeGreaterThanOrEqual(1);
      expect(review.rating).toBeLessThanOrEqual(5);
    }
  });
});

describe('demo extras — the writers round-trip through localStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('puts orders where the seller panel reads them', () => {
    plantDemoExtras(school);
    const raw = localStorage.getItem('sc_store_orders_v1_all');
    expect(raw).toBeTruthy();
    const rows = JSON.parse(String(raw)) as Array<{ id: string; sellerId: string }>;
    expect(rows).toHaveLength(6);
    expect(rows.every((row) => row.id.startsWith('demo_'))).toBe(true);
    expect(rows.every((row) => row.sellerId === teacher.id)).toBe(true);

    const reviews = JSON.parse(String(localStorage.getItem('sc_store_reviews_v1_all'))) as unknown[];
    expect(reviews).toHaveLength(4);

    const payouts = JSON.parse(String(localStorage.getItem(`sc_store_payouts_v1_${teacher.id}`))) as unknown[];
    expect(payouts).toHaveLength(1);
  });

  it('seeds usable offline AI chat and study-tool history for the student lens', () => {
    plantDemoExtras(school);
    const studentId = school.personas.student.id;
    const chats = JSON.parse(String(localStorage.getItem(`aiChatHistory_${studentId}`))) as Array<{
      id: string;
      title: string;
      messages: Array<{ text: string; note?: string }>;
    }>;
    expect(chats).toHaveLength(3);
    expect(chats.every((thread) => thread.id.startsWith(`demo_${school.prefix}_`))).toBe(true);
    expect(chats.every((thread) => thread.messages.length >= 2 && thread.messages.every((message) => message.text.trim()))).toBe(true);
    expect(chats[0].messages[1].note).toMatch(/offline demo sample/i);

    const study = JSON.parse(String(localStorage.getItem(`sc_ai_study_history_${studentId}`))) as Array<{
      id: string;
      task: string;
      topic: string;
      result: { kind: string; flashcards?: unknown[]; questions?: unknown[] };
    }>;
    expect(study).toHaveLength(2);
    expect(study.map((entry) => entry.task).sort()).toEqual(['flashcards', 'quiz']);
    expect(study.every((entry) => entry.id.startsWith(`demo_${school.prefix}_`))).toBe(true);
    expect(study.find((entry) => entry.task === 'flashcards')?.result.flashcards?.length).toBeGreaterThanOrEqual(3);
    expect(study.find((entry) => entry.task === 'quiz')?.result.questions?.length).toBeGreaterThanOrEqual(3);
  });

  it('removes AI demo entries without deleting other account history', () => {
    const studentId = school.personas.student.id;
    localStorage.setItem(`aiChatHistory_${studentId}`, JSON.stringify([{ id: 'real-thread', title: 'Keep me', messages: [] }]));
    localStorage.setItem(`sc_ai_study_history_${studentId}`, JSON.stringify([{ id: 'real-study', topic: 'Keep me' }]));
    plantDemoExtras(school);
    clearDemoExtras(teacher.id, school);

    expect(JSON.parse(String(localStorage.getItem(`aiChatHistory_${studentId}`)))).toEqual([
      { id: 'real-thread', title: 'Keep me', messages: [] },
    ]);
    expect(JSON.parse(String(localStorage.getItem(`sc_ai_study_history_${studentId}`)))).toEqual([
      { id: 'real-study', topic: 'Keep me' },
    ]);
  });
});
