import React from 'react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_EXAM_CATALOG, mergeCatalogWithDefaults } from '../../lib/examCatalog';
import type { ExamType } from '../../types';

/**
 * Target-exam chooser used by Create Account, the sign-in form and onboarding.
 *
 * A plain dropdown — the same control as the Class field next to it. The list
 * is the live exam catalogue (admin-curated base list + every exam that has
 * content), so all three doors always offer identical choices.
 */
const EXAM_HINT: Partial<Record<string, string>> = {
  'JEE Main': 'Engineering',
  'JEE Advanced': 'IIT',
  'NEET UG': 'Medical',
  'CUET UG': 'University',
  'Boards': 'School · Class 1–12',
  'CBSE Class 12': 'Boards',
  'CBSE Class 10': 'Boards',
};

/** The "no exam" answer — school/class study only. */
export const NO_EXAM_VALUE = '';
export const NO_EXAM_LABEL = 'No exam — school / class only';

export function ExamTrackPicker({
  value,
  onChange,
  id,
  className,
  allowNone = false,
  noneLabel = NO_EXAM_LABEL,
}: {
  value: string;
  onChange: (exam: ExamType | typeof NO_EXAM_VALUE) => void;
  id?: string;
  className?: string;
  /**
   * Offer the school-only answer. Exam prep is OPTIONAL (see
   * `trackRules.enrolledExamsFor`): a student who is only studying their class
   * syllabus must not be parked on a competitive-exam default they never chose,
   * and "no exam" hides the PYQ surfaces instead of showing an empty one.
   */
  allowNone?: boolean;
  noneLabel?: string;
}) {
  const { exams, availableExams } = useApp();
  const catalog = mergeCatalogWithDefaults(availableExams?.length ? availableExams : exams, DEFAULT_EXAM_CATALOG);
  // Never lose the current value (e.g. a legacy label) — show it even if the catalogue lacks it.
  const options = value && !catalog.includes(value as ExamType) ? [value as ExamType, ...catalog] : catalog;
  return (
    <select
      id={id}
      aria-label="Target exam"
      value={value}
      onChange={(e) => onChange(e.target.value as ExamType | typeof NO_EXAM_VALUE)}
      className={className || 'w-full bg-[var(--surface-2)] border border-[var(--line)] rounded-xl px-3 py-2.5 text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[color:var(--brand)]'}
    >
      {allowNone && <option value={NO_EXAM_VALUE}>{noneLabel}</option>}
      {options.map((ex) => (
        <option key={ex} value={ex}>
          {ex}
          {EXAM_HINT[ex] ? ` (${EXAM_HINT[ex]})` : ''}
        </option>
      ))}
    </select>
  );
}
