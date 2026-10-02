import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Plus, Trash2, BookOpen, Layers, Sparkles, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * Admin manager for Exams & Classes.
 *
 * Lets an institution admin add/remove the exams and classes that appear in the
 * sign-up / onboarding dropdowns. Changes persist in localStorage (and flow to
 * Supabase via the existing write-through effects and direct deleteRow calls).
 *
 * These two lists are GLOBAL reference rows — deleting "JEE Main" removes it
 * from every account's dropdown, so both actions are explicit: duplicates say
 * so instead of showing a fake success, an empty box explains itself, and a
 * delete always asks first.
 */
/** Reference-list entries appear in every dropdown — keep them short. */
const ENTRY_MAX = 60;

const PRESET_EXAMS = [
  { name: 'JEE Main', category: 'Engineering' },
  { name: 'JEE Advanced', category: 'Engineering' },
  { name: 'NEET UG', category: 'Medical' },
  { name: 'WBJEE', category: 'Engineering' },
  { name: 'BITSAT', category: 'Engineering' },
  { name: 'MHT CET', category: 'Engineering' },
  { name: 'NDA', category: 'Defence' },
  { name: 'CUET UG', category: 'Engineering / Degree' },
  { name: 'CBSE Class 12', category: 'Board' },
  { name: 'CBSE Class 10', category: 'Board' },
  { name: 'GATE CSE', category: 'Engineering' },
  { name: 'SSC CGL', category: 'Govt / SSC' },
];

