/**
 * An on-device, data-derived preview for demo parents. An explicit AI request
 * uses the authenticated server endpoint; this preview is never labelled AI.
 */

import type { SyllabusChapter, TestAttempt } from '../types';
import type { ProgressReportResponse } from '../services/aiService';

export interface DemoReportInput {
  studentName: string;
  attempts: TestAttempt[];
  syllabus: SyllabusChapter[];
  /** ISO date (app timezone) used for `generatedDate`. */
  today: string;
}

const fmtDate = (iso: string): string => {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const pct = (done: number, total: number): number =>
  total > 0 ? Math.round((done / total) * 100) : 0;

export function buildDemoProgressReport({
  studentName,
  attempts,
  syllabus,
  today,
}: DemoReportInput): ProgressReportResponse {
  const name = studentName && studentName !== 'No child linked yet' ? studentName : 'This student';

  // — Syllabus: count real ticks, exactly like the server's local fallback.
  let totalTopics = 0;
  let doneTopics = 0;
  for (const chapter of syllabus || []) {
    for (const topic of chapter?.topics || []) {
      totalTopics += 1;
      if (topic?.completed) doneTopics += 1;
    }
  }
  const syllabusPercent = pct(doneTopics, totalTopics);

  // — Subject splits across every recorded attempt.
  const bySubject = new Map<string, { attempted: number; correct: number }>();
  for (const attempt of attempts || []) {
    for (const [subject, row] of Object.entries(attempt?.subjectScores || {})) {
      const prev = bySubject.get(subject) || { attempted: 0, correct: 0 };
      bySubject.set(subject, {
        attempted: prev.attempted + (Number(row?.attempted) || 0),
        correct: prev.correct + (Number(row?.correct) || 0),
      });
    }
  }
  const rated = Array.from(bySubject.entries())
    .filter(([, v]) => v.attempted > 0)
    .map(([subject, v]) => ({ subject, pct: Math.round((v.correct / v.attempted) * 100), ...v }))
    .sort((a, b) => b.pct - a.pct);

  const accuracies = (attempts || [])
    .map((a) => Number(a.accuracy))
    .filter((n) => Number.isFinite(n));
  const avgAccuracy = accuracies.length
    ? Math.round(accuracies.reduce((s, n) => s + n, 0) / accuracies.length)
    : null;

  const scored = (attempts || [])
    .filter((a) => Number(a.maxScore) > 0)
    .sort((a, b) => Date.parse(a.completedAt || a.startedAt) - Date.parse(b.completedAt || b.startedAt))
    .map((a) => Math.round((Number(a.score) / Number(a.maxScore)) * 100));
  const best = scored.length ? Math.max(...scored) : null;


  const strong = rated.filter((r) => r.pct >= 70).slice(0, 3);
  const weak = rated.filter((r) => r.pct < 70).slice(0, 3);

  const keyStrengths = strong.length
    ? strong.map((r) => `${r.subject}: ${r.correct}/${r.attempted} correct (${r.pct}%)`)
    : rated.length
    ? [
        `${rated[0].subject} is the strongest subject so far — ${rated[0].correct}/${rated[0].attempted} correct (${rated[0].pct}%).`,
      ]
    : ['No subject-level answers are recorded yet, so strengths are still being established.'];

  const areasNeedingSupport = weak.length
    ? weak.map((r) => `${r.subject}: ${r.correct}/${r.attempted} correct (${r.pct}%)`)
    : rated.length
    ? ['Every recorded subject is at or above 70% on attempted questions; review individual errors for further context.']
    : ['No per-subject breakdown yet: the first submitted test will fill this section.'];

  const studyTimeMinutes = Math.round(
    (attempts || []).reduce((s, a) => s + (Number(a.timeSpentSeconds) || 0), 0) / 60,
  );

  const executiveSummary = (attempts || []).length
    ? `${name} has ${attempts.length} test attempt${attempts.length === 1 ? '' : 's'} on record${
        avgAccuracy != null ? `, averaging ${avgAccuracy}% accuracy` : ''
      }${best != null ? ` and a best paper at ${best}% of its maximum` : ''}. ${totalTopics ? `Syllabus is ${syllabusPercent}% complete (${doneTopics}/${totalTopics} topics ticked).` : 'No syllabus topics are tracked yet.'}`
    : `${name} has no test attempts recorded yet, so there is nothing to summarise. The first completed CBT will fill this report in automatically.`;

  const attendanceAndEffort = (attempts || []).length
    ? `${attempts.length} recorded papers and ${studyTimeMinutes} minutes of recorded test time. Attendance and study time outside tests are not included.`
    : 'No test attempts have been recorded yet. Attendance data is not included in this report.';

  const parentActionableAdvice = (attempts || []).length
    ? weak.length
      ? `Sit with ${name} for twenty minutes and redo the ${weak[0].subject} questions that went wrong — the ${weak[0].pct}% accuracy there is the cheapest score to recover. Then pick the next unticked chapter in the syllabus and finish it this week.`
      : rated.length
      ? `No recorded subject is below 70%. Review the questions with ${name} and choose a suitable next topic together.`
      : 'No subject-level accuracy is available yet. Complete a test with a subject breakdown before drawing conclusions.'
    : `Set a fixed daily study slot and finish one test attempt. Until there is a paper on record, advice can only be generic.`;

  const institutionRating = `${rated.length} subject${rated.length === 1 ? '' : 's'} with recorded answers. This does not assess institution fit or attendance.`;

  return {
    reportTitle: `Progress Guard — ${name}`,
    generatedDate: fmtDate(today),
    note: "This preview was computed on this device from the child's recorded tests and syllabus progress. Choose Analyze with AI to request an AI-written report.",
    source: 'local',
    executiveSummary,
    attendanceAndEffort,
    keyStrengths,
    areasNeedingSupport,
    parentActionableAdvice,
    institutionRating,
    syllabusNote: totalTopics
      ? `${doneTopics} of ${totalTopics} topics are ticked (${syllabusPercent}%). ${
          weak.length ? `Review recorded test questions for ${weak[weak.length - 1].subject}.` : 'Topic ticks indicate coverage, not mastery.'
        }`
      : 'The syllabus tracker has no chapters for this child yet.',
    syllabusDone: doneTopics,
    syllabusTotal: totalTopics,
  };
}
