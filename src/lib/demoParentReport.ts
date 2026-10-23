/**
 * The AI Progress Guard report, computed on-device for a DEMO parent.
 *
 * The real report is built by `/api/ai/progress-report`: it asks a model when
 * one is configured, and falls back to a data-derived summary when it is not
 * (see `localProgressReport` in `server.ts`). A demo session has no server
 * session at all — `requireAiAuth` rejects the call — so the Reports tab used
 * to open on an empty "Generate report" card and the button could only fail.
 *
 * This file is that same data-derived fallback, moved to the client for demo
 * mode only. It narrates NOTHING it cannot count: every sentence below is
 * derived from the child's own attempts and syllabus ticks. The response is
 * tagged `source: 'local'` and carries a note that says the AI service is off
 * in the demo, so a parent never reads it as model output.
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
  const trend =
    scored.length >= 2 ? scored[scored.length - 1] - scored[scored.length - 2] : null;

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
    ? ['Every recorded subject is at or above 70% — the next step is harder questions, not more revision of the same ones.']
    : ['No per-subject breakdown yet: the first submitted test will fill this section.'];

  const studyTimeMinutes = Math.round(
    (attempts || []).reduce((s, a) => s + (Number(a.timeSpentSeconds) || 0), 0) / 60,
  );

  const executiveSummary = (attempts || []).length
    ? `${name} has ${attempts.length} test attempt${attempts.length === 1 ? '' : 's'} on record${
        avgAccuracy != null ? `, averaging ${avgAccuracy}% accuracy` : ''
      }${best != null ? ` and a best paper at ${best}% of its maximum` : ''}${
        trend != null
          ? `. The latest paper moved ${trend >= 0 ? 'up' : 'down'} ${Math.abs(trend)} point${
              Math.abs(trend) === 1 ? '' : 's'
            } versus the one before it`
          : ''
      }. Syllabus is ${syllabusPercent}% complete (${doneTopics}/${totalTopics} topics ticked).`
    : `${name} has no test attempts recorded yet, so there is nothing to summarise. The first completed CBT will fill this report in automatically.`;

  const attendanceAndEffort = (attempts || []).length
    ? `${attempts.length} paper${attempts.length === 1 ? '' : 's'} and ${studyTimeMinutes} minute${
        studyTimeMinutes === 1 ? '' : 's'
      } of recorded attempt time. ${
        trend == null
          ? 'One paper is not enough to call a trend — two more will show direction.'
          : trend >= 0
          ? 'The direction of travel is upward; keep the same weekly rhythm.'
          : 'The direction of travel dipped — check whether the last paper covered topics that had not been revised.'
      }`
    : 'Attendance and effort become meaningful once the first paper is submitted. Ask the class teacher for the attendance register in the meantime.';

  const parentActionableAdvice = (attempts || []).length
    ? weak.length
      ? `Sit with ${name} for twenty minutes and redo the ${weak[0].subject} questions that went wrong — the ${weak[0].pct}% accuracy there is the cheapest score to recover. Then pick the next unticked chapter in the syllabus and finish it this week.`
      : `Nothing is below 70%. Move ${name} to the next chapter in the syllabus and raise the difficulty of practice rather than repeating solved questions.`
    : `Set a fixed daily study slot and finish one test attempt. Until there is a paper on record, advice can only be generic.`;

  const institutionRating = `${rated.length >= 3 ? 'Steady' : 'Forming'} — ${rated.length} subject${
    rated.length === 1 ? '' : 's'
  } with recorded answers; the school's marks and attendance for ${name} are available in the Tests tab.`;

  return {
    reportTitle: `Progress Guard — ${name}`,
    generatedDate: fmtDate(today),
    note: "This report was computed on this device from the child's own recorded tests and syllabus ticks — the AI service is not connected here, so no model wrote it.",
    source: 'local',
    executiveSummary,
    attendanceAndEffort,
    keyStrengths,
    areasNeedingSupport,
    parentActionableAdvice,
    institutionRating,
    syllabusNote: totalTopics
      ? `${doneTopics} of ${totalTopics} topics are ticked (${syllabusPercent}%). ${
          weak.length ? `The thinnest subject is ${weak[weak.length - 1].subject}.` : 'No subject is lagging.'
        }`
      : 'The syllabus tracker has no chapters for this child yet.',
    syllabusDone: doneTopics,
    syllabusTotal: totalTopics,
  };
}
