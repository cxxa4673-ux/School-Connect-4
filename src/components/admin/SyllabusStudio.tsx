import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import {
  BookOpen, Plus, Trash2, CheckCircle2, TriangleAlert as AlertTriangle, Layers, Save, X, Sparkles,
} from 'lucide-react';
import type { SubjectName, SyllabusChapter, SyllabusTopic } from '../../types';

/**
 * SYLLABUS STUDIO — author the shared curriculum for ANY class and ANY exam.
 *
 * WHY THIS EXISTS
 * ---------------
 * The syllabus is shared content: what a teacher or an admin publishes has to
 * reach every student who studies that class and exam. Until now there was no
 * authoring surface an admin could actually use:
 *
 *   • the full studio lived only inside `SyllabusTracker`, which renders the
 *     student / parent / teacher view by role — and shows an "access restricted"
 *     notice to institution admins, so an admin had no button at all;
 *   • the platform owner (identified by EMAIL, not by a profile role) likewise
 *     had nothing, because that component keys off `currentUser.role`;
 *   • and the write itself never left the browser.
 *
 * This component is deliberately role-agnostic (the Admin Console and the
 * institution portal both embed it) and the class/exam pickers come from the
 * live catalogs, so an admin can author Class 1…12 for any exam the platform
 * offers. Every button reports what really happened.
 */

const SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'];
const DIFFICULTIES: SyllabusTopic['difficulty'][] = ['Easy', 'Medium', 'Hard'];

const field =
  'w-full py-2 px-3 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500';
const label = 'block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1';

interface DraftTopic {
  id: string;
  name: string;
  difficulty: SyllabusTopic['difficulty'];
}
interface Draft {
  id: string;
  name: string;
  subject: SubjectName;
  standardClass: string;
  targetExam: string;
  weightagePercent: number;
  expectedQuestions: number;
  isHighYield: boolean;
  topics: DraftTopic[];
}

const emptyDraft = (subject: SubjectName, standardClass: string, targetExam: string): Draft => ({
  id: `ch_${Date.now().toString(36)}`,
  name: '',
  subject,
  standardClass,
  targetExam,
  weightagePercent: 5,
  expectedQuestions: 1,
  isHighYield: false,
  topics: [{ id: `top_${Date.now().toString(36)}_1`, name: '', difficulty: 'Medium' }],
});

