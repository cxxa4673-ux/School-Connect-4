import React from 'react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_EXAM_CATALOG, mergeCatalogWithDefaults } from '../../lib/examCatalog';
import type { ExamType } from '../../types';

export function ExamTrackPicker({ value, onChange }: { value: string; onChange: (exam: ExamType) => void }) {
  const { exams, availableExams } = useApp();
  const catalog = mergeCatalogWithDefaults(availableExams || exams, DEFAULT_EXAM_CATALOG);
  const board = ['Boards', 'CBSE Class 10', 'CBSE Class 11', 'CBSE Class 12'];
  const engineering = ['JEE Main', 'JEE Advanced'];
  const track = board.includes(value) ? 'Boards' : engineering.includes(value) ? 'Engineering' : value === 'NEET UG' ? 'Medical' : 'University / Other';
  const choices = track === 'Engineering' ? engineering : catalog.filter(e => !board.includes(e) && !engineering.includes(e) && e !== 'NEET UG');
  return <div className="space-y-2">
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Preparation track">
      {[['Boards', '🏫', 'Boards'], ['Engineering', '🛠', 'JEE Main'], ['Medical', '🩺', 'NEET UG'], ['University / Other', '🎓', 'CUET UG']].map(([label, icon, exam]) => <button type="button" key={label} aria-pressed={track === label} onClick={() => onChange(exam as ExamType)} className={`rounded-xl p-3 text-xs border text-left ${track === label ? 'border-blue-400 bg-blue-950 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>{icon} {label}{label === 'Boards' && <small className="block mt-1">School studies · Class 1–12</small>}</button>)}
    </div>
    {(track === 'Engineering' || track === 'University / Other') && <select aria-label="Target exam" className="w-full bg-slate-800 border border-slate-600 rounded-lg p-2 text-white text-sm" value={value} onChange={e => onChange(e.target.value as ExamType)}>{choices.map(e => <option key={e} value={e}>{e}</option>)}</select>}
    {track === 'Boards' && <p className="text-xs text-slate-400">Your class sets your school level. Class 10/12 are board-exam years.</p>}
    {track === 'Medical' && <p className="text-xs text-slate-400">Target: NEET UG</p>}
  </div>;
}
