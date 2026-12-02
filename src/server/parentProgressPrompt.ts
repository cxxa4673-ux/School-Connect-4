/** Compact syllabus evidence for the report prompt; original inputs remain intact for the local fallback. */
export function summarizeReportSyllabus(input: unknown) {
  if (!Array.isArray(input)) return input;
  const subjects = new Map<string, { subject: string; chapters: number; topics: number; completed: number; revisionChapters: string[] }>();
  for (const chapter of input) {
    if (!chapter || typeof chapter !== 'object') continue;
    const subject = String(chapter.subject || '').trim().slice(0, 100);
    if (!subject) continue;
    let row = subjects.get(subject);
    if (!row) { row = { subject, chapters: 0, topics: 0, completed: 0, revisionChapters: [] }; subjects.set(subject, row); }
    row.chapters++;
    if (chapter.status === 'Needs Revision' && row.revisionChapters.length < 8) row.revisionChapters.push(String(chapter.name || '').slice(0, 100));
    for (const topic of Array.isArray(chapter.topics) ? chapter.topics : []) { row.topics++; if (topic?.completed === true) row.completed++; }
  }
  return [...subjects.values()];
}
