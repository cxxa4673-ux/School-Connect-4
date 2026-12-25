import { AI_HISTORY_SWEEP_MS, isRecentAiHistory, pruneStudyHistory } from '../../lib/aiHistoryRetention';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, useInsideMobileShell, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobilePillStrip, MobileSectionTitle, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  AlignLeft,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileQuestion,
  FileText,
  History,
  KeyRound,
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
  STUDY_TOOL_IDS,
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
  loadLastSelection,
  saveLastSelection,
} from '../../lib/studyToolOptions';
import { freeaiTts } from '../../services/freeaiService';
import { getStorageMode } from '../../lib/config';
import { runStudyTool, type StudyFlashcard, type StudyQuizQuestion, type StudyResult } from '../../services/freeaiStudyService';
import { renderRichText } from '../../utils/mathRenderer';
import { AiAnswerBody } from '../../utils/richBlocks';
import { copyText } from '../../lib/clipboard';
import { rearmTimer } from '../../lib/dismissTimer';
import { PageLoadFade, StaggerItem, StaggerList, buttonSpring, cardSpring } from '../ui/animations';
import type { SubjectName } from '../../types';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { STUDY_TOPIC_MAX_CHARS } from '../../lib/aiTimeBudget';
import { AI_UNAVAILABLE, forViewer, userFacingMessage } from '../../lib/userFacingError';
import { Button } from '../ui/Button';
import { bandForClass } from '../../lib/monetization';
import {
  loadUserSubscription,
  checkAndConsumeAiQuota,
} from '../../services/monetizationService';
import {
  retestSavedByokKey,
  settleAiReplyKeySource,
  verifyAndSaveByokKey,
} from '../../services/byokKeyService';
import { createDefaultUserSubscription } from '../../lib/monetization';
import { describeAiKeySource, describeSavedKeyStatus, type AiKeyBadge } from '../../lib/aiKeySource';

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
 *
 * Animation: uses the app's shared motion primitives (page fade, spring
 * buttons, stagger lists) and honours `prefers-reduced-motion`.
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
  'w-full bg-slate-900/60 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition';

// Every study tool is one option in the same selector, not a different kind
// of button. Keeping a single geometry here prevents long names/descriptions
// (for example “Step-by-Step Solve”) from creating a visibly uneven picker.
const toolTileCls =
  'relative h-full min-h-28 w-full flex-col items-start justify-start rounded-2xl border border-transparent p-3 text-left transition-[background-color,box-shadow]';
const labelCls = 'block text-slate-400 mb-1.5 text-xs font-semibold uppercase tracking-wide';

const KNOWN_SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
const toFlashcardSubject = (value: string): SubjectName | 'General' =>
  (KNOWN_SUBJECTS as string[]).includes(value) ? (value as SubjectName) : 'General';

const ADD_NEW = '__add_new__';

// ---------------------------------------------------------------------------
// Rich-text rendering: markdown blocks + LaTeX (KaTeX), no raw HTML.
//
// This used to be a second, slightly different block parser living inside this
// file — two renderers over one model output, so a `| a | b |` table or a
// multi-line `$$` block looked different depending on which screen showed it.
// It is now the shared renderer (`utils/richBlocks.tsx`): shared roles follow
// their light/dark theme, while the original student panel stays dark.
// ---------------------------------------------------------------------------
function StudyMarkdown({ text, themeAware = false }: { text: string; themeAware?: boolean }) {
  return <AiAnswerBody text={text} tone={themeAware ? 'auto' : 'dark'} />;
}

