import React, { useMemo, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobileTextArea, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { AlertTriangle, BookOpen, CheckCircle2, Download, FileSpreadsheet, FileText, Link2, Loader2, Upload, Layers } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getStorageMode } from '../../lib/config';
import { userFacingMessage } from '../../lib/userFacingError';
import { uploadBookFile } from '../../services/uploadService';
import { saveItemContent, usesPrivateContent } from '../../services/storeService';
import {
  NOTES_MARKDOWN_TEMPLATE,
  QUESTION_CSV_TEMPLATE,
  SYLLABUS_CSV_TEMPLATE,
  parseNotesUpload,
  parseQuestionUpload,
  parseSyllabusUpload,
  type QuestionUploadResult,
  type SyllabusUploadResult,
} from '../../lib/bulkUpload';
import type { ResourceItem, SubjectName } from '../../types';
import { displayError } from '../../lib/userFacingError';
import { Button } from '../ui/Button';

const SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'];
const DEFAULT_SYLLABUS_CLASSES = [
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
  'Class 11', 'Class 12', 'Dropper',
];
const MATERIAL_TYPES: ResourceItem['contentType'][] = ['Notes', 'Guide', 'Formula Sheet', 'Concept Map', 'Practice Set', 'Book', 'Revision Paper', 'Course', 'Test Series'];
const MAX_FILE_BYTES = 4 * 1024 * 1024;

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
 * Staff bulk upload: questions from a CSV / JSON sheet, study material from
 * Markdown / text / JSON, and Syllabus chapters/topics from CSV / JSON.
 */
