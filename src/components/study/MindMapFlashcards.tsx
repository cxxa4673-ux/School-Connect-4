import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BookOpenText,
  BrainCircuit,
  CalendarDays,
  Check,
  Circle,
  Layers3,
  Menu,
  Network,
  Search,
  X,
  Zap,
} from 'lucide-react';
import { TemplateButton } from '../ui/TemplateButton';
import { Button } from '../ui/Button';
import { Pagination } from '../common/Pagination';
import { useOptionalApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { readAccountScoped, writeAccountScoped } from '../../lib/accountScopedStorage';
import type { MindChapter, MindNode, ResolvedMindItem } from '../mindmap/types';
import {
  SUBJECT_FILTERS,
  buildMindQuiz,
  deckNodes,
  detailedSectionHeading,
  expandTeacherNote,
  findMindItem,
  getWorkedExample,
  flattenNodes,
  libraryClassOf,
  libraryClassLabel,
  librarySubjectOf,
  type SubjectFilter,
} from '../mindmap/mindMapLib';
import { loadChapterChunk, loadChapterIndex, type ChapterIndexEntry } from '../../data/chapterPages';
import { runStudyTool } from '../../services/freeaiStudyService';
import { MindMapCanvas } from '../mindmap/MindMapCanvas';
import './MindMapFlashcards.css';
import './MindMapChapterMobile.css';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, MobileCard, MobileButton, MobilePillStrip, MobileSectionTitle, MobileSearch, MOBILE_TONES } from '../mobile/MobileLayout';
import { MobileTopbar } from '../mobile/MobileTopbar';

/**
 * Mind Map tab — native app-shell page.
 *
 * Overview follows the app's established Mind Map & Flashcards layout
 * (sidebar-aware header with search + Browse, subject pills, Mind Maps and
 * Flashcard Decks sections with pagination, spaced-repetition schedule),
 * while the content is the JEE Master Mind Maps dataset (142 chapters,
 * Class XI/XII × Physics/Chemistry/Maths): library-first landing, chapter
 * cards open the 4-level sketch mind map, any node opens its detailed
 * notes drawer, plus All Notes, Rapid Quiz and per-chapter flashcard decks.
 *
 * Revised progress persists per account (`sc_phy12_mastery_v2` through
 * accountScopedStorage, adopting the legacy unscoped value written by the
 * previous framed design), so progress carries over and never leaks to the
 * next account on a shared device.
 */

const MASTERY_KEY = 'sc_phy12_mastery_v2';
const SKETCH_FONT = "'Caveat', 'Segoe Print', cursive";
const PAGE_SIZE = 10;
const MOBILE_SUBJECTS: SubjectFilter[] = ['All', 'Physics', 'Chemistry', 'Mathematics', 'Biology'];

