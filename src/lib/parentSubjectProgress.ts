import type { SyllabusChapter, TestAttempt } from '../types';

/** Recorded measures, independent of generated prose. Never treat a missing split as zero. */
export function parentSubjectProgress(attempts: TestAttempt[], chapters: SyllabusChapter[]) {
  const rows = new Map<string, { subject: string; attempted: number; correct: number; tests: number; topics: number; completed: number; chapters: number; revision: number }>();
  const rowFor = (subject: string) => {
    if (!rows.has(subject)) rows.set(subject, { subject, attempted: 0, correct: 0, tests: 0, topics: 0, completed: 0, chapters: 0, revision: 0 });
    return rows.get(subject)!;
  };
  for (const attempt of attempts) {
    for (const [subject, split] of Object.entries(attempt.subjectScores || {})) {
      const row = rowFor(subject);
      const attempted = split?.attempted, correct = split?.correct;
      if (typeof attempted !== 'number' || typeof correct !== 'number' || !Number.isFinite(attempted) || !Number.isFinite(correct) || attempted <= 0 || correct < 0 || correct > attempted) continue;
      row.attempted += attempted; row.correct += correct; row.tests++;
    }
  }
  for (const chapter of chapters) {
    const row = rowFor(chapter.subject);
    row.chapters++;
    if (chapter.status === 'Needs Revision') row.revision++;
    for (const topic of chapter.topics || []) { row.topics++; if (topic.completed) row.completed++; }
  }
  return [...rows.values()].sort((a, b) => a.subject.localeCompare(b.subject, undefined, { numeric: true }));
}
