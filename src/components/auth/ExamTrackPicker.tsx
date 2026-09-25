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

export function ExamTrackPicker({ value, onChange, id, className }: { value: string; onChange: (exam: ExamType) => void; id?: string; className?: string }) {
  const { exams, availableExams } = useApp();
  const catalog = mergeCatalogWithDefaults(availableExams?.length ? availableExams : exams, DEFAULT_EXAM_CATALOG);
  // Never lose the current value (e.g. a legacy label) — show it even if the catalogue lacks it.
  const options = value && !catalog.includes(value as ExamType) ? [value as ExamType, ...catalog] : catalog;
  return (
    <select
      id={id}
      aria-label="Target exam"
      value={value}
      onChange={(e) => onChange(e.target.value as ExamType)}
      className={className || 'w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40'}
    >
      {options.map((ex) => (
        <option key={ex} value={ex}>
          {ex}
          {EXAM_HINT[ex] ? ` (${EXAM_HINT[ex]})` : ''}
        </option>
      ))}
    </select>
  );
}
