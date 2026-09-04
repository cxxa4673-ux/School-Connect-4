import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Plus, Trash2, BookOpen, Layers } from 'lucide-react';

/**
 * Admin manager for Exams & Classes.
 *
 * Lets an institution admin add/remove the exams and classes that appear in the
 * sign-up / onboarding dropdowns. Changes persist in localStorage (and flow to
 * Supabase via the existing write-through effects).
 */
export const ExamClassManager: React.FC = () => {
  const { exams, classes, addExam, removeExam, addClass, removeClass } = useApp();

  const [examInput, setExamInput] = useState('');
  const [classInput, setClassInput] = useState('');
  const [msg, setMsg] = useState('');

  const flash = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 2500);
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-10">
      <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wide flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-blue-400" /> Manage Exams &amp; Classes
        </h2>
        <p className="text-[11px] text-slate-400 mt-1">
          Add or remove the exams and classes shown in the sign-up / onboarding forms. Changes apply instantly.
        </p>
      </div>

      {msg && (
        <div className="py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs">
          {msg}
        </div>
      )}

      {/* Add exam */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <h3 className="text-xs font-bold text-white">Add an Exam</h3>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={examInput}
            onChange={(e) => setExamInput(e.target.value)}
            placeholder="e.g. IIT JAM, GATE, Olympiad..."
            className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => {
              if (!examInput.trim()) return;
              addExam(examInput);
              setExamInput('');
              flash('Exam added.');
            }}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {exams.map((ex) => (
            <span
              key={ex}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-xs"
            >
              {ex}
              <button
                type="button"
                onClick={() => {
                  removeExam(ex);
                  flash('Exam removed.');
                }}
                className="text-slate-500 hover:text-rose-400 transition"
                title="Remove"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Add class */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <h3 className="text-xs font-bold text-white">Add a Class / Standard</h3>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={classInput}
            onChange={(e) => setClassInput(e.target.value)}
            placeholder="e.g. Class 9, Pre-University..."
            className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            onClick={() => {
              if (!classInput.trim()) return;
              addClass(classInput);
              setClassInput('');
              flash('Class added.');
            }}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {classes.map((c) => (
            <span
              key={c}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-200 text-xs"
            >
              {c}
              <button
                type="button"
                onClick={() => {
                  removeClass(c);
                  flash('Class removed.');
                }}
                className="text-slate-500 hover:text-rose-400 transition"
                title="Remove"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
