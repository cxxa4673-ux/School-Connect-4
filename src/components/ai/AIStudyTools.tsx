import React, { useEffect, useMemo, useState } from 'react';
import {
  AlignLeft,
  BookOpen,
  Calculator,
  Check,
  Copy,
  Download,
  FileQuestion,
  FileText,
  History,
  Layers,
  Lightbulb,
  ListChecks,
  Loader2,
  Plus,
  RotateCcw,
  Sigma,
  Smile,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import {
  STUDY_LANGUAGES,
  STUDY_TOOLS,
  studyToolMeta,
  type StudyLanguageId,
  type StudyToolId,
} from '../../lib/studyTools';
import {
  addCustomLevel,
  addCustomSubject,
  deriveLevels,
  deriveSubjects,
  loadCustomOptions,
} from '../../lib/studyToolOptions';
import { freeaiTts } from '../../services/freeaiService';
import { runStudyTool, type StudyFlashcard, type StudyQuizQuestion, type StudyResult } from '../../services/freeaiStudyService';
import { renderRichText } from '../../utils/mathRenderer';
import type { SubjectName } from '../../types';

/**
 * AI Study Tools — the main AI surface of the AI Tools page.
 *
 * Subject and Level are NEVER hardcoded: the dropdowns are built from the
 * signed-in user's own profile (subjects picked at onboarding, class, target
 * exam) plus the subjects/classes their syllabus chapters are tagged with, and
 * the student can add their own ("+ Add subject" / "+ Add level"), which is
 * remembered per account.
 *
 * The API call goes to our own server (`POST /api/freeai/study`), which holds
 * the free.ai key — it is never exposed to the browser.
 */

const ICONS: Record<StudyToolId, React.ComponentType<{ className?: string }>> = {
  explain: BookOpen,
  notes: FileText,
  summary: AlignLeft,
  flashcards: Layers,
  quiz: ListChecks,
  solve: Sigma,
  'exam-questions': FileQuestion,
  'formula-sheet': Calculator,
  mnemonics: Lightbulb,
  eli5: Smile,
};

const cardCls = 'bg-slate-800/70 border border-slate-700/60 rounded-2xl backdrop-blur';
const inputCls =
  'w-full bg-slate-900/60 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent';
const labelCls = 'block text-slate-400 mb-1.5 text-xs font-semibold uppercase tracking-wide';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-5 py-2.5 text-sm font-semibold shadow-lg shadow-blue-600/25 active:scale-95 disabled:opacity-50 disabled:active:scale-100 transition';
const btnGhost =
  'inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-900/60 hover:bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 transition disabled:opacity-50';

const KNOWN_SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
const toFlashcardSubject = (value: string): SubjectName | 'General' =>
  (KNOWN_SUBJECTS as string[]).includes(value) ? (value as SubjectName) : 'General';

const ADD_NEW = '__add_new__';

// ---------------------------------------------------------------------------
// Rich-text rendering: markdown-lite blocks + LaTeX (KaTeX), no raw HTML.
// ---------------------------------------------------------------------------
function StudyMarkdown({ text }: { text: string }) {
  const nodes = useMemo(() => {
    const lines = String(text || '').split('\n');
    const out: React.ReactNode[] = [];
    let i = 0;
    let key = 0;

    const isHeading = (l: string) => /^#{1,4}\s/.test(l);
    const isBullet = (l: string) => /^([-*]|\d+\.)\s+/.test(l);

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (trimmed.startsWith('```')) {
        const code: string[] = [];
        i += 1;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          code.push(lines[i]);
          i += 1;
        }
        i += 1;
        out.push(
          <pre
            key={`code-${key++}`}
            className="my-2 overflow-x-auto rounded-lg bg-slate-950/70 border border-slate-700 p-3 font-mono text-[12px] text-emerald-300"
          >
            {code.join('\n')}
          </pre>
        );
        continue;
      }

      if (isHeading(trimmed)) {
        const level = (trimmed.match(/^#+/) || ['#'])[0].length;
        const content = trimmed.replace(/^#+\s*/, '');
        const size =
          level <= 1 ? 'text-lg font-extrabold' : level === 2 ? 'text-base font-bold' : 'text-sm font-bold';
        out.push(
          <div key={`h-${key++}`} className={`${size} text-slate-100 mt-4 first:mt-0`}>
            {renderRichText(content)}
          </div>
        );
        i += 1;
        continue;
      }

      if (isBullet(trimmed)) {
        const ordered = /^\d+\./.test(trimmed);
        const items: string[] = [];
        while (i < lines.length && isBullet(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^([-*]|\d+\.)\s+/, ''));
          i += 1;
        }
        out.push(
          ordered ? (
            <ol key={`ol-${key++}`} className="list-decimal list-outside ml-5 space-y-1 text-sm text-slate-300">
              {items.map((item, n) => (
                <li key={n}>{renderRichText(item)}</li>
              ))}
            </ol>
          ) : (
            <ul key={`ul-${key++}`} className="list-disc list-outside ml-5 space-y-1 text-sm text-slate-300">
              {items.map((item, n) => (
                <li key={n}>{renderRichText(item)}</li>
              ))}
            </ul>
          )
        );
        continue;
      }

      if (!trimmed) {
        i += 1;
        continue;
      }

      const para: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !isHeading(lines[i].trim()) &&
        !isBullet(lines[i].trim()) &&
        !lines[i].trim().startsWith('```')
      ) {
        para.push(lines[i].trim());
        i += 1;
      }
      out.push(
        <p key={`p-${key++}`} className="text-sm leading-relaxed text-slate-300">
          {renderRichText(para.join(' '))}
        </p>
      );
    }
    return out;
  }, [text]);

  return <div className="space-y-2">{nodes}</div>;
}

