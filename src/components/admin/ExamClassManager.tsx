import React, { useEffect, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { DesktopShell, MobileShell, MobileCard, MobileRowCard, MobileButton, MobileInput, MobileField, MobileBadge, MobileSectionTitle } from '../mobile/MobileLayout';
import { useApp } from '../../context/AppContext';
import { Plus, Trash2, BookOpen, Layers, Sparkles, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { displayError } from '../../lib/userFacingError';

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
  const isMobileViewport = useIsMobileViewport();
  const { exams, classes, addExam, removeExam, addClass, removeClass } = useApp();

  const [examInput, setExamInput] = useState('');
  const [classInput, setClassInput] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  /** Row awaiting delete confirmation (global reference data — ask first). */
  const [pending, setPending] = useState<{ kind: 'exam' | 'class'; value: string } | null>(null);
  /** A write is in flight — the buttons must not double-submit. */
  const [busy, setBusy] = useState(false);
  /**
   * The entry just saved, highlighted in the chip list below its box.
   * "Added" + a silent list looked identical to "nothing happened", which is
   * exactly how this screen was reported as broken.
   */
  const [justAdded, setJustAdded] = useState<{ kind: 'exam' | 'class'; value: string } | null>(null);

  const flash = (ok: boolean, text: string) => setMsg({ ok, text });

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

  /**
   * Add an exam and report what actually happened.
   *
   * The old handler called `addExam()` and then ALWAYS flashed "added and
   * synced to database." — while the context silently dropped the call for any
   * account that was not an institution_admin (the platform owner's account,
   * for one). The exam never appeared and the copy lied about it. Now the
   * result comes from the write itself, the entry is highlighted once it is in
   * the list, and a failure keeps the typed text so it can be retried.
   */
  const submitExam = async (val?: string) => {
    if (busy) return;
    const value = (val || examInput).trim();
    setBusy(true);
    try {
      const result = await addExam(value);
      if (!result.ok) {
        flash(false, result.message);
        return;
      }
      setExamInput('');
      setJustAdded({ kind: 'exam', value });
      flash(true, result.message || `Exam "${value}" added.`);
    } catch (err) {
      flash(false, displayError(String((err as Error)?.message || err), 'Exam save nahi hua. Dobara try karein.'));
    } finally {
      setBusy(false);
    }
  };

  const submitClass = async () => {
    if (busy) return;
    const value = classInput.trim();
    setBusy(true);
    try {
      const result = await addClass(value);
      if (!result.ok) {
        flash(false, result.message);
        return;
      }
      setClassInput('');
      setJustAdded({ kind: 'class', value });
      flash(true, result.message || `Class "${value}" added.`);
    } catch (err) {
      flash(false, displayError(String((err as Error)?.message || err), 'Class save nahi hui. Dobara try karein.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = async () => {
    if (!pending || busy) return;
    const target = pending;
    setPending(null);
    setBusy(true);
    try {
      const result =
        target.kind === 'exam' ? await removeExam(target.value) : await removeClass(target.value);
      flash(result.ok, result.message || 'Kuch nahi hua — dobara try karein.');
    } catch (err) {
      flash(false, displayError(String((err as Error)?.message || err), 'Remove nahi hua. Dobara try karein.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileSectionTitle tone="admin">Exams & classes</MobileSectionTitle>
          {msg && (
            <MobileCard tone="admin">
              <p className={`sc-text-11 ${msg.ok ? 'text-emerald-500' : 'text-amber-500'}`}>{msg.text}</p>
            </MobileCard>
          )}
          {pending && (
            <MobileCard tone="admin">
              <p className="sc-text-11 text-rose-400">Remove <strong>{pending.value}</strong> from the shared {pending.kind === 'exam' ? 'exam' : 'class'} list? Every account loses it.</p>
              <div className="mt-2 flex gap-2">
                <MobileButton tone="admin" variant="solid" onClick={() => void confirmRemove()} disabled={busy}>Yes, remove</MobileButton>
                <MobileButton tone="admin" variant="ghost" onClick={() => setPending(null)}>Cancel</MobileButton>
              </div>
            </MobileCard>
          )}
          <MobileCard tone="admin">
            <p className="sc-text-11 font-bold mb-2">Popular exam presets</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_EXAMS.map((p) => {
                const exists = (exams as string[]).some((e) => e.toLowerCase() === p.name.toLowerCase());
                return (
                  <MobileButton key={p.name} tone="admin" variant={exists ? 'ghost' : 'solid'} disabled={exists || busy} onClick={() => void submitExam(p.name)}>
                    {p.name}{exists ? ' ✓' : ' +'}
                  </MobileButton>
                );
              })}
            </div>
          </MobileCard>
          <MobileCard tone="admin" className="space-y-2">
            <MobileField tone="admin" label="Add a custom exam">
              <MobileInput tone="admin" value={examInput} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setExamInput(e.target.value)} placeholder="e.g. CUET PG" maxLength={ENTRY_MAX} />
            </MobileField>
            <MobileButton tone="admin" variant="solid" onClick={() => void submitExam()} disabled={busy || !examInput.trim()}>Add exam</MobileButton>
            <MobileField tone="admin" label="Add a class">
              <MobileInput tone="admin" value={classInput} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setClassInput(e.target.value)} placeholder="e.g. Class 11" maxLength={ENTRY_MAX} />
            </MobileField>
            <MobileButton tone="admin" variant="solid" onClick={() => void submitClass()} disabled={busy || !classInput.trim()}>Add class</MobileButton>
          </MobileCard>
          <MobileCard tone="admin">
            <div className="flex items-center justify-between">
              <p className="sc-text-11 font-bold">Shared exams</p>
              <MobileBadge tone="admin">{(exams as string[]).length}</MobileBadge>
            </div>
            <div className="mt-2 space-y-1.5">
              {(exams as string[]).map((e) => (
                <MobileRowCard key={e} tone="admin" title={e} right={<MobileButton tone="admin" variant="ghost" onClick={() => setPending({ kind: 'exam', value: e })}>Remove</MobileButton>} />
              ))}
            </div>
          </MobileCard>
          <MobileCard tone="admin">
            <div className="flex items-center justify-between">
              <p className="sc-text-11 font-bold">Shared classes</p>
              <MobileBadge tone="admin">{(classes as string[]).length}</MobileBadge>
            </div>
            <div className="mt-2 space-y-1.5">
              {(classes as string[]).map((c) => (
                <MobileRowCard key={c} tone="admin" title={c} right={<MobileButton tone="admin" variant="ghost" onClick={() => setPending({ kind: 'class', value: c })}>Remove</MobileButton>} />
              ))}
            </div>
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-6 max-w-4xl mx-auto pb-10">
      <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wide flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-blue-400" /> Manage Exams &amp; Classes (Dynamic Master Catalog)
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Add or remove the exams and classes available across the platform. Changes save to the shared catalog and reach every student and teacher dropdown.
        </p>
      </div>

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
                disabled={exists || busy}
                onClick={() => submitExam(p.name)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 border ${
                  exists
                    ? 'bg-slate-950 text-slate-500 border-slate-800 cursor-not-allowed opacity-60'
                    : 'bg-slate-800 hover:bg-slate-700 text-indigo-200 hover:text-white border-slate-700 active:scale-95'
                }`}
              >
                <span>{p.name}</span>
                {exists ? (
                  <span className="text-xs text-emerald-400 font-mono">✓ Active</span>
                ) : (
                  <Plus className="w-3.5 h-3.5 text-indigo-400" />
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
            maxLength={ENTRY_MAX}
            aria-label="New exam name"
            className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
          <Button variant="ghost"
            type="button"
            disabled={busy}
            onClick={() => submitExam()}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> {busy ? 'Saving…' : 'Add Exam'}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {exams.map((ex) => (
            <span
              key={ex}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 border text-slate-200 text-xs font-bold ${
                justAdded?.kind === 'exam' && justAdded.value.toLowerCase() === ex.toLowerCase()
                  ? 'border-emerald-400 ring-1 ring-emerald-400/60'
                  : 'border-slate-700'
              }`}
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
            maxLength={ENTRY_MAX}
            aria-label="New class name"
            className="flex-1 py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
          <Button variant="ghost"
            type="button"
            disabled={busy}
            onClick={submitClass}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> {busy ? 'Saving…' : 'Add Class'}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          {classes.map((c) => (
            <span
              key={c}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 border text-slate-200 text-xs font-bold ${
                justAdded?.kind === 'class' && justAdded.value.toLowerCase() === c.toLowerCase()
                  ? 'border-emerald-400 ring-1 ring-emerald-400/60'
                  : 'border-slate-700'
              }`}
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
      </DesktopShell>
    </>
  );
};
