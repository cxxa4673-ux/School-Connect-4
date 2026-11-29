/**
 * Turning a stored `syllabus_chapters` row into the app's `SyllabusChapter`.
 *
 * WHY THIS IS ITS OWN MODULE
 * --------------------------
 * The curriculum is authored by staff (teacher / institution admin / platform
 * owner) and read by every student, so the row that comes back from Postgres is
 * snake_case and may predate migration 047 (no `exams` column, only the single
 * `target_exam` string). Two rules matter:
 *
 *  1. NEVER import a chapter with `completed: true` topics. Completion is the
 *     STUDENT's own progress and lives in `student_syllabus_records`; a shared
 *     curriculum row must not mark a student's chapter as done.
 *
 *  2. A row that cannot be understood is DROPPED, not guessed at — a malformed
 *     chapter would otherwise crash the studio or silently show another class's
 *     content.
 */
import type { SubjectName, SyllabusChapter, SyllabusTopic } from '../types';

const STATUSES: SyllabusChapter['status'][] = ['Not Started', 'In Progress', 'Completed', 'Needs Revision'];

export function hydrateSyllabusChapter(row: unknown): SyllabusChapter | null {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const id = String(r.id ?? '').trim();
  const name = String(r.name ?? r.label ?? '').trim();
  const subject = String(r.subject ?? '').trim();
  if (!id || !name) return null;
  if (!subject) return null;

  const rawTopics = Array.isArray(r.topics) ? r.topics : [];
  const topics = rawTopics
    .map((t, i): SyllabusTopic | null => {
      const topic = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>;
      const topicName = String(topic.name ?? '').trim();
      if (!topicName) return null;
      const topicStatus = String(topic.syllabusStatus ?? topic.syllabus_status ?? '');
      return {
        id: String(topic.id ?? `${id}_top_${i + 1}`),
        name: topicName,
        // See rule 1 above — publish-time completions are ignored on purpose.
        completed: false,
        difficulty: (['Easy', 'Medium', 'Hard'].includes(String(topic.difficulty))
          ? String(topic.difficulty)
          : 'Medium') as SyllabusTopic['difficulty'],
        weightageLevel: (['Low', 'Medium', 'High'].includes(String(topic.weightageLevel))
          ? String(topic.weightageLevel)
          : 'Medium') as SyllabusTopic['weightageLevel'],
        exams: Array.isArray(topic.exams) ? topic.exams.map(e => String(e).trim()).filter(Boolean) : undefined,
        syllabusStatus: (['in', 'reduced', 'out'].includes(topicStatus)
          ? topicStatus
          : 'in') as SyllabusTopic['syllabusStatus'],
      };
    })
    .filter((t): t is SyllabusTopic => t !== null);

  // A chapter can be published before its topic breakdown is ready.

  const examList = Array.isArray(r.exams)
    ? (r.exams as unknown[]).map((e) => String(e).trim()).filter(Boolean)
    : [];
  const singleExam = String(r.targetExam ?? r.target_exam ?? '').trim();

  return {
    id,
    subject: subject as SubjectName,
    name,
    standardClass: String(r.standardClass ?? r.standard_class ?? '').trim() || 'Class 12',
    weightagePercent: Number(r.weightagePercent ?? r.weightage_percent) || 0,
    expectedQuestions: Number(r.expectedQuestions ?? r.expected_questions) || 1,
    topics,
    status: STATUSES.includes(String(r.status) as SyllabusChapter['status'])
      ? (String(r.status) as SyllabusChapter['status'])
      : 'Not Started',
    isHighYield: (r.isHighYield ?? r.is_high_yield) === true,
    formulaSheetAvailable: (r.formulaSheetAvailable ?? r.formula_sheet_available) !== false,
    targetExam: singleExam || examList[0],
    exams: examList.length ? examList : singleExam ? [singleExam] : [],
  };
}

/**
 * Merge the published curriculum into what this browser already has.
 *
 * The published row wins for everything the AUTHOR owns (name, topics, class,
 * exams). What the STUDENT owns — which topics they already ticked — is carried
 * over by topic id, and by topic name when a re-publish re-keyed the ids.
 * Without that second match, re-publishing a chapter un-ticked a student's work.
 */
export function mergePublishedSyllabus(
  local: readonly SyllabusChapter[],
  published: readonly SyllabusChapter[]
): SyllabusChapter[] {
  const byId = new Map(local.map((ch) => [ch.id, ch]));
  return published.map((publishedChapter) => {
    const existing = byId.get(publishedChapter.id);
    if (!existing) return publishedChapter;
    const completedById = new Map(existing.topics.map((t) => [t.id, t.completed]));
    const completedByName = new Map(existing.topics.map((t) => [t.name.toLowerCase(), t.completed]));
    const topics = publishedChapter.topics.map((t) =>
      completedById.get(t.id) === true || completedByName.get(t.name.toLowerCase()) === true
        ? { ...t, completed: true }
        : t
    );
    const completedCount = topics.filter((t) => t.completed).length;
    const status: SyllabusChapter['status'] =
      completedCount === 0 ? 'Not Started' : completedCount === topics.length ? 'Completed' : 'In Progress';
    return { ...publishedChapter, topics, status };
  });
}