/** Emphasise the dataset's `@token` markers (bold formula terms). */
function RichText({ text, className }: { text?: string; className?: string }) {
  if (!text) return null;
  const parts = text.split(/(@[^\s@]+)/g);
  return (
    <span className={className} style={{ whiteSpace: 'pre-line' }}>
      {parts.map((part, i) =>
        part.startsWith('@') ? (
          <strong key={i} className="font-semibold text-slate-900 dark:text-white">{part.slice(1)}</strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </span>
  );
}

function ModalShell({
  title,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-2xl',
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`flex max-h-[88vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/70">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-extrabold leading-tight text-slate-900 dark:text-white">{title}</h2>
            {subtitle ? <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p> : null}
          </div>
          <Button type="button" variant="ghost" size="sm" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

function NodeTables({ item }: { item: ResolvedMindItem }) {
  const table = (item.node as MindNode).table;
  if (!table || !table.headers?.length) return null;
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
      <table className="w-full text-left text-[11px]">
        <thead>
          <tr className="bg-slate-100 dark:bg-slate-800">
            {table.headers.map((h, i) => (
              <th key={i} className="border-b border-slate-200 px-2.5 py-1.5 font-bold dark:border-slate-700">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(table.rows || []).map((row, ri) => (
            <tr key={ri} className={ri % 2 ? 'bg-slate-50 dark:bg-slate-800/40' : undefined}>
              {row.map((cell, ci) => (
                <td key={ci} className="border-b border-slate-100 px-2.5 py-1.5 dark:border-slate-800">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TeacherSteps({ text }: { text: string }) {
  const parts = text
    .split(/(?=Step \d+\s*[—:\-]|Exam Trap|Extra Exam Point)/g)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return (
      <p className="font-medium text-slate-800 dark:text-slate-100">
        <RichText text={text} />
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      {parts.map((part, i) => {
        const isTrap = /^Exam Trap/i.test(part);
        return (
          <div
            key={i}
            className={
              isTrap
                ? 'rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 font-semibold text-rose-800 dark:text-rose-200'
                : 'rounded-lg border border-emerald-500/20 bg-white/80 px-2.5 py-1.5 text-slate-800 dark:bg-slate-900/60 dark:text-slate-100'
            }
          >
            <RichText text={part} />
          </div>
        );
      })}
    </div>
  );
}

function NotesBody({ item, onJumpNode }: { item: ResolvedMindItem; onJumpNode?: (id: string) => void }) {
  const n = item.node as MindNode;
  const [aiMode, setAiMode] = useState<'hinglish' | 'mnemonic' | 'pyq'>('hinglish');
  const [aiCustom, setAiCustom] = useState('');
  const [askText, setAskText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const aiSeqRef = useRef(0);
  const ai = item.ai;
  const aiText =
    aiCustom ||
    (aiMode === 'mnemonic' ? ai?.mnemonic : aiMode === 'pyq' ? ai?.pyq : ai?.hinglish) ||
    ai?.hinglish ||
    '';
  const teacherText = expandTeacherNote(n.teacherNote);
  const workedText = getWorkedExample(n);

  // Explanation chunks already inside this node (teacher steps, detailed
  // sections, traps, example). Answers are built ONLY from these, so the AI
  // connects its reply to this node instead of rewriting a full explanation.
  const explanationChunks = () => {
    const chunks: Array<{ label: string; text: string }> = [];
    if (teacherText) {
      teacherText
        .split(/(?=Step \d+\s*[—:\-]|Exam Trap|Extra Exam Point)/g)
        .map((part) => part.trim())
        .filter(Boolean)
        .forEach((part, i) => chunks.push({ label: `Teacher Explanation ${i + 1}`, text: part }));
    }
    (n.detailedSections || []).forEach((sec, i) => {
      if (sec.body) chunks.push({ label: detailedSectionHeading(n, i), text: sec.body });
    });
    if (n.overview) chunks.push({ label: 'Overview', text: n.overview });
    if (n.exceptions && n.exceptions.length) chunks.push({ label: 'Exam Traps', text: n.exceptions.join(' • ') });
    if (workedText) chunks.push({ label: 'Solved Example', text: workedText });
    return chunks;
  };

  const pickExcerpts = (question: string, max = 3) => {
    const tokens = question.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
    return explanationChunks()
      .map((c) => ({
        ...c,
        score: tokens.reduce((acc, t) => acc + (c.label + ' ' + c.text).toLowerCase().split(t).length - 1, 0),
      }))
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, max);
  };

  const clip = (text: string, max: number) => {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    const cut = clean.slice(0, max);
    return `${cut.slice(0, Math.max(0, cut.lastIndexOf(' '))).trim()}…`;
  };

  // Instant grounded answer from the node's own explanation (no AI call):
  // keyword intents first (design behaviour), else the best-matching
  // explanation excerpt — always naming this node.
  const groundedAnswer = (rawQ: string) => {
    const q = rawQ.toLowerCase();
    if (/trick|mnem|yaad|short/.test(q)) return `${n.title} — Shortcut / Trick: ${ai?.mnemonic || ''}`;
    if (/pyq|jee|neet|exam|question|num/.test(q))
      return `${n.title} — ${workedText ? `Solved Example: ${workedText} | ` : ''}PYQ Focus: ${ai?.pyq || ''}`;
    if (/trap|excep|galti|mistake|error/.test(q))
      return `Exam Traps for ${n.title}: ${(n.exceptions && n.exceptions.length ? n.exceptions.join(' • ') : ai?.hinglish) || ''}`;
    if (/form|unit|dim|eq/.test(q))
      return `${n.title} — Core Formula: ${n.formula || ''}${item.trends ? ` | Key Trend: ${item.trends.period || ''} · ${item.trends.group || ''}` : ''}`;
    const [best] = pickExcerpts(rawQ, 1);
    if (best) return `${n.title} — ${best.label}: ${clip(best.text, 420)}`;
    const sec = n.detailedSections?.[0];
    return `${n.title} — ${sec ? `${detailedSectionHeading(n, 0)}: ${sec.body || ''}` : n.overview || ''} (${ai?.hinglish || ''})`;
  };

  const ask = async () => {
    const q = askText.trim();
    if (!q || aiBusy) return;
    setAskText('');
    const lower = q.toLowerCase();
    const isIntent =
      /trick|mnem|yaad|short/.test(lower) ||
      /pyq|jee|neet|exam|question|num/.test(lower) ||
      /trap|excep|galti|mistake|error/.test(lower) ||
      /form|unit|dim|eq/.test(lower);
    if (isIntent) {
      setAiCustom(groundedAnswer(q));
      return;
    }
    // Free-form doubt: ask the platform AI, but ONLY with this node's best
    // explanation excerpts as context and a brief, node-linked answer. Any
    // AI failure (no key, timeout, signed-out) falls back instantly to the
    // grounded excerpt answer above — never a raw error.
    const local = groundedAnswer(q);
    const seq = ++aiSeqRef.current;
    setAiBusy(true);
    setAiCustom('AI jawab ko is node ke explanation se jod raha hai…');
    try {
      const excerpts = pickExcerpts(q, 3)
        .map((c) => `${c.label}: ${clip(c.text, 650)}`)
        .join('\n');
      const topic = [
        'You are the AI tutor inside a JEE mind-map app. Answer ONLY from the explanation excerpts of this node given below.',
        'Do not write a full explanation from scratch. Start with the node name. Keep it to 2-4 short lines in simple Hinglish.',
        `Node: ${n.title}${n.formula ? ` | Formula: ${n.formula}` : ''}`,
        `Student question: ${q}`,
        excerpts ? `\nNode explanation excerpts:\n${excerpts}` : '',
      ]
        .join('\n')
        .slice(0, 3800);
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 25000);
      const res = await runStudyTool({ task: 'explain', topic, language: 'hinglish' }, { signal: controller.signal });
      window.clearTimeout(timer);
      if (aiSeqRef.current !== seq) return;
      const text = res.kind === 'text' ? (res.text || '').trim() : '';
      setAiCustom(text || local);
    } catch {
      if (aiSeqRef.current === seq) setAiCustom(local);
    } finally {
      if (aiSeqRef.current === seq) setAiBusy(false);
    }
  };

  return (
    <div className="space-y-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
      <div>
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white" style={{ fontFamily: SKETCH_FONT }}>{n.title}</h3>
        <p className="mt-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">{item.parent}</p>
      </div>

      {n.formula ? (
        <div className="rounded-lg border border-amber-400/50 bg-amber-100/70 px-3 py-2 font-mono text-[11px] font-bold text-slate-900 dark:bg-amber-400/15 dark:text-amber-100">
          {n.formula}
        </div>
      ) : null}

      {n.overview ? <p>{n.overview}</p> : null}

      {teacherText ? (
        <div className="space-y-1.5 rounded-xl border-2 border-emerald-500/40 bg-emerald-500/10 p-3">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            🎓 Teacher Explanation (Simple Hinglish — Step-by-Step)
          </div>
          <TeacherSteps text={teacherText} />
        </div>
      ) : null}

      {item.trends && (item.trends.period || item.trends.group) ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {item.trends.period ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">Key Law / Trend</div>
              <div className="mt-1 font-semibold">{item.trends.period}</div>
            </div>
          ) : null}
          {item.trends.group ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-400">Quick Relation</div>
              <div className="mt-1 font-semibold">{item.trends.group}</div>
            </div>
          ) : null}
        </div>
      ) : null}

      {(n.detailedSections || []).map((sec, i) => (
        <div key={i} className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/40">
          <div className="mb-1 font-extrabold text-slate-900 dark:text-white">{detailedSectionHeading(n, i)}</div>
          <RichText text={sec.body} />
        </div>
      ))}

      {onJumpNode && n.children && n.children.length ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/30">
          <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Sub-Branches Inside This Card ({n.children.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {n.children.map((child) => (
              <TemplateButton
                key={child.id}
                type="button"
                onClick={() => onJumpNode(child.id)}
                className="mm-subchip rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10.5px] font-bold text-slate-800 transition hover:border-sky-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                {child.title} →
              </TemplateButton>
            ))}
          </div>
        </div>
      ) : null}

      <NodeTables item={item} />

      {workedText ? (
        <div className="rounded-lg border border-indigo-300/60 bg-indigo-50/70 p-3 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <div className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">✎ Solved NCERT / JEE / NEET Example</div>
          <RichText text={workedText} />
        </div>
      ) : null}

      {n.exceptions && n.exceptions.length ? (
        <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3">
          <div className="mb-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">⚠ Exam Traps &amp; Exceptions</div>
          <ul className="space-y-1">
            {n.exceptions.map((ex, i) => (
              <li key={i}>• {ex}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {ai ? (
        <div className="space-y-2 rounded-2xl border-2 border-sky-500/35 bg-sky-500/5 p-3 dark:border-sky-500/30 dark:bg-sky-500/10">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-sky-700 dark:text-sky-300">✨ Ask AI Tutor (Instant)</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Hinglish · Trick · PYQ</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <TemplateButton
              type="button"
              onClick={() => {
                aiSeqRef.current += 1;
                setAiBusy(false);
                setAiMode('hinglish');
                setAiCustom('');
              }}
              className="rounded-lg bg-sky-600 px-2.5 py-1 text-[10.5px] font-bold text-white transition hover:bg-sky-700"
            >
              Simple Hinglish
            </TemplateButton>
            <TemplateButton
              type="button"
              onClick={() => {
                aiSeqRef.current += 1;
                setAiBusy(false);
                setAiMode('mnemonic');
                setAiCustom('');
              }}
              className="rounded-lg bg-amber-500 px-2.5 py-1 text-[10.5px] font-bold text-slate-900 transition hover:bg-amber-600"
            >
              Memory Trick
            </TemplateButton>
            <TemplateButton
              type="button"
              onClick={() => {
                aiSeqRef.current += 1;
                setAiBusy(false);
                setAiMode('pyq');
                setAiCustom('');
              }}
              className="rounded-lg bg-violet-600 px-2.5 py-1 text-[10.5px] font-bold text-white transition hover:bg-violet-700"
            >
              JEE/NEET PYQ
            </TemplateButton>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-[11.5px] leading-relaxed dark:border-slate-700 dark:bg-slate-900">
            <RichText text={aiText} />
          </div>
          <form
            className="flex gap-1.5 pt-0.5"
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            <input
              disabled={aiBusy}
              value={askText}
              onChange={(e) => setAskText(e.target.value)}
              placeholder="Ask any doubt (formula, trap, trick, kyun?)..."
              aria-label="Ask AI about this topic"
              className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
            />
            <TemplateButton
              type="submit"
              disabled={aiBusy}
              className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-[10.5px] font-bold text-white disabled:opacity-60 dark:bg-amber-400 dark:text-slate-900"
            >
              Ask →
            </TemplateButton>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export function MindMapFlashcards({ startInWorkspace: _startInWorkspace }: { startInWorkspace?: boolean } = {}) {
  const optionalApp = useOptionalApp();
  const optionalTheme = useOptionalTheme();
  const themeDark = optionalTheme ? optionalTheme.theme === 'dark' : false;
  const userId = optionalApp?.currentUser?.id;
  const isMobileViewport = useIsMobileViewport();

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [indexEntries, setIndexEntries] = useState<ChapterIndexEntry[]>([]);
  const [loadedById, setLoadedById] = useState<Record<string, MindChapter>>({});
  const loadedPagesRef = useRef<Set<number>>(new Set());
  const loadingPagesRef = useRef<Set<number>>(new Set());
  const [filter, setFilter] = useState<SubjectFilter>('All');
  const [query, setQuery] = useState('');
  const [mapPage, setMapPage] = useState(1);
  const [deckPage, setDeckPage] = useState(1);
  const [openChapterId, setOpenChapterId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizSeed, setQuizSeed] = useState(0);
  const [flashChapterId, setFlashChapterId] = useState<string | null>(null);

  const [masteryState, setMasteryState] = useState<{ uid: string; map: Record<string, boolean> }>({ uid: '', map: {} });
  const mastered: Record<string, boolean> = masteryState.uid === String(userId || '') ? masteryState.map : {};

  const searchRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);

  // Load only the lightweight chapter index first (~94KB): titles, counts
  // and deck ids for all 142 chapters — enough for the lists, search and
  // pagination. Full chapter data loads per page-chunk on demand below, so
  // opening this tab no longer downloads/parses the whole ~21MB dataset.
  useEffect(() => {
    let live = true;
    loadChapterIndex()
      .then((entries) => {
        if (!live) return;
        setIndexEntries(entries);
        setStatus('ready');
      })
      .catch(() => {
        if (live) setStatus('error');
      });
    return () => {
      live = false;
    };
  }, []);

  // Chapter id -> 1-based page chunk holding its full data (index order).
  const chunkOfId = useMemo(() => {
    const map = new Map<string, number>();
    indexEntries.forEach((e, i) => map.set(e.id, Math.floor(i / PAGE_SIZE) + 1));
    return map;
  }, [indexEntries]);

  const ensureChunks = useCallback(
    (ids: Array<string | null | undefined>) => {
      const pages = new Set<number>();
      ids.forEach((id) => {
        const page = id ? chunkOfId.get(id) : undefined;
        if (page) pages.add(page);
      });
      pages.forEach((page) => {
        if (loadedPagesRef.current.has(page) || loadingPagesRef.current.has(page)) return;
        loadingPagesRef.current.add(page);
        loadChapterChunk(page)
          .then((list) => {
            loadedPagesRef.current.add(page);
            loadingPagesRef.current.delete(page);
            setLoadedById((prev) => {
              const next = { ...prev };
              list.forEach((c) => {
                next[c.id] = c;
              });
              return next;
            });
          })
          .catch(() => {
            loadingPagesRef.current.delete(page);
          });
      });
    },
    [chunkOfId],
  );

  // ⌘K / Ctrl+K focuses the library search (overview only).
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Per-account mastery load (adopts the legacy unscoped key once).
  useEffect(() => {
    const uid = String(userId || '');
    let map: Record<string, boolean> = {};
    try {
      const raw = readAccountScoped(MASTERY_KEY, uid);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') map = parsed;
      }
    } catch {
      map = {};
    }
    setMasteryState({ uid, map });
  }, [userId]);

  useEffect(() => {
    if (masteryState.uid !== String(userId || '')) return;
    try {
      writeAccountScoped(MASTERY_KEY, String(userId || ''), JSON.stringify(masteryState.map));
    } catch {
      /* storage unavailable — progress simply stays in memory */
    }
  }, [masteryState, userId]);

  const setMasteredFor = (id: string, value: boolean) => {
    setMasteryState((prev) => {
      const base = prev.uid === String(userId || '') ? prev.map : mastered;
      return { uid: String(userId || ''), map: { ...base, [id]: value } };
    });
  };

  const currentChapter = useMemo(
    () => (openChapterId ? loadedById[openChapterId] ?? null : null),
    [loadedById, openChapterId],
  );

  const visibleIndex = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indexEntries.filter((c) => {
      if (filter !== 'All' && librarySubjectOf(c) !== filter) return false;
      if (!q) return true;
      return `${c.title} ${c.num} ${c.subtitle || ''} ${librarySubjectOf(c)} ${libraryClassOf(c)}`.toLowerCase().includes(q);
    });
  }, [indexEntries, filter, query]);

  useEffect(() => {
    setMapPage((p) => Math.min(p, Math.max(1, Math.ceil(visibleIndex.length / PAGE_SIZE))));
    setDeckPage((p) => Math.min(p, Math.max(1, Math.ceil(visibleIndex.length / PAGE_SIZE))));
  }, [visibleIndex.length]);

  // Load full chapter data only for what's on screen (both pagers' current
  // pages) or being opened — later pages load when the user visits them.
  useEffect(() => {
    if (status !== 'ready') return;
    const ids: Array<string | null | undefined> = [openChapterId, flashChapterId];
    visibleIndex.slice((mapPage - 1) * PAGE_SIZE, mapPage * PAGE_SIZE).forEach((e) => ids.push(e.id));
    visibleIndex.slice((deckPage - 1) * PAGE_SIZE, deckPage * PAGE_SIZE).forEach((e) => ids.push(e.id));
    ensureChunks(ids);
  }, [status, visibleIndex, mapPage, deckPage, openChapterId, flashChapterId, ensureChunks]);

  const resetFilters = () => {
    setFilter('All');
    setQuery('');
    setMapPage(1);
    setDeckPage(1);
    workspaceRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openChapter = (id: string) => {
    setOpenChapterId(id);
    setCollapsed({});
    setSelectedId(null);
    setShowNotes(false);
    setShowQuiz(false);
    setFlashChapterId(null);
  };

  const closeChapter = () => {
    setOpenChapterId(null);
    setSelectedId(null);
    setShowNotes(false);
    setShowQuiz(false);
    setFlashChapterId(null);
  };

  const chapterMasteryPct = useMemo(() => {
    if (!currentChapter) return 0;
    const ids = flattenNodes(currentChapter).map((f) => f.node.id);
    if (!ids.length) return 0;
    return Math.round((ids.filter((id) => mastered[id]).length / ids.length) * 100);
  }, [currentChapter, mastered]);

  const chapterMasteryDetail = useMemo(() => {
    if (!currentChapter) return '0/0';
    const ids = flattenNodes(currentChapter).map((f) => f.node.id);
    return `${ids.filter((id) => mastered[id]).length}/${ids.length}`;
  }, [currentChapter, mastered]);

  // The root drawer also gets a Mark Revised button; it marks the whole
  // chapter, so it uses a chapter-scoped key instead of the shared 'root' id
  // (which would otherwise mark every chapter at once). Node ids from
  // flattenNodes never collide with this key, so chapter counts are unaffected.
  const drawerMarkId = selectedId === 'root' ? `${currentChapter?.id ?? 'chapter'}__root` : (selectedId as string);

  const schedule = useMemo(() => {
    let due = 0;
    let decks = 0;
    let totalCards = 0;
    for (const e of indexEntries) {
      if (!e.deckIds.length) continue;
      decks += 1;
      totalCards += e.deckIds.length;
      due += e.deckIds.filter((id) => !mastered[id]).length;
    }
    return { due, decks, totalCards };
  }, [indexEntries, mastered]);

  const firstDeckChapter = useMemo(
    () => visibleIndex.find((e) => e.deckIds.length > 0) || indexEntries.find((e) => e.deckIds.length > 0) || null,
    [visibleIndex, indexEntries],
  );

  const toggleSidebar = () => {
    try {
      optionalApp?.toggleSidebar?.();
    } catch {
      // Student frame capture handler owns this in the student shell.
    }
  };

  const navButton = (
    <TemplateButton
      type="button"
      className="mm-ch-nav shrink-0 p-1.5 text-slate-700 transition hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-300"
      aria-label="Open navigation"
      title="Open navigation"
      onClick={toggleSidebar}
    >
      <Menu size={22} aria-hidden="true" />
    </TemplateButton>
  );

  // ------------------------------------------------- mobile library (exact
  // established mobile design: MobileShell with the same search placeholder,
  // pill order and card structure as the reference screenshots)
  if (!currentChapter && isMobileViewport) {
    const pageMaps = visibleIndex.slice((mapPage - 1) * PAGE_SIZE, mapPage * PAGE_SIZE);
    const pageDecks = visibleIndex.slice((deckPage - 1) * PAGE_SIZE, deckPage * PAGE_SIZE);

    return (
      <div className="h-full overflow-y-auto custom-scrollbar md:hidden">
        <MobileShell tone="student">
          <MobileTopbar title="Mind Map & Flashcards" backHome />
          <MobileSearch
            aria-label="Search mind maps and decks"
            placeholder="Search chapters, topics, mind maps..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setMapPage(1);
              setDeckPage(1);
            }}
          />
          <MobilePillStrip
            items={MOBILE_SUBJECTS.map((name) => ({ id: name, label: name, active: filter === name }))}
            onSelect={(id) => {
              setFilter(id as SubjectFilter);
              setMapPage(1);
              setDeckPage(1);
            }}
          />
          {status === 'error' ? (
            <MobileCard tone="student">
              <p className={`text-center sc-text-11 ${MOBILE_TONES.student.muted}`}>Mind maps could not be loaded right now. Please reopen this tab.</p>
            </MobileCard>
          ) : (
            <>
              <MobileSectionTitle tone="student">Mind Maps by Chapter &amp; Topic</MobileSectionTitle>
              {pageMaps.length ? pageMaps.map((ch) => (
                <MobileCard key={ch.id} tone="student" className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="sc-text-10 font-bold text-sky-600 dark:text-sky-400">{librarySubjectOf(ch)} · Chapter {ch.num}</div>
                    <h3 className="mt-0.5 truncate text-xs font-bold">{ch.title}</h3>
                    <div className={`mt-0.5 truncate sc-text-11 ${MOBILE_TONES.student.muted}`}>Topic: {ch.firstBranchTitle || 'Core concepts'} · {ch.nodeCount} nodes</div>
                  </div>
                  <MobileButton tone="student" variant="soft" className="shrink-0" ariaLabel={`Open map ${ch.title}`} onClick={() => openChapter(ch.id)}>Open Map</MobileButton>
                </MobileCard>
              )) : (
                <MobileCard tone="student">
                  <p className={`text-center sc-text-11 ${MOBILE_TONES.student.muted}`}>
                    {status === 'loading' ? 'Loading mind maps…' : indexEntries.length ? 'No mind maps match your search.' : 'No mind maps have been published for your class yet.'}
                  </p>
                </MobileCard>
              )}
              <Pagination label="Mind maps" page={mapPage} total={visibleIndex.length} pageSize={PAGE_SIZE} onPageChange={setMapPage} />

              <MobileSectionTitle tone="student">Flashcard Decks by Chapter</MobileSectionTitle>
              {pageDecks.length ? pageDecks.map((ch) => {
                const total = ch.deckIds.length;
                const done = ch.deckIds.filter((id) => mastered[id]).length;
                const pct = total ? Math.round((done / total) * 100) : 0;
                return (
                  <MobileCard key={ch.id} tone="student" className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate sc-text-10 font-bold text-purple-600 dark:text-purple-400">{librarySubjectOf(ch)}</div>
                        <h3 className="truncate text-xs font-bold">{ch.title}</h3>
                      </div>
                      <span className="shrink-0 font-mono sc-text-11 text-amber-600 dark:text-amber-400">{total - done} due</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-[#172135]" role="progressbar" aria-label={`${ch.title} mastery`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                        <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="font-mono sc-text-10">{pct}%</span>
                    </div>
                    <MobileButton tone="student" variant="ghost" full className={MOBILE_TONES.student.accent} ariaLabel={`Study deck ${ch.title}`} onClick={() => setFlashChapterId(ch.id)}>
                      Study Deck ({total} card{total === 1 ? '' : 's'})
                    </MobileButton>
                  </MobileCard>
                );
              }) : (
                <MobileCard tone="student">
                  <p className={`text-center sc-text-11 ${MOBILE_TONES.student.muted}`}>
                    {status === 'loading' ? 'Loading your flashcards…' : indexEntries.length ? 'No flashcard decks match your search.' : 'No flashcards yet. Save cards from AI Tools or Revise.'}
                  </p>
                </MobileCard>
              )}
              <Pagination label="Flashcard decks" page={deckPage} total={visibleIndex.length} pageSize={PAGE_SIZE} onPageChange={setDeckPage} />

              <MobileCard tone="student" className="flex items-center justify-between gap-2">
                <div>
                  <div className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>Spaced Repetition Today</div>
                  <div className="text-sm font-bold">{schedule.due} Card{schedule.due === 1 ? '' : 's'} Due</div>
                  <div className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>0 due tomorrow</div>
                </div>
                <MobileButton tone="student" className="shrink-0" disabled={!firstDeckChapter} onClick={() => firstDeckChapter && setFlashChapterId(firstDeckChapter.id)}>Review Now</MobileButton>
              </MobileCard>
            </>
          )}
        </MobileShell>

        {flashChapterId && loadedById[flashChapterId] ? (
          <FlashcardModal
            chapter={loadedById[flashChapterId] as MindChapter}
            mastered={mastered}
            onMark={(id, value) => setMasteredFor(id, value)}
            onClose={() => setFlashChapterId(null)}
          />
        ) : null}
      </div>
    );
  }

  // ---------------------------------------------------------------- overview
  // Byte-for-byte the established app design (mm-* classes +
  // MindMapFlashcards.css): .mm-workspace is the scroll container inside
  // the fixed student frame, so the library scrolls natively.
  if (!currentChapter) {
    const pageMaps = visibleIndex.slice((mapPage - 1) * PAGE_SIZE, mapPage * PAGE_SIZE);
    const pageDecks = visibleIndex.slice((deckPage - 1) * PAGE_SIZE, deckPage * PAGE_SIZE);

    return (
      <div className="mm-page">
        <main className="mm-workspace" ref={workspaceRef}>
          <header className="mm-header">
            <div className="mm-title-group">
              <TemplateButton type="button" className="mm-menu" aria-label="Open navigation" onClick={toggleSidebar}>
                <Menu size={24} aria-hidden="true" />
              </TemplateButton>
              <div className="mm-hero-icon"><BrainCircuit size={35} aria-hidden="true" /></div>
              <div>
                <h1>Mind Map &amp; Flashcards</h1>
                <p>Visual learning and spaced repetition</p>
              </div>
            </div>
            <div className="mm-header-actions">
              <div className="mm-top-actions">
                <label className="mm-search">
                  <Search size={17} aria-hidden="true" />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setMapPage(1);
                      setDeckPage(1);
                    }}
                    placeholder="Search mind maps, decks..."
                    aria-label="Search mind maps and decks"
                  />
                  <kbd>⌘ K</kbd>
                </label>
              </div>
              <TemplateButton type="button" className="mm-create" onClick={resetFilters}>
                <Network size={18} aria-hidden="true" /> Browse Mind Maps
              </TemplateButton>
            </div>
          </header>

          <div className="mm-filter-row">
            {SUBJECT_FILTERS.map((name) => (
              <TemplateButton
                key={name}
                type="button"
                className={filter === name ? 'active' : ''}
                aria-pressed={filter === name}
                onClick={() => {
                  setFilter(name);
                  setMapPage(1);
                  setDeckPage(1);
                }}
              >
                {name}
              </TemplateButton>
            ))}
          </div>

          {status === 'error' ? (
            <p className="mm-empty">Mind maps could not be loaded right now. Please reopen this tab.</p>
          ) : (
            <>
              <section>
                <div className="mm-section-heading">
                  <h2>Mind Maps</h2>
                  <TemplateButton type="button" onClick={resetFilters}>View All <ArrowRight size={16} aria-hidden="true" /></TemplateButton>
                </div>
                <div className="mm-card-grid">
                  {pageMaps.map((ch) => (
                    <article className="mm-map-card" key={ch.id}>
                      <div className="mm-topic-icon"><Network size={30} aria-hidden="true" /></div>
                      <h3>{ch.title}</h3>
                      <span className="mm-nodes">{librarySubjectOf(ch)} · {ch.num}</span>
                      <p>{libraryClassLabel(ch)}</p>
                      <TemplateButton type="button" className="mm-outline" aria-label={`Open map ${ch.title}`} onClick={() => openChapter(ch.id)}>Open Map <ArrowUpRight size={16} aria-hidden="true" /></TemplateButton>
                    </article>
                  ))}
                </div>
                <Pagination label="Mind maps" page={mapPage} total={visibleIndex.length} pageSize={PAGE_SIZE} onPageChange={setMapPage} />
                {!pageMaps.length ? (
                  <p className="mm-empty">
                    {status === 'loading'
                      ? 'Loading mind maps…'
                      : indexEntries.length
                        ? 'No mind maps match your search.'
                        : 'No mind maps are available for your class yet.'}
                  </p>
                ) : null}
              </section>

              <section>
                <div className="mm-section-heading">
                  <h2>Flashcard Decks</h2>
                  <TemplateButton type="button" onClick={resetFilters}>View All <ArrowRight size={16} aria-hidden="true" /></TemplateButton>
                </div>
                <div className="mm-card-grid">
                  {pageDecks.map((ch) => {
                    const total = ch.deckIds.length;
                    const done = ch.deckIds.filter((id) => mastered[id]).length;
                    const pct = total ? Math.round((done / total) * 100) : 0;
                    return (
                      <article className="mm-deck-card" key={ch.id}>
                        <div className="mm-deck-identity">
                          <div className="mm-topic-icon small"><Layers3 size={26} aria-hidden="true" /></div>
                          <div>
                            <h3>{ch.title}</h3>
                            <span>{total} cards · {librarySubjectOf(ch)}</span>
                          </div>
                        </div>
                        <div className="mm-stats">
                          <div><span>Due</span><strong>{total - done}</strong></div>
                          <div><span>Mastery</span><strong>{pct}%</strong></div>
                        </div>
                        <div className="mm-progress" role="progressbar" aria-label={`${ch.title} mastery`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${pct}%` }} /></div>
                        <TemplateButton type="button" className="mm-outline" aria-label={`Study deck ${ch.title}`} onClick={() => setFlashChapterId(ch.id)}>Study Deck <Layers3 size={16} aria-hidden="true" /></TemplateButton>
                      </article>
                    );
                  })}
                </div>
                <Pagination label="Flashcard decks" page={deckPage} total={visibleIndex.length} pageSize={PAGE_SIZE} onPageChange={setDeckPage} />
                {!pageDecks.length ? (
                  <p className="mm-empty">
                    {status === 'loading'
                      ? 'Loading your flashcards…'
                      : indexEntries.length
                        ? 'No decks match your search.'
                        : 'No flashcard decks yet.'}
                  </p>
                ) : null}
                <TemplateButton
                  type="button"
                  className="mm-outline mm-open-cards"
                  disabled={!firstDeckChapter}
                  onClick={() => firstDeckChapter && setFlashChapterId(firstDeckChapter.id)}
                >
                  <BookOpen size={16} aria-hidden="true" /> Open Flashcards
                </TemplateButton>
              </section>

              <section>
                <div className="mm-section-heading"><h2>Spaced Repetition Schedule</h2></div>
                <div className="mm-schedule-grid">
                  {[
                    { title: "Today's Due Cards", count: schedule.due, decks: schedule.decks, action: 'Review Now', onAction: () => firstDeckChapter && setFlashChapterId(firstDeckChapter.id) },
                    { title: "Tomorrow's Schedule", count: 0, decks: 0, action: 'View Schedule', onAction: resetFilters },
                  ].map(({ title, count, decks, action, onAction }) => (
                    <article className="mm-schedule-card" key={title}>
                      <h3><CalendarDays size={18} aria-hidden="true" /> {title}</h3>
                      <div className="mm-schedule-content">
                        <div className="mm-count"><strong>{count}</strong><span>across {decks} decks</span></div>
                        <div className="mm-schedule-list">
                          <p>{count ? 'Open flashcards to review your schedule.' : 'No cards scheduled.'}</p>
                          <TemplateButton type="button" className="mm-outline mm-schedule-action" onClick={onAction}>{action} <ArrowRight size={16} aria-hidden="true" /></TemplateButton>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}
        </main>

        {flashChapterId && loadedById[flashChapterId] ? (
          <FlashcardModal
            chapter={loadedById[flashChapterId] as MindChapter}
            mastered={mastered}
            onMark={(id, value) => setMasteredFor(id, value)}
            onClose={() => setFlashChapterId(null)}
          />
        ) : null}
      </div>
    );
  }

  // ------------------------------------------------------------- chapter view
  const ch = currentChapter;
  const selectedItem = selectedId ? findMindItem(ch, selectedId) : null;
  const badgeNum = String(ch.num || '').replace(/\D/g, '').padStart(2, '0') || String(ch.num);
  const drawerNode = selectedItem ? (selectedItem.node as MindNode) : null;

  const toggleNode = (id: string) =>
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  const chapterView = (
    <div className="mm-chapter-root flex h-full min-h-0 flex-col bg-slate-50 text-slate-900 dark:bg-[#030c1b] dark:text-slate-100">
      <header className="mm-chapter-header z-30 shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <div className="mm-ch-header-row flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <div className="mm-ch-title-group flex min-w-0 items-center gap-2.5">
            {isMobileViewport ? null : navButton}
            <Button type="button" variant="secondary" size="sm" className="mm-ch-back" onClick={closeChapter}>
              <ArrowLeft size={14} aria-hidden="true" /> Back
            </Button>
            <div
              className="mm-ch-badge flex h-9 shrink-0 items-center justify-center rounded-xl border-2 border-slate-800 bg-amber-300 px-2 text-lg font-bold text-slate-900 shadow-sm dark:border-amber-300"
              style={{ fontFamily: SKETCH_FONT }}
            >
              Ch {badgeNum}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="mm-ch-title truncate text-sm font-extrabold tracking-tight sm:text-base">{ch.title}</h1>
                <span className="mm-ch-classpill rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  Class XI (74) + Class XII (68) · 142 Chapters Total
                </span>
              </div>
              <p className="mm-ch-subtitle truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                Unlimited Sub-Branches (L1 → L2 → L3 → L4) · Click +/− on any branch or sub-topic · Tap any card for Detailed Notes &amp; Ask AI ✨
              </p>
            </div>
          </div>
          <div className="flex flex-nowrap items-center gap-1.5">
            <div className="mm-ch-revised-pill flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-[11px] font-bold dark:border-slate-700 dark:bg-slate-800" title="Active chapter progress">
              <span className="mm-ch-revised-label text-slate-500 dark:text-slate-400">Revised:</span>
              <span className="text-emerald-600 dark:text-emerald-400">{chapterMasteryPct}% ({chapterMasteryDetail})</span>
            </div>
            <Button type="button" variant="primary" size="sm" className="mm-ch-browse hidden sm:inline-flex" onClick={closeChapter}>
              <Network size={14} aria-hidden="true" /> Browse Mind Maps
            </Button>
            <Button type="button" variant="secondary" size="sm" className="mm-ch-all-notes" onClick={() => setShowNotes(true)}>
              <BookOpenText size={14} aria-hidden="true" /> All Notes
            </Button>
            <Button type="button" variant="secondary" size="sm" className="mm-ch-quiz" title="5-Question JEE/NEET Rapid Quiz" onClick={() => setShowQuiz(true)}>
              <Zap size={14} aria-hidden="true" /> Quiz
            </Button>
          </div>
        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        <MindMapCanvas
          key={ch.id}
          chapter={ch}
          collapsed={collapsed}
          mastered={mastered}
          selectedId={selectedId}
          themeDark={themeDark}
          onSelectNode={(id) => setSelectedId(id)}
          onToggleNode={toggleNode}
          onExpandAll={() => setCollapsed({})}
          onTwoLevel={() => {
            const next: Record<string, boolean> = {};
            ch.branches.forEach((b) => (b.children || []).forEach((c) => {
              if (c.children && c.children.length) next[c.id] = true;
            }));
            setCollapsed(next);
          }}
          onCompact={() => {
            const next: Record<string, boolean> = {};
            ch.branches.forEach((b) => {
              next[b.id] = true;
            });
            setCollapsed(next);
          }}
        />

        {selectedItem && drawerNode ? (
          <aside
            aria-label={`Detailed notes for ${drawerNode.title}`}
            className="mm-node-drawer absolute z-30 flex flex-col overflow-hidden border-slate-300 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 max-[479px]:inset-x-0 max-[479px]:bottom-0 max-[479px]:h-[84%] max-[479px]:rounded-t-[22px] max-[479px]:border-x-0 max-[479px]:border-b-0 max-[479px]:border-t-0 min-[480px]:bottom-3 min-[480px]:right-3 min-[480px]:top-3 min-[480px]:w-[420px] min-[480px]:max-w-[calc(100%-24px)] min-[480px]:rounded-[18px] min-[480px]:border"
          >
            <div className="mm-dr-header flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: selectedItem.color }} aria-hidden="true" />
                <span className="mm-dr-crumb truncate text-[11px] font-bold text-slate-500 dark:text-slate-400">{selectedId === 'root' ? 'Detailed Notes' : selectedItem.parent}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  className={mastered[drawerMarkId] ? 'mm-dr-mark mm-dr-mark-done' : 'mm-dr-mark'}
                  variant={mastered[drawerMarkId] ? 'primary' : 'secondary'}
                  onClick={() => setMasteredFor(drawerMarkId, !mastered[drawerMarkId])}
                >
                  {mastered[drawerMarkId] ? <Check size={13} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />} {mastered[drawerMarkId] ? 'Revised' : 'Mark Revised'}
                </Button>
                <Button type="button" variant="secondary" size="sm" className="mm-dr-close" aria-label="Close notes" onClick={() => setSelectedId(null)}>
                  <X size={16} aria-hidden="true" />
                </Button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <NotesBody key={selectedId} item={selectedItem} onJumpNode={(id) => setSelectedId(id)} />
            </div>
          </aside>
        ) : null}
      </main>

      {showNotes ? (
        <ModalShell title={`${ch.num}: ${ch.title} — Complete Master Revision Notes`} subtitle={ch.subtitle} maxWidthClass="max-w-4xl" onClose={() => setShowNotes(false)}>
          <AllNotesSheet chapter={ch} />
        </ModalShell>
      ) : null}

      {showQuiz ? (
        <ModalShell title={`⚡ ${ch.num}: ${ch.title} — Rapid Quiz`} subtitle="Instant Hinglish feedback & formula check" onClose={() => setShowQuiz(false)}>
          <QuizBody key={`${ch.id}-${quizSeed}`} chapter={ch} onNew={() => setQuizSeed((s) => s + 1)} />
        </ModalShell>
      ) : null}

      {flashChapterId && loadedById[flashChapterId] ? (
        <FlashcardModal
          chapter={loadedById[flashChapterId] as MindChapter}
          mastered={mastered}
          onMark={(id, value) => setMasteredFor(id, value)}
          onClose={() => setFlashChapterId(null)}
        />
      ) : null}
    </div>
  );

  return chapterView;
}