// ---------------------------------------------------------------------------
// Quiz result — options animate on tap, the explanation slides in, the score
// bar springs to its new width.
// ---------------------------------------------------------------------------
function QuizView({ questions }: { questions: StudyQuizQuestion[] }) {
  const reduceMotion = useReducedMotion();
  const [picked, setPicked] = useState<Record<number, number>>({});
  const attempted = Object.keys(picked).length;
  const score = Object.entries(picked).filter(([q, a]) => questions[Number(q)]?.answerIndex === Number(a)).length;
  const pct = questions.length ? (score / questions.length) * 100 : 0;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
          <span>
            {attempted} / {questions.length} attempted
          </span>
          <motion.span
            key={score}
            initial={reduceMotion ? undefined : { scale: 1 }}
            animate={reduceMotion ? undefined : { scale: [1, 1.18, 1] }}
            transition={{ duration: 0.35 }}
            className="font-bold text-slate-100"
          >
            Score: {score}/{attempted || 0}
          </motion.span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-700/70">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-blue-500"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 20 }}
          />
        </div>
      </div>

      {questions.map((q, qi) => {
        const chosen = picked[qi];
        const answered = chosen !== undefined;
        return (
          <motion.div
            key={qi}
            initial={reduceMotion ? undefined : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduceMotion ? 0 : qi * 0.05, duration: 0.3 }}
            className={`${cardCls} p-4`}
          >
            <div className="text-sm font-semibold text-slate-100 mb-3">
              <span className="text-slate-500 mr-1.5">Q{qi + 1}.</span>
              {renderRichText(q.question)}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options.map((opt, oi) => {
                const isCorrect = oi === q.answerIndex;
                const isChosen = chosen === oi;
                const reveal = answered;
                const tone = !reveal
                  ? 'border-slate-700 hover:border-blue-400 text-slate-300'
                  : isCorrect
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-200'
                  : isChosen
                  ? 'border-rose-500 bg-rose-500/10 text-rose-200'
                  : 'border-slate-800 text-slate-500';
                return (
                  <Button
                    stateful
                    key={oi}
                    data-ai-quiz-option
                    type="button"
                    disabled={answered}
                    onClick={() => setPicked((prev) => ({ ...prev, [qi]: oi }))}
                    whileHover={answered || reduceMotion ? undefined : { scale: 1.02 }}
                    whileTap={answered || reduceMotion ? undefined : { scale: 0.97 }}
                    animate={reveal && isChosen && !reduceMotion ? { scale: [1, 1.04, 1] } : undefined}
                    // A keyframe animation (1 → 1.04 → 1) must NOT use a spring:
                    // motion throws "Only two keyframes currently supported with
                    // spring and inertia". Tween for the pulse, spring for taps.
                    transition={reveal && isChosen && !reduceMotion ? { duration: 0.35, ease: 'easeOut' } : buttonSpring}
                    className={`text-left text-sm rounded-xl border px-3 py-2.5 transition-colors ${tone}`}
                  >
                    <span className="font-semibold mr-2 text-slate-500">{String.fromCharCode(65 + oi)}.</span>
                    {renderRichText(opt)}
                    {reveal && isCorrect && <Check className="inline w-4 h-4 ml-1.5 text-emerald-400" />}
                  </Button>
                );
              })}
            </div>

            <AnimatePresence initial={false}>
              {answered && q.explanation && (
                <motion.div
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  animate={reduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden text-xs text-slate-400"
                >
                  <div className="mt-3 border-t border-slate-700 pt-2.5">
                    <span className="font-semibold text-slate-300">Explanation: </span>
                    {renderRichText(q.explanation)}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}

      {attempted > 0 && (
        <Button variant="ghost" type="button" onClick={() => setPicked({})}>
          <RotateCcw className="w-3.5 h-3.5" /> Retry quiz
        </Button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Flashcards — a real 3D flip (rotateY) with backface-hidden faces.
// ---------------------------------------------------------------------------
function FlashcardsView({
  cards,
  onSave,
  autoSavedCount,
  autoSavedDeck,
  onOpenDeck,
}: {
  cards: StudyFlashcard[];
  onSave: (cards: StudyFlashcard[]) => number;
  autoSavedCount?: number | null;
  autoSavedDeck?: string | null;
  onOpenDeck?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [saved, setSaved] = useState<number | null>(autoSavedCount ?? null);

  useEffect(() => {
    if (typeof autoSavedCount === 'number') setSaved(autoSavedCount);
  }, [autoSavedCount]);

  return (
    <div className="space-y-4">
      <StaggerList className="grid gap-3 sm:grid-cols-2">
        {cards.map((card, idx) => (
          <StaggerItem key={idx}>
            <div style={{ perspective: 1200 }} className="w-full">
              <Button
                stateful
                type="button"
                onClick={() => setFlipped((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                whileHover={reduceMotion ? undefined : { y: -4 }}
                transition={cardSpring}
                animate={{ rotateY: flipped[idx] ? 180 : 0 }}
                style={{ transformStyle: 'preserve-3d', position: 'relative' }}
                className="relative block h-[150px] w-full text-left"
              >
                {/* Front */}
                <div
                  style={{ backfaceVisibility: 'hidden' }}
                  className={`absolute inset-0 ${cardCls} p-4 flex flex-col justify-between hover:border-blue-500/60`}
                >
                  <p className="text-sm font-semibold text-slate-100">{renderRichText(card.front)}</p>
                  <p className="text-xs text-slate-500">Tap to reveal answer ↻</p>
                </div>
                {/* Back */}
                <div
                  style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  className={`absolute inset-0 ${cardCls} p-4 flex flex-col justify-center border-blue-500/50`}
                >
                  <p className="text-sm leading-relaxed text-slate-200">{renderRichText(card.back)}</p>
                  {card.formula && (
                    <p className="mt-2 text-xs text-emerald-300">{renderRichText(card.formula)}</p>
                  )}
                </div>
              </Button>
            </div>
            <span className="mt-2 inline-block rounded-full bg-slate-900/70 border border-slate-700 px-2 py-0.5 text-xs font-semibold text-slate-400">
              {card.difficulty || 'Frequently Asked'}
            </span>
          </StaggerItem>
        ))}
      </StaggerList>

      <div className="flex flex-wrap items-center gap-2">
        {saved === null && (
          <Button variant="secondary" type="button" onClick={() => setSaved(onSave(cards))}>
            <Layers className="w-3.5 h-3.5" /> Save all to my deck
          </Button>
        )}
        <AnimatePresence>
          {saved !== null && (
            <motion.span
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="inline-flex flex-wrap items-center gap-2 text-xs text-emerald-300"
              data-testid="flashcards-saved-banner"
            >
              {saved} cards saved{autoSavedDeck ? ` to “${autoSavedDeck}”` : ''} — available in Revision Hub.
              {onOpenDeck && (
                <Button variant="ghost"
                  type="button"
                  onClick={onOpenDeck}
                  className="rounded-full border border-emerald-500/40 bg-emerald-600/20 px-2.5 py-0.5 text-xs font-bold text-emerald-100 hover:bg-emerald-600/30"
                >
                  Open in Revision Hub
                </Button>
              )}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loading skeleton — shimmering bars, not a dead grey box.
// ---------------------------------------------------------------------------
function ResultSkeleton({ elapsedSeconds = 0 }: { elapsedSeconds?: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className={`${cardCls} p-5 space-y-3`}
      aria-busy="true"
      aria-live="polite"
      aria-label="AI answer aa raha hai"
    >
      {/*
        A big question takes 20-45s, and a plain shimmer for 45 seconds reads as
        "the tool is stuck" — which is how a student ends up tapping Generate
        again and cancelling the very answer that was about to arrive. A counted
        timer plus an honest expectation keeps them waiting.
      */}
      <p className="text-xs text-slate-400">
        {elapsedSeconds < 6
          ? 'Sawal padh raha hai…'
          : elapsedSeconds < 20
          ? `Jawab ban raha hai… ${elapsedSeconds}s`
          : `Bade sawal me time lagta hai — ${elapsedSeconds}s ho gaye, kuch aur second ruko (tab band kar dein to answer aa hi nahi payega).`}
      </p>
      {[100, 92, 78, 60].map((width, i) => (
        <div key={i} className="relative h-3 overflow-hidden rounded bg-slate-700/50" style={{ width: `${width}%` }}>
          {!reduceMotion && (
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-500/40 to-transparent"
              initial={{ x: '-100%' }}
              animate={{ x: '100%' }}
              transition={{ repeat: Infinity, duration: 1.3, ease: 'linear', delay: i * 0.12 }}
            />
          )}
        </div>
      ))}
    </motion.div>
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
    return saveHistory(userId, Array.isArray(parsed) ? parsed : []);
  } catch {
    return [];
  }
}

function saveHistory(userId: string | undefined, entries: HistoryEntry[]): HistoryEntry[] {
  const next = pruneStudyHistory(entries).slice(0, HISTORY_MAX);
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(HISTORY_KEY(userId), JSON.stringify(next));
  } catch {
    /* storage unavailable — history just won't persist */
  }
  return next;
}

/* ── Quota-error detector ───────────────────────────────────────────────
 * Matches the server's 429 messages ("You have used … of the … AI tokens
 * allowed today …", "AI request rate limit reached …"), the monetization
 * service's "quota" / "limit" / "exceeded" reasons, and community-key
 * cooldown notices. Anything else (network errors, provider 500s, bad input)
 * stays a plain error and does NOT surface the BYOK panel.
 */
// Quota error detection is shared with the AI chat assistant — see src/lib/quotaError.ts
import { isQuotaExhaustionError } from '../../lib/quotaError';

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export const AIStudyTools: React.FC = () => {
  const { currentUser, institution, syllabus, testAttempts, questions, childMirror, childDisplayName, setCurrentView } = useApp();
  const { addFlashcard } = useStudy();
  const reduceMotion = useReducedMotion();

  const userId = currentUser?.id;

  /* BYOK eligibility: Class 9+ students and teachers only.
   * Class 1-8 students must never see the BYOK button/drawer. */
  const canUseByok =
    currentUser?.role === 'teacher' ||
    (currentUser?.role === 'student' && bandForClass(currentUser.standardClass) === 'senior');

  /** Current user's subscription state (for BYOK key status display). */
  const sub = userId ? loadUserSubscription(userId) : createDefaultUserSubscription(userId);
  /**
   * What we PROVED about the saved key (or that nothing was ever proved).
   * "Active ✓" used to be printed for any string in storage — including a key
   * the student had already deleted in Google AI Studio.
   */
  const savedKeyStatus = describeSavedKeyStatus(sub.byokKeyStatus);

  const [toolId, setToolId] = useState<StudyToolId>('explain');
  const [subject, setSubject] = useState('');
  const [level, setLevel] = useState('');
  const [topic, setTopic] = useState('');
  /** Seconds since Generate was pressed, shown while the answer is building. */
  const [elapsed, setElapsed] = useState(0);
  const [language, setLanguage] = useState<StudyLanguageId>('hinglish');
  const [count, setCount] = useState(5);
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(currentUser?.role);
  const nestedInShell = useInsideMobileShell();

  const [custom, setCustom] = useState(() => loadCustomOptions(userId));
  const [addingSubject, setAddingSubject] = useState(false);
  const [addingLevel, setAddingLevel] = useState(false);
  const [subjectDraft, setSubjectDraft] = useState('');
  const [levelDraft, setLevelDraft] = useState('');

  const [busy, setBusy] = useState(false);
  /** Controller for the request currently in flight (if any). */
  const inFlightRef = useRef<AbortController | null>(null);
  /**
   * Whether the server actually has a working AI provider. Without this the
   * student only finds out after clicking Generate and waiting — so the page
   * asks once, quietly, and says so up front when nothing is configured.
   */
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; model?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  /* ── Inline BYOK (Bring Your Own Key) panel state ───────────────── */
  /** True when the current error looks like a quota/rate-limit exhaustion. */
  const isQuotaError = error ? isQuotaExhaustionError(error) : false;
  /** Whether the BYOK drawer is open inside the AI tool (not the dashboard). */
  const [showByokDrawer, setShowByokDrawer] = useState(false);
  const [byokKeyDraft, setByokKeyDraft] = useState('');
  /**
   * Sharing a personal API key with the pool is OPT-IN.
   *
   * It used to default to on, so pasting your own key (which the panel promises
   * will answer "up to 200 a day") quietly donated it to a global pool where
   * every other user spends it. The pool counter is not Google's quota, so
   * someone else's usage silently ate the allowance the user was promised — for
   * a credential they may be paying for.
   */
  const [byokShareCommunity, setByokShareCommunity] = useState(false);
  const [byokSaving, setByokSaving] = useState(false);
  const [byokSaved, setByokSaved] = useState(false);
  /** Result of the live check — shown under the box (error or success). */
  const [byokNotice, setByokNotice] = useState<{ ok: boolean; text: string; detail?: string; retryable?: boolean } | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [result, setResult] = useState<StudyResult | null>(null);
  const resultAtRef = useRef<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Copying twice quickly must not have the first tick's timer blank the second.
  const copiedTimer = useRef<number | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory(userId));
  const [showHistory, setShowHistory] = useState(false);
  /** How many cards were auto-saved into the Revision Hub for the latest result. */
  const [autoSavedCount, setAutoSavedCount] = useState<number | null>(null);
  const [autoSavedDeck, setAutoSavedDeck] = useState<string | null>(null);

  /**
   * WHICH KEY IS ANSWERING? (same badge as the AI chat)
   *
   * These ten tools spend the `aiTools` allowance and can be answered by the
   * student's own key, a community key, the campus key or the platform key —
   * `checkAndConsumeAiQuota()` decides, and this page used to throw that away.
   * A student who had just added their own key could not tell whether it was
   * being used, and the panel had the same blind spot.
   */
  const [keyBadge, setKeyBadge] = useState<AiKeyBadge | null>(null);
  /**
   * Amber line under the badge when the answer did NOT come from the key the
   * panel promised (dead/deleted key). Without it the label and the answer
   * block contradicted each other — the reported bug.
   */
  const [keyWarning, setKeyWarning] = useState<string | null>(null);
  const quotaUser = currentUser ?? { id: userId || '', role: 'student' as const };
  const refreshKeyBadge = () => {
    // Peek only — showing the source must never spend a tool run.
    setKeyBadge(describeAiKeySource(checkAndConsumeAiQuota(quotaUser, 'aiTools', institution ?? null, false)));
  };

  const tool = studyToolMeta(toolId);

  // Keep the badge honest when the account, its saved key or the campus key
  // changes (all of those are read fresh by the quota engine).
  useEffect(() => {
    refreshKeyBadge();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads live storage
  }, [userId, currentUser?.id, institution?.id]);


  useEffect(() => {
    inFlightRef.current?.abort();
    inFlightRef.current = null;
    setBusy(false);
    resultAtRef.current = null;
    setCustom(loadCustomOptions(userId));
    setHistory(loadHistory(userId));
    setSubject('');
    setTopic('');
    setResult(null);
    setError(null);
  }, [userId]);

  useEffect(() => {
    const sweep = () => {
      setHistory(loadHistory(userId));
      if (resultAtRef.current && !isRecentAiHistory(resultAtRef.current)) {
        resultAtRef.current = null;
        setResult(null);
        setTopic('');
        setAutoSavedCount(null);
        setAutoSavedDeck(null);
      }
    };
    const timer = window.setInterval(sweep, AI_HISTORY_SWEEP_MS);
    window.addEventListener('focus', sweep);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', sweep);
    };
  }, [userId]);

  // Remember the student's last tool / language / count, per account. Subject
  // is intentionally Auto on every visit; Level is derived from the profile.
  const restoredFor = useRef<string | null>(null);
  useEffect(() => {
    if (!userId || restoredFor.current === userId) return;
    restoredFor.current = userId;
    const last = loadLastSelection(userId);
    if (last.toolId && STUDY_TOOLS.some((t) => t.id === last.toolId)) setToolId(last.toolId as StudyToolId);
    if (last.language && STUDY_LANGUAGES.some((l) => l.id === last.language)) {
      setLanguage(last.language as StudyLanguageId);
    }
    if (typeof last.count === 'number' && last.count >= 3 && last.count <= 15) setCount(last.count);
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    saveLastSelection(userId, { toolId, language, count });
  }, [userId, toolId, language, count]);

  // Subjects / levels for THIS learner — derived, never hardcoded.
  // M3: a local-mode parent has no attempts of their own, so the "tested
  // subjects" leg reads the LINKED CHILD's mirrored attempts (Supabase mode
  // already scopes `testAttempts` to the child via RLS).
  const attemptsForSubjects =
    currentUser?.role === 'parent' && getStorageMode() !== 'supabase'
      ? Object.values(childMirror || {}).flatMap((m) => m.testAttempts || [])
      : testAttempts || [];
  const subjects = useMemo(
    () =>
      deriveSubjects(
        {
          profileSubject: currentUser?.subject,
          profileSubjects: currentUser?.subjects,
          syllabusSubjects: (syllabus || []).map((c) => c?.subject),
          // What the learner has actually been tested on, and what the question
          // bank holds — a new account often has an empty syllabus but a full
          // test history, and those subjects are the ones they study.
          attemptSubjects: attemptsForSubjects.flatMap((a) => Object.keys(a?.subjectScores || {})),
          questionSubjects: (questions || []).map((q) => q?.subject),
        },
        custom.subjects
      ),
    [currentUser?.subject, currentUser?.subjects, syllabus, attemptsForSubjects, questions, custom.subjects]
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

  useEffect(() => {
    setSubject((prev) => (prev && subjects.includes(prev) ? prev : ''));
  }, [subjects]);
  useEffect(() => {
    setLevel((prev) => (prev && levels.includes(prev) ? prev : levels[0] || ''));
  }, [levels]);

  /** Quick-start topics, phrased with the student's own subject. */
  const examples = useMemo(() => {
    if (!subject) return [tool.placeholder.replace(/^e\.g\.\s*/, '')];
    const s = subject;
    if (tool.kind === 'quiz') {
      return [`${s} — mixed difficulty quiz`, `${s} numericals only`, `${s} — previous-year style`];
    }
    if (tool.kind === 'flashcards') {
      return [`${s} key formulae`, `${s} definitions`, `${s} — high-yield facts`];
    }
    return [`${s} ka quick revision`, `${s} — most asked questions`, `${s} me common mistakes`];
  }, [tool.kind, tool.placeholder, subject]);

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
      return result.flashcards
        .map((c, i) => `Card ${i + 1}\nQ: ${c.front}\nA: ${c.back}${c.formula ? `\nFormula: ${c.formula}` : ''}`)
        .join('\n\n');
    }
    return '';
  }, [result]);

  useEffect(() => {
    if (!busy) {
      setElapsed(0);
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  const generate = async () => {
    if (!topic.trim() || busy) return;
    // Abandon any in-flight answer: without this, a request that eventually
    // resolves later overwrites whatever the student asked for next.
    inFlightRef.current?.abort();
    const controller = new AbortController();
    inFlightRef.current = controller;
    setBusy(true);
    setError(null);
    setResult(null);
    setCopied(false);
    setAutoSavedCount(null);
    setAutoSavedDeck(null);
    try {
      /**
       * Spend the plan's AI-tools allowance, exactly like the chat assistant.
       *
       * These ten tools are a separate quota (`aiStudyToolsLimits`) from chat and
       * used to run on the platform key with no accounting at all: the
       * "3 tools/day free / 15 paid" the pricing page advertises never applied,
       * and a student's own key was never used here either. Peek first, spend
       * only after an answer arrives, so a failed run costs nothing.
       */
      const quota = checkAndConsumeAiQuota(currentUser ?? { id: userId || '', role: 'student' }, 'aiTools', institution ?? null, false);
      // The source that will answer THIS run, not a guess from stored keys.
      setKeyBadge(describeAiKeySource(quota));
      if (!quota.allowed) {
        setError(
          quota.reason ||
            'Aaj ke AI Study Tools ka quota poora ho gaya. Apni free AI key add karein, ya kal dobara try karein.',
        );
        setBusy(false);
        return;
      }
      const data = await runStudyTool({
        task: toolId,
        subject,
        level,
        topic: topic.trim(),
        language,
        count: tool.countable ? count : undefined,
      }, { signal: controller.signal, byokKey: quota.byokKey });
      if (controller.signal.aborted || inFlightRef.current !== controller) return;
      // Two independent facts, both needed: the run happened now (history
      // retention) and it counted against the quota (the call above only
      // CHECKED the quota; charging it is what makes the daily cap real).
      resultAtRef.current = new Date().toISOString();
      // Charge the run, then make the badge honest about what ACTUALLY answered.
      // `data.keySource` comes from the server: `byok` only when the caller's key
      // produced this answer. A mismatch refunds the BYOK unit, charges the plan
      // and marks the stored key invalid (see settleAiReplyKeySource).
      const charged = checkAndConsumeAiQuota(quotaUser, 'aiTools', institution ?? null, true);
      const settled = settleAiReplyKeySource({
        user: currentUser ?? quotaUser,
        kind: 'aiTools',
        peeked: charged,
        actual: data.keySource,
        keyError: data.keyError,
        institution: institution ?? null,
      });
      setKeyBadge(settled.badge);
      setKeyWarning(settled.warning ?? null);
      setResult(data);
      // Persist flashcard decks into Revision Hub immediately — previously the
      // AI panel only rendered cards and required a separate "Save all" click,
      // so generated decks never appeared in the study workspace.
      if (data.kind === 'flashcards' && Array.isArray(data.flashcards) && data.flashcards.length > 0) {
        saveCards(data.flashcards, topic.trim().slice(0, 60) || 'AI Study Tools', data.subject);
      }
      const entry: HistoryEntry = {
        id: `${Date.now()}`,
        task: toolId,
        topic: topic.trim(),
        subject,
        level,
        at: new Date().toISOString(),
        result: data,
      };
      setHistory((prev) =>
        saveHistory(userId, [entry, ...prev.filter((h) => h.topic !== entry.topic || h.task !== entry.task)])
      );
    } catch (err) {
      // A cancelled request is not a failure: the student asked for something
      // else (or left the page). Never overwrite the new answer with its error.
      if (controller.signal.aborted || inFlightRef.current !== controller || (err as Error)?.name === 'AbortError') return;
      // Raw exception text reaches `{error}` in a role="alert" below. It can
      // carry the provider's own wording — a missing API key, a quota notice, a
      // model name — which is deployer information, not something a student
      // asked for. Dev panel keeps the full detail; the visitor gets the clean
      // sentence.
      const raw = String((err as Error)?.message || err);
      setError(forViewer(raw, userFacingMessage(raw, AI_UNAVAILABLE)));
    } finally {
      if (inFlightRef.current === controller) {
        inFlightRef.current = null;
        setBusy(false);
      }
    }
  };

  const cancelGeneration = () => {
    inFlightRef.current?.abort();
    inFlightRef.current = null;
    setBusy(false);
  };

  useEffect(() => () => inFlightRef.current?.abort(), []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    fetch('/api/ai/status', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setAiStatus({ configured: Boolean(data.configured), model: typeof data.model === 'string' ? data.model : undefined });
        }
      })
      .catch(() => {
        /* The status line is a courtesy — never let it break the page. */
      })
      .finally(() => clearTimeout(timer));
    return () => controller.abort();
  }, []);

  const copyResult = async () => {
    if (!resultText) return;
    const ok = await copyText(resultText);
    if (ok) {
      setCopied(true);
      rearmTimer(copiedTimer, () => setCopied(false), 2000);
    } else {
      setError('Clipboard access was blocked — select the text and copy it manually.');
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
    if (!resultText || speaking) return;
    setSpeaking(true);
    setError(null);
    try {
      /**
       * "AI Voice Audio" (`aiVoiceTtsLimits`) is an admin-configurable line, and
       * TTS was the one AI call that metered NOTHING: raising the limit in the
       * admin console changed nothing, because no counter ever moved.
       *
       * A limit of 0 means "not metered on this plan" — the dashboard promises
       * free Voice AI and today's default IS 0, so blocking on it would delete a
       * working feature. A positive limit is a real allowance and is enforced.
       * Peek first, charge only once the clip exists.
       */
      const voiceQuota = checkAndConsumeAiQuota(
        quotaUser,
        'aiVoice',
        institution ?? null,
        false,
      );
      const voiceMetered = voiceQuota.dailyLimit > 0;
      if (voiceMetered && !voiceQuota.allowed) {
        setError(
          voiceQuota.reason ||
            'Aaj ke AI Voice clips poore ho gaye. Apni free AI key add karein, ya kal dobara try karein.',
        );
        return;
      }
      // LaTeX dollar-signs are noise for a TTS engine — read them as "formula".
      const plain = resultText.replace(/[$]{1,2}[^$]*[$]{1,2}/g, ' formula ').slice(0, 1200);
      const blob = await freeaiTts(plain);
      if (voiceMetered) {
        checkAndConsumeAiQuota(
          quotaUser,
          'aiVoice',
          institution ?? null,
          true,
        );
      }
      setAudioUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
    } catch (err) {
      // The raw cause (missing key, quota, unknown model) is exactly what the
      // person running the server needs and exactly what a student does not —
      // "set FREEAI_API_KEY" sent learners chasing a key they cannot see. Keep
      // the detail behind the dev gate.
      const rawTts = String((err as Error)?.message || err);
      setError(
        forViewer(
          `Audio nahi ban paya — ${rawTts}`,
          `Audio nahi ban paya — ${userFacingMessage(rawTts, 'thodi der baad phir koshish karein.')}`
        )
      );
    } finally {
      setSpeaking(false);
    }
  };

  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  /**
   * "Sunen" means listen. Building the clip and then leaving a silent player on
   * screen made the student press play a second time, so play it as soon as the
   * clip exists — and if the browser refuses, say so instead of doing nothing.
   */
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!audioUrl) return;
    const el = audioRef.current;
    if (!el) return;
    const started = el.play();
    if (started && typeof started.catch === 'function') {
      started.catch(() => setError('Audio tayyar hai — neeche play dabayein (browser ne auto-play rok diya).'));
    }
  }, [audioUrl]);

  const saveCards = (cards: StudyFlashcard[], deckName?: string, cardSubject = result?.subject || subject): number => {
    const deck = (deckName || topic.trim() || 'AI Study Tools').slice(0, 60);
    let added = 0;
    cards.forEach((card) => {
      const created = addFlashcard({
        front: card.front,
        back: card.back,
        formula: card.formula,
        deck,
        subject: toFlashcardSubject(cardSubject),
        difficulty: card.difficulty,
      });
      if (created) added += 1;
    });
    if (added > 0) {
      setAutoSavedCount(added);
      setAutoSavedDeck(deck);
      // Remember which deck the student should open in Revision Hub.
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem('sc_last_ai_deck', deck);
        }
      } catch {
        /* ignore */
      }
    }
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

  return (<>
    {isMobileViewport && (
      <MobileShell tone={tone}>
        {!nestedInShell && <MobileSectionTitle tone={tone}>AI Study Tools</MobileSectionTitle>}
        <div className="grid grid-cols-2 gap-2">
          {STUDY_TOOL_IDS.map((id) => {
            const meta = studyToolMeta(id);
            const Icon = ICONS[id] || Sparkles;
            const active = toolId === id;
            return (
              <MobileTap key={id} type="button" aria-pressed={active} onClick={() => setToolId(id as StudyToolId)} className={`p-3 text-left ${MOBILE_TONES[tone].card} ${active ? 'ring-2 ring-sky-400' : ''}`}>
                <span className="flex items-center gap-2">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${MOBILE_TONES[tone].accentSoft}`}><Icon className="h-3.5 w-3.5" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold">{meta.label}</span>
                    <span className={`block truncate sc-text-10 ${MOBILE_TONES[tone].muted}`}>{meta.hint}</span>
                  </span>
                </span>
              </MobileTap>
            );
          })}
        </div>
        <MobileCard tone={tone} className="space-y-2 !p-3">
        {addingSubject ? (
          <div className="flex gap-2">
            <MobileInput tone={tone} placeholder="e.g. Computer Science" value={subjectDraft} onChange={(e) => setSubjectDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commitSubject(); }} />
            <MobileButton tone={tone} variant="solid" onClick={commitSubject}>Add</MobileButton>
            <MobileButton tone={tone} variant="ghost" onClick={() => setAddingSubject(false)}>Cancel</MobileButton>
          </div>
        ) : (
          <MobileSelect tone={tone} value={subject} onChange={(e) => { if (e.target.value === ADD_NEW) setAddingSubject(true); else setSubject(e.target.value); }} aria-label="Subject">
            <option value="">Auto — question ke hisaab se</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            <option value={ADD_NEW}>+ Add new subject…</option>
          </MobileSelect>
        )}
        {addingLevel ? (
          <div className="flex gap-2">
            <MobileInput tone={tone} placeholder="e.g. Class 12" value={levelDraft} onChange={(e) => setLevelDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commitLevel(); }} />
            <MobileButton tone={tone} variant="solid" onClick={commitLevel}>Add</MobileButton>
            <MobileButton tone={tone} variant="ghost" onClick={() => setAddingLevel(false)}>Cancel</MobileButton>
          </div>
        ) : (
          <MobileSelect tone={tone} value={level} onChange={(e) => { if (e.target.value === ADD_NEW) setAddingLevel(true); else setLevel(e.target.value); }} aria-label="Level">
            <option value="">Auto — level</option>
            {levels.map((l) => <option key={l} value={l}>{l}</option>)}
            <option value={ADD_NEW}>+ Add new level…</option>
          </MobileSelect>
        )}
        <MobileInput tone={tone} placeholder="Topic (required)" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <div className="flex gap-2">
          <MobileSelect tone={tone} value={language} onChange={(e) => setLanguage(e.target.value as StudyLanguageId)}>
            {STUDY_LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </MobileSelect>
          {studyToolMeta(toolId).countable && (
            <MobileSelect tone={tone} value={String(count)} onChange={(e) => setCount(Math.max(1, Math.min(20, Number(e.target.value) || 5)))}>
              {[3, 5, 8, 10, 15].map((n) => <option key={n} value={n}>{n} items</option>)}
            </MobileSelect>
          )}
        </div>
        <MobileButton tone={tone} variant="solid" full onClick={() => void generate()} disabled={busy || !topic.trim()}>{busy ? `Generating… ${elapsed}s` : 'Generate with AI'}</MobileButton>
        </MobileCard>
        {error && <p className="sc-text-11 text-rose-500" role="alert">{error}</p>}
        {result && (
          <MobileCard tone={tone} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <MobileSectionTitle tone={tone}>{studyToolMeta(result.task || toolId).label}</MobileSectionTitle>
              <MobileBadge tone={tone}>{resultText.length} chars</MobileBadge>
            </div>
            <div className="flex flex-wrap gap-2">
              <MobileButton tone={tone} variant="ghost" onClick={() => void copyResult()}>{copied ? 'Copied' : 'Copy'}</MobileButton>
              <MobileButton tone={tone} variant="ghost" onClick={downloadResult}>Download .txt</MobileButton>
              <MobileButton tone={tone} variant="ghost" onClick={() => void speakResult()} disabled={speaking}>{speaking ? 'Ban raha hai…' : 'Listen'}</MobileButton>
            </div>
            {audioUrl && <audio controls src={audioUrl} className="w-full" />}
            {result.truncated && <p className="sc-text-11 text-amber-500">Ye answer output limit par ruk gaya — aakhir me kuch chhoot sakta hai.</p>}
            {result.text && <div className="sc-text-11"><StudyMarkdown text={result.text} themeAware={currentUser?.role === 'teacher' || currentUser?.role === 'parent' || currentUser?.role === 'institution_admin'} /></div>}
            {result.questions && <QuizView questions={result.questions} />}
            {result.flashcards && (
              <FlashcardsView
                key={`${result.task}-${topic}`}
                cards={result.flashcards}
                onSave={saveCards}
                autoSavedCount={autoSavedCount}
                autoSavedDeck={autoSavedDeck}
                onOpenDeck={() => { if (autoSavedDeck) sessionStorage.setItem('sc_last_ai_deck', autoSavedDeck); setCurrentView('revision-hub' as never); }}
              />
            )}
          </MobileCard>
        )}
        {history.length > 0 && (
          <MobileCard tone={tone} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <MobileSectionTitle tone={tone}>Recent history</MobileSectionTitle>
              <MobileButton tone={tone} variant="ghost" onClick={() => setShowHistory((v) => !v)}>{showHistory ? 'Hide' : 'Show'}</MobileButton>
            </div>
            {showHistory && history.map((entry) => (
              <MobileRowCard key={entry.id} tone={tone} title={entry.topic} sub={`${studyToolMeta(entry.task).label}${entry.subject ? ` \u00b7 ${entry.subject}` : ''}`} right={
                <MobileButton tone={tone} variant="ghost" onClick={() => {
                  cancelGeneration();
                  if (!isRecentAiHistory(entry.at)) {
                    setHistory(loadHistory(userId));
                    return;
                  }
                  setToolId(entry.task);
                  setSubject(entry.subject);
                  setLevel(entry.level);
                  setTopic(entry.topic);
                  resultAtRef.current = entry.at;
                  setResult(entry.result);
                  setError(null);
                }}>Open</MobileButton>
              } />
            ))}
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <PageLoadFade className="space-y-5">
      {/* Header */}
      <motion.div
        className="ai-study-intro relative overflow-hidden rounded-2xl border border-slate-700/60 bg-gradient-to-br from-blue-600/20 via-slate-800/60 to-purple-600/20 p-5"
        initial={reduceMotion ? undefined : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h2 className="relative text-xl font-extrabold text-white flex items-center gap-2">
          <motion.span
            animate={reduceMotion ? undefined : { rotate: [0, 12, -8, 0] }}
            transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut' }}
            className="inline-flex"
          >
            <Sparkles className="text-blue-300" />
          </motion.span>
          AI Study Tools
        </h2>
        <p className="relative text-sm text-slate-300 mt-1.5">
          {currentUser?.role === 'parent'
            ? `${childDisplayName} ke liye subject, level aur topic chuno — Explain, Quiz, Notes, Flashcards jaise tools se turant study material ban jayega, jise aap bachche ke saath revise kar sakte ho.`
            : 'Topic likho — subject Auto rahega, ya khud subject aur level chuno — Explain, Quiz, Notes, Flashcards jaise tools se turant study material ban jayega.'}
        </p>
        {currentUser && (
          <div className="relative mt-3 flex flex-wrap gap-1.5 text-xs">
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
            {keyBadge && (
              <span
                data-ai-key-source={keyBadge.source}
                title={`${keyBadge.label} — ${keyBadge.detail}. ${keyBadge.title}`}
                aria-label={`AI key in use: ${keyBadge.label}, ${keyBadge.detail}`}
                className="inline-flex items-center gap-1 rounded-full border border-slate-600 bg-slate-900/70 px-2.5 py-1 text-xs text-slate-200"
              >
                <KeyRound className="w-3 h-3" aria-hidden="true" />
                <span className="font-semibold">{keyBadge.label}</span>
                <span className="text-slate-400">· {keyBadge.detail}</span>
              </span>
            )}
          </div>
        )}
        {(keyWarning || keyBadge?.warning) && (
          <p
            data-ai-key-warning
            className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200"
          >
            ⚠️ {keyWarning || keyBadge?.warning}
          </p>
        )}
      </motion.div>

      {/* Tool picker — staggered in, with a sliding active ring. `auto-rows-fr`
          plus the shared tile class keeps every option the same size, even when
          a label or description wraps onto more lines. */}
      <StaggerList className="grid auto-rows-fr grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {STUDY_TOOLS.map((t) => {
          const Icon = ICONS[t.id];
          const active = t.id === toolId;
          return (
            <StaggerItem key={t.id} className="h-full">
              <Button
                stateful
                wrap
                type="button"
                data-study-tool={t.id}
                aria-pressed={active}
                onClick={() => {
                  cancelGeneration();
                  setToolId(t.id);
                  setTopic('');
                  setAutoSavedCount(null);
                  setAutoSavedDeck(null);
                  setResult(null);
                  setError(null);
                }}
                whileHover={reduceMotion ? undefined : { y: -4 }}
                whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                transition={cardSpring}
                className={`${toolTileCls} ${
                  active
                    ? 'bg-blue-600/15 shadow-md shadow-blue-900/20'
                    : 'bg-slate-800/50 shadow-sm shadow-slate-950/5 hover:bg-slate-800/75 hover:shadow-md'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="study-tool-active"
                    transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-2xl ring-2 ring-blue-400/70"
                  />
                )}
                <motion.span
                  className="inline-block mb-1.5"
                  whileHover={reduceMotion ? undefined : { rotate: [0, -10, 10, 0] }}
                  transition={{ duration: 0.4 }}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-blue-300' : 'text-slate-400'}`} />
                </motion.span>
                <p className={`text-sm font-bold ${active ? 'text-white' : 'text-slate-200'}`}>{t.label}</p>
                <p className="text-xs text-slate-400 mt-0.5 leading-snug">{t.hint}</p>
              </Button>
            </StaggerItem>
          );
        })}
      </StaggerList>

      {/* Form */}
      <motion.div
        className={`${cardCls} p-5 space-y-4`}
        data-ai-study-form
        initial={reduceMotion ? undefined : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
      >
        <div className="grid gap-4 md:grid-cols-3">
          {/* Subject */}
          <div>
            <label className={labelCls} htmlFor="ai-study-subject">
              Subject
            </label>
            <AnimatePresence mode="wait" initial={false}>
              {addingSubject ? (
                <motion.div
                  key="add-subject"
                  initial={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="flex gap-2"
                >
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
                  <Button variant="primary" type="button" onClick={commitSubject}>
                    Add
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    aria-label="Cancel adding subject"
                    onClick={() => {
                      setAddingSubject(false);
                      setSubjectDraft('');
                    }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </motion.div>
              ) : (
                <motion.select
                  key="select-subject"
                  id="ai-study-subject"
                  initial={reduceMotion ? undefined : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className={inputCls}
                  value={subject}
                  onChange={(e) => {
                    if (e.target.value === ADD_NEW) setAddingSubject(true);
                    else setSubject(e.target.value);
                  }}
                >
                  <option value="">Auto — question ke hisaab se</option>
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  <option value={ADD_NEW}>+ Add new subject…</option>
                </motion.select>
              )}
            </AnimatePresence>
            <p className="mt-1.5 text-xs text-slate-500">
              Auto mein AI har question se subject pehchanega. Aap chahein to khud bhi chun sakte hain.
            </p>
          </div>

          {/* Level */}
          <div>
            <label className={labelCls} htmlFor="ai-study-level">
              Level / Class
            </label>
            <AnimatePresence mode="wait" initial={false}>
              {addingLevel ? (
                <motion.div
                  key="add-level"
                  initial={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="flex gap-2"
                >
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
                  <Button variant="primary" type="button" onClick={commitLevel}>
                    Add
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    aria-label="Cancel adding level"
                    onClick={() => {
                      setAddingLevel(false);
                      setLevelDraft('');
                    }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </motion.div>
              ) : (
                <motion.select
                  key="select-level"
                  id="ai-study-level"
                  initial={reduceMotion ? undefined : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.18 }}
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
                </motion.select>
              )}
            </AnimatePresence>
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

        {aiStatus && !aiStatus.configured && (
          <p
            role="status"
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200"
          >
            {isDevPanelEnabled() ? (
              <>
                AI is server par abhi configured nahi hai — Generate dabane par jawab nahi aayega. Admin ko
                <code className="mx-1 font-mono text-amber-100">FREEAI_API_KEY</code> (ya GEMINI_API_KEY / NVIDIA_API_KEY)
                .env me set karke server restart karna hoga.
              </>
            ) : (
              <>
                AI tools are temporarily unavailable, so Generate will not return an answer right now.
                Everything else on this page keeps working — please try again later.
              </>
            )}
          </p>
        )}

        {/* Topic */}
        <div>
          <label className={labelCls} htmlFor="ai-study-topic">
            Topic / Question
          </label>
          <textarea
            id="ai-study-topic"
            className={inputCls}
            rows={3}
            // Same ceiling as the server's sanitiser (src/lib/aiTimeBudget.ts): a
            // multi-part question must not be clipped in the box first.
            maxLength={STUDY_TOPIC_MAX_CHARS}
            placeholder={tool.placeholder}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') generate();
            }}
          />
          {/* Quick starts — built from the student's own subject, not a fixed list */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500">Try:</span>
            {examples.map((example) => (
              <Button
                variant="ghost"
                size="sm"
                key={example}
                type="button"
                whileHover={reduceMotion ? undefined : { y: -2 }}
                whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                transition={cardSpring}
                onClick={() => setTopic(example)}
              >
                {example}
              </Button>
            ))}
          </div>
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

          <Button
            variant="primary"
            type="button"
            className="relative overflow-hidden"
            onClick={generate}
            disabled={busy || !topic.trim()}
            aria-describedby={!topic.trim() && !busy ? 'ai-study-generate-help' : undefined}
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating…
                {!reduceMotion && (
                  <motion.span
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                    initial={{ x: '-100%' }}
                    animate={{ x: '100%' }}
                    transition={{ repeat: Infinity, duration: 1.1, ease: 'linear' }}
                  />
                )}
              </>
            ) : (
              <>
                <motion.span
                  className="inline-flex"
                  whileHover={reduceMotion ? undefined : { rotate: [0, 18, -12, 0] }}
                  transition={{ duration: 0.5 }}
                >
                  <Sparkles className="w-4 h-4" />
                </motion.span>
                Generate {tool.label}
              </>
            )}
          </Button>
          <span id="ai-study-generate-help" className="text-xs text-slate-500">
            {!topic.trim() && !busy
              ? 'Pehle topic ya question likhein — tab Generate active hoga.'
              : 'Ctrl/Cmd + Enter se bhi chal sakta hai'}
          </span>
        </div>
      </motion.div>

      {/* Errors — quota exhaustion surfaces an inline BYOK CTA + drawer */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            className="space-y-3"
            role="alert"
          >
            {/* Error message */}
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-sm px-4 py-3 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span className="flex-1">{error}</span>
            </div>

            {/* BYOK CTA — only for Class 9+ students and teachers */}
            {isQuotaError && canUseByok && (
              <motion.div
                initial={reduceMotion ? undefined : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-cyan-500/40 bg-gradient-to-br from-cyan-500/15 to-cyan-900/20 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
                      <KeyRound className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-cyan-200">
                        Your AI limit is reached — add your own FREE key for Unlimited AI
                      </h4>
                      <p className="text-xs text-slate-400">
                        Get a free Google AI Studio key in 2 minutes — no credit card needed.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => {
                      setByokSaved(false);
                      setShowByokDrawer(true);
                      setShowInstructions(false);
                    }}
                  >
                    <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                    Add Your Key
                  </Button>
                </div>

                {/* BYOK Drawer */}
                <AnimatePresence>
                  {showByokDrawer && (
                    <motion.div
                      initial={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                      className="mt-4 space-y-4"
                    >
                      {/* Step-by-step instructions */}
                      <div className="rounded-xl border border-slate-700 bg-slate-950 p-4">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowInstructions((v) => !v)}
                          aria-expanded={showInstructions}
                          aria-controls="byok-instructions"
                          className="w-full justify-between text-left"
                        >
                          <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                            How to get your FREE AI key — 3 simple steps
                          </span>
                          {showInstructions ? (
                            <ChevronUp className="w-4 h-4 text-slate-500" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-500" />
                          )}
                        </Button>
                        <AnimatePresence>
                          {showInstructions && (
                            <motion.ol
                              initial={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                              className="mt-3 space-y-2 text-xs text-slate-300"
                            >
                              <li className="flex gap-2">
                                <span className="font-bold text-cyan-400">1.</span>
                                <span>
                                  Go to{' '}
                                  <a
                                    href="https://aistudio.google.com/app/apikey"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-cyan-400 underline hover:text-cyan-300 inline-flex items-center gap-1"
                                  >
                                    aistudio.google.com/app/apikey
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                  and sign in with your Google account.
                                </span>
                              </li>
                              <li className="flex gap-2">
                                <span className="font-bold text-cyan-400">2.</span>
                                <span>
                                  Click <b>Create Access Key</b> and accept the terms. The key is
                                  shown immediately — copy it (it may start with <code className="text-cyan-300">AIza…</code> or <code className="text-cyan-300">AQ…</code>).
                                </span>
                              </li>
                              <li className="flex gap-2">
                                <span className="font-bold text-cyan-400">3.</span>
                                <span>
                                  Paste it in the box below and click <b>Save Key</b>. You now have
                                  Unlimited AI Chat & Study Tools — even after your daily quota ends!
                                </span>
                              </li>
                            </motion.ol>
                          )}
                        </AnimatePresence>

                        {/* YouTube video embeds */}
                        <div className="mt-3 flex flex-wrap gap-3">
                          <a
                            href="https://www.youtube.com/watch?v=gfUd7l0WJr0"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 transition-colors inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Watch: how to get a free AI key (2 min)
                          </a>
                          <a
                            href="https://www.youtube.com/watch?v=YHFMrZD-_3g"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 transition-colors inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Video Tutorial: Create Access Key (2026)
                          </a>
                        </div>
                      </div>

                      {/* API key input + save */}
                      <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-3">
                        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                          Your Google AI Studio Access Key
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <input
                            aria-label="Your Personal AI Access Key"
                            type="password"
                            placeholder="Paste your AI Studio key here (AIza… / AQ…)"
                            value={byokKeyDraft}
                            onChange={(e) => setByokKeyDraft(e.target.value)}
                            className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 font-mono"
                          />
                          <Button
                            variant="success"
                            size="sm"
                            disabled={byokSaving}
                            onClick={async () => {
                              setByokSaving(true);
                              setByokSaved(false);
                              setByokNotice(null);
                              try {
                                // A key is only activated after Google answers a
                                // real request with it (see verifyAndSaveByokKey).
                                const result = await verifyAndSaveByokKey({
                                  userId: currentUser.id,
                                  apiKey: byokKeyDraft,
                                  contributeToCommunity: byokShareCommunity,
                                  userName: currentUser.email,
                                  standardClass: currentUser.standardClass,
                                });
                                setByokNotice({ ok: result.ok, text: result.message, detail: result.detail, retryable: result.retryable });
                                if (result.ok) {
                                  setByokSaved(true);
                                  setByokKeyDraft('');
                                  refreshKeyBadge();
                                  setTimeout(() => {
                                    setShowByokDrawer(false);
                                    setShowInstructions(false);
                                  }, 2200);
                                }
                              } finally {
                                setByokSaving(false);
                              }
                            }}
                          >
                            {byokSaving ? (
                              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                            ) : (
                              <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                            )}
                            {byokSaving ? 'Testing key…' : byokSaved ? 'Saved ✓' : 'Test & Save Key'}
                          </Button>
                        </div>
                        {byokSaving && (
                          <p className="text-xs text-slate-400">
                            Google par ek chhoti request chala kar dekh rahe hain ki key sach me kaam karti hai…
                          </p>
                        )}
                        {byokNotice && (
                          <div>
                            <p
                              data-byok-notice={byokNotice.ok ? 'ok' : 'error'}
                              className={`text-xs ${
                                byokNotice.ok
                                  ? 'text-emerald-400'
                                  : byokNotice.retryable
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                              }`}
                            >
                              {byokNotice.text}
                            </p>
                            {byokNotice.detail && (
                              <p data-key-check-detail className="mt-0.5 text-xs text-slate-500">
                                {byokNotice.detail}
                              </p>
                            )}
                          </div>
                        )}
                        <label className="flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
                          <input
                            type="checkbox"
                            checked={byokShareCommunity}
                            onChange={(e) => setByokShareCommunity(e.target.checked)}
                            className="h-3.5 w-3.5 accent-cyan-400"
                          />
                          <span>
                            🌍 Share my key with community — other students without their own key
                            can use it within its daily limit.
                          </span>
                        </label>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {/* Quota error but NOT BYOK-eligible (Class 1-8 student, parent) */}
            {isQuotaError && !canUseByok && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  Your daily AI limit is reached. It resets at midnight — come back tomorrow, or
                  ask your teacher/school admin to add an AI key.
                </span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading / Result */}
      <AnimatePresence mode="wait">
        {busy ? (
          <ResultSkeleton key="skeleton" elapsedSeconds={elapsed} />
        ) : result ? (
          <motion.div
            key="result"
            initial={reduceMotion ? undefined : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
            className={`${cardCls} p-5`}
            data-ai-study-result
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">{studyToolMeta(result.task).label}</span>
                {result.subject && (
                  <span className="rounded-full bg-slate-900/70 border border-slate-700 px-2 py-0.5 text-xs text-slate-300">
                    {result.subject}
                  </span>
                )}
                {result.level && (
                  <span className="rounded-full bg-slate-900/70 border border-slate-700 px-2 py-0.5 text-xs text-slate-300">
                    {result.level}
                  </span>
                )}
                <span className="text-xs text-slate-500">{result.provider} · {result.model}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="ghost" type="button" onClick={copyResult}>
                  <motion.span
                    key={copied ? 'copied' : 'copy'}
                    initial={reduceMotion ? undefined : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={buttonSpring}
                    className="inline-flex items-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </motion.span>
                </Button>
                <Button variant="ghost" type="button" onClick={downloadResult}>
                  <Download className="w-3.5 h-3.5" /> .txt
                </Button>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={speakResult}
                  disabled={speaking}
                  aria-busy={speaking}
                >
                  {speaking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                  {speaking ? 'Ban raha hai…' : 'Sunen'}
                </Button>
                <Button variant="ghost" type="button" onClick={generate}>
                  <RotateCcw className="w-3.5 h-3.5" /> Regenerate
                </Button>
              </div>
            </div>

            <AnimatePresence>
              {audioUrl && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                  <audio ref={audioRef} controls src={audioUrl} className="w-full mb-4" />
                </motion.div>
              )}
            </AnimatePresence>

            {/* A cut-off answer must SAY it is cut off: a set of "complete notes"
                that stops mid-topic looks finished, and the student revises from
                half a chapter without knowing. */}
            {result.truncated && (
              <p className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Ye answer output limit par ruk gaya — aakhir me kuch chhoot sakta hai. Bade topic ko chhote parts me
                poocho (ya dobara Generate karo) taaki poora answer aaye.
              </p>
            )}

            {result.kind === 'quiz' && result.questions ? (
              <QuizView key={`${result.task}-${topic}`} questions={result.questions} />
            ) : result.kind === 'flashcards' && result.flashcards ? (
              <FlashcardsView
                key={`${result.task}-${topic}`}
                cards={result.flashcards}
                onSave={saveCards}
                autoSavedCount={autoSavedCount}
                autoSavedDeck={autoSavedDeck}
                onOpenDeck={() => {
                  try {
                    if (autoSavedDeck) sessionStorage.setItem('sc_last_ai_deck', autoSavedDeck);
                  } catch {
                    /* ignore */
                  }
                  setCurrentView?.('mind-maps');
                }}
              />
            ) : (
              <StudyMarkdown text={result.text || ''} themeAware={currentUser?.role === 'teacher' || currentUser?.role === 'parent' || currentUser?.role === 'institution_admin'} />
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* History */}
      <AnimatePresence>
        {history.length > 0 && (
          <motion.div
            initial={reduceMotion ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`${cardCls} p-4`}
            data-ai-study-history
          >
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-400 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" /> Recent
              </h3>
              <Button
                variant="danger"
                type="button"
                onClick={() => {
                  setHistory([]);
                  saveHistory(userId, []);
                }}
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {history.map((entry) => (
                <Button
                  stateful
                  key={entry.id}
                  type="button"
                  layout
                  whileHover={reduceMotion ? undefined : { y: -3 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                  transition={cardSpring}
                  onClick={() => {
                    cancelGeneration();
                    if (!isRecentAiHistory(entry.at)) {
                      setHistory(loadHistory(userId));
                      return;
                    }
                    setToolId(entry.task);
                    setSubject(entry.subject);
                    setLevel(entry.level);
                    setTopic(entry.topic);
                    cancelGeneration();
                    resultAtRef.current = entry.at;
                    setResult(entry.result);
                    setError(null);
                  }}
                  // flex-col: label must sit ABOVE the topic, not beside it —
                  // the shared Button lays multiple lines out in a row.
                  className="flex-col items-stretch text-left rounded-xl border border-slate-700 bg-slate-900/50 hover:border-blue-500 px-3 py-2 max-w-[230px]"
                >
                  <p className="text-xs font-semibold text-slate-400">{studyToolMeta(entry.task).label}</p>
                  <p className="text-xs text-slate-200 truncate">{entry.topic}</p>
                </Button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty state */}
      <AnimatePresence>
        {!result && !busy && !error && (
          <motion.div
            initial={reduceMotion ? undefined : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`${cardCls} p-6 text-center`}
            data-ai-study-empty
          >
            <motion.div
              className="inline-flex"
              animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
              transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
            >
              <BookOpen className="w-7 h-7 text-slate-500 mb-2 mx-auto" />
            </motion.div>
            <p className="text-sm text-slate-300">Upar topic likho aur Generate dabao.</p>
            <p className="text-xs text-slate-500 mt-1">
              Subject aur level aapke profile/syllabus se aa rahe hain — chahe to naya bhi add kar sakte ho.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persistent BYOK entry — always visible at the bottom of the AI tool
          for Class 9+ students and teachers, so they can add their key anytime,
          not only when quota is exhausted. */}
      {canUseByok && (
        <div className="mt-6 rounded-xl border border-slate-700/60 bg-slate-900/40 p-4" data-ai-byok>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-200">
                  Bring Your Own AI Key — Free & Unlimited
                </h4>
                <p
                  className={`text-xs ${
                    savedKeyStatus?.tone === 'invalid'
                      ? 'text-rose-300'
                      : savedKeyStatus?.tone === 'valid'
                        ? 'text-emerald-300'
                        : 'text-slate-400'
                  }`}
                  data-byok-status={savedKeyStatus?.tone || 'none'}
                >
                  {savedKeyStatus
                    ? `${savedKeyStatus.label} — ${savedKeyStatus.detail}`
                    : 'Get a free Google AI Studio key in 2 minutes — no credit card needed.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {sub.byokGeminiKey && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={byokSaving}
                  onClick={async () => {
                    setByokSaving(true);
                    setByokNotice(null);
                    try {
                      const result = await retestSavedByokKey(currentUser.id);
                      setByokNotice({ ok: result.ok, text: result.message, detail: result.detail, retryable: result.retryable });
                      refreshKeyBadge();
                    } finally {
                      setByokSaving(false);
                    }
                  }}
                  title="Saved key ko Google par dobara test karein"
                >
                  {byokSaving ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Test key
                </Button>
              )}
              <Button
                variant={sub.byokGeminiKey ? 'secondary' : 'success'}
                size="sm"
                onClick={() => {
                  setByokSaved(false);
                  setByokNotice(null);
                  setShowByokDrawer(true);
                  setShowInstructions(false);
                }}
              >
                <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                {sub.byokGeminiKey ? 'Change Key' : 'Add Your Key'}
              </Button>
            </div>
          </div>
          {byokNotice && !showByokDrawer && (
            <div className="mt-2">
              <p
                data-byok-notice={byokNotice.ok ? 'ok' : 'error'}
                className={`text-xs ${
                  byokNotice.ok ? 'text-emerald-400' : byokNotice.retryable ? 'text-amber-300' : 'text-rose-300'
                }`}
              >
                {byokNotice.text}
              </p>
              {byokNotice.detail && (
                <p data-key-check-detail className="mt-0.5 text-xs text-slate-500">
                  {byokNotice.detail}
                </p>
              )}
            </div>
          )}

          {/* BYOK Drawer — opens from the bottom section too */}
          <AnimatePresence>
            {showByokDrawer && (
              <motion.div
                initial={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                className="mt-4 space-y-4"
              >
                <div className="rounded-xl border border-slate-700 bg-slate-950 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <KeyRound className="w-4 h-4 text-cyan-400" />
                    <h5 className="text-sm font-bold text-slate-200">Add Your Own AI Key</h5>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setShowInstructions(!showInstructions)}>
                    {showInstructions ? 'Hide' : 'How to get a free key?'}
                  </Button>
                  {showInstructions && (
                    <ol className="mt-3 space-y-2 text-xs text-slate-300">
                      <li className="flex gap-2">
                        <span className="font-bold text-cyan-400">1.</span>
                        Open <span className="font-mono text-cyan-300">aistudio.google.com</span> and sign in with Google.
                      </li>
                      <li className="flex gap-2">
                        <span className="font-bold text-cyan-400">2.</span>
                        Click <span className="font-semibold">Create key</span> — a free key appears instantly.
                      </li>
                      <li className="flex gap-2">
                        <span className="font-bold text-cyan-400">3.</span>
                        Copy the key (it may look like <span className="font-mono text-cyan-300">AIza…</span> or <span className="font-mono text-cyan-300">AQ…</span>).
                      </li>
                      <li className="flex gap-2">
                        <span className="font-bold text-cyan-400">4.</span>
                        Paste it below and click <span className="font-semibold">Save Key</span>.
                      </li>
                    </ol>
                  )}
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-3">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">
                    Your Google AI Studio Access Key
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      aria-label="Your Personal AI Access Key"
                      type="password"
                      placeholder="Paste your AI Studio key here (AIza… / AQ…)"
                      value={byokKeyDraft}
                      onChange={(e) => setByokKeyDraft(e.target.value)}
                      className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 font-mono"
                    />
                    <Button
                      variant="success"
                      size="sm"
                      disabled={byokSaving}
                      onClick={async () => {
                        setByokSaving(true);
                        setByokSaved(false);
                        setByokNotice(null);
                        try {
                          /**
                           * NEVER activate on trust. `verifyAndSaveByokKey()` asks
                           * the server to run a real generation with this key and
                           * saves it only when Google actually answered — the fix
                           * for "key deleted in AI Studio, app still says active".
                           */
                          const result = await verifyAndSaveByokKey({
                            userId: currentUser.id,
                            apiKey: byokKeyDraft,
                            contributeToCommunity: byokShareCommunity,
                            userName: currentUser.email,
                            standardClass: currentUser.standardClass,
                          });
                          setByokNotice({ ok: result.ok, text: result.message, detail: result.detail, retryable: result.retryable });
                          if (result.ok) {
                            setByokSaved(true);
                            setByokKeyDraft('');
                            refreshKeyBadge();
                            setTimeout(() => {
                              setShowByokDrawer(false);
                              setShowInstructions(false);
                            }, 2200);
                          }
                        } finally {
                          setByokSaving(false);
                        }
                      }}
                    >
                      {byokSaving ? (
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      ) : (
                        <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                      )}
                      {byokSaving ? 'Testing key…' : byokSaved ? 'Saved ✓' : 'Test & Save Key'}
                    </Button>
                  </div>
                  {byokSaving && (
                    <p className="text-xs text-slate-400">
                      Google par ek chhoti request chala kar dekh rahe hain ki key sach me kaam karti hai…
                    </p>
                  )}
                  {byokNotice && (
                    <div>
                      <p
                        data-byok-notice={byokNotice.ok ? 'ok' : 'error'}
                        className={`text-xs ${
                          byokNotice.ok ? 'text-emerald-400' : byokNotice.retryable ? 'text-amber-300' : 'text-rose-300'
                        }`}
                      >
                        {byokNotice.text}
                      </p>
                      {byokNotice.detail && (
                        <p data-key-check-detail className="mt-0.5 text-xs text-slate-500">
                          {byokNotice.detail}
                        </p>
                      )}
                    </div>
                  )}
                  <label className="flex items-center gap-2 text-xs text-slate-400">
                    <input
                      type="checkbox"
                      checked={byokShareCommunity}
                      onChange={(e) => setByokShareCommunity(e.target.checked)}
                      className="rounded"
                    />
                    Share with community (other users can use this key when theirs is unavailable)
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* FIX(M12): this footer was ungated, so EVERY user in production saw the
          internal vendor/model name ("free.ai (qwen7b)") plus a deployment
          remark about where the API key lives. AITools.tsx already gates its own
          dev copy behind isDevPanelEnabled() — this one was simply missed. It
          was also factually wrong whenever a different provider (NVIDIA/Gemini)
          actually answered. */}
      <p className="text-xs text-slate-500 text-center flex items-center justify-center gap-1.5">
        <Plus className="w-3 h-3" />
        {isDevPanelEnabled()
          ? 'Powered by free.ai (qwen7b) — key server par surakshit hai, browser me kabhi nahi jati.'
          : 'Powered by School-Connect AI.'}
      </p>
    </PageLoadFade>
    </DesktopShell>
  </>);
};

export default AIStudyTools;
