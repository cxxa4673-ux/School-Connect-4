/**
 * Shape-guards for AI JSON endpoints (2026-09-12 audit, BUG-AI-1).
 *
 * The `/api/ai/*` JSON routes used to forward whatever `parseAiJson()`
 * produced straight to the browser. When the model returned prose instead of
 * JSON (rate-limit page, safety refusal, truncated output), parseAiJson
 * yields `{}` and the client received a 200 whose fields were `undefined`:
 *   - `/api/ai/progress-report` → `aiReport.keyStrengths.map(...)` threw
 *     inside ParentDashboard (ErrorBoundary → whole parent screen dead).
 *   - `/api/ai/smart-revision` → `{source:"freeai"}` with no `days` array.
 *   - `/api/ai/explain-question` → `{}` → empty explanation panel.
 *
 * These normalizers return the model's content ONLY when every required field
 * actually has the right shape; otherwise the caller's data-derived fallback
 * is returned instead. Honesty rule: the fallback says where it came from —
 * it never dresses itself up as a model answer.
 */

export const asTrimmedString = (v: unknown, maxLen: number): string =>
  String(v ?? '').trim().slice(0, maxLen);

export const asStringArray = (v: unknown, maxItems: number): string[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => asTrimmedString(x, 500))
    .filter(Boolean)
    .slice(0, maxItems);

/** True when at least one of the required keys carries usable content. */
const hasAny = (parsed: Record<string, any>, keys: string[]): boolean =>
  keys.some((k) => {
    const v = parsed?.[k];
    if (typeof v === 'string') return v.trim().length > 0;
    if (Array.isArray(v)) return v.length > 0;
    return v != null;
  });

/**
 * Normalise a model-authored progress report. Required keys are
 * `reportTitle`, `executiveSummary`, and the two array fields — a response
 * without them is not a report. On rejection, `fallback()` (the local,
 * data-derived report) is returned with an honest `note` appended.
 */
export function normalizeProgressReport(
  parsed: Record<string, any>,
  fallback: () => Record<string, any>
): Record<string, any> {
  const title = asTrimmedString(parsed.reportTitle, 160);
  const summary = asTrimmedString(parsed.executiveSummary, 4000);
  const strengths = Array.isArray(parsed.keyStrengths) ? asStringArray(parsed.keyStrengths, 8) : [];
  const support = Array.isArray(parsed.areasNeedingSupport) ? asStringArray(parsed.areasNeedingSupport, 8) : [];

  if (!title || !summary || (!strengths.length && !support.length)) {
    return {
      ...fallback(),
      note:
        'The AI writer returned text this server could not read as a report, so everything below is derived only from the recorded attempts.',
    };
  }

  return {
    reportTitle: title,
    generatedDate:
      asTrimmedString(parsed.generatedDate, 40) ||
      new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    executiveSummary: summary,
    subjectInsights: (Array.isArray(parsed.subjectInsights) ? parsed.subjectInsights : [])
      .filter((row: unknown) => row && typeof row === 'object' && !Array.isArray(row))
      .map((row: any) => ({ subject: asTrimmedString(row.subject, 100), strengths: asTrimmedString(row.strengths, 700), focus: asTrimmedString(row.focus, 700), nextStep: asTrimmedString(row.nextStep, 700) }))
      .filter((row: any) => row.subject && (row.strengths || row.focus || row.nextStep)).slice(0, 12),
    attendanceAndEffort: asTrimmedString(parsed.attendanceAndEffort, 2000),
    keyStrengths: strengths,
    areasNeedingSupport: support,
    parentActionableAdvice: asTrimmedString(parsed.parentActionableAdvice, 2000),
    institutionRating: asTrimmedString(parsed.institutionRating, 40),
    // Honesty tag: the client shows whether a real model wrote this report or
    // the data-derived local fallback did (which carries source: 'local').
    source: 'ai',
  };
}

// ---------------------------------------------------------------------------
// explain-question
// ---------------------------------------------------------------------------

export interface ExplanationFallback {
  conceptTitle: string;
  intuition: string;
  stepByStepSolution: string[];
  shortcutTrick: string;
  commonPitfall: string;
  /** Caveat shown to the student: why this is boilerplate, or what cut it short. */
  note?: string;
  /** Machine-readable cause, for logs/Settings — never rendered as a solution. */
  reason?: string;
  source?: string;
}

/**
 * Normalise a model-authored step-by-step explanation. Rejected when nothing
 * a worked breakdown is missing (or `stepByStepSolution` is not an array of
 * strings). Require at least two worked steps; on rejection the caller's
 * fallback is explicitly marked unavailable rather than presented as a solution.
 */
export function normalizeExplanation(
  parsed: Record<string, any>,
  fallback: ExplanationFallback
): ExplanationFallback {
  const conceptTitle = asTrimmedString(parsed.conceptTitle, 160);
  const intuition = asTrimmedString(parsed.intuition, 1500);
  const steps = asStringArray(parsed.stepByStepSolution, 15);
  const shortcut = asTrimmedString(parsed.shortcutTrick, 800);
  const pitfall = asTrimmedString(parsed.commonPitfall, 800);

  if (!hasAny(parsed, ['conceptTitle', 'intuition', 'stepByStepSolution', 'shortcutTrick', 'commonPitfall'])
    || steps.length < 2) {
    return { ...fallback, source: 'fallback', note: fallback.note || 'No AI explanation was available for this response. Please retry.' };
  }

  return {
    conceptTitle: conceptTitle || 'Concept walkthrough',
    intuition,
    stepByStepSolution: steps,
    shortcutTrick: shortcut,
    commonPitfall: pitfall,
    // A note travels WITH a real answer too (truncated output, corrupted input).
    // Dropping it here is how "the model ran out of tokens mid-derivation"
    // silently becomes a solution the student trusts.
    note: asTrimmedString(parsed.note, 400) || fallback.note,
  };
}

// ---------------------------------------------------------------------------
// smart-revision
// ---------------------------------------------------------------------------

export interface RevisionDay {
  day: string;
  subject: string;
  topic: string;
  timeEstimate: string;
  taskType: string;
}

/**
 * Normalise the AI 7-day revision plan. `days` must be a non-empty array with
 * at least a topic per row; anything else is rejected so the caller can serve
 * its data-derived week instead. `limitDays` (7) matches what the UI renders.
 */
export function normalizeRevisionPlan(
  parsed: Record<string, any>,
  limitDays = 7
): { ok: true; plan: { days: RevisionDay[]; aiTip: string } } | { ok: false } {
  const raw = parsed?.days;
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false };

  const days: RevisionDay[] = raw
    .slice(0, limitDays)
    .map((d: any, i: number) => ({
      day: asTrimmedString(d?.day, 24) || `Day ${i + 1}`,
      subject: asTrimmedString(d?.subject, 40),
      topic: asTrimmedString(d?.topic, 160),
      timeEstimate: asTrimmedString(d?.timeEstimate, 40),
      taskType: asTrimmedString(d?.taskType, 120),
    }))
    .filter((d) => d.topic);

  if (!days.length) return { ok: false };
  return { ok: true, plan: { days, aiTip: asTrimmedString(parsed.aiTip, 600) } };
}