function AllNotesSheet({ chapter: ch }: { chapter: MindChapter }) {
  const rootItem: ResolvedMindItem = {
    node: ch as unknown as MindNode,
    level: 0,
    color: '#d97706',
    parent: `${ch.num} · ${ch.title}`,
    trends: ch.trends,
    ai: ch.ai,
  };
  return (
    <div className="space-y-5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
      <div className="rounded-2xl border border-amber-400/50 bg-amber-100/60 p-4 dark:bg-amber-400/10">
        <NotesBody item={rootItem} />
      </div>
      {ch.branches.map((b) => (
        <section key={b.id} className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.color }} aria-hidden="true" />
            {b.tag ? <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{b.tag} ·</span> : null}
            {b.title}
          </h3>
          {b.formula ? <p className="mt-1.5 font-mono text-[11px] font-bold text-slate-900 dark:text-amber-100">{b.formula}</p> : null}
          {b.overview ? <p className="mt-1.5">{b.overview}</p> : null}
          {expandTeacherNote(b.teacherNote) ? (
            <div className="mt-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-2.5 text-[11.5px] leading-relaxed">
              <strong>🎓 Hinglish Teacher Breakdown:</strong> <RichText text={expandTeacherNote(b.teacherNote)} />
            </div>
          ) : null}
          {(b.detailedSections || []).slice(0, 2).map((sec, i) => (
            <div key={i} className="mt-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
              <strong className="text-[11.5px] text-slate-900 dark:text-white">{detailedSectionHeading(b, i)}:</strong>{' '}
              <RichText text={sec.body} />
            </div>
          ))}
          {(b.children || []).length ? (
            <ul className="mt-2 space-y-1 pl-4">
              {(b.children || []).map((c) => (
                <li key={c.id}>
                  <span className="font-bold text-slate-900 dark:text-white">{c.title}</span>
                  {c.formula ? <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400"> — {c.formula}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}

function QuizBody({ chapter, onNew }: { chapter: MindChapter; onNew: () => void }) {
  const [qs] = useState(() => buildMindQuiz(chapter));
  const [answered, setAnswered] = useState<Record<number, string>>({});
  const score = qs.reduce((acc, q, i) => acc + (answered[i] === q.correct ? 1 : 0), 0);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-end gap-2">
        <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
          Score: {score}/{qs.length}
        </span>
        <Button type="button" variant="secondary" size="sm" onClick={onNew}>
          New 5 Qs
        </Button>
      </div>
      {qs.map((q, qi) => {
        const ans = answered[qi];
        return (
          <div key={qi} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="text-xs font-extrabold text-slate-900 dark:text-white">{q.prompt}</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.opts.map((opt, oi) => {
                let cls = 'border-slate-300 bg-white hover:border-violet-500 dark:border-slate-600 dark:bg-slate-900';
                if (ans !== undefined) {
                  if (opt === q.correct) cls = 'border-emerald-500 bg-emerald-500/15 font-bold text-emerald-800 dark:text-emerald-200';
                  else if (opt === ans) cls = 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200';
                  else cls = 'border-slate-300 bg-white opacity-60 dark:border-slate-600 dark:bg-slate-900';
                }
                return (
                  <TemplateButton
                    key={oi}
                    type="button"
                    disabled={ans !== undefined}
                    onClick={() => setAnswered((prev) => (prev[qi] !== undefined ? prev : { ...prev, [qi]: opt }))}
                    className={`rounded-lg border px-3 py-2 text-left font-mono text-[11px] transition ${cls} disabled:cursor-default`}
                  >
                    {opt}
                  </TemplateButton>
                );
              })}
            </div>
            {ans !== undefined ? (
              <div className={`rounded-lg border p-2.5 text-[11px] leading-relaxed ${ans === q.correct ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-amber-500/40 bg-amber-500/10'}`}>
                <strong>{ans === q.correct ? '✓ Bilkul Sahi!' : `✗ Sahi Answer: ${q.correct}`}</strong>
                <br />
                {q.explain}
              </div>
            ) : null}
          </div>
        );
      })}
      {!qs.length ? <p className="text-sm text-slate-500 dark:text-slate-400">Is chapter mein quiz ke liye formulas nahi mile.</p> : null}
    </div>
  );
}

function FlashcardModal({
  chapter,
  mastered,
  onMark,
  onClose,
}: {
  chapter: MindChapter;
  mastered: Record<string, boolean>;
  onMark: (id: string, value: boolean) => void;
  onClose: () => void;
}) {
  const nodes = useMemo(() => deckNodes(chapter), [chapter]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [startedAt] = useState(() => new Set<string>());

  const current = nodes[Math.min(idx, Math.max(0, nodes.length - 1))] || null;
  const doneCount = nodes.filter((n) => mastered[n.id]).length;

  const advance = () => {
    setFlipped(false);
    setIdx((prev) => (nodes.length ? (prev + 1) % nodes.length : 0));
  };

  useEffect(() => {
    startedAt.add(current?.id || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  return (
    <ModalShell title="Flashcards" subtitle={`${chapter.num}: ${chapter.title}`} onClose={onClose} maxWidthClass="max-w-lg">
      {current ? (
        <div>
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Card {Math.min(idx + 1, nodes.length)} of {nodes.length} · {doneCount} mastered
          </div>
          <div className="mt-3 min-h-[190px] rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-lg font-extrabold text-slate-900 dark:text-white" style={{ fontFamily: SKETCH_FONT }}>
              {current.title}
            </div>
            {flipped ? (
              <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {current.formula ? (
                  <div className="rounded-lg border border-amber-400/50 bg-amber-100/70 px-3 py-2 font-mono text-[11px] font-bold text-slate-900 dark:bg-amber-400/15 dark:text-amber-100">
                    {current.formula}
                  </div>
                ) : null}
                {current.overview ? <p>{current.overview}</p> : null}
                {current.detailedSections?.[0]?.body ? (
                  <RichText text={current.detailedSections[0].body} className="block" />
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Formula yaad karo, phir answer flip karke check karo.
              </p>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="button" variant="primary" size="sm" onClick={() => setFlipped((f) => !f)}>
              {flipped ? 'Show Question' : 'Show Answer'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                onMark(current.id, false);
                advance();
              }}
            >
              Still learning
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => {
                onMark(current.id, true);
                advance();
              }}
            >
              <Check size={14} aria-hidden="true" /> I know this ✓
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">Is chapter mein abhi flashcards nahi hain.</p>
      )}
    </ModalShell>
  );
}

