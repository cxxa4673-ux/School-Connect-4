import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, Download, FileSpreadsheet, FileText, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getStorageMode } from '../../lib/config';
import {
  NOTES_MARKDOWN_TEMPLATE,
  QUESTION_CSV_TEMPLATE,
  parseNotesUpload,
  parseQuestionUpload,
  type QuestionUploadResult,
} from '../../lib/bulkUpload';
import type { ResourceItem, SubjectName } from '../../types';
import { displayError } from '../../lib/userFacingError';

const SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
const MATERIAL_TYPES: ResourceItem['contentType'][] = ['Notes', 'Guide', 'Formula Sheet', 'Concept Map', 'Practice Set'];
// A full PYQ paper set with worked solutions is a few MB of text; 4 MB used to
// reject perfectly normal uploads. Parsing stays client-side, so this is a
// browser-memory bound, not a server one.
const MAX_FILE_BYTES = 16 * 1024 * 1024;

function download(name: string, content: string, type = 'text/plain') {
  try {
    const blob = new Blob([content], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    /* download blocked — the template text is also shown inline */
  }
}

const inputCls = 'bg-slate-950/60 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500';

/**
 * Staff bulk upload: questions from a CSV / JSON sheet and study material from
 * Markdown / text / JSON. Everything is validated in the browser and previewed
 * before it is published, so a bad row never reaches students.
 */
export const BulkContentUpload: React.FC = () => {
  const app = useApp();
  const { currentUser, currentExam, importQuestionBank, addMarketplaceItem } = app;
  const availableExams: string[] = Array.isArray(app.availableExams) ? app.availableExams : [];
  const questions = Array.isArray(app.questions) ? app.questions : [];
  const isStaff = currentUser?.role === 'teacher' || currentUser?.role === 'institution_admin';
  const localMode = getStorageMode() !== 'supabase';

  const [tab, setTab] = useState<'questions' | 'material'>('questions');

  // ---- questions
  const [exam, setExam] = useState<string>(currentExam || availableExams[0] || 'JEE Main');
  const [defaultSubject, setDefaultSubject] = useState<SubjectName | ''>('');
  const [defaultChapter, setDefaultChapter] = useState('');
  // A PYQ sheet is one shift of one year. Without these the parser had to
  // guess, and guessed the CURRENT year for a 2019 paper.
  const [defaultShift, setDefaultShift] = useState('');
  const [defaultYear, setDefaultYear] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<QuestionUploadResult | null>(null);
  const [published, setPublished] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const existingIds = useMemo(() => new Set(questions.map((q) => q.id)), [questions]);
  const alreadyPublished = preview ? preview.questions.filter((q) => existingIds.has(q.id)).length : 0;

  const readFile = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      if (file.size > MAX_FILE_BYTES) {
        reject(new Error('File is larger than 16 MB — split it into smaller sheets.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read the file.'));
      reader.readAsText(file);
    });

  const onQuestionFile = async (file: File | null) => {
    setPublished(null);
    setError(null);
    setPreview(null);
    if (!file) return;
    setFileName(file.name);
    try {
      const text = await readFile(file);
      const result = parseQuestionUpload(text, file.name, {
        examType: exam,
        authorId: currentUser.id,
        authorName: currentUser.name,
        subject: defaultSubject || undefined,
        chapter: defaultChapter.trim() || undefined,
        shiftOrSet: defaultShift.trim() || undefined,
        year: defaultYear ? Number(defaultYear) : undefined,
      });
      setPreview(result);
      if (result.questions.length === 0 && result.issues.length === 0) setError('No questions were found in this file.');
    } catch (e) {
      setError(displayError(e instanceof Error ? e.message : '', 'Could not read the file.'));
    }
  };

  const publishQuestions = () => {
    if (!preview || !preview.questions.length) return;
    importQuestionBank({ tests: [], questions: preview.questions });
    const fresh = preview.questions.length - alreadyPublished;
    setPublished(
      `${preview.questions.length} questions published (${fresh} new, ${alreadyPublished} updated). Students see them in the PYQ Explorer, rapid drills and revision decks${localMode ? ' on this device' : ''}.`
    );
    setPreview(null);
    setFileName('');
    if (fileRef.current) fileRef.current.value = '';
  };

  // ---- material
  const [matTitle, setMatTitle] = useState('');
  const [matSubject, setMatSubject] = useState<SubjectName>('Physics');
  const [matType, setMatType] = useState<ResourceItem['contentType']>('Notes');
  const [matTopics, setMatTopics] = useState('');
  const [matItem, setMatItem] = useState<ResourceItem | null>(null);
  const [matError, setMatError] = useState<string | null>(null);
  const [matPublished, setMatPublished] = useState<string | null>(null);
  const [matFileName, setMatFileName] = useState('');
  const matFileRef = useRef<HTMLInputElement | null>(null);

  const onMaterialFile = async (file: File | null) => {
    setMatPublished(null);
    setMatError(null);
    setMatItem(null);
    if (!file) return;
    setMatFileName(file.name);
    try {
      const text = await readFile(file);
      const fallbackTitle = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
      // Typed title wins; otherwise the file's own "# Title" line; else the file name.
      const { item, error: err, detectedTitle } = parseNotesUpload(text, file.name, {
        title: matTitle.trim(),
        subject: matSubject,
        contentType: matType,
        authorId: currentUser.id,
        authorName: currentUser.name,
        topics: matTopics.split(',').map((t) => t.trim()).filter(Boolean),
      });
      if (!matTitle.trim()) setMatTitle(detectedTitle || fallbackTitle);
      if (!item) {
        if (err === 'Give the material a title.' && !detectedTitle) {
          const retry = parseNotesUpload(text, file.name, {
            title: fallbackTitle,
            subject: matSubject,
            contentType: matType,
            authorId: currentUser.id,
            authorName: currentUser.name,
            topics: matTopics.split(',').map((t) => t.trim()).filter(Boolean),
          });
          if (retry.item) setMatItem(retry.item);
          else setMatError(retry.error || 'Could not read the file.');
        } else setMatError(err || 'Could not read the file.');
      } else setMatItem(item);
    } catch (e) {
      setMatError(displayError(e instanceof Error ? e.message : '', 'Could not read the file.'));
    }
  };

  const publishMaterial = () => {
    if (!matItem) return;
    const item: ResourceItem = {
      ...matItem,
      title: matTitle.trim() || matItem.title,
      subject: matSubject,
      contentType: matType,
      tag: `${matSubject} · ${matType}`,
      topics: matTopics.trim() ? matTopics.split(',').map((t) => t.trim()).filter(Boolean) : matItem.topics,
    };
    addMarketplaceItem(item);
    setMatPublished(`“${item.title}” is live in the Study Hub / Resource Library with ${item.sections?.length || 0} sections.`);
    setMatItem(null);
    setMatFileName('');
    if (matFileRef.current) matFileRef.current.value = '';
  };

  if (!isStaff) return null;

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3" aria-label="Bulk upload">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Upload className="w-4 h-4 text-cyan-400" /> Upload your own content
          <span className="hidden sm:inline text-[11px] font-medium text-slate-400">questions (CSV / JSON) · study material (Markdown / text / JSON)</span>
        </h3>
        <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
          <button type="button" onClick={() => setTab('questions')} className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${tab === 'questions' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
            <FileSpreadsheet className="w-3 h-3 inline mr-1" /> Questions
          </button>
          <button type="button" onClick={() => setTab('material')} className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${tab === 'material' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
            <BookOpen className="w-3 h-3 inline mr-1" /> Study material
          </button>
        </div>
      </div>

      {tab === 'questions' && (
        <div className="space-y-3" data-testid="bulk-question-upload">
          <p className="text-[11px] text-slate-400 leading-relaxed">
            One row per question. Columns: <span className="font-mono text-slate-300">subject, chapter, topic, exam, year, shift, difficulty, type, question, option_a…option_d, answer, numerical_answer, tolerance, figure, explanation</span>.
            The answer can be a letter (b), a number (2) or the option text. <span className="text-slate-300">shift</span> is the real paper ("2025 Jan 22 Shift 1") and <span className="text-slate-300">figure</span> takes an image URL. Rows with problems are listed — nothing is published until you confirm.
          </p>
          <div className="grid sm:grid-cols-3 gap-2">
            <label className="text-[11px] text-slate-400">
              Exam (used when a row has none)
              <select className={`${inputCls} w-full mt-1`} value={exam} onChange={(e) => setExam(e.target.value)}>
                {Array.from(new Set([exam, ...availableExams])).map((ex) => (
                  <option key={ex} value={ex}>{ex}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px] text-slate-400">
              Default subject (optional)
              <select className={`${inputCls} w-full mt-1`} value={defaultSubject} onChange={(e) => setDefaultSubject(e.target.value as SubjectName | '')}>
                <option value="">— from each row —</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px] text-slate-400">
              Default chapter (optional)
              <input className={`${inputCls} w-full mt-1`} value={defaultChapter} onChange={(e) => setDefaultChapter(e.target.value)} placeholder="e.g. Laws of Motion" />
            </label>
            <label className="text-[11px] text-slate-400">
              Default year (optional)
              <input
                className={`${inputCls} w-full mt-1`}
                value={defaultYear}
                onChange={(e) => setDefaultYear(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                inputMode="numeric"
                placeholder="e.g. 2019"
              />
            </label>
            <label className="text-[11px] text-slate-400 sm:col-span-2">
              Default shift / paper (optional)
              <input
                className={`${inputCls} w-full mt-1`}
                value={defaultShift}
                onChange={(e) => setDefaultShift(e.target.value.slice(0, 120))}
                placeholder="e.g. 2025 Jan 22 Shift 1 — one sheet per shift"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Choose CSV / JSON
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.json,text/csv,application/json,text/plain"
                className="sr-only"
                aria-label="Upload questions file"
                onChange={(e) => void onQuestionFile(e.target.files?.[0] || null)}
              />
            </label>
            <button type="button" onClick={() => download('school-connect-questions-template.csv', QUESTION_CSV_TEMPLATE, 'text/csv')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
              <Download className="w-3.5 h-3.5" /> CSV template
            </button>
            {fileName && <span className="text-[11px] text-slate-400 font-mono truncate max-w-[220px]">{fileName}</span>}
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 text-[11px] text-rose-200 bg-rose-500/10 border border-rose-500/40 rounded-lg p-2.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {error}
            </div>
          )}
          {published && (
            <div role="status" className="flex items-start gap-2 text-[11px] text-emerald-200 bg-emerald-500/10 border border-emerald-500/40 rounded-lg p-2.5">
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {published}
            </div>
          )}

          {preview && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2" data-testid="upload-preview">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-emerald-300 font-bold">{preview.questions.length} ready</span>
                {alreadyPublished > 0 && <span className="text-slate-400">({alreadyPublished} already published — will be updated)</span>}
                {preview.issues.length > 0 && <span className="text-amber-300 font-bold">{preview.issues.length} skipped</span>}
                {preview.duplicates > 0 && <span className="text-slate-400">{preview.duplicates} duplicate rows ignored</span>}
                <span className="text-slate-500">of {preview.total} rows</span>
              </div>
              {preview.questions.length > 0 && (
                <ul className="text-[11px] text-slate-300 space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                  {preview.questions.slice(0, 8).map((q) => (
                    <li key={q.id} className="flex gap-2">
                      <span className="text-slate-500 shrink-0">{q.subject} · {q.chapter}</span>
                      <span className="truncate">{q.questionText}</span>
                      <span className="text-emerald-300 shrink-0">{q.questionType === 'numerical' ? `= ${q.numericalAnswer}` : `(${String.fromCharCode(97 + q.correctOptionIndex)})`}</span>
                    </li>
                  ))}
                  {preview.questions.length > 8 && <li className="text-slate-500">… and {preview.questions.length - 8} more</li>}
                </ul>
              )}
              {preview.issues.length > 0 && (
                <ul className="text-[11px] text-amber-200 space-y-0.5 max-h-32 overflow-y-auto custom-scrollbar">
                  {preview.issues.slice(0, 12).map((i) => (
                    <li key={`${i.row}-${i.message}`}>Row {i.row}: {i.message}</li>
                  ))}
                  {preview.issues.length > 12 && <li className="text-amber-300/70">… {preview.issues.length - 12} more rows skipped</li>}
                </ul>
              )}
              <div className="flex items-center gap-2 pt-1">
                <button type="button" disabled={preview.questions.length === 0} onClick={publishQuestions} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Publish {preview.questions.length} questions
                </button>
                <button type="button" onClick={() => { setPreview(null); setFileName(''); if (fileRef.current) fileRef.current.value = ''; }} className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'material' && (
        <div className="space-y-3" data-testid="bulk-material-upload">
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Upload notes, a guide, a formula sheet or a concept outline as Markdown / plain text: every <span className="font-mono text-slate-300">## heading</span> becomes a section and bullet lines become points. Students read it in the Study Hub and the Resource Library next to the bundled chapter material.
          </p>
          <div className="grid sm:grid-cols-4 gap-2">
            <label className="text-[11px] text-slate-400 sm:col-span-2">
              Title
              <input className={`${inputCls} w-full mt-1`} value={matTitle} onChange={(e) => setMatTitle(e.target.value)} placeholder="e.g. Thermodynamics — class notes" />
            </label>
            <label className="text-[11px] text-slate-400">
              Subject
              <select className={`${inputCls} w-full mt-1`} value={matSubject} onChange={(e) => setMatSubject(e.target.value as SubjectName)}>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px] text-slate-400">
              Type
              <select className={`${inputCls} w-full mt-1`} value={matType} onChange={(e) => setMatType(e.target.value as ResourceItem['contentType'])}>
                {MATERIAL_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="text-[11px] text-slate-400 sm:col-span-4">
              Topics (comma separated, optional)
              <input className={`${inputCls} w-full mt-1`} value={matTopics} onChange={(e) => setMatTopics(e.target.value)} placeholder="First law, Entropy, Carnot cycle" />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Choose .md / .txt / .json
              <input
                ref={matFileRef}
                type="file"
                accept=".md,.markdown,.txt,.json,text/markdown,text/plain,application/json"
                className="sr-only"
                aria-label="Upload study material file"
                onChange={(e) => void onMaterialFile(e.target.files?.[0] || null)}
              />
            </label>
            <button type="button" onClick={() => download('school-connect-notes-template.md', NOTES_MARKDOWN_TEMPLATE, 'text/markdown')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
              <Download className="w-3.5 h-3.5" /> Markdown template
            </button>
            {matFileName && <span className="text-[11px] text-slate-400 font-mono truncate max-w-[220px]">{matFileName}</span>}
          </div>

          {matError && (
            <div role="alert" className="flex items-start gap-2 text-[11px] text-rose-200 bg-rose-500/10 border border-rose-500/40 rounded-lg p-2.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {matError}
            </div>
          )}
          {matPublished && (
            <div role="status" className="flex items-start gap-2 text-[11px] text-emerald-200 bg-emerald-500/10 border border-emerald-500/40 rounded-lg p-2.5">
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {matPublished}
            </div>
          )}

          {matItem && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2">
              <div className="text-xs text-slate-300"><FileText className="w-3.5 h-3.5 inline mr-1 text-cyan-300" />{matItem.sections?.length} sections detected</div>
              <ul className="text-[11px] text-slate-400 space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                {(matItem.sections || []).slice(0, 10).map((s, i) => (
                  <li key={i}>
                    <span className="text-slate-200 font-semibold">{s.heading}</span>
                    {s.points?.length ? <span> · {s.points.length} points</span> : null}
                    {s.body ? <span> · {Math.min(s.body.length, 999)} chars</span> : null}
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-2 pt-1">
                <button type="button" onClick={publishMaterial} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Publish to Study Hub
                </button>
                <button type="button" onClick={() => { setMatItem(null); setMatFileName(''); if (matFileRef.current) matFileRef.current.value = ''; }} className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default BulkContentUpload;
