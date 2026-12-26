import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { DesktopShell, MobileShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSectionTitle, MobileField, MobileInput, MobileSelect, MobileTextArea, MobilePillStrip } from '../mobile/MobileLayout';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { BookOpen, Plus, Trash2, CheckCircle2, TriangleAlert as AlertTriangle, Layers, Save, X, Sparkles, ChevronDown, ChevronUp, Wand2, FileText, Check, ShieldAlert } from 'lucide-react';
import type { SubjectName, SyllabusChapter, SyllabusTopic } from '../../types';
import { clickableProps } from '../../lib/a11yClickable';
import { userFacingMessage } from '../../lib/userFacingError';
import { extractAndMatchSyllabus, convertToSyllabusChapters, cleanTopicLine, detectReducedStatus, type ExtractionResult } from '../../lib/syllabusAiExtractor';

const SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'];
const DIFFICULTIES: SyllabusTopic['difficulty'][] = ['Easy', 'Medium', 'Hard'];

const field =
  'w-full py-2 px-3 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-blue-500';
const label = 'block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1';

interface DraftTopic {
  id: string;
  name: string;
  difficulty: SyllabusTopic['difficulty'];
  syllabusStatus?: 'in' | 'reduced' | 'out';
}

interface Draft {
  id: string;
  name: string;
  subject: SubjectName;
  standardClass: string;
  targetExam: string;
  exams: string[];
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
  exams: targetExam ? [targetExam] : [],
  weightagePercent: 5,
  expectedQuestions: 1,
  isHighYield: false,
  topics: [{ id: `top_${Date.now().toString(36)}_1`, name: '', difficulty: 'Medium', syllabusStatus: 'in' }],
});