export const ExamClassManager: React.FC = () => {
  const { exams, classes, addExam, removeExam, addClass, removeClass, canManageCatalog } = useApp();

  const [examInput, setExamInput] = useState('');
  const [classInput, setClassInput] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /** Row awaiting delete confirmation (global reference data — ask first). */
  const [pending, setPending] = useState<{ kind: 'exam' | 'class'; value: string } | null>(null);

  const flash = (ok: boolean, text: string) => setMsg({ ok, text });

  /**
   * An add/remove is only half-done when React state changes — the row still
   * has to land in the database. Wait for that answer and correct the toast if
   * the backend refused, instead of letting the entry quietly disappear on the
   * next reload.
   */
  const trackSync = (res: { sync?: Promise<{ ok: boolean; message?: string }> }, label: string) => {
    if (!res.sync) return;
    void res.sync.then((out) => {
      if (!out.ok) flash(false, out.message || `"${label}" database me save nahi hua — reload par wapas chala jayega.`);
    });
  };

  // Clear the toast on a timer, and never after unmount.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!msg) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 3500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [msg]);

  const submitExam = (val?: string) => {
    const value = (val || examInput).trim();
    if (!value) {
      flash(false, 'Type an exam name first (e.g. IIT JAM, GATE, Olympiad).');
      return;
    }
    if (value.length > ENTRY_MAX) {
      flash(false, `Keep the exam name under ${ENTRY_MAX} characters.`);
      return;
    }
    if ((exams as string[]).some((e) => e.toLowerCase() === value.toLowerCase())) {
      flash(false, `"${value}" is already in the list.`);
      return;
    }
    const res = addExam(value);
    if (!res.ok) {
      flash(false, res.message || `Could not add "${value}".`);
      return;
    }
    setExamInput('');
    flash(true, `Exam "${value}" added.`);
    trackSync(res, value);
  };

  const submitClass = () => {
    const value = classInput.trim();
    if (!value) {
      flash(false, 'Type a class name first (e.g. Class 9, Pre-University).');
      return;
    }
    if (value.length > ENTRY_MAX) {
      flash(false, `Keep the class name under ${ENTRY_MAX} characters.`);
      return;
    }
    if (classes.some((c) => c.toLowerCase() === value.toLowerCase())) {
      flash(false, `"${value}" is already in the list.`);
      return;
    }
    const res = addClass(value);
    if (!res.ok) {
      flash(false, res.message || `Could not add "${value}".`);
      return;
    }
    setClassInput('');
    flash(true, `Class "${value}" added.`);
    trackSync(res, value);
  };

  const confirmRemove = () => {
    if (!pending) return;
    const res = pending.kind === 'exam' ? removeExam(pending.value) : removeClass(pending.value);
    if (!res.ok) {
      flash(false, res.message || `Could not remove "${pending.value}".`);
      setPending(null);
      return;
    }
    flash(
      true,
      pending.kind === 'exam' ? `Exam "${pending.value}" removed.` : `Class "${pending.value}" removed.`
    );
    trackSync(res, pending.value);
    setPending(null);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-10">
      <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wide flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-blue-400" /> Manage Exams &amp; Classes (Dynamic Master Catalog)
        </h2>
        <p className="text-[11px] text-slate-400 mt-1">
          Add or remove the exams and classes available across the platform. Saved entries sync to every student and teacher dropdown; if a save is refused you will see it here.
        </p>
      </div>

      {!canManageCatalog && (
        <div
          role="status"
          className="py-2.5 px-3 rounded-lg text-xs border bg-amber-500/10 border-amber-500/40 text-amber-200"
        >
          You are signed in without catalog rights, so adding or removing here would do nothing. Sign in as the
          institution admin (or the platform-admin email) to edit the shared exam and class lists.
        </div>
      )}

      {msg && (
        <div
          role="status"
          className={`py-2.5 px-3 rounded-lg text-xs border flex items-center gap-2 ${
            msg.ok
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
          }`}
        >
          {msg.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {pending && (
        <div className="py-3 px-3.5 rounded-lg bg-rose-950/40 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs text-rose-200">
            Remove <strong>{pending.value}</strong> from the shared {pending.kind === 'exam' ? 'exam' : 'class'} list?
            Every account’s dropdown loses it.
          </p>
          <div className="flex gap-2 shrink-0">
            <Button variant="ghost"
              type="button"
              onClick={confirmRemove}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
            >
              Yes, remove
            </Button>
            <Button variant="ghost"
              type="button"
              onClick={() => setPending(null)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition border border-slate-700"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Quick Add Presets */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-bold text-white">Popular Exam Presets (1-Click Fast Add)</h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_EXAMS.map((p) => {
            const exists = (exams as string[]).some((e) => e.toLowerCase() === p.name.toLowerCase());
            return (
              <Button
                variant="ghost"
                key={p.name}
                type="button"
                disabled={exists || !canManageCatalog}
                onClick={() => submitExam(p.name)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 border ${
                  exists
                    ? 'bg-slate-950 text-slate-500 border-slate-800 cursor-not-allowed opacity-60'
                    : 'bg-slate-800 hover:bg-slate-700 text-indigo-200 hover:text-white border-slate-700 active:scale-95'
                }`}
              >
                <span>{p.name}</span>
                {exists ? (
                  <span className="text-[10px] text-emerald-400 font-mono">✓ Active</span>
                ) : (
                  <Plus className="w-3 h-3 text-indigo-400" />
                )}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Add custom exam */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <h3 className="text-xs font-bold text-white">Add a Custom Exam</h3>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={examInput}
            onChange={(e) => setExamInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitExam();
              }
            }}
            placeholder="e.g. IIT JAM, GATE, Olympiad, IAT..."
            maxLength={60}
            aria-label="New exam name"
            className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
          <Button variant="ghost"
            type="button"
            onClick={() => submitExam()}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Exam
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {exams.map((ex) => (
            <span
              key={ex}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold"
            >
              <span>{ex}</span>
              <Button variant="ghost"
                type="button"
                onClick={() => setPending({ kind: 'exam', value: ex })}
                className="text-slate-500 hover:text-rose-400 transition ml-1"
                title={`Remove ${ex}`}
                aria-label={`Remove exam ${ex}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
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
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitClass();
              }
            }}
            placeholder="e.g. Class 9, Pre-University, Foundation..."
            maxLength={60}
            aria-label="New class name"
            className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <Button variant="ghost"
            type="button"
            onClick={submitClass}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Class
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {classes.map((c) => (
            <span
              key={c}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold"
            >
              <span>{c}</span>
              <Button variant="ghost"
                type="button"
                onClick={() => setPending({ kind: 'class', value: c })}
                className="text-slate-500 hover:text-rose-400 transition ml-1"
                title={`Remove ${c}`}
                aria-label={`Remove class ${c}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
