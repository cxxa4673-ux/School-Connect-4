import { describe, expect, it } from 'vitest';
import { buildDemoSchool } from '../demoSchool';

/**
 * COMPLETENESS — "har tab 100%" means a tab is never half a list.
 *
 * The rule the user stated is precise and easy to get wrong in both directions:
 *
 *   • every screen a persona can open is FILLED — no tab that stops halfway;
 *   • but a filled screen does not mean every number is 100%. A report card
 *     carries EVERY subject with DIFFERENT marks (Physics 82, Chemistry 74 …),
 *     never one subject at 100 and four blank rows.
 *
 * These tests encode both halves, because the second half is the one a future
 * "make the demo look good" change would quietly break by pushing everything to
 * full marks.
 */

const TODAY = '2026-10-22';
const school = buildDemoSchool({ ownerId: 'completeness-owner', today: TODAY });

const student = school.personas.student;
const study = school.study;
const heroAttempts = study.testAttempts.filter((attempt) => attempt.userId === student.id);

describe('demo completeness — every tab filled, no subject perfect', () => {
  it('gives every scorecard all five report-card subjects', () => {
    expect(heroAttempts.length).toBeGreaterThanOrEqual(24);

    for (const attempt of heroAttempts) {
      const subjects = Object.keys(attempt.subjectScores || {});
      expect(subjects.sort(), attempt.testTitle).toEqual([
        'Chemistry', 'Computer Science', 'English', 'Mathematics', 'Physics',
      ]);

      for (const [subject, row] of Object.entries(attempt.subjectScores || {})) {
        expect(row.attempted, `${attempt.testTitle}/${subject} attempted`).toBeGreaterThan(0);
        expect(row.total).toBeGreaterThan(0);
        expect(row.score).toBeLessThanOrEqual(row.total);
        // A subject at 0 is a blank row; at total it is a perfect score. Neither
        // teaches anything, and both are excluded by the plan.
        expect(row.score, `${attempt.testTitle}/${subject} is empty`).toBeGreaterThan(0);
        expect(row.score, `${attempt.testTitle}/${subject} is 100%`).toBeLessThan(row.total);
      }
    }
  });

  it('varies the marks between subjects and between papers', () => {
    const first = Object.values(heroAttempts[0].subjectScores || {}).map((row) => {
      const value = row as { score: number; total: number };
      return Math.round((value.score / value.total) * 100);
    });
    expect(new Set(first).size, 'every subject scored identically — the demo looks fake').toBeGreaterThan(2);

    const physicsPercent = heroAttempts.map((attempt) => {
      const row = attempt.subjectScores?.Physics;
      return row ? Math.round((row.score / row.total) * 100) : 0;
    });
    expect(new Set(physicsPercent).size, 'the same Physics mark on every paper').toBeGreaterThan(3);
  });

  it('fills every chapter with all of its micro-topics', () => {
    expect(study.syllabus.length).toBeGreaterThan(60);
    for (const chapter of study.syllabus) {
      // 4–6 micro-topics per chapter (see the generator): a fixed five made every
      // subject's percentage land on the same value.
      expect(chapter.topics.length, `${chapter.standardClass}/${chapter.name}`).toBeGreaterThanOrEqual(4);
      expect(chapter.topics.length).toBeLessThanOrEqual(6);
      for (const topic of chapter.topics) {
        expect(topic.name.trim().length).toBeGreaterThan(0);
        expect(topic.syllabusStatus).toBe('in');
      }
    }
  });

  it('marks each hero chapter partially — never 0%, never 100%', () => {
    const record = study.studentSyllabusRecords.find((row) => row.studentId === student.id)!;
    expect(record.chapters.length).toBeGreaterThanOrEqual(41);

    for (const chapter of record.chapters) {
      const done = chapter.topics.filter((topic) => topic.completed).length;
      expect(done, `${chapter.name} has no progress`).toBeGreaterThan(0);
      expect(done, `${chapter.name} is finished`).toBeLessThan(chapter.topics.length);
      expect(['In Progress', 'Needs Revision']).toContain(chapter.status);
    }

    // The subject percentages differ, so the progress panel shows a spread.
    const percentages = Object.values(record.subjectProgress).map((row) => row.percentage);
    expect(new Set(percentages).size).toBeGreaterThan(1);
  });

  it('keeps every learner collection at plan depth', () => {
    expect(study.questions.length).toBe(180);
    expect(study.tests.length).toBeGreaterThanOrEqual(14);
    expect(study.bookmarks.length).toBe(24);
    expect(study.flashcards.length).toBe(60);
    expect(new Set(study.flashcards.map((card) => card.deck)).size).toBe(12);
    expect(study.studySessions.length).toBe(90);
    expect(study.dailyGoals.length).toBe(60);
    expect(new Set(study.dailyGoals.map((goal) => goal.date)).size).toBe(30);
    expect(study.friends.length).toBeGreaterThanOrEqual(14);
    expect(study.studyGroups.length).toBe(4);
    expect(study.forumThreads.length).toBe(8);
  });

  it('fills the forum with replies, not eight unanswered questions', () => {
    const replies = study.forumThreads.reduce((sum, thread) => sum + thread.replies.length, 0);
    expect(replies).toBeGreaterThanOrEqual(15);
    expect(study.forumThreads.filter((thread) => thread.isResolved).length).toBeGreaterThanOrEqual(2);

    // Every reply belongs to its own thread — a copy-paste mistake here renders
    // one thread's answers under another.
    for (const thread of study.forumThreads) {
      for (const reply of thread.replies) expect(reply.threadId).toBe(thread.id);
    }
  });

  it('gives every study group members and an announcement', () => {
    for (const group of study.studyGroups) {
      expect(group.members.length, group.name).toBeGreaterThanOrEqual(3);
      expect(group.announcements?.length, group.name).toBeGreaterThanOrEqual(1);
      expect(group.joinCode.trim().length).toBeGreaterThan(0);
    }
  });

  it('keeps the twelve store listings browsable after the reset', () => {
    const store = study.marketplaceItems.filter((item) => item.storeVisible);
    expect(store).toHaveLength(12);
    for (const item of store) {
      expect(item.approvalStatus).toBe('approved');
      expect(item.authorId, `${item.title} has no seller`).toBeTruthy();
      expect(String(item.title).trim().length).toBeGreaterThan(0);
    }

    // …and the library still has real files behind the hero chapters.
    const library = study.marketplaceItems.filter((item) => !item.storeVisible);
    expect(library.length).toBeGreaterThanOrEqual(100);
    const kinds = new Set(library.map((item) => item.contentType));
    expect(kinds.has('Concept Map')).toBe(true);
    expect(kinds.has('Notes')).toBe(true);
    expect(kinds.has('Formula Sheet')).toBe(true);
    for (const kind of ['Book', 'Practice Set']) {
      const sample = library.find(item => item.contentType === kind && item.title.startsWith('Demo '));
      expect(sample?.audience).toBe('school');
      expect(sample?.sections?.length).toBeGreaterThan(0);
    }
  });
});