export const SyllabusStudio: React.FC = () => {
  const isMobileViewport = useIsMobileViewport();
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

  // Accordion state for published chapter cards
  const [expandedCards, setExpandedCards] = useState<{ [chapterId: string]: boolean }>({});

  // Quick-Add topic inline inputs on chapter cards
  const [quickTopics, setQuickTopics] = useState<{
    [chapterId: string]: { name: string; difficulty: SyllabusTopic['difficulty']; status: 'in' | 'reduced' | 'out' };
  }>({});

  // Bulk paste topics mode inside chapter form
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkPasteText, setBulkPasteText] = useState('');

  // AI Syllabus Assistant state
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiSubject, setAiSubject] = useState<SubjectName>('Physics');
  const [aiClass, setAiClass] = useState<string>('Class 12');
  const [aiTargetExam, setAiTargetExam] = useState<string>('JEE Main');
  const [aiSelectedExams, setAiSelectedExams] = useState<string[]>(['JEE Main', 'NEET UG']);
  const [aiRawText, setAiRawText] = useState('');
  const [aiExtracting, setAiExtracting] = useState(false);
  const [aiResult, setAiResult] = useState<ExtractionResult | null>(null);
  const [aiPublishing, setAiPublishing] = useState(false);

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
    const mine = currentUser?.institutionId || '';
    // A school that edited a default chapter owns a private copy of it. Showing
    // the default as well would put two "Ray Optics" rows in front of the
    // teacher and one of them would silently be the other one.
    const shadowedDefaults = new Set(
      syllabus
        .filter((ch) => {
          const row = ch as SyllabusChapter & { institutionId?: string; sourceChapterId?: string };
          return Boolean(mine) && row.institutionId === mine && row.sourceChapterId;
        })
        .map((ch) => (ch as SyllabusChapter & { sourceChapterId?: string }).sourceChapterId as string)
    );

    return syllabus.filter((ch) => {
      const row = ch as SyllabusChapter & { institutionId?: string };
      if (shadowedDefaults.has(ch.id)) return false;
      // Another school's curriculum is not this school's business.
      if (row.institutionId && row.institutionId !== mine && !platformAdmin) return false;
      if (classFilter && ch.standardClass !== classFilter) return false;
      if (subjectFilter !== 'All' && ch.subject !== subjectFilter) return false;
      if (examFilter) {
        const exams = ch.exams?.length ? ch.exams : ch.targetExam ? [ch.targetExam] : [];
        if (!exams.includes(examFilter)) return false;
      }
      return true;
    });
  }, [syllabus, classFilter, subjectFilter, examFilter, currentUser?.institutionId, platformAdmin]);

  const toggleCardExpanded = (id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openNew = () => {
    const subject = subjectFilter === 'All' ? SUBJECTS[0] : subjectFilter;
    setDraft(emptyDraft(subject, classFilter || 'Class 12', examFilter || 'Boards'));
    setShowBulkPaste(false);
    setBulkPasteText('');
    setMsg(null);
  };

  const openEdit = (ch: SyllabusChapter) => {
    setDraft({
      id: ch.id,
      name: ch.name,
      subject: ch.subject,
      standardClass: ch.standardClass,
      targetExam: ch.exams?.[0] || ch.targetExam || 'Boards',
      exams: ch.exams && ch.exams.length > 0 ? ch.exams : ch.targetExam ? [ch.targetExam] : ['Boards'],
      weightagePercent: ch.weightagePercent,
      expectedQuestions: ch.expectedQuestions ?? 1,
      isHighYield: ch.isHighYield,
      topics: ch.topics.map((t) => ({
        id: t.id,
        name: t.name,
        difficulty: t.difficulty || 'Medium',
        syllabusStatus: t.syllabusStatus || 'in',
      })),
    });
    setShowBulkPaste(false);
    setBulkPasteText('');
    setMsg(null);
  };

  const handleBulkPasteIntoDraft = () => {
    if (!draft || !bulkPasteText.trim()) return;
    const lines = bulkPasteText
      .split(/\r?\n/)
      .map((l) => cleanTopicLine(l.trim()))
      .filter((l) => l.length > 0);

    if (lines.length === 0) return;

    const newTopics: DraftTopic[] = lines.map((name, i) => ({
      id: `top_${Date.now().toString(36)}_${i + 1}`,
      name,
      difficulty: 'Medium',
      syllabusStatus: detectReducedStatus(name),
    }));

    setDraft({
      ...draft,
      topics: [...draft.topics.filter((t) => t.name.trim().length > 0), ...newTopics],
    });
    setBulkPasteText('');
    setShowBulkPaste(false);
    setMsg({ ok: true, text: `${newTopics.length} micro-topics added from pasted text.` });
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
        syllabusStatus: t.syllabusStatus || 'in',
        exams: draft.exams && draft.exams.length > 0 ? draft.exams : [draft.targetExam],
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
      exams: draft.exams && draft.exams.length > 0 ? draft.exams : [draft.targetExam],
      weightagePercent: draft.weightagePercent,
      expectedQuestions: draft.expectedQuestions,
      isHighYield: draft.isHighYield,
      formulaSheetAvailable: true,
      status: 'Not Started',
      topics,
    };
    const existing = syllabus.some((c) => c.id === draft.id);
    let result: Awaited<ReturnType<typeof addSyllabusChapter>>;
    try {
      result = existing
        ? await updateSyllabusChapter(draft.id, chapter)
        : await addSyllabusChapter(chapter);
    } catch {
      setMsg({ ok: false, text: 'Syllabus save did not reach the store. Retry.' });
      return;
    } finally {
      setBusy(false);
    }

    if (!result.ok) {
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
    let result: Awaited<ReturnType<typeof deleteSyllabusChapter>>;
    try {
      result = await deleteSyllabusChapter(target.id);
    } catch {
      setMsg({ ok: false, text: 'Delete did not reach the store. Retry.' });
      return;
    } finally {
      setBusy(false);
    }
    setMsg({ ok: result.ok, text: result.message });
  };

  // Quick Add Topic directly from Chapter Card
  const handleInlineQuickAddTopic = async (chapter: SyllabusChapter) => {
    const inputState = quickTopics[chapter.id] || { name: '', difficulty: 'Medium', status: 'in' };
    const topicName = inputState.name.trim();
    if (!topicName) return;

    const newTopic: SyllabusTopic = {
      id: `top_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: topicName,
      completed: false,
      difficulty: inputState.difficulty || 'Medium',
      weightageLevel: 'Medium',
      syllabusStatus: inputState.status || 'in',
      exams: chapter.exams || (chapter.targetExam ? [chapter.targetExam] : []),
    };

    const updatedTopics = [...chapter.topics, newTopic];
    let res: Awaited<ReturnType<typeof updateSyllabusChapter>>;
    try {
      res = await updateSyllabusChapter(chapter.id, { topics: updatedTopics });
    } catch (err) {
      // A throw here left the "Add topic" button doing nothing at all.
      setMsg({ ok: false, text: userFacingMessage(String((err as Error)?.message || err), 'Topic save nahi hua — dobara try karein.') });
      return;
    }
    if (res.ok) {
      setQuickTopics((prev) => ({
        ...prev,
        [chapter.id]: { name: '', difficulty: 'Medium', status: 'in' },
      }));
      setMsg({ ok: true, text: `Topic "${topicName}" added to ${chapter.name}.` });
    } else {
      setMsg({ ok: false, text: res.message });
    }
  };

  // Quick Delete Topic from Chapter Card
  const handleInlineDeleteTopic = async (chapter: SyllabusChapter, topicId: string, topicName: string) => {
    const updatedTopics = chapter.topics.filter((t) => t.id !== topicId);
    let res: Awaited<ReturnType<typeof updateSyllabusChapter>>;
    try {
      res = await updateSyllabusChapter(chapter.id, { topics: updatedTopics });
    } catch (err) {
      // Delete tap karke kuch nahi hota tha — ab saaf batata hai ki delete hua
      // ya nahi (list purani hi rehti hai isliye "nahi hua" hi sach hai).
      setMsg({ ok: false, text: userFacingMessage(String((err as Error)?.message || err), `"${topicName}" delete nahi hua — dobara try karein.`) });
      return;
    }
    if (res.ok) {
      setMsg({ ok: true, text: `Topic "${topicName}" removed.` });
    } else {
      setMsg({ ok: false, text: res.message });
    }
  };

  // Quick Toggle Topic Status (In <-> Reduced)
  const handleInlineToggleStatus = async (chapter: SyllabusChapter, topicId: string) => {
    const updatedTopics = chapter.topics.map((t) => {
      if (t.id === topicId) {
        const nextStatus: 'in' | 'reduced' | 'out' =
          t.syllabusStatus === 'reduced' ? 'in' : t.syllabusStatus === 'in' ? 'reduced' : 'in';
        return { ...t, syllabusStatus: nextStatus };
      }
      return t;
    });
    let res: Awaited<ReturnType<typeof updateSyllabusChapter>>;
    try {
      res = await updateSyllabusChapter(chapter.id, { topics: updatedTopics });
    } catch (err) {
      setMsg({ ok: false, text: userFacingMessage(String((err as Error)?.message || err), 'Status update nahi hua — dobara try karein.') });
      return;
    }
    if (res.ok) {
      setMsg({ ok: true, text: 'Topic syllabus status updated.' });
    } else {
      // Pehle `!ok` par bhi kuch nahi batata tha, aur UI purana status dikhata reh
      // jata tha — operator ko lagega toggle kaam kar gaya.
      setMsg({ ok: false, text: res.message });
    }
  };

  // AI Extraction Runner
  const handleRunAiExtraction = () => {
    if (!aiRawText.trim()) return;
    setAiExtracting(true);
    try {
      const result = extractAndMatchSyllabus({
        rawText: aiRawText,
        subject: aiSubject,
        standardClass: aiClass,
        targetExam: aiTargetExam,
        selectedExams: aiSelectedExams,
        existingChapters: syllabus,
      });
      setAiResult(result);
    } catch {
      setMsg({ ok: false, text: 'Extraction failed. Please check syllabus text formatting.' });
    } finally {
      setAiExtracting(false);
    }
  };

  // Publish AI Result to Live Database
  const handlePublishAiResult = async () => {
    if (!aiResult || aiPublishing) return;
    setAiPublishing(true);
    const chaptersToSave = convertToSyllabusChapters(aiResult.chapters);

    let successCount = 0;
    for (const ch of chaptersToSave) {
      const existing = syllabus.some((c) => c.id === ch.id);
      const res = existing ? await updateSyllabusChapter(ch.id, ch) : await addSyllabusChapter(ch);
      if (res.ok) successCount++;
    }

    setAiPublishing(false);
    setIsAiModalOpen(false);
    setAiResult(null);
    setAiRawText('');
    setMsg({
      ok: true,
      text: `Successfully published ${successCount} chapters & ${aiResult.metrics.totalTopics} micro-topics to Curriculum!`,
    });
  };

  const canAuthor =
    currentUser.role === 'teacher' || currentUser.role === 'institution_admin' || platformAdmin;
  const addChapterAllowed = canAuthor;

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          {msg && <MobileCard tone="admin"><p className={`sc-text-11 ${msg.ok ? 'text-emerald-500' : 'text-rose-500'}`}>{msg.text}</p></MobileCard>}
          <MobileCard tone="admin" className="space-y-2">
            <h2 className="text-sm font-bold">Syllabus Studio ({visible.length} chapters)</h2>
            <div className="grid grid-cols-2 gap-2">
              <MobileField tone="admin" label="Class">
                <MobileSelect tone="admin" value={classFilter} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setClassFilter(e.target.value)}>
                  <option value="">All classes</option>
                  {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                </MobileSelect>
              </MobileField>
              <MobileField tone="admin" label="Exam">
                <MobileSelect tone="admin" value={examFilter} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setExamFilter(e.target.value)}>
                  <option value="">All exams</option>
                  {examOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                </MobileSelect>
              </MobileField>
            </div>
            <MobilePillStrip tone="admin" items={[{ id: 'All', label: 'All subjects' }, ...SUBJECTS.map((sub) => ({ id: sub, label: sub }))].map((item) => ({ ...item, active: subjectFilter === item.id }))} onSelect={(id) => setSubjectFilter(id as SubjectName | 'All')} />
            <div className="flex flex-wrap gap-2">
              {addChapterAllowed && <MobileButton tone="admin" variant="solid" onClick={openNew}>New chapter</MobileButton>}
              <MobileButton tone="admin" variant={isAiModalOpen ? 'solid' : 'ghost'} onClick={() => setIsAiModalOpen(!isAiModalOpen)}>AI assistant</MobileButton>
            </div>
          </MobileCard>
          {isAiModalOpen && (
            <MobileCard tone="admin" className="space-y-2">
              <MobileField tone="admin" label="Subject">
                <MobileSelect tone="admin" value={aiSubject} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setAiSubject(e.target.value as SubjectName)}>
                  {SUBJECTS.map((sub) => <option key={sub} value={sub}>{sub}</option>)}
                </MobileSelect>
              </MobileField>
              <div className="grid grid-cols-2 gap-2">
                <MobileField tone="admin" label="Class"><MobileInput tone="admin" value={aiClass} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAiClass(e.target.value)} /></MobileField>
                <MobileField tone="admin" label="Target exam"><MobileInput tone="admin" value={aiTargetExam} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAiTargetExam(e.target.value)} /></MobileField>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {examOptions.map((x) => (
                  <MobileButton key={x} tone="admin" variant={aiSelectedExams.includes(x) ? 'solid' : 'ghost'} onClick={() => setAiSelectedExams(aiSelectedExams.includes(x) ? aiSelectedExams.filter((e) => e !== x) : [...aiSelectedExams, x])}>{x}</MobileButton>
                ))}
              </div>
              <MobileField tone="admin" label="Paste syllabus text"><MobileTextArea tone="admin" rows={4} value={aiRawText} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setAiRawText(e.target.value)} placeholder="Chapter names with topics..." /></MobileField>
              <MobileButton tone="admin" variant="ghost" onClick={handleRunAiExtraction} disabled={aiExtracting || !aiRawText.trim()}>{aiExtracting ? 'Extracting...' : 'Extract chapters'}</MobileButton>
              {aiResult && (
                <>
                  <p className="sc-text-11 opacity-80">{aiResult.chapters.length} chapters · {aiResult.metrics.totalTopics} micro-topics detected.</p>
                  <MobileButton tone="admin" variant="solid" onClick={() => void handlePublishAiResult()} disabled={aiPublishing}>{aiPublishing ? 'Publishing...' : 'Publish to syllabus'}</MobileButton>
                </>
              )}
            </MobileCard>
          )}
          {draft && (
            <MobileCard tone="admin" className="space-y-2">
              <MobileField tone="admin" label="Chapter name"><MobileInput tone="admin" value={draft.name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Ray Optics" /></MobileField>
              <div className="grid grid-cols-2 gap-2">
                <MobileField tone="admin" label="Subject">
                  <MobileSelect tone="admin" value={draft.subject} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setDraft({ ...draft, subject: e.target.value as SubjectName })}>
                    {SUBJECTS.map((sub) => <option key={sub} value={sub}>{sub}</option>)}
                  </MobileSelect>
                </MobileField>
                <MobileField tone="admin" label="Class"><MobileInput tone="admin" value={draft.standardClass} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, standardClass: e.target.value })} /></MobileField>
                <MobileField tone="admin" label="Target exam"><MobileInput tone="admin" value={draft.targetExam} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, targetExam: e.target.value })} /></MobileField>
                <MobileField tone="admin" label="Weightage %"><MobileInput tone="admin" value={String(draft.weightagePercent)} inputMode="numeric" onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, weightagePercent: Number(e.target.value) || 0 })} /></MobileField>
              </div>
              <MobileButton tone="admin" variant={draft.isHighYield ? 'solid' : 'ghost'} onClick={() => setDraft({ ...draft, isHighYield: !draft.isHighYield })}>High yield{draft.isHighYield ? ' ✓' : ''}</MobileButton>
              <div className="flex items-center justify-between">
                <p className="sc-text-11 font-bold">Topics ({draft.topics.length})</p>
                <MobileButton tone="admin" variant="ghost" onClick={() => setShowBulkPaste(!showBulkPaste)}>{showBulkPaste ? 'Close paste' : 'Bulk paste'}</MobileButton>
              </div>
              {showBulkPaste && (
                <>
                  <MobileTextArea tone="admin" rows={3} value={bulkPasteText} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setBulkPasteText(e.target.value)} placeholder="One micro-topic per line" />
                  <MobileButton tone="admin" variant="ghost" onClick={handleBulkPasteIntoDraft} disabled={!bulkPasteText.trim()}>Add pasted topics</MobileButton>
                </>
              )}
              {draft.topics.map((t, i) => (
                <div key={t.id} className="flex items-center gap-1.5">
                  <MobileInput tone="admin" value={t.name} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { const topics = [...draft.topics]; topics[i] = { ...t, name: e.target.value }; setDraft({ ...draft, topics }); }} />
                  <MobileSelect tone="admin" value={t.difficulty} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { const topics = [...draft.topics]; topics[i] = { ...t, difficulty: e.target.value as DraftTopic['difficulty'] }; setDraft({ ...draft, topics }); }}>
                    {['Easy', 'Medium', 'Hard'].map((d) => <option key={d} value={d}>{d}</option>)}
                  </MobileSelect>
                  <MobileButton tone="admin" variant="ghost" onClick={() => setDraft({ ...draft, topics: draft.topics.filter((x) => x.id !== t.id) })}>X</MobileButton>
                </div>
              ))}
              <MobileButton tone="admin" variant="ghost" onClick={() => setDraft({ ...draft, topics: [...draft.topics, { id: `top_${Date.now().toString(36)}`, name: '', difficulty: 'Medium', syllabusStatus: 'in' }] })}>Add topic</MobileButton>
              <div className="flex gap-2">
                <MobileButton tone="admin" variant="solid" onClick={() => void save()} disabled={busy || !draft.name.trim()}>{busy ? 'Saving...' : 'Save chapter'}</MobileButton>
                <MobileButton tone="admin" variant="ghost" onClick={() => setDraft(null)}>Cancel</MobileButton>
              </div>
            </MobileCard>
          )}
          {pendingDelete && (
            <MobileCard tone="admin">
              <p className="sc-text-11 text-rose-400">Delete <strong>{pendingDelete.name}</strong> and its {pendingDelete.topics.length} topics?</p>
              <div className="mt-2 flex gap-2">
                <MobileButton tone="admin" variant="solid" onClick={() => void confirmDelete()} disabled={busy}>Yes, delete</MobileButton>
                <MobileButton tone="admin" variant="ghost" onClick={() => setPendingDelete(null)}>Cancel</MobileButton>
              </div>
            </MobileCard>
          )}
          <MobileCard tone="admin" className="space-y-2">
          {visible.map((ch) => {
            const quickInput = quickTopics[ch.id] || { name: '', difficulty: 'Medium', status: 'in' };
            return (
              <MobileRowCard
                key={ch.id}
                tone="admin"
                title={ch.name}
                sub={<span className="opacity-70">{ch.subject} · {ch.standardClass} · {(ch.exams?.length ? ch.exams : ch.targetExam ? [ch.targetExam] : []).join(', ') || 'Any exam'} · {ch.topics.length} topics{ch.isHighYield ? ' · HIGH YIELD' : ''}</span>}
                right={<MobileBadge tone="admin">{ch.weightagePercent}%</MobileBadge>}
              >
                <div className="flex flex-wrap gap-2">
                  <MobileButton tone="admin" variant="ghost" onClick={() => openEdit(ch)}>Edit</MobileButton>
                  <MobileButton tone="admin" variant="ghost" onClick={() => toggleCardExpanded(ch.id)}>{expandedCards[ch.id] ? 'Hide topics' : 'Topics'}</MobileButton>
                  {canAuthor && <MobileButton tone="admin" variant="ghost" onClick={() => setPendingDelete(ch)}>Delete</MobileButton>}
                </div>
                {expandedCards[ch.id] && (
                  <div className="mt-2 space-y-1.5">
                    {ch.topics.map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-2">
                        <p className="sc-text-11 opacity-80">{t.name} <span className="opacity-60">({t.difficulty || 'Medium'}{t.syllabusStatus && t.syllabusStatus !== 'in' ? ` · ${t.syllabusStatus}` : ''})</span></p>
                        <div className="flex gap-1.5">
                          <MobileButton tone="admin" variant="ghost" onClick={() => void handleInlineToggleStatus(ch, t.id)}>Status</MobileButton>
                          <MobileButton tone="admin" variant="ghost" onClick={() => void handleInlineDeleteTopic(ch, t.id, t.name)}>X</MobileButton>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center gap-1.5">
                      <MobileInput tone="admin" value={quickInput.name} placeholder="New micro-topic" onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuickTopics({ ...quickTopics, [ch.id]: { ...quickInput, name: e.target.value } })} />
                      <MobileButton tone="admin" variant="solid" onClick={() => void handleInlineQuickAddTopic(ch)} disabled={!quickInput.name.trim()}>Add</MobileButton>
                    </div>
                  </div>
                )}
              </MobileRowCard>
            );
          })}
          {visible.length === 0 && <MobileCard tone="admin"><p className="sc-text-11 opacity-70">No chapters match these filters yet.</p></MobileCard>}
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5 max-w-4xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-wide flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" /> Syllabus Studio (Class &amp; Exam wise)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Kisi bhi class aur exam ka chapter + micro-topics yahan se publish karein. Publish karte hi
            us class/exam ke sabhi students ko dikhta hai.
          </p>
        </div>

        {addChapterAllowed && (
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                setIsAiModalOpen(true);
                setAiResult(null);
              }}
              className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Wand2 className="w-3.5 h-3.5 text-indigo-400" />
              <span>✨ AI Syllabus Assistant</span>
            </Button>
          </div>
        )}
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
          <p className="text-xs text-slate-500">
            {visible.length} chapter{visible.length === 1 ? '' : 's'} in this view · {syllabus.length} total published
          </p>
          <Button variant="primary" type="button" disabled={busy} onClick={openNew}>
            <Plus className="w-4 h-4" /> Add Chapter
          </Button>
        </div>
      )}

      {/* Add / Edit Chapter Form */}
      {draft && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-700 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              {syllabus.some((c) => c.id === draft.id) ? 'Edit Chapter & Micro-Topics' : 'New Chapter & Micro-Topics Studio'}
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
              placeholder="e.g. Thermodynamics & Heat Transfer"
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
              <label className={label} htmlFor="studio-exam-pick">Target Exam</label>
              <select
                id="studio-exam-pick"
                className={field}
                value={draft.targetExam}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft({
                    ...draft,
                    targetExam: val,
                    exams: Array.from(new Set([...draft.exams, val])),
                  });
                }}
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

          {/* Multi-Exam Tagging Selector */}
          <div className="space-y-1.5 pt-1">
            <span className={label}>Applicable Target Exams (Cross-Exam Mapping)</span>
            <div className="flex flex-wrap gap-1.5">
              {examOptions.map((ex) => {
                const isSelected = draft.exams.includes(ex);
                return (
                  <Button
                    key={ex}
                    variant="ghost"
                    size="sm"
                    type="button"
                    stateful
                    onClick={() => {
                      const next = isSelected
                        ? draft.exams.filter((x) => x !== ex)
                        : [...draft.exams, ex];
                      setDraft({ ...draft, exams: next });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition border flex items-center gap-1 ${
                      isSelected
                        ? 'bg-indigo-600/30 border-indigo-500/60 text-indigo-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                    <span>{ex}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Micro-topics Section */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className={label}>Micro-topics * ({draft.topics.length})</span>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => setShowBulkPaste(!showBulkPaste)}
                  className="text-xs text-indigo-300 hover:text-indigo-200"
                >
                  <FileText className="w-3.5 h-3.5 inline mr-1" />
                  {showBulkPaste ? 'Hide Bulk Paste' : '📋 Bulk Paste Topics'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      topics: [
                        ...draft.topics,
                        { id: `top_${Date.now().toString(36)}_${draft.topics.length + 1}`, name: '', difficulty: 'Medium', syllabusStatus: 'in' },
                      ],
                    })
                  }
                >
                  <Plus className="w-3.5 h-3.5" /> Add Topic
                </Button>
              </div>
            </div>

            {/* Bulk Paste Box */}
            {showBulkPaste && (
              <div className="p-3 rounded-lg bg-slate-950 border border-indigo-500/30 space-y-2">
                <p className="text-xs text-slate-400">
                  Book ya PDF index se topics copy karke yahan paste karein (har line me ek topic):
                </p>
                <textarea
                  value={bulkPasteText}
                  onChange={(e) => setBulkPasteText(e.target.value)}
                  rows={4}
                  placeholder={`1. Introduction to Thermodynamics\n2. First Law of Thermodynamics\n3. Specific Heat Capacity\n4. Carnot Engine (Reduced in NEET)`}
                  className="w-full p-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" type="button" onClick={() => setShowBulkPaste(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" type="button" onClick={handleBulkPasteIntoDraft}>
                    <Check className="w-3.5 h-3.5" /> Convert to Topics
                  </Button>
                </div>
              </div>
            )}

            {/* Micro-topics List */}
            {draft.topics.map((topic, idx) => (
              <div key={topic.id} className="flex gap-2 items-center flex-wrap sm:flex-nowrap">
                <input
                  className={field}
                  value={topic.name}
                  maxLength={160}
                  aria-label={`Topic ${idx + 1}`}
                  placeholder={`e.g. ${idx === 0 ? 'First Law of Thermodynamics' : 'Heat Engines & Efficiency'}`}
                  onChange={(e) => {
                    const topics = [...draft.topics];
                    topics[idx] = { ...topic, name: e.target.value };
                    setDraft({ ...draft, topics });
                  }}
                />
                <select
                  className="py-2 px-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs shrink-0"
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
                <select
                  className={`py-2 px-2 rounded-lg border text-xs shrink-0 ${
                    topic.syllabusStatus === 'reduced'
                      ? 'bg-amber-950/60 border-amber-600/50 text-amber-300'
                      : topic.syllabusStatus === 'out'
                      ? 'bg-rose-950/60 border-rose-600/50 text-rose-300'
                      : 'bg-slate-950 border-slate-700 text-slate-300'
                  }`}
                  value={topic.syllabusStatus || 'in'}
                  aria-label={`Topic ${idx + 1} status`}
                  onChange={(e) => {
                    const topics = [...draft.topics];
                    topics[idx] = { ...topic, syllabusStatus: e.target.value as 'in' | 'reduced' | 'out' };
                    setDraft({ ...draft, topics });
                  }}
                >
                  <option value="in">Included</option>
                  <option value="reduced">⚠️ Reduced</option>
                  <option value="out">🚫 Out of Syllabus</option>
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

          <label className="flex items-center gap-2 text-xs text-slate-300 pt-2">
            <input
              type="checkbox"
              checked={draft.isHighYield}
              onChange={(e) => setDraft({ ...draft, isHighYield: e.target.checked })}
            />
            <span>🔥 High-yield chapter (exam weightage is significantly higher)</span>
          </label>

          <div className="flex gap-2 pt-2 border-t border-slate-800">
            <Button variant="success" type="button" disabled={busy} onClick={save}>
              <Save className="w-4 h-4" /> {busy ? 'Publishing…' : 'Publish Chapter'}
            </Button>
            <Button variant="ghost" type="button" onClick={() => setDraft(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* AI Syllabus Assistant Modal */}
      {isAiModalOpen && (
        <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-indigo-500/40 space-y-4 shadow-2xl">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-indigo-400" />
                <span>AI Syllabus &amp; Micro-Topics Extractor</span>
              </h3>
              <p className="text-xs text-slate-400">
                Official syllabus PDF text, book outline ya prompt paste karein. AI cross-exam duplicate topics ko match karke stable IDs reuse karega.
              </p>
            </div>
            <Button variant="ghost" size="sm" type="button" aria-label="Close AI syllabus extractor" onClick={() => setIsAiModalOpen(false)}>
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={label}>Subject</label>
              <select
                className={field}
                value={aiSubject}
                onChange={(e) => setAiSubject(e.target.value as SubjectName)}
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label}>Class Level</label>
              <select
                className={field}
                value={aiClass}
                onChange={(e) => setAiClass(e.target.value)}
              >
                {classOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label}>Primary Target Exam</label>
              <select
                className={field}
                value={aiTargetExam}
                onChange={(e) => setAiTargetExam(e.target.value)}
              >
                {examOptions.map((ex) => (
                  <option key={ex} value={ex}>{ex}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className={label}>Paste Official Syllabus / Textbook Index / Text Outline</label>
            <textarea
              value={aiRawText}
              onChange={(e) => setAiRawText(e.target.value)}
              rows={6}
              placeholder={`Example:\nChapter 1: Electrostatics\n• Electric Charges & Coulomb's Law\n• Electric Field & Dipole\n• Gauss's Theorem and Applications\n• Electric Potential and Capacitors\n• Van de Graaff Generator (Deleted in CBSE)`}
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
            />
          </div>

          <div className="flex justify-between items-center flex-wrap gap-2 pt-1">
            <span className="text-xs text-slate-500">
              Cross-exam matcher compares against {syllabus.filter((c) => c.subject === aiSubject).length} existing {aiSubject} chapters.
            </span>
            <Button
              variant="primary"
              type="button"
              disabled={aiExtracting || !aiRawText.trim()}
              onClick={handleRunAiExtraction}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{aiExtracting ? 'Analyzing & Matching…' : 'Extract & Cross-Match Syllabus'}</span>
            </Button>
          </div>

          {/* AI Result Diff & Review */}
          {aiResult && (
            <div className="p-4 rounded-xl bg-slate-900/90 border border-indigo-500/30 space-y-4 pt-4 mt-3">
              {/* Metrics Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-base font-black text-white">{aiResult.metrics.totalChapters}</div>
                  <div className="text-xs text-slate-400">Chapters</div>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-emerald-500/30">
                  <div className="text-base font-black text-emerald-400">{aiResult.metrics.matchedTopics}</div>
                  <div className="text-xs text-emerald-300">Reused Topics (0% Duplication)</div>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-blue-500/30">
                  <div className="text-base font-black text-blue-400">{aiResult.metrics.newTopics}</div>
                  <div className="text-xs text-blue-300">New Micro-Topics</div>
                </div>
                <div className="p-2 rounded-lg bg-slate-950 border border-amber-500/30">
                  <div className="text-base font-black text-amber-400">{aiResult.metrics.reducedTopics}</div>
                  <div className="text-xs text-amber-300">Reduced / Out of Syllabus</div>
                </div>
              </div>

              {/* Official Reduction Warnings */}
              {aiResult.verifiedOfficialUpdates.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-amber-300">
                    <ShieldAlert className="w-4 h-4" />
                    <span>Official Syllabus Reductions Detected:</span>
                  </div>
                  {aiResult.verifiedOfficialUpdates.map((u, i) => (
                    <p key={i} className="text-xs">• {u}</p>
                  ))}
                </div>
              )}

              {/* Extracted Chapters Preview */}
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {aiResult.chapters.map((ch, idx) => (
                  <div key={ch.id} className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{idx + 1}. {ch.name}</span>
                      <span className="text-xs text-slate-400">{ch.topics.length} topics</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {ch.topics.map((tp) => (
                        <span
                          key={tp.id}
                          className={`text-xs px-2 py-0.5 rounded border ${
                            tp.syllabusStatus === 'reduced'
                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                              : tp.isMatched
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                              : 'bg-slate-900 border-slate-800 text-slate-300'
                          }`}
                        >
                          {tp.isMatched ? '✓ Reused: ' : ''}{tp.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Publish Action */}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <Button variant="secondary" size="sm" type="button" onClick={() => setAiResult(null)}>
                  Discard Preview
                </Button>
                <Button
                  variant="success"
                  type="button"
                  disabled={aiPublishing}
                  onClick={handlePublishAiResult}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2"
                >
                  <Save className="w-4 h-4" />
                  <span>{aiPublishing ? 'Publishing to Database…' : '1-Click Publish to Curriculum'}</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Published Chapters Accordion List */}
      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 text-center">
            <Layers className="w-7 h-7 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-400">
              Is class/exam ke liye abhi koi chapter publish nahi hua.
              {addChapterAllowed ? ' "Add Chapter" ya "AI Syllabus Assistant" se pehla chapter banayein.' : ''}
            </p>
          </div>
        ) : (
          visible.map((ch) => {
            const exams = ch.exams?.length ? ch.exams : ch.targetExam ? [ch.targetExam] : [];
            const isExpanded = expandedCards[ch.id] ?? false;
            const quickInput = quickTopics[ch.id] || { name: '', difficulty: 'Medium', status: 'in' };

            return (
              <div key={ch.id} className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shadow-sm">
                {/* Chapter Card Header */}
                <div className="p-3.5 flex items-start justify-between gap-3 flex-wrap">
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    {...clickableProps(
                      () => toggleCardExpanded(ch.id),
                      `${isExpanded ? 'Collapse' : 'Expand'} ${ch.name}`,
                    )}
                    aria-expanded={isExpanded}
                  >
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-white break-words">{ch.name}</p>
                      {ch.isHighYield && (
                        <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          🔥 High-yield
                        </span>
                      )}
                      {(ch as SyllabusChapter & { institutionId?: string }).institutionId ? (
                        <span
                          className="px-1.5 py-0.5 rounded text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          title="Aapke school ka apna copy — default syllabus par koi asar nahi"
                        >
                          School copy
                        </span>
                      ) : null}
                    </div>

                    <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">{ch.subject}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">{ch.standardClass}</span>
                      {exams.map((ex) => (
                        <span key={ex} className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{ex}</span>
                      ))}
                      <span className="text-slate-400 font-mono">{ch.topics.length} topics</span>
                      {ch.weightagePercent ? (
                        <span className="text-amber-300 font-mono">{ch.weightagePercent}% wt</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      onClick={() => toggleCardExpanded(ch.id)}
                      className="text-xs text-slate-300 hover:text-white"
                      title={isExpanded ? 'Hide topics' : 'View & quick-add topics'}
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      <span className="hidden sm:inline">{isExpanded ? 'Hide Topics' : 'Topics'}</span>
                    </Button>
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
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    </Button>
                  </div>
                </div>

                {/* Expanded Micro-Topics Accordion Body */}
                {isExpanded && (
                  <div className="p-3.5 bg-slate-950/70 border-t border-slate-800/80 space-y-3">
                    {/* Micro-topics List */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                        <span>Micro-Topics Checklist ({ch.topics.length})</span>
                        <span className="text-xs font-normal text-slate-500">
                          Click topic badge to toggle Reduced status
                        </span>
                      </div>

                      {ch.topics.length === 0 ? (
                        <p className="text-xs text-slate-500 italic py-1">No topics yet in this chapter.</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {ch.topics.map((tp, idx) => (
                            <div
                              key={tp.id}
                              className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0 flex items-center gap-1.5">
                                <span className="text-xs text-slate-500 font-mono">{idx + 1}.</span>
                                <span className="text-slate-200 truncate">{tp.name}</span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  type="button"
                                  stateful
                                  onClick={() => handleInlineToggleStatus(ch, tp.id)}
                                  title="Click to toggle status"
                                  className={`text-xs font-bold px-1.5 py-0.5 rounded border transition min-h-0 h-auto ${
                                    tp.syllabusStatus === 'reduced'
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                      : tp.syllabusStatus === 'out'
                                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                      : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                  }`}
                                >
                                  {tp.syllabusStatus === 'reduced' ? '⚠️ Reduced' : tp.syllabusStatus === 'out' ? '🚫 Out' : '✓ In'}
                                </Button>

                                <span
                                  className={`text-xs font-mono px-1 py-0.5 rounded ${
                                    tp.difficulty === 'Hard'
                                      ? 'bg-rose-950/60 text-rose-300'
                                      : tp.difficulty === 'Easy'
                                      ? 'bg-emerald-950/60 text-emerald-300'
                                      : 'bg-slate-800 text-slate-300'
                                  }`}
                                >
                                  {tp.difficulty || 'Med'}
                                </span>

                                {canAuthor && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    type="button"
                                    onClick={() => handleInlineDeleteTopic(ch, tp.id, tp.name)}
                                    aria-label={`Remove topic ${tp.name}`}
                                    className="p-1 text-slate-500 hover:text-rose-400 min-h-0 h-auto"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Inline Quick-Add Topic Bar */}
                    {canAuthor && (
                      <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800/80 space-y-2">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                          + Quick Add Micro-Topic to {ch.name}
                        </span>
                        <div className="flex gap-1.5 items-center flex-wrap sm:flex-nowrap">
                          <input
                            type="text"
                            placeholder="Type new micro-topic name (e.g. Carnot Engine)..."
                            value={quickInput.name}
                            onChange={(e) =>
                              setQuickTopics((prev) => ({
                                ...prev,
                                [ch.id]: { ...quickInput, name: e.target.value },
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleInlineQuickAddTopic(ch);
                              }
                            }}
                            className="flex-1 min-w-[180px] py-1.5 px-2.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                          />
                          <select
                            value={quickInput.difficulty}
                            onChange={(e) =>
                              setQuickTopics((prev) => ({
                                ...prev,
                                [ch.id]: {
                                  ...quickInput,
                                  difficulty: e.target.value as SyllabusTopic['difficulty'],
                                },
                              }))
                            }
                            className="py-1.5 px-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white shrink-0"
                          >
                            <option value="Easy">Easy</option>
                            <option value="Medium">Medium</option>
                            <option value="Hard">Hard</option>
                          </select>
                          <select
                            value={quickInput.status}
                            onChange={(e) =>
                              setQuickTopics((prev) => ({
                                ...prev,
                                [ch.id]: {
                                  ...quickInput,
                                  status: e.target.value as 'in' | 'reduced' | 'out',
                                },
                              }))
                            }
                            className="py-1.5 px-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white shrink-0"
                          >
                            <option value="in">Included</option>
                            <option value="reduced">Reduced</option>
                            <option value="out">Out</option>
                          </select>
                          <Button
                            variant="primary"
                            size="sm"
                            type="button"
                            onClick={() => handleInlineQuickAddTopic(ch)}
                            disabled={!quickInput.name.trim()}
                            className="shrink-0 text-xs px-3 py-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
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
        <p className="text-xs text-slate-500">
          Syllabus publish sirf teacher, institution admin ya platform admin kar sakta hai. Aap yahan
          curriculum padh sakte hain; apni progress Syllabus Tracker me tick hoti hai.
        </p>
      )}
    </div>
      </DesktopShell>
    </>
  );
};