// ---------------------------------------------------------------------------
// Quiz result
// ---------------------------------------------------------------------------
function QuizView({ questions }: { questions: StudyQuizQuestion[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const attempted = Object.keys(picked).length;
  const score = Object.entries(picked).filter(
    ([q, a]) => questions[Number(q)]?.answerIndex === Number(a)
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          {attempted} / {questions.length} attempted
        </span>
        <span className="font-semibold text-slate-200">
          Score: {score}/{attempted || 0}
        </span>
      </div>

      {questions.map((q, qi) => {
        const chosen = picked[qi];
        const answered = chosen !== undefined;
        return (
          <div key={qi} className={`${cardCls} p-4`}>
            <p className="text-sm font-semibold text-slate-100 mb-3">
              <span className="text-slate-500 mr-1.5">Q{qi + 1}.</span>
              {renderRichText(q.question)}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options.map((opt, oi) => {
                const isCorrect = oi === q.answerIndex;
                const isChosen = chosen === oi;
                const reveal = answered;
                const tone = !reveal
                  ? 'border-slate-700 hover:border-blue-500 text-slate-300'
                  : isCorrect
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-200'
                  : isChosen
                  ? 'border-rose-500 bg-rose-500/10 text-rose-200'
                  : 'border-slate-800 text-slate-500';
                return (
                  <button
                    key={oi}
                    type="button"
                    disabled={answered}
                    onClick={() => setPicked((prev) => ({ ...prev, [qi]: oi }))}
                    className={`text-left text-sm rounded-xl border px-3 py-2.5 transition ${tone}`}
                  >
                    <span className="font-semibold mr-2 text-slate-500">{String.fromCharCode(65 + oi)}.</span>
                    {renderRichText(opt)}
                    {reveal && isCorrect && <Check className="inline w-4 h-4 ml-1.5 text-emerald-400" />}
                  </button>
                );
              })}
            </div>
            {answered && q.explanation && (
              <p className="mt-3 text-xs text-slate-400 border-t border-slate-700 pt-2.5">
                <span className="font-semibold text-slate-300">Explanation: </span>
                {renderRichText(q.explanation)}
              </p>
            )}
          </div>
        );
      })}

      {attempted > 0 && (
        <button type="button" className={btnGhost} onClick={() => setPicked({})}>
          <RotateCcw className="w-3.5 h-3.5" /> Retry quiz
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Flashcards result
// ---------------------------------------------------------------------------
function FlashcardsView({
  cards,
  onSave,
}: {
  cards: StudyFlashcard[];
  onSave: (cards: StudyFlashcard[]) => number;
}) {
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [saved, setSaved] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map((card, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setFlipped((prev) => ({ ...prev, [idx]: !prev[idx] }))}
            className={`${cardCls} p-4 text-left min-h-[120px] flex flex-col justify-center transition hover:border-blue-500/60`}
          >
            {flipped[idx] ? (
              <>
                <p className="text-sm text-slate-200 leading-relaxed">{renderRichText(card.back)}</p>
                {card.formula && (
                  <p className="mt-2 text-xs text-emerald-300">{renderRichText(card.formula)}</p>
                )}
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-slate-100">{renderRichText(card.front)}</p>
                <p className="mt-2 text-[11px] text-slate-500">Tap to reveal answer</p>
              </>
            )}
            <span className="mt-3 inline-block w-fit rounded-full bg-slate-900/70 border border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
              {card.difficulty || 'Frequently Asked'}
            </span>
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <button type="button" className={btnGhost} onClick={() => setSaved(onSave(cards))}>
          <Layers className="w-3.5 h-3.5" /> Save all to my deck
        </button>
        {saved !== null && (
          <span className="text-xs text-emerald-300">{saved} cards saved — Revise & Flashcards me dikhenge.</span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// History (last few generations, per account)
// ---------------------------------------------------------------------------
interface HistoryEntry {
  id: string;
  task: StudyToolId;
  topic: string;
  subject: string;
  level: string;
  at: string;
  result: StudyResult;
}

const HISTORY_KEY = (userId?: string) => `sc_ai_study_history_${userId || 'anon'}`;
const HISTORY_MAX = 6;

function loadHistory(userId?: string): HistoryEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(HISTORY_KEY(userId));
    const parsed = raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
    return Array.isArray(parsed) ? parsed.slice(0, HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

function saveHistory(userId: string | undefined, entries: HistoryEntry[]): HistoryEntry[] {
  const next = entries.slice(0, HISTORY_MAX);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(HISTORY_KEY(userId), JSON.stringify(next));
  } catch {
    /* storage unavailable — history just won't persist */
  }
  return next;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export const AIStudyTools: React.FC = () => {
  const { currentUser, syllabus } = useApp();
  const { addFlashcard } = useStudy();

  const userId = currentUser?.id;

  const [toolId, setToolId] = useState<StudyToolId>('explain');
  const [subject, setSubject] = useState('');
  const [level, setLevel] = useState('');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState<StudyLanguageId>('hinglish');
  const [count, setCount] = useState(5);

  const [custom, setCustom] = useState(() => loadCustomOptions(userId));
  const [addingSubject, setAddingSubject] = useState(false);
  const [addingLevel, setAddingLevel] = useState(false);
  const [subjectDraft, setSubjectDraft] = useState('');
  const [levelDraft, setLevelDraft] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StudyResult | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory(userId));

  const tool = studyToolMeta(toolId);

  // Re-read the account's own additions if the signed-in user changes.
  useEffect(() => {
    setCustom(loadCustomOptions(userId));
    setHistory(loadHistory(userId));
  }, [userId]);

  // Subjects / levels for THIS student — derived, never hardcoded.
  const subjects = useMemo(
    () =>
      deriveSubjects(
        {
          profileSubjects: currentUser?.subjects,
          syllabusSubjects: (syllabus || []).map((c) => c?.subject),
        },
        custom.subjects
      ),
    [currentUser?.subjects, syllabus, custom.subjects]
  );

  const levels = useMemo(
    () =>
      deriveLevels(
        {
          standardClass: currentUser?.standardClass,
          targetExam: currentUser?.targetExam,
          syllabusClasses: (syllabus || []).map((c) => c?.standardClass),
        },
        custom.levels
      ),
    [currentUser?.standardClass, currentUser?.targetExam, syllabus, custom.levels]
  );

  // Keep the selects pointing at something real: if the derived list changes
  // (profile loads, or the student adds one), select the first option.
  useEffect(() => {
    setSubject((prev) => (prev && subjects.includes(prev) ? prev : subjects[0] || ''));
  }, [subjects]);
  useEffect(() => {
    setLevel((prev) => (prev && levels.includes(prev) ? prev : levels[0] || ''));
  }, [levels]);

  const resultText = useMemo(() => {
    if (!result) return '';
    if (result.text) return result.text;
    if (result.questions) {
      return result.questions
        .map(
          (q, i) =>
            `Q${i + 1}. ${q.question}\n${q.options.map((o, oi) => `   ${String.fromCharCode(65 + oi)}. ${o}`).join('\n')}\n   Answer: ${String.fromCharCode(65 + q.answerIndex)}${
              q.explanation ? `\n   Why: ${q.explanation}` : ''
            }`
        )
        .join('\n\n');
    }
    if (result.flashcards) {
      return result.flashcards.map((c, i) => `Card ${i + 1}\nQ: ${c.front}\nA: ${c.back}${c.formula ? `\nFormula: ${c.formula}` : ''}`).join('\n\n');
    }
    return '';
  }, [result]);

  const generate = async () => {
    if (!topic.trim() || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setCopied(false);
    try {
      const data = await runStudyTool({
        task: toolId,
        subject,
        level,
        topic: topic.trim(),
        language,
        count: tool.countable ? count : undefined,
      });
      setResult(data);
      const entry: HistoryEntry = {
        id: `${Date.now()}`,
        task: toolId,
        topic: topic.trim(),
        subject,
        level,
        at: new Date().toISOString(),
        result: data,
      };
      setHistory((prev) => saveHistory(userId, [entry, ...prev.filter((h) => h.topic !== entry.topic || h.task !== entry.task)]));
    } catch (err) {
      setError(String((err as Error)?.message || err));
    } finally {
      setBusy(false);
    }
  };

  const copyResult = async () => {
    if (!resultText) return;
    try {
      await navigator.clipboard.writeText(resultText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Clipboard access nahi mila — text select karke copy kar lein.');
    }
  };

  const downloadResult = () => {
    if (!resultText) return;
    const blob = new Blob([resultText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tool.label}-${(topic.trim() || 'study').slice(0, 40).replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const speakResult = async () => {
    try {
      const plain = resultText.replace(/[$]{1,2}[^$]*[$]{1,2}/g, ' formula ').slice(0, 1200);
      const blob = await freeaiTts(plain);
      setAudioUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
    } catch {
      setError('Audio nahi ban paya (TTS key check karein).');
    }
  };

  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  const saveCards = (cards: StudyFlashcard[]): number => {
    let added = 0;
    cards.forEach((card) => {
      const created = addFlashcard({
        front: card.front,
        back: card.back,
        formula: card.formula,
        deck: topic.trim().slice(0, 60) || 'AI Study Tools',
        subject: toFlashcardSubject(subject),
        difficulty: card.difficulty,
      });
      if (created) added += 1;
    });
    return added;
  };

  const commitSubject = () => {
    const value = subjectDraft.trim();
    if (!value) return;
    const next = addCustomSubject(userId, value);
    setCustom((prev) => ({ ...prev, subjects: next }));
    setSubject(value);
    setSubjectDraft('');
    setAddingSubject(false);
  };

  const commitLevel = () => {
    const value = levelDraft.trim();
    if (!value) return;
    const next = addCustomLevel(userId, value);
    setCustom((prev) => ({ ...prev, levels: next }));
    setLevel(value);
    setLevelDraft('');
    setAddingLevel(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-slate-700/60 bg-gradient-to-br from-blue-600/20 via-slate-800/60 to-purple-600/20 p-5">
        <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
          <Sparkles className="text-blue-300" /> AI Study Tools
        </h2>
        <p className="text-sm text-slate-300 mt-1.5">
          Apna subject, level aur topic chuno — Explain, Quiz, Notes, Flashcards jaise tools se turant study material ban jayega.
        </p>
        {currentUser && (
          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
            {currentUser.standardClass && (
              <span className="rounded-full bg-slate-900/70 border border-slate-700 px-2.5 py-1 text-slate-300">
                {currentUser.standardClass}
              </span>
            )}
            {currentUser.targetExam && (
              <span className="rounded-full bg-slate-900/70 border border-slate-700 px-2.5 py-1 text-slate-300">
                {currentUser.targetExam}
              </span>
            )}
            {subjects.length > 0 && (
              <span className="rounded-full bg-slate-900/70 border border-slate-700 px-2.5 py-1 text-slate-400">
                {subjects.length} subjects on file
              </span>
            )}
          </div>
        )}
      </div>

      {/* Tool picker */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {STUDY_TOOLS.map((t) => {
          const Icon = ICONS[t.id];
          const active = t.id === toolId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setToolId(t.id)}
              className={`text-left rounded-2xl border p-3 transition ${
                active
                  ? 'border-blue-500 bg-blue-600/15 shadow-lg shadow-blue-900/30'
                  : 'border-slate-700/60 bg-slate-800/50 hover:border-slate-500'
              }`}
            >
              <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-blue-300' : 'text-slate-400'}`} />
              <p className={`text-sm font-bold ${active ? 'text-white' : 'text-slate-200'}`}>{t.label}</p>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{t.hint}</p>
            </button>
          );
        })}
      </div>

      {/* Form */}
      <div className={`${cardCls} p-5 space-y-4`}>
        <div className="grid gap-4 md:grid-cols-3">
          {/* Subject — built from the student's own data */}
          <div>
            <label className={labelCls} htmlFor="ai-study-subject">
              Subject
            </label>
            {addingSubject ? (
              <div className="flex gap-2">
                <input
                  autoFocus
                  className={inputCls}
                  placeholder="e.g. Computer Science"
                  value={subjectDraft}
                  onChange={(e) => setSubjectDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitSubject();
                    if (e.key === 'Escape') setAddingSubject(false);
                  }}
                />
                <button type="button" className={btnPrimary} onClick={commitSubject}>
                  Add
                </button>
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => {
                    setAddingSubject(false);
                    setSubjectDraft('');
                  }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <select
                id="ai-study-subject"
                className={inputCls}
                value={subject}
                onChange={(e) => {
                  if (e.target.value === ADD_NEW) setAddingSubject(true);
                  else setSubject(e.target.value);
                }}
              >
                {subjects.length === 0 && <option value="">Koi subject nahi mila — add karein</option>}
                {subjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                <option value={ADD_NEW}>+ Add new subject…</option>
              </select>
            )}
          </div>

          {/* Level — built from the student's own class / exam */}
          <div>
            <label className={labelCls} htmlFor="ai-study-level">
              Level / Class
            </label>
            {addingLevel ? (
              <div className="flex gap-2">
                <input
                  autoFocus
                  className={inputCls}
                  placeholder="e.g. Class 9, CUET, Dropper"
                  value={levelDraft}
                  onChange={(e) => setLevelDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitLevel();
                    if (e.key === 'Escape') setAddingLevel(false);
                  }}
                />
                <button type="button" className={btnPrimary} onClick={commitLevel}>
                  Add
                </button>
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => {
                    setAddingLevel(false);
                    setLevelDraft('');
                  }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <select
                id="ai-study-level"
                className={inputCls}
                value={level}
                onChange={(e) => {
                  if (e.target.value === ADD_NEW) setAddingLevel(true);
                  else setLevel(e.target.value);
                }}
              >
                {levels.length === 0 && <option value="">Class set nahi hai — add karein</option>}
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
                <option value={ADD_NEW}>+ Add new level…</option>
              </select>
            )}
          </div>

          {/* Language */}
          <div>
            <label className={labelCls} htmlFor="ai-study-language">
              Language
            </label>
            <select
              id="ai-study-language"
              className={inputCls}
              value={language}
              onChange={(e) => setLanguage(e.target.value as StudyLanguageId)}
            >
              {STUDY_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Topic */}
        <div>
          <label className={labelCls} htmlFor="ai-study-topic">
            Topic / Question
          </label>
          <textarea
            id="ai-study-topic"
            className={inputCls}
            rows={3}
            placeholder={tool.placeholder}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') generate();
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {tool.countable && (
            <label className="flex items-center gap-2 text-xs text-slate-400">
              {tool.kind === 'flashcards' ? 'Cards' : 'Questions'}
              <select
                className="bg-slate-900/60 border border-slate-700 rounded-lg px-2 py-1.5 text-sm text-slate-200"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              >
                {[3, 5, 8, 10, 15].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button type="button" className={btnPrimary} onClick={generate} disabled={busy || !topic.trim()}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {busy ? 'Generating…' : `Generate ${tool.label}`}
          </button>
          <span className="text-[11px] text-slate-500">Ctrl/Cmd + Enter se bhi chal sakta hai</span>
        </div>
      </div>

      {/* Errors */}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-sm px-4 py-3">
          {error}
        </div>
      )}

      {/* Loading */}
      {busy && (
        <div className={`${cardCls} p-5 space-y-3`} aria-busy="true">
          <div className="h-3 w-40 bg-slate-700/60 rounded animate-pulse" />
          <div className="h-3 w-full bg-slate-700/50 rounded animate-pulse" />
          <div className="h-3 w-11/12 bg-slate-700/40 rounded animate-pulse" />
          <div className="h-3 w-2/3 bg-slate-700/30 rounded animate-pulse" />
        </div>
      )}

      {/* Result */}
      {result && !busy && (
        <div className={`${cardCls} p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-700">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">{studyToolMeta(result.task).label}</span>
              {result.subject && (
                <span className="rounded-full bg-slate-900/70 border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300">
                  {result.subject}
                </span>
              )}
              {result.level && (
                <span className="rounded-full bg-slate-900/70 border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300">
                  {result.level}
                </span>
              )}
              <span className="text-[10px] text-slate-500">free.ai · {result.model}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={btnGhost} onClick={copyResult}>
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button type="button" className={btnGhost} onClick={downloadResult}>
                <Download className="w-3.5 h-3.5" /> .txt
              </button>
              <button type="button" className={btnGhost} onClick={speakResult}>
                <Volume2 className="w-3.5 h-3.5" /> Sunen
              </button>
              <button type="button" className={btnGhost} onClick={generate}>
                <RotateCcw className="w-3.5 h-3.5" /> Regenerate
              </button>
            </div>
          </div>

          {audioUrl && <audio controls src={audioUrl} className="w-full mb-4" />}

          {result.kind === 'quiz' && result.questions ? (
            <QuizView key={`${result.task}-${topic}`} questions={result.questions} />
          ) : result.kind === 'flashcards' && result.flashcards ? (
            <FlashcardsView key={`${result.task}-${topic}`} cards={result.flashcards} onSave={saveCards} />
          ) : (
            <StudyMarkdown text={result.text || ''} />
          )}
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div className={`${cardCls} p-4`}>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" /> Recent
            </h3>
            <button
              type="button"
              className={btnGhost}
              onClick={() => {
                setHistory([]);
                saveHistory(userId, []);
              }}
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {history.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setToolId(entry.task);
                  setSubject(entry.subject);
                  setLevel(entry.level);
                  setTopic(entry.topic);
                  setResult(entry.result);
                  setError(null);
                }}
                className="text-left rounded-xl border border-slate-700 bg-slate-900/50 hover:border-blue-500 px-3 py-2 max-w-[230px]"
              >
                <p className="text-[11px] font-semibold text-slate-400">{studyToolMeta(entry.task).label}</p>
                <p className="text-xs text-slate-200 truncate">{entry.topic}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty state before the first generation */}
      {!result && !busy && !error && (
        <div className={`${cardCls} p-6 text-center`}>
          <BookOpen className="w-7 h-7 text-slate-500 mx-auto mb-2" />
          <p className="text-sm text-slate-300">Upar topic likho aur Generate dabao.</p>
          <p className="text-xs text-slate-500 mt-1">
            Subject aur level aapke profile/syllabus se aa rahe hain — chahe to naya bhi add kar sakte ho.
          </p>
        </div>
      )}

      <p className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1.5">
        <Plus className="w-3 h-3" /> Powered by free.ai ({'qwen7b'}) — key server par surakshit hai, browser me kabhi nahi jati.
      </p>
    </div>
  );
};

export default AIStudyTools;
