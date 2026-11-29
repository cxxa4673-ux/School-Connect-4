/**
 * Whose ticks are these?
 *
 * `syllabus_chapters` is the PUBLISHED curriculum — one shared row per chapter,
 * every topic `completed: false`. A student's progress is stored separately, on
 * their own `student_syllabus_records` row, so two students in the same class
 * can be at very different places without duplicating the curriculum.
 *
 * The dashboards used to count the shared rows alone, so a student with 40
 * finished topics still read "0% · 0/490", and the demo (which ships a full
 * record) looked emptier than the school behind it. This overlay is the one
 * place that answers "the shared chapter, with MY ticks applied".
 */

import type { StudentSyllabusProgress, SyllabusChapter, UserProfile } from '../types';

const key = (chapter: Pick<SyllabusChapter, 'standardClass' | 'subject' | 'name'>): string =>
  `${chapter.standardClass || ''}|${chapter.subject || ''}|${chapter.name || ''}`.toLowerCase();

/** The signed-in student's own record, by account id first, then by SC code. */
export function ownSyllabusRecord(
  records: StudentSyllabusProgress[] | null | undefined,
  user: Pick<UserProfile, 'id' | 'role' | 'schoolConnectId'> | null | undefined
): StudentSyllabusProgress | null {
  if (!user || user.role !== 'student') return null;
  const list = Array.isArray(records) ? records : [];
  const byId = list.find((record) => record.studentId === user.id);
  if (byId) return byId;
  const code = String(user.schoolConnectId || '').trim().toUpperCase();
  if (!code) return null;
  return list.find((record) => String(record.schoolConnectId || '').trim().toUpperCase() === code) || null;
}

/** Apply only the learner's progress to the current published topic list.
 * Newly published topics must not disappear behind an older progress snapshot.
 */
export function mergeChapterProgress(chapter: SyllabusChapter, mine: SyllabusChapter): SyllabusChapter {
  const byId = new Map((mine.topics || []).map(topic => [topic.id, topic]));
  const byName = new Map((mine.topics || []).map(topic => [topic.name.trim().toLowerCase(), topic]));
  const topics = (chapter.topics || []).map(topic => {
    const saved = byId.get(topic.id) || byName.get(topic.name.trim().toLowerCase());
    return saved ? { ...topic, completed: saved.completed, ...(saved.lastRevisedDate ? { lastRevisedDate: saved.lastRevisedDate } : {}), ...(saved.confidenceLevel ? { confidenceLevel: saved.confidenceLevel } : {}) } : { ...topic, completed: false };
  });
  const newTopics = topics.some(topic => !byId.has(topic.id) && !byName.has(topic.name.trim().toLowerCase()));
  const status = newTopics && mine.status === 'Completed' ? (topics.some(t => t.completed) ? 'In Progress' : 'Not Started') : mine.status;
  return { ...chapter, topics, status };
}

/**
 * The shared curriculum with the student's own topic ticks applied.
 * Chapters the student has no record for are returned untouched.
 */
export function withOwnProgress(
  chapters: SyllabusChapter[],
  record: StudentSyllabusProgress | null | undefined
): SyllabusChapter[] {
  const list = Array.isArray(chapters) ? chapters : [];
  if (!record?.chapters?.length) return list;
  const own = new Map(record.chapters.map((chapter) => [key(chapter), chapter]));
  return list.map((chapter) => {
    const mine = own.get(key(chapter));
    return mine ? mergeChapterProgress(chapter, mine) : chapter;
  });
}

/** Completed / total topic counts for a chapter list. */
export function topicProgress(chapters: SyllabusChapter[]): { done: number; total: number; percent: number } {
  let done = 0;
  let total = 0;
  for (const chapter of Array.isArray(chapters) ? chapters : []) {
    total += chapter.topics?.length || 0;
    done += (chapter.topics || []).filter((topic) => topic.completed).length;
  }
  return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
}