export const SyllabusStudio: React.FC = () => {
  const {
    currentUser, syllabus, addSyllabusChapter, updateSyllabusChapter, deleteSyllabusChapter,
    classes, availableExams, platformAdmin,
  } = useApp();

  const [classFilter, setClassFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<SubjectName | 'All'>('All');
  const [examFilter, setExamFilter] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SyllabusChapter | null>(null);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!msg) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 5000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [msg]);

  const classOptions = useMemo(() => {
    const fromCatalog = Array.isArray(classes) ? classes : [];
    const fromContent = syllabus.map((c) => c.standardClass).filter(Boolean);
    return [...new Set([...fromCatalog, ...fromContent])];
  }, [classes, syllabus]);

  const examOptions = useMemo(() => {
    const fromCatalog = (availableExams || []) as string[];
    const fromContent = syllabus.flatMap((c) => (c.exams?.length ? c.exams : c.targetExam ? [c.targetExam] : []));
    return [...new Set([...fromCatalog, ...fromContent])];
  }, [availableExams, syllabus]);

  /** Chapters matching the current class / exam / subject filters. */
  const visible = useMemo(() => {
    return syllabus.filter((ch) => {
      if (classFilter && ch.standardClass !== classFilter) return false;
      if (subjectFilter !== 'All' && ch.subject !== subjectFilter) return false;
      if (examFilter) {
        const exams = ch.exams?.length ? ch.exams : ch.targetExam ? [ch.targetExam] : [];
        if (!exams.includes(examFilter)) return false;
      }
      return true;
    });
  }, [syllabus, classFilter, subjectFilter, examFilter]);

  const openNew = () => {
    const subject = subjectFilter === 'All' ? SUBJECTS[0] : subjectFilter;
    setDraft(emptyDraft(subject, classFilter || 'Class 12', examFilter || 'Boards'));
    setMsg(null);
  };

  const openEdit = (ch: SyllabusChapter) => {
    setDraft({
      id: ch.id,
      name: ch.name,
      subject: ch.subject,
      standardClass: ch.standardClass,
      targetExam: ch.exams?.[0] || ch.targetExam || 'Boards',
      weightagePercent: ch.weightagePercent,
      expectedQuestions: ch.expectedQuestions ?? 1,
      isHighYield: ch.isHighYield,
      topics: ch.topics.map((t) => ({ id: t.id, name: t.name, difficulty: t.difficulty || 'Medium' })),
    });
    setMsg(null);
  };

  const save = async () => {
    if (!draft || busy) return;
    const name = draft.name.trim();
    const topics = draft.topics
      .map((t) => ({ ...t, name: t.name.trim() }))
      .filter((t) => t.name.length > 0)
      .map((t) => ({
        id: t.id,
        name: t.name,
        completed: false,
        difficulty: t.difficulty,
        weightageLevel: 'Medium' as const,
      }));

    if (!name) {
      setMsg({ ok: false, text: 'Chapter ka naam likhein.' });
      return;
    }
    if (!topics.length) {
      setMsg({ ok: false, text: 'Kam se kam ek micro-topic likhein.' });
      return;
    }

    setBusy(true);
    const chapter: SyllabusChapter = {
      id: draft.id,
      subject: draft.subject,
      name,
      standardClass: draft.standardClass,
      targetExam: draft.targetExam,
      exams: [draft.targetExam],
      weightagePercent: draft.weightagePercent,
      expectedQuestions: draft.expectedQuestions,
      isHighYield: draft.isHighYield,
      formulaSheetAvailable: true,
      status: 'Not Started',
      topics,
    };
    const existing = syllabus.some((c) => c.id === draft.id);
    const result = existing
      ? await updateSyllabusChapter(draft.id, chapter)
      : await addSyllabusChapter(chapter);
    setBusy(false);

    if (!result.ok) {
      // The draft stays open so nothing typed is lost.
      setMsg({ ok: false, text: result.message });
      return;
    }
    setDraft(null);
    setMsg({ ok: true, text: result.message });
  };

  const confirmDelete = async () => {
    if (!pendingDelete || busy) return;
    const target = pendingDelete;
    setPendingDelete(null);
    setBusy(true);
    const result = await deleteSyllabusChapter(target.id);
    setBusy(false);
    setMsg({ ok: result.ok, text: result.message });
  };

  /**
   * Who may author? Same rule the server enforces: a teacher or an institution
   * admin by profile role, or the platform owner by capability (their profile
   * role is often just "student"). Students and parents READ the curriculum.
   */
  const canAuthor =
    currentUser.role === 'teacher' || currentUser.role === 'institution_admin' || platformAdmin;
  const addChapterAllowed = canAuthor;

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-10">
      <div>
        <h2 className="text-sm font-bold text-white uppercase tracking-wide flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-emerald-400" /> Syllabus Studio (Class &amp; Exam wise)
        </h2>
        <p className="text-[11px] text-slate-400 mt-1">
          Kisi bhi class aur exam ka chapter + micro-topics yahan se publish karein. Publish karte hi
          us class/exam ke sabhi students ko dikhta hai.
        </p>
      </div>

      {msg && (
        <div
          role="status"
          className={`py-2.5 px-3 rounded-lg text-xs border flex items-start gap-2 ${
            msg.ok
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
          }`}
        >
          {msg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Filters */}
      <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className={label} htmlFor="studio-class">Class</label>
          <select id="studio-class" className={field} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
            <option value="">All classes</option>
            {classOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="studio-subject">Subject</label>
          <select
            id="studio-subject"
            className={field}
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value as SubjectName | 'All')}
          >
            <option value="All">All subjects</option>
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="studio-exam">Exam</label>
          {/* A plain select (NOT ExamTrackPicker): the studio also needs an
              "All exams" option, which the picker — a target-exam chooser —
              deliberately does not offer. */}
          <select
            id="studio-exam"
            className={field}
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
          >
            <option value="">All exams</option>
            {examOptions.map((ex) => (
              <option key={ex} value={ex}>{ex}</option>
            ))}
          </select>
        </div>
      </div>

      {addChapterAllowed && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-[11px] text-slate-500">
            {visible.length} chapter{visible.length === 1 ? '' : 's'} in this view · {syllabus.length} total published
          </p>
          <Button variant="primary" type="button" disabled={busy} onClick={openNew}>
            <Plus className="w-4 h-4" /> Add Chapter
          </Button>
        </div>
      )}

      {/* Add / edit form */}
      {draft && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-700 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              {syllabus.some((c) => c.id === draft.id) ? 'Edit chapter' : 'New chapter'}
            </h3>
            <Button variant="ghost" size="sm" type="button" aria-label="Close chapter form" onClick={() => setDraft(null)}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div>
            <label className={label} htmlFor="studio-chapter-name">Chapter name *</label>
            <input
              id="studio-chapter-name"
              className={field}
              value={draft.name}
              maxLength={120}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Cell: The Unit of Life"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className={label} htmlFor="studio-subject-pick">Subject</label>
              <select
                id="studio-subject-pick"
                className={field}
                value={draft.subject}
                onChange={(e) => setDraft({ ...draft, subject: e.target.value as SubjectName })}
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="studio-class-pick">Class</label>
              <select
                id="studio-class-pick"
                className={field}
                value={draft.standardClass}
                onChange={(e) => setDraft({ ...draft, standardClass: e.target.value })}
              >
                {(classOptions.includes(draft.standardClass) ? classOptions : [draft.standardClass, ...classOptions]).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="studio-exam-pick">Target exam</label>
              <select
                id="studio-exam-pick"
                className={field}
                value={draft.targetExam}
                onChange={(e) => setDraft({ ...draft, targetExam: e.target.value })}
              >
                {(examOptions.includes(draft.targetExam) ? examOptions : [draft.targetExam, ...examOptions]).map((ex) => (
                  <option key={ex} value={ex}>{ex}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="studio-weightage">Weightage %</label>
              <input
                id="studio-weightage"
                type="number"
                min={0}
                max={100}
                className={field}
                value={draft.weightagePercent}
                onChange={(e) => setDraft({ ...draft, weightagePercent: Number(e.target.value) || 0 })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className={label}>Micro-topics *</span>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    topics: [...draft.topics, { id: `top_${Date.now().toString(36)}`, name: '', difficulty: 'Medium' }],
                  })
                }
              >
                <Plus className="w-3.5 h-3.5" /> Add topic
              </Button>
            </div>
            {draft.topics.map((topic, idx) => (
              <div key={topic.id} className="flex gap-2 items-center">
                <input
                  className={field}
                  value={topic.name}
                  maxLength={160}
                  aria-label={`Topic ${idx + 1}`}
                  placeholder={`e.g. ${idx === 0 ? 'Prokaryotic Cells' : 'Eukaryotic Cells'}`}
                  onChange={(e) => {
                    const topics = [...draft.topics];
                    topics[idx] = { ...topic, name: e.target.value };
                    setDraft({ ...draft, topics });
                  }}
                />
                <select
                  className="py-2 px-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs"
                  value={topic.difficulty}
                  aria-label={`Topic ${idx + 1} difficulty`}
                  onChange={(e) => {
                    const topics = [...draft.topics];
                    topics[idx] = { ...topic, difficulty: e.target.value as SyllabusTopic['difficulty'] };
                    setDraft({ ...draft, topics });
                  }}
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                {draft.topics.length > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    aria-label={`Remove topic ${idx + 1}`}
                    onClick={() => setDraft({ ...draft, topics: draft.topics.filter((_, i) => i !== idx) })}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={draft.isHighYield}
              onChange={(e) => setDraft({ ...draft, isHighYield: e.target.checked })}
            />
            High-yield chapter (exam me zyada aata hai)
          </label>

          <div className="flex gap-2 pt-1">
            <Button variant="success" type="button" disabled={busy} onClick={save}>
              <Save className="w-4 h-4" /> {busy ? 'Publishing…' : 'Publish chapter'}
            </Button>
            <Button variant="ghost" type="button" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Published list */}
      <div className="space-y-2">
        {visible.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 text-center">
            <Layers className="w-7 h-7 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-400">
              Is class/exam ke liye abhi koi chapter publish nahi hua.
              {addChapterAllowed ? ' "Add Chapter" se pehla chapter banayein.' : ''}
            </p>
          </div>
        ) : (
          visible.map((ch) => {
            const exams = ch.exams?.length ? ch.exams : ch.targetExam ? [ch.targetExam] : [];
            return (
              <div key={ch.id} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white break-words">{ch.name}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">{ch.subject}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">{ch.standardClass}</span>
                      {exams.map((ex) => (
                        <span key={ex} className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{ex}</span>
                      ))}
                      <span>{ch.topics.length} topics</span>
                      {ch.isHighYield && <span className="text-amber-300 font-semibold">High-yield</span>}
                    </p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button variant="secondary" size="sm" type="button" onClick={() => openEdit(ch)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      aria-label={`Delete ${ch.name}`}
                      onClick={() => setPendingDelete(ch)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {pendingDelete && (
        <div className="py-3 px-3.5 rounded-lg bg-rose-950/40 border border-rose-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs text-rose-200">
            Delete <strong>{pendingDelete.name}</strong> ({pendingDelete.standardClass} · {pendingDelete.subject})?
            Ye sabhi students ke syllabus se hat jayega.
          </p>
          <div className="flex gap-2 shrink-0">
            <Button variant="danger" size="sm" type="button" disabled={busy} onClick={confirmDelete}>
              Yes, delete
            </Button>
            <Button variant="secondary" size="sm" type="button" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {!canAuthor && (
        <p className="text-[11px] text-slate-500">
          Syllabus publish sirf teacher, institution admin ya platform admin kar sakta hai. Aap yahan
          curriculum padh sakte hain; apni progress Syllabus Tracker me tick hoti hai.
        </p>
      )}
    </div>
  );
};

export default SyllabusStudio;