export const BulkContentUpload: React.FC = () => {
  const app = useApp();
  const { currentUser, currentExam, importQuestionBank, addMarketplaceItem, importSyllabusBatch } = app;
  const availableExams: string[] = Array.isArray(app.availableExams) ? app.availableExams : [];
  const availableClasses: string[] = useMemo(() => {
    const raw = Array.isArray(app.classes) ? app.classes : [];
    return Array.from(new Set([...DEFAULT_SYLLABUS_CLASSES, ...raw]));
  }, [app.classes]);
  const questions = Array.isArray(app.questions) ? app.questions : [];
  const isStaff =
    currentUser?.role === 'teacher' ||
    currentUser?.role === 'institution_admin' ||
    Boolean(app.platformAdmin);
  const localMode = getStorageMode() !== 'supabase';

  const [tab, setTab] = useState<'questions' | 'material' | 'syllabus'>('questions');
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const downloadTemplate = (name: string, content: string, type: string, label: string) => {
    download(name, content, type);
    setDownloadNotice(`${label} download started. If your browser blocks downloads, allow downloads for this site and try again.`);
  };

  // ---- questions
  const [exam, setExam] = useState<string>(currentExam || availableExams[0] || 'JEE Main');
  const [defaultSubject, setDefaultSubject] = useState<SubjectName | ''>('');
  const [defaultChapter, setDefaultChapter] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<QuestionUploadResult | null>(null);
  const [published, setPublished] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const existingIds = useMemo(() => new Set(questions.map((q) => q.id)), [questions]);
  const alreadyPublished = preview ? preview.questions.filter((q) => existingIds.has(q.id)).length : 0;

  // ---- syllabus
  const [sylClass, setSylClass] = useState<string>('Class 11');
  const [sylSubject, setSylSubject] = useState<SubjectName>('Physics');
  const [sylExam, setSylExam] = useState<string>(currentExam || 'JEE Main');
  const [sylFileName, setSylFileName] = useState('');
  const [sylPreview, setSylPreview] = useState<SyllabusUploadResult | null>(null);
  /** In-flight publish — the button must not double-submit. */
  const [sylPublishing, setSylPublishing] = useState(false);
  const [sylPublished, setSylPublished] = useState<string | null>(null);
  const [sylError, setSylError] = useState<string | null>(null);
  const sylFileRef = useRef<HTMLInputElement | null>(null);

  const readFile = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      if (file.size > MAX_FILE_BYTES) {
        reject(new Error('File is larger than 4 MB — split it into smaller sheets.'));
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
      `Published ${preview.questions.length} question${preview.questions.length === 1 ? '' : 's'}${alreadyPublished ? ` (${alreadyPublished} updated, ${fresh} new)` : ''} for ${exam}. Practice mode and tests can use them right away.`
    );
    setPreview(null);
    setFileName('');
    if (fileRef.current) fileRef.current.value = '';
  };

  // ---- syllabus upload
  const onSyllabusFile = async (file: File | null) => {
    setSylPublished(null);
    setSylError(null);
    setSylPreview(null);
    if (!file) return;
    setSylFileName(file.name);
    try {
      const text = await readFile(file);
      const isJson = file.name.endsWith('.json');
      const result = parseSyllabusUpload(text, isJson ? 'json' : 'csv', {
        standardClass: sylClass,
        subject: sylSubject,
        targetExam: sylExam,
      });
      setSylPreview(result);
      if (result.chapters.length === 0) {
        setSylError(result.errors[0] || 'No valid chapters or topics found in the file.');
      }
    } catch (e) {
      setSylError(displayError(e instanceof Error ? e.message : '', 'Could not read the file.'));
    }
  };

  /**
   * Publish the parsed chapters and report the REAL outcome.
   *
   * This used to call `importSyllabusBatch()` and then immediately claim
   * "Successfully published N chapters" — while the context only touched local
   * state, so nothing reached the database and no student ever saw the upload.
   */
  const publishSyllabus = async () => {
    if (!sylPreview || !sylPreview.chapters.length || sylPublishing) return;
    setSylPublishing(true);
    let res: Awaited<ReturnType<typeof importSyllabusBatch>>;
    try {
      res = await importSyllabusBatch(sylPreview.chapters);
    } catch (err) {
      // A throw left the Publish button stuck on its spinner and the parsed
      // chapters unaccounted for: nobody knew whether the upload reached the
      // database.
      setSylError(
        userFacingMessage(String((err as Error)?.message || err), 'Publish ka jawab nahi mila — connection check karke syllabus dobara dekhein.'),
      );
      return;
    } finally {
      setSylPublishing(false);
    }
    if (!res.ok) {
      setSylError(res.message);
      return;
    }
    setSylError(null);
    setSylPublished(res.message);
    setSylPreview(null);
    setSylFileName('');
    if (sylFileRef.current) sylFileRef.current.value = '';
  };

  // ---- material
  const [matTitle, setMatTitle] = useState('');
  const [matDescription, setMatDescription] = useState('');
  const [matSubject, setMatSubject] = useState<SubjectName>('Physics');
  const [matType, setMatType] = useState<ResourceItem['contentType']>('Notes');
  const [matClass, setMatClass] = useState<string>('Class 12');
  const [matChapter, setMatChapter] = useState<string>('');
  const [matAudience, setMatAudience] = useState<'school' | 'global'>(
    currentUser?.institutionId ? 'school' : 'global',
  );
  const [matTopics, setMatTopics] = useState('');
  const [matItem, setMatItem] = useState<ResourceItem | null>(null);
  const [matError, setMatError] = useState<string | null>(null);
  const [matPublished, setMatPublished] = useState<string | null>(null);
  const [matFileName, setMatFileName] = useState('');
  const isMobileViewport = useIsMobileViewport();
  const matFileRef = useRef<HTMLInputElement | null>(null);
  /**
   * PDF / book upload. Plain text goes through the Markdown parser, but a real
   * book, revision paper or mind map is a PDF — the Library's own panel always
   * accepted one and this bulk box silently could not ("Choose .md / .txt /
   * .json" was the only input). Same storage route as the Library so a school
   * upload keeps its link private.
   */
  const [matPdfUrl, setMatPdfUrl] = useState('');
  const [matPdfName, setMatPdfName] = useState('');
  const [matUploading, setMatUploading] = useState(false);
  const matPdfRef = useRef<HTMLInputElement | null>(null);

  const onMaterialFile = async (file: File | null) => {
    setMatPublished(null);
    setMatError(null);
    setMatItem(null);
    if (!file) return;
    // One material per publish — a text file replaces a PDF that was attached.
    setMatPdfUrl('');
    setMatPdfName('');
    if (matPdfRef.current) matPdfRef.current.value = '';
    setMatFileName(file.name);
    const effectiveAudience: 'school' | 'global' =
      currentUser?.institutionId ? matAudience : 'global';
    const schoolScopeId =
      effectiveAudience === 'school' ? currentUser?.institutionId : undefined;
    try {
      const text = await readFile(file);
      const fallbackTitle = file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ');
      const { item, error: err, detectedTitle } = parseNotesUpload(text, file.name, {
        title: matTitle.trim(),
        subject: matSubject,
        contentType: matType,
        description: matDescription.trim() || undefined,
        authorId: currentUser.id,
        authorName: currentUser.name,
        topics: matTopics.split(',').map((t) => t.trim()).filter(Boolean),
        classLevel: matClass,
        chapter: matChapter.trim() || undefined,
        audience: effectiveAudience,
        schoolId: schoolScopeId,
        institutionId: schoolScopeId,
      });
      if (!matTitle.trim()) setMatTitle(detectedTitle || fallbackTitle);
      if (!item) {
        if (err === 'Give the material a title.' && !detectedTitle) {
          const retry = parseNotesUpload(text, file.name, {
            title: fallbackTitle,
            subject: matSubject,
            contentType: matType,
            description: matDescription.trim() || undefined,
            authorId: currentUser.id,
            authorName: currentUser.name,
            topics: matTopics.split(',').map((t) => t.trim()).filter(Boolean),
            classLevel: matClass,
            chapter: matChapter.trim() || undefined,
            audience: effectiveAudience,
            schoolId: schoolScopeId,
            institutionId: schoolScopeId,
          });
          if (retry.item) setMatItem(retry.item);
          else setMatError(retry.error || 'Could not read the file.');
        } else setMatError(err || 'Could not read the file.');
      } else setMatItem(item);
    } catch (e) {
      setMatError(displayError(e instanceof Error ? e.message : '', 'Could not read the file.'));
    }
  };

  const onMaterialPdf = async (file: File | null) => {
    setMatPublished(null);
    setMatError(null);
    if (!file) return;
    setMatUploading(true);
    let res: Awaited<ReturnType<typeof uploadBookFile>>;
    try {
      res = await uploadBookFile(file);
    } catch {
      // A throw skipped `setMatUploading(false)`, so the PDF picker showed
      // "uploading" for the rest of the session and publish stayed blocked.
      setMatError('PDF upload nahi hua — chhoti file chuno ya link paste kar do.');
      return;
    } finally {
      setMatUploading(false);
    }
    if (!res.ok || !res.url) {
      setMatError(res.error || 'PDF upload nahi hua — chhoti file chuno ya link paste kar do.');
      return;
    }
    setMatItem(null);
    setMatFileName('');
    if (matFileRef.current) matFileRef.current.value = '';
    setMatPdfUrl(res.url);
    setMatPdfName(file.name);
    if (!matTitle.trim()) setMatTitle(file.name.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' '));
  };

  /** Audience + school scope shared by the text and PDF publish paths. */
  const materialScope = () => {
    const effectiveAudience: 'school' | 'global' = currentUser?.institutionId ? matAudience : 'global';
    const schoolScopeId = effectiveAudience === 'school' ? currentUser?.institutionId : undefined;
    return { effectiveAudience, schoolScopeId };
  };

  const publishPdfMaterial = async () => {
    if (!matPdfUrl) return;
    const title = matTitle.trim();
    if (!title) {
      setMatError('Give the material a title.');
      return;
    }
    const { effectiveAudience, schoolScopeId } = materialScope();
    const privateContent = usesPrivateContent({ price: 'Free', audience: effectiveAudience });
    const id = `res_up_${Date.now().toString(36)}`;
    const item: ResourceItem = {
      id,
      title,
      tag: `${matClass} · ${matSubject} · ${matType}`,
      price: 'Free',
      downloads: 0,
      rating: 0,
      authorName: currentUser.name,
      authorId: currentUser.id,
      createdAt: new Date().toISOString(),
      contentType: matType,
      subject: matSubject,
      description: matDescription.trim() || undefined,
      topics: matTopics.trim() ? matTopics.split(',').map((t) => t.trim()).filter(Boolean) : undefined,
      classLevel: matClass,
      chapter: matChapter.trim() || undefined,
      audience: effectiveAudience,
      schoolId: schoolScopeId,
      institutionId: schoolScopeId,
      // School material ka link listing row me nahi jata (warna school ke bahar
      // bhi khul jata) — private content table me save hota hai.
      url: privateContent ? undefined : matPdfUrl,
    };
    /**
     * School-scoped material keeps its link OUT of the listing row and in the
     * private content table, so that write IS the file. It used to be
     * fire-and-forget: the listing appeared, the panel said it was live, and if
     * the save failed every student opened a resource with no file behind it.
     */
    if (privateContent) {
      let saved: Awaited<ReturnType<typeof saveItemContent>> = false;
      try {
        saved = await saveItemContent(id, matPdfUrl);
      } catch (err) {
        // Same promise as below, but the call threw instead of returning false.
        setMatError(
          `The file link could not be saved, so this was not published (${userFacingMessage(String((err as Error)?.message || err), 'connection problem')}). Nothing is live yet — retry the upload.`,
        );
        return;
      }
      if (!saved) {
        setMatError(
          'The file link could not be saved, so this was not published. Nothing is live yet — retry the upload.',
        );
        return;
      }
    }
    addMarketplaceItem(item);
    setMatPublished(`“${title}” (PDF) is live in the Study Hub / Resource Library (${matClass}).`);
    setMatPdfUrl('');
    setMatPdfName('');
    if (matPdfRef.current) matPdfRef.current.value = '';
  };

  const publishMaterial = () => {
    if (!matItem) return;
    const effectiveAudience: 'school' | 'global' =
      currentUser?.institutionId ? matAudience : 'global';
    const schoolScopeId =
      effectiveAudience === 'school' ? currentUser?.institutionId : undefined;
    const item: ResourceItem = {
      ...matItem,
      title: matTitle.trim() || matItem.title,
      description: matDescription.trim() || matItem.description,
      subject: matSubject,
      contentType: matType,
      classLevel: matClass,
      chapter: matChapter.trim() || matItem.chapter || undefined,
      audience: effectiveAudience,
      schoolId: schoolScopeId,
      institutionId: schoolScopeId,
      tag: `${matClass} · ${matSubject} · ${matType}`,
      topics: matTopics.trim() ? matTopics.split(',').map((t) => t.trim()).filter(Boolean) : matItem.topics,
    };
    addMarketplaceItem(item);
    setMatPublished(`“${item.title}” is live in the Study Hub / Resource Library (${matClass}) with ${item.sections?.length || 0} sections.`);
    setMatItem(null);
    setMatFileName('');
    if (matFileRef.current) matFileRef.current.value = '';
  };

  if (!isStaff) {
    return isMobileViewport ? <MobileCard tone="admin"><p className="sc-text-11">Bulk upload needs a teacher or institution admin account. This one is a {currentUser?.role || 'guest'} account.</p></MobileCard> : null;
  }

  return (<>
    {isMobileViewport && (
      <MobileShell tone="admin">
        <MobileCard tone="admin" className="space-y-2.5">
        <h2 className="text-sm font-bold">Bulk Content Upload (JSON / CSV)</h2>
        <MobilePillStrip items={[{ id: 'questions', label: 'Questions', active: tab === 'questions' }, { id: 'material', label: 'Material', active: tab === 'material' }, { id: 'syllabus', label: 'Syllabus', active: tab === 'syllabus' }]} onSelect={(id) => setTab(id as 'questions' | 'material' | 'syllabus')} />
        {downloadNotice && <p className="sc-text-11">{downloadNotice}</p>}
        {tab === 'questions' && (
          <>
            <MobileButton tone="admin" variant="ghost" onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = '.csv,.json,text/csv,application/json'; input.onchange = () => void onQuestionFile(input.files?.[0] || null); input.click(); }}>{fileName || 'Choose questions CSV/JSON'}</MobileButton>
            <MobileSelect tone="admin" value={exam} onChange={(e) => setExam(e.target.value)} aria-label="Exam">
              {availableExams.map((ex) => <option key={ex} value={ex}>{ex}</option>)}
            </MobileSelect>
            <MobileSelect tone="admin" value={defaultSubject} onChange={(e) => setDefaultSubject(e.target.value as SubjectName | '')} aria-label="Default subject">
              <option value="">No default subject</option>
              {(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as SubjectName[]).map((subName) => <option key={subName} value={subName}>{subName}</option>)}
            </MobileSelect>
            <MobileInput tone="admin" placeholder="Default chapter" value={defaultChapter} onChange={(e) => setDefaultChapter(e.target.value)} />
            {error && <p className="sc-text-11 text-rose-500" role="alert">{error}</p>}
            {preview && (
              <MobileCard tone="admin">
                <p className="sc-text-11">{preview.questions?.length ?? 0} question{(preview.questions?.length ?? 0) === 1 ? '' : 's'} ready to import</p>
              </MobileCard>
            )}
            {published && <p className="sc-text-11 text-emerald-500" role="status">{published}</p>}
            <MobileButton tone="admin" variant="solid" onClick={publishQuestions} disabled={!preview}>Publish questions</MobileButton>
          </>
        )}
        {tab === 'material' && (
          <>
            <MobileButton tone="admin" variant="ghost" onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = '.csv,.json,.pdf'; input.onchange = () => void onMaterialFile(input.files?.[0] || null); input.click(); }}>{matFileName || 'Choose material file'}</MobileButton>
            <MobileInput tone="admin" placeholder="Title" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} />
            <MobileTextArea tone="admin" rows={2} placeholder="Description" value={matDescription} onChange={(e) => setMatDescription(e.target.value)} />
            <MobileSelect tone="admin" value={matSubject} onChange={(e) => setMatSubject(e.target.value as SubjectName)}>
              {(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as SubjectName[]).map((subName) => <option key={subName} value={subName}>{subName}</option>)}
            </MobileSelect>
            <div className="flex gap-2">
              <MobileSelect tone="admin" value={matType} onChange={(e) => setMatType(e.target.value as ResourceItem['contentType'])}>
                {['Notes', 'PDF', 'Video', 'Link', 'Assignment'].map((t) => <option key={t} value={t}>{t}</option>)}
              </MobileSelect>
              <MobileInput tone="admin" placeholder="Class" value={matClass} onChange={(e) => setMatClass(e.target.value)} />
            </div>
            <MobileInput tone="admin" placeholder="Chapter" value={matChapter} onChange={(e) => setMatChapter(e.target.value)} />
            <MobileInput tone="admin" placeholder="Topics (comma separated)" value={matTopics} onChange={(e) => setMatTopics(e.target.value)} />
            {matError && <p className="sc-text-11 text-rose-500" role="alert">{matError}</p>}
            {matPublished && <p className="sc-text-11 text-emerald-500" role="status">{matPublished}</p>}
            <MobileButton tone="admin" variant="solid" onClick={publishMaterial} disabled={!matItem}>Publish material</MobileButton>
          </>
        )}
        {tab === 'syllabus' && (
          <>
            <MobileButton tone="admin" variant="ghost" onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = '.csv,.json,text/csv,application/json'; input.onchange = () => void onSyllabusFile(input.files?.[0] || null); input.click(); }}>{sylFileName || 'Choose syllabus CSV/JSON'}</MobileButton>
            <MobileSelect tone="admin" value={sylSubject} onChange={(e) => setSylSubject(e.target.value as SubjectName)}>
              {(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as SubjectName[]).map((subName) => <option key={subName} value={subName}>{subName}</option>)}
            </MobileSelect>
            {sylError && <p className="sc-text-11 text-rose-500" role="alert">{sylError}</p>}
            {sylPreview && <MobileCard tone="admin"><p className="sc-text-11">Preview ready — {sylPreview.chapters?.length ?? 0} chapters</p></MobileCard>}
            {sylPublished && <p className="sc-text-11 text-emerald-500" role="status">{sylPublished}</p>}
            <MobileButton tone="admin" variant="solid" onClick={() => void publishSyllabus()} disabled={!sylPreview || sylPublishing}>{sylPublishing ? 'Publishing…' : 'Publish syllabus'}</MobileButton>
          </>
        )}
        </MobileCard>
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3" aria-label="Bulk upload">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Upload className="w-4 h-4 text-cyan-400" /> Upload your own content
          <span className="hidden sm:inline text-xs font-medium text-slate-400">questions (CSV / JSON) · study material (Markdown / text / JSON) · syllabus (CSV / JSON)</span>
        </h3>
        <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg p-1">
          <Button variant="ghost" type="button" aria-pressed={tab === 'questions'} onClick={() => setTab('questions')} className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${tab === 'questions' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`} stateful>
            <FileSpreadsheet className="w-3.5 h-3.5 inline mr-1" /> Questions
          </Button>
          <Button variant="ghost" type="button" aria-pressed={tab === 'material'} onClick={() => setTab('material')} className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${tab === 'material' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`} stateful>
            <BookOpen className="w-3.5 h-3.5 inline mr-1" /> Study material
          </Button>
          <Button variant="ghost" type="button" aria-pressed={tab === 'syllabus'} onClick={() => setTab('syllabus')} className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${tab === 'syllabus' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'}`} stateful>
            <Layers className="w-3.5 h-3.5 inline mr-1" /> Syllabus
          </Button>
        </div>
      </div>
      {downloadNotice && (
        <p role="status" className="text-xs text-emerald-200">
          {downloadNotice}
        </p>
      )}

      {tab === 'questions' && (
        <div className="space-y-3" data-testid="bulk-question-upload">
          <p className="text-xs text-slate-400 leading-relaxed">
            One row per question. Columns: <span className="font-mono text-slate-300">subject, chapter, topic, exam, year, difficulty, type, question, option_a…option_d, answer, numerical_answer, tolerance, explanation</span>.
            The answer can be a letter (b), a number (2) or the option text. Rows with problems are listed — nothing is published until you confirm.
          </p>
          <div className="grid sm:grid-cols-3 gap-2">
            <label className="text-xs text-slate-400">
              Exam
              <select className={`${inputCls} w-full mt-1`} value={exam} onChange={(e) => setExam(e.target.value)}>
                {availableExams.map((ex) => (
                  <option key={ex} value={ex}>{ex}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Default subject (if empty in CSV)
              <select className={`${inputCls} w-full mt-1`} value={defaultSubject} onChange={(e) => setDefaultSubject(e.target.value as SubjectName | '')}>
                <option value="">(Read from sheet)</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Default chapter (if empty in CSV)
              <input className={`${inputCls} w-full mt-1`} value={defaultChapter} onChange={(e) => setDefaultChapter(e.target.value)} placeholder="e.g. Thermodynamics" />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Choose CSV / JSON
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="sr-only"
                aria-label="Upload question file"
                onChange={(e) => void onQuestionFile(e.target.files?.[0] || null)}
              />
            </label>
            <Button variant="ghost" type="button" onClick={() => downloadTemplate('school-connect-questions-template.csv', QUESTION_CSV_TEMPLATE, 'text/csv', 'Question CSV template')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
              <Download className="w-3.5 h-3.5" /> Blank CSV template
            </Button>
            {fileName && <span className="text-xs text-slate-400 font-mono truncate max-w-[220px]">{fileName}</span>}
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 text-xs text-rose-200 bg-rose-500/10 border border-rose-500/40 rounded-lg p-2.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {error}
            </div>
          )}
          {published && (
            <div role="status" className="flex items-start gap-2 text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/40 rounded-lg p-2.5">
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {published}
            </div>
          )}

          {preview && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-200">
                  {preview.questions.length} question{preview.questions.length === 1 ? '' : 's'} ready to publish
                  {alreadyPublished ? <span className="text-amber-300"> ({alreadyPublished} already in the bank)</span> : null}
                </span>
                <span className="text-xs text-slate-400">Total rows: {preview.total}</span>
              </div>
              {preview.issues.length > 0 && (
                <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded p-2 space-y-0.5 max-h-32 overflow-y-auto custom-scrollbar">
                  <div className="font-semibold">{preview.issues.length} row{preview.issues.length === 1 ? '' : 's'} skipped:</div>
                  {preview.issues.slice(0, 10).map((issue, idx) => (
                    <div key={idx}>Row {issue.row}: {issue.message}</div>
                  ))}
                  {preview.issues.length > 10 && <div>…and {preview.issues.length - 10} more.</div>}
                </div>
              )}
              {preview.questions.length > 0 && (
                <div className="flex items-center gap-2 pt-1">
                  <Button variant="ghost" type="button" onClick={publishQuestions} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Publish to Question Bank
                  </Button>
                  <Button variant="ghost" type="button" onClick={() => { setPreview(null); setFileName(''); if (fileRef.current) fileRef.current.value = ''; }} className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'material' && (
        <div className="space-y-3" data-testid="bulk-material-upload">
          <p className="text-xs text-slate-400 leading-relaxed">
            Upload notes, a guide, a formula sheet or a concept outline as Markdown / plain text: every <span className="font-mono text-slate-300">## heading</span> becomes a section and bullet lines become points. Book, revision paper ya mind map ke liye PDF attach karein (text file max 4 MB, PDF max 10 MB) ya Drive ka link paste karein. Students read it in the Study Hub and the Resource Library next to the bundled chapter material.
          </p>
          <div className="grid sm:grid-cols-4 gap-2">
            <label className="text-xs text-slate-400 sm:col-span-2">
              Title
              <input className={`${inputCls} w-full mt-1`} value={matTitle} onChange={(e) => setMatTitle(e.target.value)} placeholder="e.g. Thermodynamics complete revision guide" />
            </label>
            <label className="text-xs text-slate-400">
              Subject
              <select className={`${inputCls} w-full mt-1`} value={matSubject} onChange={(e) => setMatSubject(e.target.value as SubjectName)}>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Type
              <select className={`${inputCls} w-full mt-1`} value={matType} onChange={(e) => setMatType(e.target.value as ResourceItem['contentType'])}>
                {MATERIAL_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Class
              <select className={`${inputCls} w-full mt-1`} value={matClass} onChange={(e) => setMatClass(e.target.value)}>
                {availableClasses.filter((c) => c.startsWith('Class ')).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400 sm:col-span-2">
              Chapter (optional, for Library browse)
              <input className={`${inputCls} w-full mt-1`} value={matChapter} onChange={(e) => setMatChapter(e.target.value)} placeholder="e.g. Thermodynamics" />
            </label>
            {currentUser?.institutionId && (
              <label className="text-xs text-slate-400">
                Audience
                <select className={`${inputCls} w-full mt-1`} value={matAudience} onChange={(e) => setMatAudience(e.target.value as 'school' | 'global')}>
                  <option value="school">My School Only</option>
                  <option value="global">Global (All Students)</option>
                </select>
              </label>
            )}
            <label className="text-xs text-slate-400 sm:col-span-4">
              Description (optional — students ko list me dikhta hai)
              <textarea
                className={`${inputCls} w-full mt-1`}
                rows={2}
                value={matDescription}
                onChange={(e) => setMatDescription(e.target.value)}
                placeholder="e.g. Thermodynamics ke saare formulae + 12 solved PYQs, ek hi sheet me."
              />
            </label>
            <label className="text-xs text-slate-400 sm:col-span-4">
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
            <Button variant="ghost" type="button" onClick={() => downloadTemplate('school-connect-notes-template.md', NOTES_MARKDOWN_TEMPLATE, 'text/markdown', 'Markdown template')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
              <Download className="w-3.5 h-3.5" /> Markdown template
            </Button>
            {matFileName && <span className="text-xs text-slate-400 font-mono truncate max-w-[220px]">{matFileName}</span>}
          </div>

          {/* PDF / book upload + Drive link — Library ke same storage route par. */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer">
              {matUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {matUploading ? 'Upload ho rahi hai…' : 'Choose PDF / book'}
              <input
                ref={matPdfRef}
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                aria-label="Upload PDF study material"
                onChange={(e) => void onMaterialPdf(e.target.files?.[0] || null)}
              />
            </label>
            <div className="flex items-center gap-1.5 flex-1 min-w-[240px]">
              <Link2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <input
                className={`${inputCls} flex-1`}
                value={matPdfUrl}
                onChange={(e) => setMatPdfUrl(e.target.value)}
                aria-label="PDF ya Drive link"
                placeholder="ya PDF / Drive ka link paste karo (https://…)"
              />
            </div>
            {matPdfName && <span className="text-xs text-emerald-300 font-mono truncate max-w-[200px]">{matPdfName}</span>}
          </div>

          {matError && (
            <div role="alert" className="flex items-start gap-2 text-xs text-rose-200 bg-rose-500/10 border border-rose-500/40 rounded-lg p-2.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {matError}
            </div>
          )}
          {matPublished && (
            <div role="status" className="flex items-start gap-2 text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/40 rounded-lg p-2.5">
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {matPublished}
            </div>
          )}

          {matItem && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2">
              <div className="text-xs text-slate-300"><FileText className="w-3.5 h-3.5 inline mr-1 text-cyan-300" />{matItem.sections?.length} sections detected</div>
              <ul className="text-xs text-slate-400 space-y-1 max-h-40 overflow-y-auto custom-scrollbar">
                {(matItem.sections || []).slice(0, 10).map((s, i) => (
                  <li key={i}>
                    <span className="text-slate-200 font-semibold">{s.heading}</span>
                    {s.points?.length ? <span> · {s.points.length} points</span> : null}
                    {s.body ? <span> · {Math.min(s.body.length, 999)} chars</span> : null}
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-2 pt-1">
                <Button variant="ghost" type="button" onClick={publishMaterial} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Publish to Study Hub
                </Button>
                <Button variant="ghost" type="button" onClick={() => { setMatItem(null); setMatFileName(''); if (matFileRef.current) matFileRef.current.value = ''; }} className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {!matItem && matPdfUrl && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2">
              <div className="text-xs text-slate-300">
                <FileText className="w-3.5 h-3.5 inline mr-1 text-cyan-300" />
                {matPdfName ? `PDF ready: ${matPdfName}` : 'Link ready — is material ke saath publish hoga.'}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Button variant="ghost" type="button" onClick={() => void publishPdfMaterial()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Publish to Study Hub
                </Button>
                <Button variant="ghost" type="button" onClick={() => { setMatPdfUrl(''); setMatPdfName(''); if (matPdfRef.current) matPdfRef.current.value = ''; }} className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold">
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'syllabus' && (
        <div className="space-y-3" data-testid="bulk-syllabus-upload">
          <p className="text-xs text-slate-400 leading-relaxed">
            Upload full class curriculum & micro-topics in bulk via CSV or JSON. Columns: <span className="font-mono text-slate-300">standardClass, subject, chapter, topic, difficulty, syllabusStatus (in / reduced / out), weightagePercent, expectedQuestions, isHighYield, targetExam, exams</span>. <span className="font-mono text-slate-300">exams</span> me <span className="font-mono text-slate-300">JEE Main|NEET UG</span> jaisa list de sakte hain (Add Chapter ke multi-exam tags ki tarah). Chapters are automatically grouped and synced to the Syllabus Tracker.
          </p>

          <div className="grid sm:grid-cols-3 gap-2">
            <label className="text-xs text-slate-400">
              Default Class
              <select className={`${inputCls} w-full mt-1`} value={sylClass} onChange={(e) => setSylClass(e.target.value)}>
                {availableClasses.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Default Subject
              <select className={`${inputCls} w-full mt-1`} value={sylSubject} onChange={(e) => setSylSubject(e.target.value as SubjectName)}>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-400">
              Default Exam (if empty in CSV)
              <select className={`${inputCls} w-full mt-1`} value={sylExam} onChange={(e) => setSylExam(e.target.value)}>
                {Array.from(new Set([...availableExams, 'JEE Main', 'NEET UG', 'CBSE Class 12', 'CBSE Class 10', 'CUET UG', 'Boards'])).map((ex) => (
                  <option key={ex} value={ex}>{ex}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Choose Syllabus CSV / JSON
              <input
                ref={sylFileRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="sr-only"
                aria-label="Upload syllabus sheet"
                onChange={(e) => void onSyllabusFile(e.target.files?.[0] || null)}
              />
            </label>
            <Button
              variant="ghost"
              type="button"
              onClick={() => downloadTemplate('school-connect-syllabus-template.csv', SYLLABUS_CSV_TEMPLATE, 'text/csv', 'Syllabus CSV template')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" /> Download CSV template
            </Button>
            {sylFileName && <span className="text-xs text-slate-400 font-mono truncate max-w-[220px]">{sylFileName}</span>}
          </div>

          {sylError && (
            <div role="alert" className="flex items-start gap-2 text-xs text-rose-200 bg-rose-500/10 border border-rose-500/40 rounded-lg p-2.5">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {sylError}
            </div>
          )}

          {sylPublished && (
            <div role="status" className="flex items-start gap-2 text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/40 rounded-lg p-2.5">
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {sylPublished}
            </div>
          )}

          {sylPreview && sylPreview.chapters.length > 0 && (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="font-bold text-cyan-300">
                  <Layers className="w-3.5 h-3.5 inline mr-1" />
                  {sylPreview.chapters.length} chapters · {sylPreview.totalTopics} micro-topics detected
                </span>
              </div>

              <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-1.5 border-t border-slate-800 pt-2 text-xs">
                {sylPreview.chapters.map((ch) => {
                  const reduced = ch.topics.filter((t) => t.syllabusStatus === 'reduced').length;
                  const out = ch.topics.filter((t) => t.syllabusStatus === 'out').length;
                  return (
                    <div key={ch.id} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-semibold text-white">{ch.name}</span>
                          <span className="text-slate-400 ml-2">({ch.standardClass} · {ch.subject})</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-mono text-cyan-300">{ch.topics.length} topics</span>
                          {ch.weightagePercent ? <span className="text-amber-300 ml-2">{ch.weightagePercent}% wt</span> : null}
                          {ch.expectedQuestions ? <span className="text-violet-300 ml-2">{ch.expectedQuestions} Qs</span> : null}
                        </div>
                      </div>
                      {(ch.exams?.length || reduced || out) && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(ch.exams?.length ? ch.exams : ch.targetExam ? [ch.targetExam] : []).map((ex) => (
                            <span key={ex} className="px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-200 text-xs font-semibold">
                              {ex}
                            </span>
                          ))}
                          {ch.isHighYield ? <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs font-semibold">🔥 High-yield</span> : null}
                          {reduced ? <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-semibold">⚠️ {reduced} reduced</span> : null}
                          {out ? <span className="px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-semibold">🚫 {out} out of syllabus</span> : null}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button variant="ghost" type="button" disabled={sylPublishing} onClick={publishSyllabus} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {sylPublishing ? 'Publishing…' : 'Publish Syllabus'}
                </Button>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => { setSylPreview(null); setSylFileName(''); if (sylFileRef.current) sylFileRef.current.value = ''; }}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
    </DesktopShell>
  </>);
};

export default BulkContentUpload;
