import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { latestAttempt } from '../../lib/preparation';
import { rearmTimer } from '../../lib/dismissTimer';
import { useApp } from '../../context/AppContext';
import { useStudy } from '../../context/StudyContext';
import { sendAIChatMessage, ChatImagePayload } from '../../services/aiService';
import { AIChatMessage } from '../../types';
import { CleanMessageContent } from '../../utils/cleanFormatter';
import { plainMath, renderRichText } from '../../utils/mathRenderer';
import {
  Sparkles,
  X,
  Bot,
  User,
  Plus,
  ArrowUp,
  Search,
  Calendar,
  MessageSquare,
  ChevronDown,
  ArrowLeft,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Mic,
  MicOff,
  RotateCcw,
  Trash2,
  CheckCircle2,
  XCircle,
  Award,
  ChevronRight,
  TrendingUp,
  Image as ImageIcon,
  Camera,
  Maximize2,
  Minimize2,
  Zap,
  Layers,
  KeyRound,
  Loader2,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { bandForClass, createDefaultUserSubscription } from '../../lib/monetization';
import {
  loadUserSubscription,
  checkAndConsumeAiQuota,
  aiQuotaPinFrom,
} from '../../services/monetizationService';
import {
  retestSavedByokKey,
  settleAiReplyKeySource,
  verifyAndSaveByokKey,
} from '../../services/byokKeyService';
import { isQuotaExhaustionError } from '../../lib/quotaError';
import { describeAiKeySource, type AiKeyBadge } from '../../lib/aiKeySource';
import { clickableProps } from '../../lib/a11yClickable';
import { Chip } from '../ui/Chip';
import { learnerAiContext, recentMistakes } from '../../lib/studyKit';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import { resolveAiAction, type ResolvedAiAction } from '../../lib/aiActions';
import { forViewer, userFacingMessage } from '../../lib/userFacingError';
import { getStorageMode } from '../../lib/config';
import { getRoleFromId } from '../../lib/validate';
import {
  findLocalProfileBySchoolConnectId,
  patchLocalProfileById,
} from '../../services/authService';
import {
  looksLikeFlashcardDeck,
  parseFlashcardDeck,
} from '../../lib/parseFlashcardDeck';
import { canSelectExam } from '../../lib/trackRules';
import '../../styles/aiAssistant.css';

/**
 * The assistant's CIRCULAR controls.
 *
 * Measured by the usability audit (2026-09-28): this file had 28 hand-rolled
 * buttons, and 16 of them are circles whose SHAPE is the control — a round glass
 * icon in the panel header, a round composer action, the gradient launcher orb.
 * A rectangle from the shared `Button` vocabulary cannot express that, so they
 * stay one marked family (`data-glyph-cell`), reviewed by
 * `src/lib/__tests__/designSystemGuard.test.ts` and counted separately by
 * `npm run check:design`.
 *
 * Before this, each of the sixteen wrote its own radius, padding, hover and
 * focus classes; now each picks one of these recipes, so the *variety* is gone
 * even though the shape stays.
 */
const AI_GLASS_ICON =
  'grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/20 text-[var(--ai-on-band)] backdrop-blur-md transition hover:bg-white/30 focus-visible:bg-white/30';
/** Same, but the caller appends its own state classes (e.g. the confirm-clear red). */
const AI_GLASS_ICON_STATE =
  'grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--ai-on-band)] backdrop-blur-md transition focus-visible:bg-white/20';
/** A circular control that sits on a PANEL SURFACE (not on the band): the
 *  notice toast's dismiss. It borrows the notice's own accent, because the band
 *  ink is light and would vanish on paper. */
const AI_SURFACE_ICON =
  'grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--ai-accent)] transition hover:bg-[var(--ai-accent)]/10 focus-visible:bg-[var(--ai-accent)]/10';
const AI_COMPOSER_ICON =
  'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--ai-line)] bg-[var(--ai-surface-2)] text-[var(--ai-ink-2)] transition hover:bg-[var(--ai-brand-soft)] hover:text-[var(--ai-brand)]';
const AI_VOICE_ICON =
  'grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--ai-muted)] transition hover:text-[var(--ai-brand)]';
const AI_SEND_ICON =
  'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--ai-brand-fill)] text-[var(--ai-on-brand)] shadow-md ' +
  'shadow-[var(--ai-brand)]/25 transition hover:bg-[var(--ai-brand)] disabled:bg-[var(--ai-surface-3)] disabled:text-[var(--ai-muted)] ' +
  'disabled:shadow-none';
const AI_LAUNCHER =
  'group relative grid h-16 w-16 shrink-0 place-items-center rounded-full border border-white/50 bg-gradient-to-br from-[var(--ai-brand-fill)] via-[var(--ai-brand)] to-[var(--ai-brand-strong)] p-0 text-[var(--ai-on-brand)] shadow-2xl shadow-[var(--ai-brand)]/25 transition-all duration-200 hover:-translate-y-1 hover:scale-105 hover:from-[var(--ai-brand)] hover:via-[var(--ai-brand)] hover:to-[var(--ai-brand-strong)] hover:shadow-[var(--ai-brand)]/40 active:scale-95 focus-visible:ring-4 focus-visible:ring-[var(--ai-brand)]/40';
const AI_IMAGE_CLOSE =
  'absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-[#fdf8ec] transition hover:bg-black/80';

export const ConnectAIAssistant: React.FC = () => {
  const {
    isAIAssistantOpen,
    setIsAIAssistantOpen,
    isAILoading,
    setIsAILoading,
    aiMessages,
    addAIMessage,
    currentUser,
    currentExam,
    setCurrentExam,
    availableExams,
    setCurrentView,
    currentView,
    testAttempts,
    launchAIBoosterPractice,
    launchAIFormulaSheet,
    clearAiChat,
    startNewAiChat,
    triggerAIQuickPrompt,
    aiChatHistory,
    openAiChatThread,
    deleteAiChatThread,
    childDisplayName,
    childMirror,
    institution,
  } = useApp();
  const { addFlashcard } = useStudy();
  /** Deck names already imported from mentor replies this session (avoid re-saving). */
  const importedDeckKeysRef = useRef<Set<string>>(new Set());
  const [lastImportedDeck, setLastImportedDeck] = useState<{
    title: string;
    added: number;
  } | null>(null);

  // Local-mode parents have no attempts of their own: every attempts-driven
  // surface here (dropdown list, AI role context, latest-test card) reads the
  // LINKED CHILD's mirrored attempts instead. Supabase mode already scopes
  // `testAttempts` to the child via RLS, so no substitution is needed there.
  const attemptsForDisplay =
    currentUser?.role === 'parent' && getStorageMode() !== 'supabase'
      ? Object.values(childMirror || {}).flatMap((m) => m.testAttempts || [])
      : testAttempts || [];

  /**
   * The paper the "Last Attempted Test Analysis" card is about.
   *
   * Attempt order is not guaranteed, so `attemptsForDisplay[length - 1]` could be
   * the student's very first paper while the card said "you recently completed".
   * Sorted by `completedAt`, so the card and the Diagnose button agree.
   */
  const latestAttemptForDisplay = React.useMemo(
    () => latestAttempt(attemptsForDisplay),
    [attemptsForDisplay],
  );

  /**
   * This is the destructive one: wipes the active conversation AND every
   * archived thread in the History list (context + localStorage), so nothing
   * is replayed as memory on the next login. Two-step confirm because it is
   * irreversible — "New chat" (`startNewAiChat`, below) is the non-destructive
   * everyday action that keeps old conversations instead of deleting them.
   */
  const mobilePortal = useIsMobilePortal();

  /**
   * The design's purple context strip ("Personalized to your last 3 test
   * attempts") is only ever shown with REAL numbers: a new account has no
   * attempts and gets no strip, never a fabricated accuracy.
   */
  const mentorContextLine = React.useMemo(() => {
    const learner = learnerAiContext(attemptsForDisplay);
    if (!learner.attemptsCount) return null;
    const weak = learner.weakTopics[0] || learner.weakSubjects[0] || '';
    const bits = [
      `${learner.attemptsCount} test ${learner.attemptsCount === 1 ? 'attempt' : 'attempts'}`,
      learner.avgAccuracyPct != null ? `${learner.avgAccuracyPct}% avg` : '',
      weak ? `focus: ${weak}` : '',
    ].filter(Boolean);
    return `Personalised to your ${bits.join(' · ')}`;
  }, [attemptsForDisplay]);

  const [confirmClear, setConfirmClear] = useState(false);
  // Re-armed: a second "clear history" press used to be undone by the first
  // press's timer landing mid-decision.
  const confirmClearTimer = useRef<number | null>(null);
  const handleClearHistory = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      rearmTimer(confirmClearTimer, () => setConfirmClear(false), 4000);
      return;
    }
    clearAiChat();
    setIsFullChatView(false);
    setInputMessage('');
    setAttachedImage(null);
    setConfirmClear(false);
  };

  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  // Non-blocking inline notice — replaces the old window.alert() calls, which
  // froze the whole app and looked broken inside the assistant drawer.
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showNotice = (text: string) => {
    setNotice(text);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 4000);
  };
  useEffect(
    () => () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    },
    [],
  );
  const [isExamDropdownOpen, setIsExamDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFullChatView, setIsFullChatView] = useState(false);
  const [isExpandedWidth, setIsExpandedWidth] = useState(false);

  // ── BYOK (Bring Your Own Key) state ───────────────────────────────
  // Class 9+ students and teachers can add their own Gemini API key for
  // free AI on their own key (capped at 200 requests a day, not unlimited).
  // clickable "Add your API key" button that opens this drawer.
  const canUseByok =
    currentUser?.role === 'teacher' ||
    (currentUser?.role === 'student' && bandForClass(currentUser.standardClass) === 'senior');
  const sub = currentUser?.id ? loadUserSubscription(currentUser.id) : createDefaultUserSubscription('');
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
  /** Live-check result shown under the key box (success or refusal reason). */
  const [byokNotice, setByokNotice] = useState<{ ok: boolean; text: string; detail?: string; retryable?: boolean } | null>(null);
  /**
   * True when this reply proved the saved key dead. The chip then says
   * "Platform" and this line explains why — before the fix the chip kept saying
   * "Own key" while the answer block said `groq`.
   */
  const [keyWarning, setKeyWarning] = useState<string | null>(null);
  const [showByokInstructions, setShowByokInstructions] = useState(false);

  // Attached Image state for Vision / Multimodal Doubt Solving
  const [attachedImage, setAttachedImage] = useState<ChatImagePayload | null>(
    null,
  );
  const [selectedPreviewImage, setSelectedPreviewImage] = useState<
    string | null
  >(null);
  // FIX: "New Topic" used to only hide earlier turns from view (a
  // `threadStartCount` cut point held in component state) while the full
  // conversation stayed in `aiMessages` underneath — still sent to the model
  // as context on the next question, and the "hidden" turns came right back
  // the next time the assistant panel was opened, because the cut point was
  // never persisted. That is the bug this component kept getting reported as
  // "it always opens in my old chat". `startNewAiChat()` (context) actually
  // archives the old conversation into History and starts an empty one, so
  // there is nothing left to leak back in.
  const startNewTopic = () => {
    const hadTurns = aiMessages.length > 1; // more than the greeting
    startNewAiChat();
    setIsFullChatView(false); // back to the hub with a fresh greeting
    setInputMessage('');
    setAttachedImage(null);
    setSearchQuery('');
    setIsSearchOpen(false);
    // Say it out loud: the reset is otherwise invisible (same greeting, same
    // panel), which is exactly why a fresh chat kept being reported as "the old
    // session again".
    if (hadTurns) setNotice('New chat started — the old conversation is saved in History.');
  };

  /**
   * WHICH KEY IS ANSWERING?
   *
   * The quota engine already picks one of four sources (your own key, a
   * community key, the campus key, or the platform's). Nothing showed that
   * choice, so a student could not tell whose key was being spent and a teacher
   * who pasted a key could not tell whether it was being used at all. The badge
   * is refreshed on open, after every reply (with the quota that actually
   * answered) and when a key is saved.
   */
  const [keyBadge, setKeyBadge] = useState<AiKeyBadge | null>(null);
  const refreshKeyBadge = () => {
    if (!currentUser?.id) return;
    // Peek only — consulting the allowance must never spend a message.
    setKeyBadge(describeAiKeySource(checkAndConsumeAiQuota(currentUser, 'aiChat', institution ?? null, false)));
  };

  // Reopening the panel is a new session, including its composer and filters.
  // The context resets the transcript synchronously (also for quick prompts).
  useEffect(() => {
    if (!isAIAssistantOpen) return;
    setInputMessage('');
    setAttachedImage(null);
    setSearchQuery('');
    setIsSearchOpen(false);
    setIsFullChatView(false);
    setConfirmClear(false);
  }, [isAIAssistantOpen, currentUser.id]);

  useEffect(() => {
    if (!isAIAssistantOpen) return;
    refreshKeyBadge();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the badge reads the
    // live subscription/localStorage, so a new turn is what re-reads it.
  }, [isAIAssistantOpen, aiMessages.length, currentUser?.id]);

  /**
   * "Whose key is answering?" — one chip, no extra screens.
   *
   * Deliberately a plain status span, not a button: it reports a fact and a
   * clickable-looking control that only shows a tooltip would be a dead button.
   * The full sentence lives in `title`, which is also the accessible name so a
   * screen reader gets the source instead of the abbreviation.
   */
  const keyBadgeChip = keyBadge ? (
    <span
      data-ai-key-source={keyBadge.source}
      title={`${keyBadge.label} — ${keyBadge.detail}. ${keyBadge.warning || keyBadge.title}`}
      aria-label={`AI key in use: ${keyBadge.label}, ${keyBadge.detail}`}
      className="inline-flex items-center gap-1 rounded-full border border-[var(--ai-on-band)]/30 bg-[var(--ai-on-band)]/15 px-2 py-0.5 text-xs font-mono uppercase tracking-wide text-[var(--ai-on-band)] whitespace-nowrap"
    >
      <KeyRound className="w-2.5 h-2.5" aria-hidden="true" />
      {keyBadge.short}
    </span>
  ) : null;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const effectiveLoading = isLoading || isAILoading;

  // The active conversation IS the visible one now — `startNewAiChat` already
  // moved anything earlier into `aiChatHistory`, so there is no separate cut
  // point to track here any more.
  const visibleMessages = aiMessages;

  /**
   * Real turns, i.e. everything except the rebuilt-every-open greeting.
   *
   * `visibleMessages` is NEVER empty — it always carries the greeting — so every
   * "is there a conversation?" test written against it was silently always true:
   * a brand-new chat still announced "Continue this chat" under the History
   * card with the greeting listed as a message, and "Start Chat" never took its
   * empty-thread branch. That is why a fresh chat still *looked* like the old
   * session it had just replaced.
   */
  const conversationTurns = visibleMessages.slice(1);

  // Auto-switch to full chat view when a reply is being generated or this topic
  // already has an exchange (a user message beyond the initial greeting).
  useEffect(() => {
    if (isAILoading || visibleMessages.some((m) => m.sender === 'user')) {
      setIsFullChatView(true);
    }
  }, [isAILoading, visibleMessages.length]);

  // Greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  // Scroll to bottom when messages update
  useEffect(() => {
    if (isFullChatView || aiMessages.length > 0) {
      // Guarded like the shell scroll reset: environments without
      // Element#scrollIntoView (jsdom, very old WebViews) must not crash the
      // chat — fall back to scrollTop.
      const el = messagesEndRef.current;
      if (el) {
        if (typeof el.scrollIntoView === 'function')
          el.scrollIntoView({ behavior: 'smooth' });
        else el.scrollTop = el.scrollHeight;
      }
    }
  }, [aiMessages, isFullChatView, effectiveLoading]);

  // Voice speech synthesis cleanup
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Voice recognition setup
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-IN';

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInputMessage((prev) =>
            prev ? `${prev} ${transcript}` : transcript,
          );
        }
        setIsListening(false);
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleVoiceInput = () => {
    if (!recognitionRef.current) {
      showNotice(
        'Voice dictation is not supported on this browser. Please type your query.',
      );
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {
        setIsListening(false);
      }
    }
  };

  // Process file upload (gallery or camera snap)
  const handleImageFile = (file: File) => {
    if (!file || !file.type.startsWith('image/')) {
      showNotice('Please select an image file (PNG, JPG, WEBP).');
      return;
    }
    // QA-STU-05 (2026-09-14 student sweep): the cap used to be 10 MB, exactly
    // what `express.json({ limit: '10mb' })` (server.ts:312) allows as JSON —
    // but the image is sent BASE64 inside that JSON, which inflates it by ~4/3.
    // So any photo over ~7.5 MB was accepted here and then died at the transport
    // as an HTML 413 page pasted into the chat. Cap it where the transport
    // actually breaks, and say why.
    const MAX_INLINE_IMAGE_BYTES =
      Math.floor((10 * 1024 * 1024 * 3) / 4) - 128 * 1024; // ~7.4 MB
    if (file.size > MAX_INLINE_IMAGE_BYTES) {
      showNotice(
        `That image is ${(file.size / 1024 / 1024).toFixed(1)} MB. Attachments are sent base64-encoded, so keep it under ${(MAX_INLINE_IMAGE_BYTES / 1024 / 1024).toFixed(0)} MB — or send it in your doubt chat, where uploads are not limited this way.`,
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        setAttachedImage({
          data: result,
          mimeType: file.type || 'image/jpeg',
          previewUrl: result,
          fileName: file.name || 'Question_Image.png',
        });
        setIsFullChatView(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageFile(file);
    }
    e.target.value = '';
  };

  // Clipboard paste support (Ctrl+V / Cmd+V screenshot paste)
  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          handleImageFile(file);
          e.preventDefault();
          break;
        }
      }
    }
  };

  // Robust text-to-speech with fallback if speechSynthesis is unavailable.
  /**
   * QA-STU-16 (2026-09-14 student sweep): the API ships `suggestedActions` with
   * its replies (18 action names across `server.ts`, 2 on the greeting) and NO
   * component used to read the field — so the quick-actions the server bothered
   * to compute were invisible payload. They now render as chips, and only when
   * `resolveAiAction` finds a destination the signed-in role may actually open:
   * an advertised button the router would bounce is worse than no button.
   */
  const handleSuggestedAction = (resolved: ResolvedAiAction) => {
    if (!resolved) return;
    if (resolved.kind === 'run') {
      if (resolved.run === 'formula-sheet') launchAIFormulaSheet();
      return;
    }
    setCurrentView(resolved.view);
    // The panel is a floating overlay: navigating underneath it without closing
    // it would leave the student looking at the assistant on top of their new
    // screen, which reads as "the button did nothing".
    setIsAIAssistantOpen(false);
  };

  const handleSpeakMessage = (msgId: string, text: string) => {
    if (
      !('speechSynthesis' in window) ||
      !('SpeechSynthesisUtterance' in window)
    ) {
      showNotice('Voice playback is not supported on this browser/device.');
      return;
    }
    if (speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = (text || '')
      .replace(/[*_#`>]/g, '')
      .replace(/\[.*?\]/g, '')
      .replace(/\n+/g, '. ');

    try {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.lang = 'en-IN';
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.startsWith('en')) || voices[0];
      if (preferred) utterance.voice = preferred;
      utterance.onend = () => setSpeakingMsgId(null);
      utterance.onerror = () => setSpeakingMsgId(null);
      setSpeakingMsgId(msgId);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeakingMsgId(null);
      showNotice('Voice playback failed on this device.');
    }
  };

  // Robust clipboard copy with fallback for mobile / insecure contexts.
  const handleCopyMessage = async (msgId: string, text: string) => {
    const copyToClipboard = async (value: string): Promise<boolean> => {
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(value);
          return true;
        } catch {
          // fall through
        }
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    };

    const ok = await copyToClipboard(text || '');
    if (ok) {
      // Only flip to the "copied" tick when the copy actually landed.
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId(null), 2500);
    } else {
      showNotice(
        'Could not copy automatically. Please long-press the text and copy manually.',
      );
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend !== undefined ? textToSend : inputMessage).trim();
    const imageToSend = attachedImage;

    if ((!text && !imageToSend) || isLoading) return;

    setIsFullChatView(true);
    setIsExamDropdownOpen(false);

    const userMsg = {
      id: `msg_${Date.now()}`,
      sender: 'user' as const,
      text:
        text ||
        (imageToSend
          ? 'Please analyze this question image and provide a step-by-step solution with the final answer.'
          : 'Help me prepare.'),
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      image: imageToSend
        ? {
            data: imageToSend.data,
            mimeType: imageToSend.mimeType,
            previewUrl: imageToSend.previewUrl,
            fileName: imageToSend.fileName,
          }
        : undefined,
    };

    addAIMessage(userMsg);
    if (textToSend === undefined) setInputMessage('');
    setAttachedImage(null);
    setIsLoading(true);

    try {
      // Build role context from the user's REAL data, not hardcoded numbers.
      // A brand-new user (no attempts) gets an empty picture, so the mentor can't
      // invent an 80% accuracy or a "weak" topic that doesn't exist.
      const realAttempts = attemptsForDisplay;
      const totalAttempted = realAttempts.reduce(
        (s, a) => s + (a.correctAnswers || 0) + (a.incorrectAnswers || 0),
        0,
      );
      const totalCorrect = realAttempts.reduce(
        (s, a) => s + (a.correctAnswers || 0),
        0,
      );
      const realAccuracy =
        totalAttempted > 0
          ? Math.round((totalCorrect / totalAttempted) * 100)
          : null;
      const lastAttempt = realAttempts[0];
      // One shared derivation for every screen: averages across ALL attempts, and
      // weak topics from the questions actually got wrong (src/lib/studyKit).
      // A per-component version here only read the newest row's subject scores
      // and called them "weak topics", which is a different claim.
      const learner = learnerAiContext(realAttempts);
      const weakSubjects: string[] = learner.weakTopics.length
        ? learner.weakTopics
        : learner.weakSubjects;

      const roleContext = {
        userName: currentUser?.name,
        childName:
          currentUser?.role === 'parent' ? childDisplayName : undefined,
        // `subject`, `standardClass` and batch names are sent only when the
        // profile actually carries them. `|| 'Physics'` and `|| 'Class 12'` used
        // to sit here, and every reply then repeated them as if on file.
        batchName:
          currentUser?.role === 'teacher'
            ? currentUser?.subject
              ? `My ${currentUser.subject} batches`
              : 'My batches'
            : currentUser?.role === 'institution_admin'
              ? 'All Institute Batches'
              : undefined,
        subject: currentUser?.subject || undefined,
        standardClass: currentUser?.standardClass || undefined,
        // Real numbers (null/omitted when there is no data yet — never fabricated).
        testsCompleted: learner.attemptsCount,
        accuracy:
          learner.avgAccuracyPct != null
            ? `${learner.avgAccuracyPct}%`
            : realAccuracy === null
              ? 'no tests taken yet'
              : `${realAccuracy}%`,
        lastTest: lastAttempt
          ? `${lastAttempt.testTitle || 'Recent mock'} — ${lastAttempt.score}/${lastAttempt.maxScore || '?'}`
          : 'none yet',
        lastScorePct: learner.lastScorePct ?? undefined,
        weakTopics:
          weakSubjects.length > 0
            ? weakSubjects
            : ['no weak-topic data yet — take a mock test to diagnose'],
        // Their own wrong answers, so the reply can point at a real mistake instead of a
        // generic "revise this topic". The server matches them against the question asked
        // and refuses the whole paragraph when nothing genuinely overlaps.
        recentWrong: recentMistakes(realAttempts),
      };

      /**
       * Spend the plan's AI-chat allowance.
       *
       * `checkAndConsumeAiQuota()` was only ever called with `consume = false`
       * from the dashboard banner, so the free "10 chats/day" cap never
       * decremented, the meters never moved, and booster credits were never
       * used. It also decides WHICH key answers: the student's own key, a
       * community key, or the campus key — that key is handed to the server for
       * this request instead of the platform key.
       *
       * Peek first, spend only after the reply lands: a network failure must not
       * burn a student's last message.
       */
      /**
       * A PHOTO doubt spends the photo allowance.
       *
       * The admin console and the pricing page both sell "Photo Doubt Solving
       * (Vision AI)" as its own metered line (`aiPhotoDoubtLimits`), but every
       * message — picture or not — was metered as `aiChat`, so that line never
       * moved and a picture quietly spent a chat message instead.
       *
       * A plan that does not meter photos at all (limit 0) keeps working: the
       * picture falls back to the chat allowance instead of being refused.
       */
      let quotaKind: 'aiPhoto' | 'aiChat' = imageToSend ? 'aiPhoto' : 'aiChat';
      let quota = checkAndConsumeAiQuota(currentUser, quotaKind, institution ?? null, false);
      if (imageToSend && quota.dailyLimit <= 0) {
        quotaKind = 'aiChat';
        quota = checkAndConsumeAiQuota(currentUser, quotaKind, institution ?? null, false);
      }
      // The badge reports the key that answered this very message, not a guess.
      setKeyBadge(describeAiKeySource(quota));
      if (!quota.allowed) {
        addAIMessage({
          sender: 'ai',
          text:
            quota.reason ||
            'Your AI quota for now is used up. Add your own free AI key from the panel below, or come back after the daily reset.',
          byokCta: canUseByok,
        });
        setIsLoading(false);
        setIsAILoading(false);
        return;
      }

      const answer = await sendAIChatMessage(
        [
          ...aiMessages.filter((m) => m.sender === 'user' || m.sender === 'ai'),
          userMsg,
        ],
        currentUser.role,
        currentExam,
        currentUser.id,
        imageToSend || undefined,
        roleContext,
        quota.byokKey,
      );
      // The reply is in hand, so the unit is really spent. Then reconcile the
      // badge with the key that ACTUALLY answered (`answer.keySource`): a dead
      // stored key is refunded, marked invalid, and the plan pays for this one.
      // Charged on the SAME allowance that was peeked (`quotaKind`), pinned to
      // the same key (`aiQuotaPinFrom`) — the peek and the charge can never
      // describe two different counters.
      const charged = checkAndConsumeAiQuota(currentUser, quotaKind, institution ?? null, true, aiQuotaPinFrom(quota));
      const settled = settleAiReplyKeySource({
        user: currentUser,
        kind: 'aiChat',
        peeked: charged,
        actual: answer.keySource,
        keyError: answer.keyError,
        institution: institution ?? null,
      });
      setKeyBadge(settled.badge);
      setKeyWarning(settled.warning ?? null);

      // When the mentor returns a topic/revision deck as a table (or numbered
      // Q/A pairs), persist those cards into Revision Hub immediately. Without
      // this the deck only lived in the chat bubble and the study workspace
      // kept showing "No cards in this deck yet".
      const actions = [...(answer.suggestedActions || [])];
      try {
        if (looksLikeFlashcardDeck(answer.text || '')) {
          const deck = parseFlashcardDeck(answer.text || '', 'AI Topic Deck');
          const key = `${deck.title}::${deck.cards.length}::${deck.cards[0]?.front || ''}`;
          if (deck.cards.length >= 3 && !importedDeckKeysRef.current.has(key)) {
            importedDeckKeysRef.current.add(key);
            let added = 0;
            for (const card of deck.cards) {
              const created = addFlashcard({
                front: card.front,
                back: card.back,
                formula: card.formula,
                deck: deck.title,
                subject: (currentUser?.subject as any) || 'General',
                difficulty: card.difficulty || 'High Yield',
              });
              if (created) added += 1;
            }
            if (added > 0) {
              setLastImportedDeck({ title: deck.title, added });
              try {
                if (typeof sessionStorage !== 'undefined') {
                  sessionStorage.setItem('sc_last_ai_deck', deck.title);
                }
              } catch {
                /* ignore */
              }
              if (!actions.some((a) => a.action === 'OPEN_FLASHCARDS')) {
                actions.push({
                  label: `Study “${deck.title}” in Mind Map & Flashcards`,
                  action: 'OPEN_FLASHCARDS',
                });
              }
            }
          }
        }
      } catch {
        /* importing is best-effort — never break the chat bubble */
      }

      const botMsg: Omit<AIChatMessage, 'id' | 'timestamp'> = {
        sender: 'ai',
        text: answer.text,
        // The server says which provider answered and why, when it had to fall
        // back. Kept as data (not just buried in the text) so the bubble can
        // flag a canned reply before the student reads it as a solution.
        source: answer.source,
        note: answer.note,
        check: answer.check,
        // Kept as data so the bubble can stamp the weakness line as MEASURED (it came
        // from attempt rows), which is the whole difference between that and a model's
        // opinion about the student.
        weakness: answer.weakness,
        weaknessKind: answer.weaknessKind,
        suggestedActions: actions.length ? actions : undefined,
      };
      addAIMessage(botMsg);
    } catch (err) {
      // Honest, role-aware offline fallback — never invent a score or accuracy,
      // and say *why* the call failed instead of a generic "try again".
      // `why` is interpolated straight into the chat bubble below, and the raw
      // cause can name the missing provider key or a quota limit — deployer
      // information a student cannot act on. Dev panel keeps the full text; the
      // bubble gets the clean reason.
      const rawWhy = String(
        (err as Error)?.message || 'the AI service did not respond',
      ).slice(0, 160);
      const why = forViewer(rawWhy, userFacingMessage(rawWhy, 'the AI service did not respond'));
      // Quota exhaustion → show "Add your API key" CTA instead of generic fallback
      const isQuotaErr = isQuotaExhaustionError(rawWhy) && canUseByok;
      let fallbackText: string;
      let byokCta = false;
      if (isQuotaErr) {
        byokCta = true;
        fallbackText = sub.byokGeminiKey
          ? `Your AI quota is exhausted for today. Your own key gives you up to 200 AI requests a day — click "Add your API key" below to manage it.`
          : `Your AI quota is exhausted for today. Add your own free Gemini API key — it gives you up to 200 AI requests a day — click "Add your API key" below to get started.`;
      } else {
        fallbackText = `I'm having trouble reaching the AI service right now (${why}), but I can still guide you for ${currentExam}. Try: (1) review your last mock's incorrect questions topic-by-topic, (2) spend 20 minutes on spaced revision of those topics, and (3) attempt a short booster test. Tap "Diagnose My Mistakes" above once you've taken a mock.`;
        if (currentUser.role === 'parent') {
          fallbackText = `I couldn't reach the AI service just now (${why}). Once back online I can analyse ${childDisplayName}'s recent ${currentExam} tests and pinpoint weak chapters. In the meantime, encourage consistent revision and adequate sleep — steady daily practice beats last-minute cramming.`;
        } else if (currentUser.role === 'teacher') {
          fallbackText = `The AI service is temporarily unreachable (${why}). When it's back I can draft remedial DPPs and analyse batch weak spots from real attempt data. Meanwhile, consider a short revision quiz on the topic your students struggled with most.`;
        }
      }
      const errorMsg = {
        id: `msg_err_${Date.now()}`,
        sender: 'ai' as const,
        text: fallbackText,
        byokCta,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      addAIMessage(errorMsg);
    } finally {
      setIsLoading(false);
      setIsAILoading(false);
    }
  };

  // Exam mistake analysis helper
  const handleAnalyzeAttempt = (attempt: any) => {
    setIsExamDropdownOpen(false);
    setIsFullChatView(true);
    launchAIBoosterPractice(attempt);
  };

  // Dynamic prompts based on selected exam & study context
  const getPromptAssistList = () => {
    // 1. PARENT ROLE PROMPTS
    if (currentUser.role === 'parent') {
      const child = childDisplayName || 'your child';
      return [
        `How is ${child} performing in recent ${currentExam} mock tests?`,
        `Which subjects or chapters is ${child} losing marks in?`,
        `How can I support ${child} during exam stress and anxiety?`,
        `Is 80% accuracy good for securing a top rank in ${currentExam}?`,
        `What do ${child}'s recent mock test scores say about their preparation?`,
        `Should we schedule a doubt clearing session with the teacher?`,
        `What is the best weekly revision and sleep routine for ${child}?`,
      ];
    }

    // 2. TEACHER ROLE PROMPTS
    if (currentUser.role === 'teacher') {
      // No invented batch: there is no batch record on a teacher profile, so the
      // prompt asks about "my batch" and the model is told nothing false.
      const subj = currentUser.subject || 'your subject';
      return [
        `Analyze my batch's ${subj} performance and weak chapters`,
        `Create a 5-question numerical quiz on KVL & KCL with solutions`,
        `Draft a remedial practice worksheet for students scoring below 60%`,
        `Suggest a 45-minute interactive lesson plan for a topic my students struggled with`,
        `Generate 3 tricky conceptual MCQs for tomorrow's lecture`,
        `Check syllabus completion pace for upcoming Term exam`,
        `Draft a homework DPP on Rotational Dynamics`,
      ];
    }

    // 3. INSTITUTION ADMIN PROMPTS
    if (currentUser.role === 'institution_admin') {
      return [
        `Institution-wide mock test participation and average scores`,
        `Identify at-risk batches needing academic intervention`,
        `Faculty teaching load and doubt resolution rate summary`,
        `Syllabus coverage status across Class 11 and 12 batches`,
        `Schedule upcoming Sunday Full-Syllabus CBT Mega Mock`,
        `Benchmark performance across physics and chemistry departments`,
      ];
    }

    // 4. STUDENT ROLE PROMPTS (Target Exam Specific)
    const defaultPrompts = [
      `Make a 30-day study plan for ${currentExam}`,
      'Solve this: 3x + 5 = 20 and explain step-by-step',
      `How should I study for ${currentExam} while working or attending classes?`,
      `What is the high-weightage syllabus for ${currentExam}?`,
      `Give me a 10-question practice quiz on high-yield topics`,
      'How to stay motivated and avoid silly negative marking errors?',
      'Explain the shortcut formulas for fast numerical solving',
    ];

    if (currentExam === 'JEE Main' || currentExam === 'JEE Advanced') {
      return [
        `Make a 30-day revision plan for JEE Main ${new Date().getFullYear()}`,
        'Solve this: Find the limit as x->0 of (sin x - x)/x^3',
        'Explain King property in Definite Integrals with example',
        'Compare acidic strength order of substituted benzoic acids',
        'Give step-by-step derivation of Carnot Engine efficiency',
        'Analyze my mistakes in the recent physics mock test',
      ];
    } else if (currentExam === 'NEET UG') {
      return [
        'Make a 45-day Biology NCERT line-by-line revision strategy',
        'Mnemonics to remember Plant Kingdom classification',
        'High-yield Physics formula sheet for NEET',
        'How to score 160+ in Chemistry for NEET',
        'Give a 10-question quiz on Genetics & Inheritance',
        'Explain negative marking elimination techniques',
      ];
    } else if (currentExam === 'SSC CGL') {
      return [
        'Make a 30-day study plan for SSC CGL Tier 1',
        'Solve this: A train 150m long passes a pole in 15 seconds. Speed?',
        'Give me a 10-question quiz on Indian Polity & Constitution',
        'High-frequency English idioms & vocabulary for SSC',
        'Shortcut tricks for Quantitative Aptitude speed maths',
        'How to score 45+ in General Awareness section',
      ];
    } else if (currentExam === 'UPSC CSE') {
      return [
        'How should I study for UPSC while working full time?',
        'Give me a 10-question quiz on Indian Polity (Articles & Amendments)',
        '3-step framework for mains answer writing on Environment',
        'Current affairs revision schedule for UPSC Prelims',
        'Summarize recent Supreme Court landmark judgments',
        'How to improve CSAT reading comprehension speed',
      ];
    }
    return defaultPrompts;
  };

  // High-value one-tap actions shown above the input (role-aware).
  const getQuickActions = (): { label: string; prompt: string }[] => {
    if (currentUser?.role === 'parent') {
      return [
        {
          label: '📊 Progress overview',
          prompt: `Give me a concise overview of ${childDisplayName}'s ${currentExam} preparation and one thing to focus on this week.`,
        },
        {
          label: '💡 How to support',
          prompt: `What are 3 practical ways I can support ${childDisplayName} during the final ${currentExam} prep phase?`,
        },
        {
          label: '🧘 Stress & routine',
          prompt: `Suggest a healthy daily routine and stress-management tips for an exam-going student.`,
        },
      ];
    }
    if (currentUser?.role === 'teacher') {
      return [
        {
          label: '📝 5-question quiz',
          prompt: `Create a 5-question ${currentUser?.subject || 'current'} MCQ quiz with answer key${currentUser?.standardClass ? ` for ${currentUser.standardClass}` : ''}.`,
        },
        {
          label: '📋 Remedial DPP',
          prompt: `Draft a short remedial practice worksheet (DPP) for students scoring below 60%.`,
        },
        {
          label: '🎓 Lesson plan',
          prompt: `Give a 45-minute interactive lesson plan for a difficult ${currentUser?.subject || 'chosen'} topic.`,
        },
      ];
    }
    if (currentUser?.role === 'institution_admin') {
      return [
        {
          label: '🏫 Campus summary',
          prompt:
            'Summarize institution-wide mock participation and average performance, and flag at-risk batches.',
        },
        {
          label: '📅 Schedule mock',
          prompt:
            'Help me schedule and announce a Sunday full-syllabus CBT mega mock.',
        },
        {
          label: '👩‍🏫 Faculty load',
          prompt:
            'What metrics should I track to balance faculty teaching load and doubt-resolution time?',
        },
      ];
    }
    return [
      {
        label: '🗓️ Study plan',
        prompt: `Make a focused 7-day study plan for ${currentExam} prioritising my weak areas.`,
      },
      {
        label: '📝 Quiz me',
        prompt: `Give me a 5-question ${currentExam} practice quiz on a high-weightage topic with answers at the end.`,
      },
      {
        label: '⚡ Formula sheet',
        prompt: `Give a compact high-yield formula sheet for ${currentExam} with the trickiest conditions noted.`,
      },
    ];
  };

  // Hide the floating AI button whenever the user is already inside a chat view
  // (teacher doubts, student/parent doubt chat, etc.) so it doesn't overlap
  // the chat UI. When the AI assistant drawer itself is open, it's hidden too.
  const isChatView = ['doubt-chat', 'chat', 'teacher-doubts'].includes(
    currentView,
  );
  const showFloatingButton = !isAIAssistantOpen && !isChatView;

  return createPortal(
    <>
      {/* Hidden File and Camera Inputs for Multimodal Doubt Solving */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Attach an image to your question"
        tabIndex={-1}
      />
      <input
        type="file"
        ref={cameraInputRef}
        accept="image/*"
        capture="environment"
        onChange={handleFileInputChange}
        className="hidden"
        aria-label="Take a photo of your question"
        tabIndex={-1}
      />

      {/* Image Lightbox / Zoom Modal */}
      {selectedPreviewImage && (
        <div
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setSelectedPreviewImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] bg-[var(--ai-surface)] rounded-2xl overflow-hidden shadow-2xl border border-[var(--ai-line)]">
            <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => setSelectedPreviewImage(null)} title="Close image"
                          aria-label="Close image"
                          className={AI_IMAGE_CLOSE}
                        >
              <X className="w-6 h-6" />
            </Button>
            <img
              src={selectedPreviewImage}
              alt="Expanded view"
              className="max-w-full max-h-[85vh] object-contain mx-auto"
            />
            <div className="border-t border-[var(--ai-line)] bg-[var(--ai-surface-3)] p-3 text-center text-xs text-[var(--ai-ink-2)]">
              📸 Question Image Preview · Analyzed by Connect AI Vision
            </div>
          </div>
        </div>
      )}

      {/* 1. PERSISTENT FLOATING TRIGGER BUTTON (VISIBLE IN ALL NON-CHAT MODES) */}
      {showFloatingButton && (
        <div
          className="ai-theme ai-floating-launcher fixed bottom-20 right-4 z-50 flex items-center gap-3 select-none pointer-events-auto lg:bottom-6 sm:right-6"
          data-ai-role={currentUser?.role ?? 'student'}
        >
          <Button
            variant="ghost"
            type="button"
            data-glyph-cell=""
            id="floating-gemini-ai-button"
            onClick={() => setIsAIAssistantOpen(true)}
            title="Open AI Mentor"
            aria-label="Open AI Mentor"
            className={`${AI_LAUNCHER} ai-launcher-button`}
          >
            {/* A true circular launcher: no desktop label/pill, so it reads as a
                friendly chat icon instead of a floating rectangular CTA. */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-r from-[var(--ai-brand)] via-[var(--ai-brand)] to-[var(--ai-brand-strong)] opacity-70 blur-md transition-opacity duration-200 group-hover:opacity-100 motion-reduce:animate-none animate-pulse"
            />
            <span
              aria-hidden="true"
              className="relative grid h-10 w-10 place-items-center rounded-full border border-white/35 bg-[var(--ai-ink)]/10 shadow-inner shadow-black/20"
            >
              <Bot className="h-6 w-6 drop-shadow-sm" strokeWidth={2.2} />
              <Sparkles className="absolute -right-1 -top-1 h-3.5 w-3.5 text-[var(--ai-on-brand)] drop-shadow-sm" />
            </span>
            <span
              aria-hidden="true"
              className="absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--ai-brand)]/50 bg-[var(--ai-ok)] shadow-sm"
            />
          </Button>
        </div>
      )}

      {/* 2. FULL AI MENTOR DRAWER / SCREEN (MATCHING SCREENSHOT AESTHETIC) */}
      {isAIAssistantOpen && (
        <>
          {/* Backdrop for click outside */}
          <div
            id="gemini-ai-backdrop"
            onClick={() => {
              setIsAIAssistantOpen(false);
              setIsExamDropdownOpen(false);
            }}
            className="fixed inset-0 bg-[#0b100d]/65 backdrop-blur-xs z-[55] transition-opacity duration-300 animate-fadeIn"
            aria-hidden="true"
          />

          <div
            id="ai-mentor-sheet"
            data-ai-role={currentUser?.role ?? 'student'}
            onPaste={handlePaste}
            className={`ai-sheet ai-theme fixed inset-y-0 right-0 z-[60] bg-[var(--ai-bg)] shadow-2xl flex flex-col justify-between select-none overflow-hidden transition-all duration-300 font-sans border-l border-[var(--ai-line)] ${
              isExpandedWidth
                ? 'w-full sm:w-[680px] md:w-[760px] lg:w-[860px]'
                : 'w-full sm:w-[480px] md:w-[520px] lg:w-[560px]'
            }`}
          >
            {/* Inline notice toast (replaces blocking window.alert) */}
            {notice && (
              <div
                role="status"
                aria-live="polite"
                className="absolute top-3 left-1/2 -translate-x-1/2 z-[70] max-w-[90%] px-3.5 py-2 rounded-xl bg-[var(--ai-surface)] border border-[var(--ai-accent)]/40 text-[var(--ai-accent)] text-xs font-medium shadow-2xl flex items-center gap-2 animate-fadeIn"
              >
                <span>{notice}</span>
                <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => setNotice(null)} aria-label="Dismiss notice" className={AI_SURFACE_ICON}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
            {/* 1. TOP HEADER REGION */}
            {!isFullChatView ? (
              /* HOME / HUB HEADER WITH GRADIENT, GREETING, START CHAT & MASCOT */
              <div className="ai-band relative bg-gradient-to-b from-[var(--ai-band-2)] via-[var(--ai-band-1)] to-[var(--ai-band-2)] text-[var(--ai-on-band)] p-4 sm:p-5 pt-4 pb-6 rounded-b-[2rem] shadow-lg shrink-0">
                {/* Top Row: Role Pill Dropdown + Search + Calendar + Close */}
                <div className="flex items-center justify-between gap-2 relative z-20">
                  {/* Left: Role-aware Pill */}
                  <div className="relative">
                    <Button variant="secondary" onClick={() => setIsExamDropdownOpen(!isExamDropdownOpen)}>
                      <span>
                        {currentUser?.role === 'parent'
                          ? 'My Child'
                          : currentUser?.role === 'teacher'
                            ? 'My Batches'
                            : currentUser?.role === 'institution_admin'
                              ? 'Campus View'
                              : 'My Exams'}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${isExamDropdownOpen ? 'rotate-180' : ''}`}
                      />
                    </Button>

                    {/* Role Dropdown Menu & Test History */}
                    {isExamDropdownOpen && (
                      <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 bg-[var(--ai-surface)] rounded-2xl shadow-2xl border border-[var(--ai-line)] text-[var(--ai-ink)] p-3 z-50 animate-fadeIn space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-[var(--ai-line)]">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ai-ink)]">
                            <Award className="w-4 h-4 text-[var(--ai-brand)]" />
                            <span>
                              {currentUser?.role === 'parent'
                                ? "Child's Test Performance & Growth"
                                : currentUser?.role === 'teacher'
                                  ? 'Batch Performance & Tests'
                                  : currentUser?.role === 'institution_admin'
                                    ? 'Campus Mock Analytics'
                                    : 'Attempted Tests & Mistake Help'}
                            </span>
                          </div>
                          <span className="text-xs bg-[var(--ai-brand-soft)] text-[var(--ai-brand)] px-2 py-0.5 rounded-full font-mono font-semibold">
                            {attemptsForDisplay.length} Tests
                          </span>
                        </div>

                        {/* Attempted Tests List */}
                        <div className="max-h-48 overflow-y-auto space-y-2 custom-scrollbar pr-1">
                          {attemptsForDisplay.length > 0 ? (
                            attemptsForDisplay.map((att) => {
                              const total = att.totalQuestions || 30;
                              const correct = att.correctAnswers;
                              const incorrect =
                                att.incorrectAnswers ||
                                total - correct - (att.unattempted || 0);
                              const accuracy =
                                att.accuracy ??
                                Math.round((correct / (total || 1)) * 100);

                              return (
                                <div
                                  key={att.id}
                                  {...clickableProps(() => handleAnalyzeAttempt(att), `Analyse ${att.testTitle || 'this test'}`)}
                                  className="p-2.5 rounded-xl bg-[var(--ai-bg)] hover:bg-[var(--ai-brand-soft)] border border-[var(--ai-line)] cursor-pointer transition group"
                                >
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-[var(--ai-ink)] truncate max-w-[170px]">
                                      {att.testTitle || 'Full Mock Test'}
                                    </span>
                                    <span className="font-bold text-[var(--ai-brand)]">
                                      {att.score} pts
                                    </span>
                                  </div>

                                  <div className="flex items-center justify-between text-xs text-[var(--ai-muted)] mt-1.5">
                                    <div className="flex items-center gap-2">
                                      <span className="flex items-center gap-0.5 text-[var(--ai-ok)]">
                                        <CheckCircle2 className="w-3 h-3" />{' '}
                                        {correct}
                                      </span>
                                      <span className="flex items-center gap-0.5 text-[var(--ai-danger)]">
                                        <XCircle className="w-3 h-3" />{' '}
                                        {incorrect}
                                      </span>
                                      <span>• {accuracy}%</span>
                                    </div>
                                    <span className="text-[var(--ai-brand)] font-medium group-hover:underline flex items-center gap-0.5 text-xs">
                                      Analyze{' '}
                                      <ChevronRight className="w-2.5 h-2.5" />
                                    </span>
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            <div className="p-4 text-center text-xs text-[var(--ai-muted)]">
                              <p>No tests attempted yet.</p>
                              <p className="text-xs mt-1 text-[var(--ai-brand)]">
                                {currentUser?.role === 'parent'
                                  ? 'Your child has not taken any tests recently.'
                                  : 'Take a mock test in CBT Engine to get automated mistake analysis!'}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Switch Target Exam — hidden for Class 1–8 students (no entrance track) */}
                        {!(currentUser?.role === 'student' && !canSelectExam(currentUser.standardClass)) && (
                        <div className="pt-2 border-t border-[var(--ai-line)]">
                          <span className="text-xs font-bold uppercase tracking-wider text-[var(--ai-muted)] block mb-1.5">
                            {currentUser?.role === 'parent'
                              ? 'Exam focus:'
                              : 'Change Target Exam:'}
                          </span>
                          <div className="grid grid-cols-2 gap-1.5">
                            {availableExams.slice(0, 6).map((exam) => (
                              <Chip key={exam} onClick={() => {
                                  setCurrentExam(exam);
                                  // H15: the old "Child's Target Exam" label promised the child's
                                  // profile changes; it only re-labelled the parent's own screen.
                                  // On this device (local mode) with exactly one linked child, the
                                  // choice is now also written to the child's profile; otherwise
                                  // the caption below says plainly that it is view-only.
                                  if (
                                    currentUser?.role === 'parent' &&
                                    getStorageMode() !== 'supabase'
                                  ) {
                                    const childCodes = (
                                      currentUser.linkedChildIds || []
                                    ).filter((id) =>
                                      getRoleFromId(String(id || '')) === 'STU',
                                    );
                                    if (childCodes.length === 1) {
                                      const child =
                                        findLocalProfileBySchoolConnectId(
                                          childCodes[0],
                                        );
                                      if (child)
                                        patchLocalProfileById(child.id, {
                                          targetExam: exam,
                                        });
                                    }
                                  }
                                  setIsExamDropdownOpen(false);
                                }}
                                selected={currentExam === exam}
                                className="text-left">
                                <span className="ai-chip-label">{exam}</span>
                              </Chip>
                            ))}
                          </div>
                          {currentUser?.role === 'parent' && (
                            <p className="text-xs text-[var(--ai-muted)] mt-1.5 leading-snug">
                              {(() => {
                                const childCodes = (
                                  currentUser.linkedChildIds || []
                                ).filter((id) =>
                                  getRoleFromId(String(id || '')) === 'STU',
                                );
                                if (getStorageMode() === 'supabase')
                                  return 'Your view only — only your child can change their target exam from their own login.';
                                if (childCodes.length === 1)
                                  return `Also updates ${childDisplayName}'s profile on this device.`;
                                return 'Your view only — each linked child sets their own exam from their login.';
                              })()}
                            </p>
                          )}
                        </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Right: Search + Calendar with Red Dot + Close */}
                  <div className="flex items-center gap-1.5">
                    <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => setIsSearchOpen(!isSearchOpen)} title="Search doubts" aria-label="Search doubts" className={AI_GLASS_ICON}>
                      <Search className="w-5 h-5" />
                    </Button>

                    <div className="relative">
                      <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => {
                          if (currentUser?.role === 'parent') {
                            // M1: there is no calendar/schedule data source, so the old prompt
                            // ("what is the calendar") could only invite invention — ask for
                            // planning ADVICE grounded in the child's real attempts instead.
                            handleSendMessage(
                              `Based on ${childDisplayName}'s recent mock tests, how should we plan the next 7 days of revision before the next mock?`,
                            );
                          } else if (currentUser?.role === 'teacher') {
                            handleSendMessage(
                              "Show me this week's lecture and test schedule for my batch.",
                            );
                          } else {
                            handleSendMessage(
                              `What is today's high-priority study schedule and upcoming mock tests for ${currentExam}?`,
                            );
                          }
                        }}
                        title="Daily Study Calendar"
                        aria-label="Daily Study Calendar"
                        className={AI_GLASS_ICON}
                      >
                        <Calendar className="w-5 h-5" />
                      </Button>
                      {/* M1: the old always-on red dot faked an unread notification — there
                          is no calendar event source, so no dot is shown. */}
                    </div>

                    {/* Expand / Minimize Width Toggle (desktop) */}
                    <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => setIsExpandedWidth(!isExpandedWidth)} title={
                        isExpandedWidth ? 'Standard width' : 'Expand width'
                      } aria-label={isExpandedWidth ? 'Standard width' : 'Expand width'} className={AI_GLASS_ICON}>
                      {isExpandedWidth ? (
                        <Minimize2 className="w-5 h-5" />
                      ) : (
                        <Maximize2 className="w-4 h-4" />
                      )}
                    </Button>

                    <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => setIsAIAssistantOpen(false)} title="Close" aria-label="Close" className={AI_GLASS_ICON}>
                      <X className="w-5 h-5" />
                    </Button>
                  </div>
                </div>

                {/* Search Bar Input (if search toggled) */}
                {isSearchOpen && (
                  <div className="mt-3 animate-fadeIn">
                    <input
                      type="text"
                      placeholder="Search past doubts or topics..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && searchQuery.trim()) {
                          handleSendMessage(searchQuery);
                          setIsSearchOpen(false);
                        }
                      }}
                      className="w-full rounded-xl border border-[var(--ai-line)] bg-[var(--ai-surface)] px-3.5 py-2 text-xs text-[var(--ai-ink)] placeholder-[var(--ai-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ai-brand)]/40"
                      autoFocus
                    />
                  </div>
                )}

                {/* HERO CARD: role-aware greeting + the primary action + mascot, on the panel surface */}
                <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-surface)] p-4 text-[var(--ai-ink)] shadow-xl sm:p-5 flex items-center justify-between relative">
                  <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[var(--ai-brand)]/70" />
                  <div className="space-y-3 z-10">
                    <div>
                      <h2 className="ai-display ai-hero-title text-[var(--ai-ink)]">
                        {getGreeting()},{' '}
                        <span className="ai-hero-name text-[var(--ai-brand)]">
                          {currentUser?.name
                            ? currentUser.name.split(' ')[0]
                            : currentUser?.role === 'parent'
                              ? 'Parent'
                              : currentUser?.role === 'teacher'
                                ? 'Faculty'
                                : 'Aspirant'}
                        </span>
                      </h2>
                      <p className="ai-hero-sub mt-1 text-[var(--ai-ink-2)]">
                        {currentUser?.role === 'parent'
                          ? `Tracking ${childDisplayName}'s preparation for ${currentExam}`
                          : currentUser?.role === 'teacher'
                            ? currentUser?.subject
                              ? `Managing ${currentUser.subject}`
                              : 'Faculty workspace'
                            : currentUser?.role === 'institution_admin'
                              ? `Campus Performance & Cohort Analytics`
                              : `Ready for ${currentExam} preparation?`}
                      </p>
                      {keyBadgeChip && <div className="mt-2">{keyBadgeChip}</div>}
                    </div>

                    <Button variant="primary" onClick={() => {
                        const opener =
                          currentUser?.role === 'parent'
                            ? `Hello Counselor! Please provide a performance overview for ${childDisplayName} in ${currentExam}.`
                            : currentUser?.role === 'teacher'
                              ? `Hello Assistant! How is my batch progressing${
                                  currentUser?.subject ? ` in ${currentUser.subject}` : ''
                                }?`
                              : `Hello Mentor! I am preparing for ${currentExam}. Guide me with today's high-yield study plan.`;
                        if (conversationTurns.length === 0) {
                          setIsFullChatView(true);
                          handleSendMessage(opener);
                        } else {
                          /**
                           * "Start Chat" on a thread that already has turns has to
                           * actually START one. It used to switch to the chat view
                           * and leave the old conversation on screen — reported as
                           * "start chat se naya chat nahi khulta, purana hi khulta
                           * hai". `startNewTopic()` archives the old thread, and the
                           * context `triggerAIQuickPrompt` then answers the opener
                           * in the new, empty one (it uses refs, so the archived
                           * turns are not sent as context).
                           */
                          startNewTopic();
                          triggerAIQuickPrompt(opener);
                          // `startNewTopic()` drops back to the hub, so the chat
                          // view is re-entered here — otherwise "Start Chat"
                          // blanked the panel instead of showing the new thread.
                          setIsFullChatView(true);
                        }
                      }}>
                      <Plus className="w-4 h-4 stroke-[3]" />
                      <span>
                        {currentUser?.role === 'parent'
                          ? 'Ask Child Advisor'
                          : currentUser?.role === 'teacher'
                            ? 'Consult Faculty AI'
                            : currentUser?.role === 'institution_admin'
                              ? 'Open Admin AI'
                              : 'Start Chat'}
                      </span>
                    </Button>
                  </div>

                  {/* Illustrated Mascot */}
                  <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 flex items-center justify-center select-none pointer-events-none">
                    <svg
                      viewBox="0 0 160 160"
                      className="w-full h-full drop-shadow-md"
                    >
                      <rect
                        x="25"
                        y="45"
                        width="48"
                        height="75"
                        rx="6"
                        fill="var(--ai-brand-fill)"
                        stroke="var(--ai-brand-strong)"
                        strokeWidth="3"
                      />
                      <rect
                        x="73"
                        y="45"
                        width="48"
                        height="75"
                        rx="6"
                        fill="var(--ai-accent-fill)"
                        stroke="var(--ai-accent)"
                        strokeWidth="3"
                      />
                      <line
                        x1="73"
                        y1="45"
                        x2="73"
                        y2="120"
                        stroke="var(--ai-brand-strong)"
                        strokeWidth="4"
                      />

                      <polygon
                        points="75,8 140,28 75,44 10,28"
                        fill="var(--ai-accent-fill)"
                        stroke="var(--ai-accent)"
                        strokeWidth="2.5"
                      />
                      <rect
                        x="58"
                        y="30"
                        width="34"
                        height="12"
                        rx="2"
                        fill="var(--ai-accent)"
                      />
                      <circle cx="75" cy="26" r="3.5" fill="#fbbf24" />
                      <path
                        d="M75,26 Q115,28 115,48"
                        stroke="#fbbf24"
                        strokeWidth="2.5"
                        fill="none"
                      />
                      <circle cx="115" cy="50" r="3" fill="#fbbf24" />

                      <ellipse
                        cx="44"
                        cy="72"
                        rx="3.5"
                        ry="5.5"
                        fill="var(--ai-accent)"
                      />
                      <ellipse
                        cx="58"
                        cy="72"
                        rx="3.5"
                        ry="5.5"
                        fill="var(--ai-accent)"
                      />
                      <circle cx="45" cy="70" r="1.5" fill="#ffffff" />
                      <circle cx="59" cy="70" r="1.5" fill="#ffffff" />
                      <circle
                        cx="36"
                        cy="80"
                        r="4"
                        fill="#f472b6"
                        opacity="0.6"
                      />
                      <circle
                        cx="65"
                        cy="80"
                        r="4"
                        fill="#f472b6"
                        opacity="0.6"
                      />
                      <path
                        d="M46,82 Q51,88 56,82"
                        stroke="var(--ai-accent)"
                        strokeWidth="2"
                        fill="none"
                        strokeLinecap="round"
                      />

                      <ellipse
                        cx="90"
                        cy="72"
                        rx="3.5"
                        ry="5.5"
                        fill="#ffffff"
                      />
                      <ellipse
                        cx="104"
                        cy="72"
                        rx="3.5"
                        ry="5.5"
                        fill="#ffffff"
                      />
                      <circle cx="91" cy="70" r="1.5" fill="var(--ai-accent)" />
                      <circle cx="105" cy="70" r="1.5" fill="var(--ai-accent)" />
                      <path
                        d="M92,82 Q97,88 102,82"
                        stroke="#ffffff"
                        strokeWidth="2"
                        fill="none"
                        strokeLinecap="round"
                      />

                      <path
                        d="M25,75 Q5,65 10,50 Q18,48 25,60"
                        fill="var(--ai-brand-fill)"
                        stroke="var(--ai-brand-strong)"
                        strokeWidth="2.5"
                      />
                      <circle
                        cx="10"
                        cy="50"
                        r="5"
                        fill="var(--ai-brand-fill)"
                        stroke="var(--ai-brand-strong)"
                        strokeWidth="2"
                      />

                      <ellipse
                        cx="48"
                        cy="128"
                        rx="8"
                        ry="5"
                        fill="var(--ai-brand-fill)"
                        stroke="var(--ai-brand-strong)"
                        strokeWidth="2.5"
                      />
                      <ellipse
                        cx="98"
                        cy="128"
                        rx="8"
                        ry="5"
                        fill="var(--ai-brand-fill)"
                        stroke="var(--ai-brand-strong)"
                        strokeWidth="2.5"
                      />
                      <line
                        x1="48"
                        y1="120"
                        x2="48"
                        y2="128"
                        stroke="var(--ai-brand-strong)"
                        strokeWidth="3"
                      />
                      <line
                        x1="98"
                        y1="120"
                        x2="98"
                        y2="128"
                        stroke="var(--ai-brand-strong)"
                        strokeWidth="3"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            ) : (
              /* CLEAN DEDICATED TOP BAR DURING ACTIVE CHAT SESSION (MAX SPACE FOR CHAT) */
              <div className="ai-band bg-gradient-to-r from-[var(--ai-band-2)] via-[var(--ai-band-1)] to-[var(--ai-band-2)] text-[var(--ai-on-band)] p-3.5 px-4 flex items-center justify-between shadow-md shrink-0">
                <div className="flex items-center gap-3">
                  <Button variant="ghost" onClick={() => setIsFullChatView(false)} title="Back to Hub">
                    <ArrowLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">Hub</span>
                  </Button>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                        <Bot className="w-4 h-4 text-[var(--ai-accent)]" />
                      </div>
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[var(--ai-ok)] border-2 border-[var(--ai-brand)]/60" />
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold tracking-tight">
                          {currentUser?.role === 'parent'
                            ? 'Parent Mirror AI'
                            : currentUser?.role === 'teacher'
                              ? 'Faculty AI Assistant'
                              : currentUser?.role === 'institution_admin'
                                ? 'Institutional AI'
                                : 'AI Mentor'}
                        </span>
                        <span className="text-xs px-1.5 py-0.2 bg-[var(--ai-on-band)]/15 rounded-full font-mono text-[var(--ai-on-band)]">
                          {currentUser?.role === 'parent'
                            ? `Child: ${childDisplayName}`
                            : currentUser?.role === 'teacher'
                              ? 'My batches'
                              : currentExam}
                        </span>
                        {keyBadgeChip}
                      </div>
                      <span className="text-xs text-[var(--ai-on-band)] block -mt-0.5">
                        {currentUser?.role === 'parent'
                          ? 'Academic & Well-being Advisor'
                          : currentUser?.role === 'teacher'
                            ? 'Pedagogy & Quiz Assistant'
                            : currentUser?.role === 'institution_admin'
                              ? 'Campus Operations'
                              : 'Academic Assistant'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Expand / Minimize Width Toggle (desktop) */}
                  <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => setIsExpandedWidth(!isExpandedWidth)} title={isExpandedWidth ? 'Standard width' : 'Expand width'} aria-label={isExpandedWidth ? 'Standard width' : 'Expand width'} className={AI_GLASS_ICON}>
                    {isExpandedWidth ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </Button>

                  <Button variant="ghost" type="button" data-glyph-cell="" onClick={startNewTopic} title="New chat (saves this conversation to History and starts a fresh one)" aria-label="New chat" className={AI_GLASS_ICON}>
                    <RotateCcw className="w-4 h-4" />
                  </Button>

                  {/* Real "clear history": deletes the stored AI conversation. */}
                  <Button variant="ghost" type="button" data-glyph-cell="" onClick={handleClearHistory} disabled={aiMessages.length <= 1 && aiChatHistory.length === 0} title={
                      confirmClear
                        ? 'Click again to permanently erase the stored AI history'
                        : 'Clear stored AI history'
                    } aria-label={
                      confirmClear
                        ? 'Confirm clearing AI history'
                        : 'Clear AI history'
                    }
                    className={`${AI_GLASS_ICON_STATE} ${
                      confirmClear ? 'bg-[var(--ai-danger)]' : 'bg-white/20 hover:bg-[var(--ai-danger)]/60'
                    }`} stateful>
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </Button>

                  <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => setIsAIAssistantOpen(false)} title="Close" aria-label="Close" className={AI_GLASS_ICON}>
                    <X className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            )}

            {/* MAIN CONTENT AREA */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[var(--ai-bg)]">
              {/* Honest attribution band: a key was picked but a platform key
                  answered (usually a key deleted in AI Studio). Without this the
                  chip said "Own key" while the reply came from Groq. */}
              {keyWarning && (
                <p
                  data-ai-key-warning
                  // Panel-owned tokens only: the warning has to stay readable in
                  // both themes and for all four role palettes.
                  className="rounded-xl px-3 py-2 text-xs"
                  style={{
                    border: '1px solid var(--ai-accent)',
                    background: 'var(--ai-accent-soft)',
                    color: 'var(--ai-ink)',
                  }}
                >
                  ⚠️ {keyWarning}
                </p>
              )}
              {mobilePortal && isFullChatView && mentorContextLine && (
                <div
                  data-ai-context-strip
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E9D5FF] bg-[#F3E8FF] px-3 py-2 text-[11px] font-semibold text-[#6B21A8]"
                >
                  <span className="min-w-0 truncate">{mentorContextLine}</span>
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </div>
              )}

              {/* IF IN ACTIVE FULL CHAT STREAM */}
              {isFullChatView ? (
                <div className="space-y-4 pt-1">
                  {visibleMessages.map((msg) => {
                    const isUser = msg.sender === 'user';
                    const isCopied = copiedMsgId === msg.id;
                    const isSpeaking = speakingMsgId === msg.id;

                    return (
                      <div
                        key={msg.id}
                        className={`flex gap-2.5 text-xs leading-relaxed ${
                          isUser ? 'flex-row-reverse' : 'flex-row'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm ${
                            isUser
                              ? 'bg-[var(--ai-brand-fill)] text-[var(--ai-on-brand)]'
                              : 'bg-gradient-to-tr from-[var(--ai-brand)] to-[var(--ai-brand-strong)] text-[var(--ai-on-brand)]'
                          }`}
                        >
                          {isUser ? (
                            <User className="w-4 h-4" />
                          ) : (
                            <Bot className="w-4 h-4" />
                          )}
                        </div>

                        <div
                          // The tutor's bubble is wider than the student's: a worked
                          // solution with a table or a display equation needs the room,
                          // and the answer is what the student came for.
                          className={`p-4 rounded-2xl space-y-2 shadow-sm ${
                            isUser ? 'max-w-[85%]' : 'max-w-[93%] w-full'
                          } ${
                            isUser
                              ? 'bg-[var(--ai-brand-fill)] text-[var(--ai-on-brand)] rounded-tr-none shadow-[var(--ai-brand)]/20'
                              : 'bg-[var(--ai-surface)] border border-[var(--ai-line)] text-[var(--ai-ink)] rounded-tl-none'
                          }`}
                        >
                          {/* Image Attachment inside Bubble if present */}
                          {msg.image && (
                            <div className="mb-2 rounded-xl overflow-hidden border border-white/30 bg-black/20 max-w-[260px]">
                              <div
                                className="relative group cursor-pointer"
                                tabIndex={0}
                                aria-label={`Expand ${msg.image.fileName || 'question photo'}`}
                                onClick={() =>
                                  setSelectedPreviewImage(
                                    msg.image?.previewUrl ||
                                      msg.image?.data ||
                                      null,
                                  )
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedPreviewImage(
                                      msg.image?.previewUrl ||
                                        msg.image?.data ||
                                        null,
                                    );
                                  }
                                }}
                              >
                                <img
                                  src={msg.image.previewUrl || msg.image.data}
                                  alt={msg.image.fileName || 'Question photo'}
                                  width={320}
                                  height={192}
                                  loading="lazy"
                                  className="w-full max-h-48 object-cover bg-[#0b100d]/60 transition group-hover:opacity-90 group-focus-visible:opacity-90"
                                />
                                <div className="absolute inset-0 bg-black/30 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100 transition flex items-center justify-center text-[#fdf8ec]">
                                  <Maximize2 className="w-5 h-5 drop-shadow" />
                                </div>
                              </div>
                              <div className="flex items-center justify-between bg-black/60 p-1.5 px-2.5 font-mono text-xs text-[#fdf8ec]">
                                <span className="truncate max-w-[150px]">
                                  📸 {msg.image.fileName || 'Question image'}
                                </span>
                                <span
                                  className="cursor-pointer text-xs text-[#fdf8ec] underline hover:text-[#ffffff]"
                                  {...clickableProps(
                                    () =>
                                      setSelectedPreviewImage(
                                        msg.image?.previewUrl ||
                                          msg.image?.data ||
                                          null,
                                      ),
                                    'Zoom the question image',
                                  )}
                                >
                                  Zoom
                                </span>
                              </div>
                            </div>
                          )}

                          {/* A canned reply must LOOK canned, and a caveat must not
                              look like an alarm. Three states, one band: `fallback`
                              (nothing was answered), `mismatch` (an answer that does
                              not satisfy the equation the student typed) and `caveat`
                              (a real answer with something worth knowing). The kind is
                              derived here rather than inlined so the colour and the
                              words cannot drift apart. */}
                          {!isUser &&
                            (msg.source === 'fallback' ||
                              msg.note ||
                              msg.check === 'mismatch') && (
                              <div
                                data-ai-note={
                                  msg.source === 'fallback'
                                    ? 'fallback'
                                    : msg.check === 'mismatch'
                                      ? 'mismatch'
                                      : 'caveat'
                                }
                                className={
                                  'mb-1.5 rounded-md border px-2 py-1 text-xs font-semibold ' +
                                  (msg.source === 'fallback' ||
                                  msg.check === 'mismatch'
                                    ? 'border-[var(--ai-danger)]/50 bg-[var(--ai-danger)]/10 text-[var(--ai-danger)]'
                                    : 'border-[var(--ai-accent)]/40 bg-[var(--ai-accent)]/10 text-[var(--ai-accent)]')
                                }
                              >
                                {msg.source === 'fallback'
                                  ? '⚠️ Canned offline reply — the AI model did not answer'
                                  : msg.check === 'mismatch'
                                    ? '⚠️ This answer does not satisfy the equation you typed'
                                    : 'ℹ️ Note'}
                                {msg.note ? `: ${msg.note}` : ''}
                              </div>
                            )}
                          {/* A verified answer says so: the green mark is the only
                              thing in this UI that distinguishes "the app re-solved
                              your equation and got the same number" from "a model
                              wrote this". Nothing is claimed when there was no
                              arithmetic to check (`skip`), so the badge never lies. */}
                          {!isUser && msg.check === 'agree' && (
                            <div
                              data-ai-note="verified"
                              className="mb-1.5 flex items-center gap-1 rounded-md border border-[var(--ai-ok)]/40 bg-[var(--ai-ok)]/10 px-2 py-1 text-xs font-semibold text-[var(--ai-ok)]"
                            >
                              ✓ Answer verified: the app re-solved the equation
                              you typed and got the same value
                            </div>
                          )}

                          {/* Their own mistakes, named. Deliberately a SEPARATE band from
                              the note: a "you got X wrong" line is not a caveat about the
                              answer's quality, it is a measurement from this app's records,
                              and stamping it as data-derived is what stops it reading like
                              the model's opinion of the student. */}
                          {!isUser && (msg.weakness?.length ?? 0) > 0 && (
                            <div
                              data-ai-weakness
                              className="mb-1.5 rounded-md border border-[var(--ai-accent)]/40 bg-[var(--ai-accent)]/10 px-2 py-1 text-xs font-semibold text-[var(--ai-accent)]"
                            >
                              <span className="mr-1">
                                {msg.weaknessKind === 'pattern'
                                  ? '📌 Pattern in your past tests:'
                                  : '📌 From your own mistakes:'}
                              </span>
                              {msg
                                .weakness!.slice(0, 2)
                                .map((w) => `${w.label} (${w.howMany} wrong)`)
                                .join(' · ')}
                            </div>
                          )}

                          <div
                            className="select-text font-normal leading-relaxed text-sm sm:text-[15px]"
                            data-ai-source={msg.source || undefined}
                          >
                            {isUser ? (
                              // The student's own words stay their own words: inline
                              // maths they typed still renders, but their text is not
                              // re-shaped into headings and answer cards — the block
                              // renderer is for what the MODEL wrote.
                              <p className="whitespace-pre-wrap break-words">
                                {renderRichText(msg.text)}
                              </p>
                            ) : (
                              <CleanMessageContent text={msg.text} />
                            )}
                          </div>

                          {!isUser &&
                            lastImportedDeck &&
                            msg ===
                              visibleMessages[visibleMessages.length - 1] && (
                              <div
                                data-ai-deck-saved
                                className="mt-1 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--ai-ok)]/40 bg-[var(--ai-ok)]/10 px-2.5 py-1.5 text-xs font-semibold text-[var(--ai-ok)]"
                              >
                                <Layers className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {lastImportedDeck.added} cards saved to “
                                  {lastImportedDeck.title}” in Mind Map &amp; Flashcards
                                </span>
                                <Button variant="success" onClick={() => {
                                    try {
                                      sessionStorage.setItem(
                                        'sc_last_ai_deck',
                                        lastImportedDeck.title,
                                      );
                                    } catch {
                                      /* ignore */
                                    }
                                    setCurrentView('mind-maps');
                                    setIsAIAssistantOpen(false);
                                  }}>
                                  Open deck
                                </Button>
                              </div>
                            )}

                          {!isUser &&
                            (msg.suggestedActions?.length ?? 0) > 0 && (
                              <div
                                className="flex flex-wrap gap-1.5 pt-2"
                                data-ai-suggestions
                              >
                                {msg
                                  .suggestedActions!.slice(0, 3)
                                  .map((act) => {
                                    const resolved = resolveAiAction(act.action, currentUser?.role, currentUser);
                                    if (!resolved) return null;
                                    return (
                                      <Chip key={`${msg.id}-${act.action}`} data-ai-action={act.action} onClick={() =>
                                          handleSuggestedAction(resolved)
                                        }>
                                        <Zap className="w-3.5 h-3.5" />
                                        {/* The label span owns the type: a chip is
                                            a shortcut, so it sits one step under the
                                            section head (`ai-chip-label`, 12px). */}
                                        <span className="ai-chip-label">{act.label}</span>
                                      </Chip>
                                    );
                                  })}
                              </div>
                            )}

                          {/* BYOK CTA — shows on quota error messages for eligible users */}
                          {!isUser && msg.byokCta && canUseByok && (
                            <div className="flex flex-wrap gap-2 pt-2">
                              <Button
                                variant="success"
                                size="sm"
                                onClick={() => {
                                  setByokSaved(false);
                                  setShowByokDrawer(true);
                                  setShowByokInstructions(false);
                                }}
                              >
                                <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                                {sub.byokGeminiKey ? 'Change Key' : 'Add Your API Key'}
                              </Button>
                            </div>
                          )}

                          {!isUser && (
                            <div className="flex items-center justify-between pt-1.5 border-t border-[var(--ai-line)] text-xs text-[var(--ai-muted)]">
                              <span className="font-mono">{msg.timestamp}</span>
                              <div className="flex items-center gap-2">
                                <Button variant="ghost" onClick={() =>
                                    handleSpeakMessage(msg.id, msg.text)
                                  } title="Listen with voice">
                                  {isSpeaking ? (
                                    <VolumeX className="w-4 h-4 text-[var(--ai-brand)]" />
                                  ) : (
                                    <Volume2 className="w-4 h-4" />
                                  )}
                                </Button>
                                <Button variant="ghost" onClick={() =>
                                    handleCopyMessage(msg.id, msg.text)
                                  } title="Copy text">
                                  {isCopied ? (
                                    <Check className="w-4 h-4 text-[var(--ai-ok)]" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {effectiveLoading && (
                    <div className="flex gap-2.5 text-xs">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[var(--ai-brand)] to-[var(--ai-accent-fill)] text-[var(--ai-on-brand)] flex items-center justify-center shrink-0 shadow-md shadow-[var(--ai-brand)]/25">
                        <Sparkles className="w-4 h-4 animate-spin text-[var(--ai-accent)]" />
                      </div>
                      <div className="p-4 rounded-2xl bg-[var(--ai-surface)] border border-[var(--ai-brand)]/40 text-[var(--ai-ink)] space-y-2 shadow-md max-w-[85%]">
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-[var(--ai-brand-fill)] animate-bounce" />
                            <span className="w-2 h-2 rounded-full bg-[var(--ai-brand-fill)] animate-bounce delay-150" />
                            <span className="w-2 h-2 rounded-full bg-[var(--ai-accent-fill)] animate-bounce delay-300" />
                          </div>
                          <span className="font-bold text-xs text-[var(--ai-brand)]">
                            Connect AI Mentor Working...
                          </span>
                        </div>
                        <p className="text-xs text-[var(--ai-muted)] leading-relaxed">
                          Scanning your test attempts, diagnosing question
                          traps, and formulating your personalized teacher-level
                          practice plan.
                        </p>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              ) : (
                /* HOMEPAGE SECTIONS: MISTAKE CARD + PROMPT ASSIST + CHAT HISTORY */
                <>
                  {/* RECENT EXAM MISTAKE HELPER CARD (If tests exist) */}
                  {attemptsForDisplay.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[var(--ai-brand)]/10 via-[var(--ai-brand)]/5 to-transparent border border-[var(--ai-brand)]/30 text-[var(--ai-ink)]">
                      <div className="ai-card-title mb-2 flex items-center justify-between text-[var(--ai-brand)]">
                        <div className="flex items-center gap-1.5">
                          <TrendingUp className="w-4 h-4" />
                          <span>
                            {currentUser?.role === 'parent'
                              ? `${childDisplayName}'s Last Test Analysis`
                              : currentUser?.role === 'teacher'
                                ? 'Batch Performance Diagnosis'
                                : 'Last Attempted Test Analysis'}
                          </span>
                        </div>
                        <span className="text-xs bg-[var(--ai-brand)]/15 text-[var(--ai-brand)] px-2 py-0.5 rounded-full">
                          Auto-Diagnose
                        </span>
                      </div>
                      <p className="ai-card-body mb-2.5 text-[var(--ai-ink-2)]">
                        {currentUser?.role === 'parent' ? (
                          <>
                            {childDisplayName} recently completed{' '}
                            <strong className="text-[var(--ai-ink)]">
                              {latestAttemptForDisplay?.testTitle || 'Full Mock Test'}
                            </strong>
                            . Click to review mistake patterns and get guided
                            advice to help them improve!
                          </>
                        ) : currentUser?.role === 'teacher' ? (
                          <>
                            Batch recently attempted{' '}
                            <strong className="text-[var(--ai-ink)]">
                              {latestAttemptForDisplay?.testTitle || 'Full Mock Test'}
                            </strong>
                            . Click to analyze class error distribution and
                            create targeted remedial questions!
                          </>
                        ) : (
                          <>
                            You recently completed{' '}
                            <strong className="text-[var(--ai-ink)]">
                              {latestAttemptForDisplay?.testTitle || 'Full Mock Test'}
                            </strong>
                            . Click to get instant solutions and explanation for
                            all incorrect questions!
                          </>
                        )}
                      </p>
                      <Button variant="primary" fullWidth onClick={() =>
                          handleAnalyzeAttempt(latestAttemptForDisplay!)
                        }>
                        <Sparkles className="w-3.5 h-3.5 text-[var(--ai-accent)]" />
                        <span>
                          {currentUser?.role === 'parent'
                            ? "Diagnose Child's Mistakes"
                            : currentUser?.role === 'teacher'
                              ? 'Diagnose Batch Weaknesses'
                              : 'Diagnose My Mistakes & Improve'}
                        </span>
                      </Button>
                    </div>
                  )}

                  {/* PROMPT ASSIST — a brand tick, a section head, then the shortcut chips */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      {/* The brand tick that opens a section */}
                      <div className="w-1 h-4 bg-[var(--ai-brand-fill)] rounded-full" />
                      <h3 className="ai-section-title text-[var(--ai-ink)]">
                        Prompt Assist
                      </h3>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {getPromptAssistList().map((prompt, idx) => (
                        <Chip key={idx} onClick={() => handleSendMessage(prompt)}>
                          <span className="ai-chip-label">{prompt}</span>
                        </Chip>
                      ))}
                    </div>
                  </div>

                  {/* CHAT HISTORY SECTION — the active conversation's own last few
                      turns (resume where you left off), plus every PAST chat
                      `startNewAiChat` archived (click to reopen it as the active
                      chat; it never gets silently reused for an unrelated question). */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {/* The brand tick that opens a section */}
                        <div className="w-1 h-4 bg-[var(--ai-brand-fill)] rounded-full" />
                        <h3 className="ai-section-title text-[var(--ai-ink)]">
                          History
                        </h3>
                      </div>

                      {conversationTurns.length > 0 && (
                        <Button variant="ghost" onClick={() => setIsFullChatView(true)}>
                          <span>View All</span>
                          <span className="text-sm">→</span>
                        </Button>
                      )}
                    </div>

                    {/* Chat History Container Card */}
                    <div className="bg-[var(--ai-surface)] rounded-2xl p-5 border border-[var(--ai-line)] shadow-sm text-center">
                      {conversationTurns.length > 0 || aiChatHistory.length > 0 ? (
                        <div className="space-y-3 text-left">
                          {conversationTurns.length > 0 && (
                            <div className="space-y-2">
                              {aiChatHistory.length > 0 && (
                                <p className="text-xs font-bold uppercase tracking-wide text-[var(--ai-brand)]">
                                  Continue this chat
                                </p>
                              )}
                              {conversationTurns.slice(-3).map((msg) => (
                                <div
                                  key={msg.id}
                                  {...clickableProps(() => setIsFullChatView(true), 'Open the full chat')}
                                  className="p-2.5 rounded-xl hover:bg-[var(--ai-bg)] cursor-pointer transition flex items-center justify-between border-b border-[var(--ai-line)] last:border-none"
                                >
                                  <div className="flex items-center gap-2 overflow-hidden">
                                    <MessageSquare className="w-3.5 h-3.5 text-[var(--ai-brand)] shrink-0" />
                                    <span className="text-xs text-[var(--ai-ink-2)] truncate font-medium max-w-[260px]">
                                      {plainMath(msg.text)}
                                    </span>
                                  </div>
                                  <span className="text-xs text-[var(--ai-muted)] shrink-0 font-mono">
                                    {msg.timestamp}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {aiChatHistory.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-xs font-bold uppercase tracking-wide text-[var(--ai-muted)]">
                                Previous chats ({aiChatHistory.length}/10)
                              </p>
                              {aiChatHistory.map((thread) => (
                                <div
                                  key={thread.id}
                                  {...clickableProps(() => {
                                    openAiChatThread(thread.id);
                                    setIsFullChatView(true);
                                  }, 'Open this previous chat')}
                                  className="group p-2.5 rounded-xl hover:bg-[var(--ai-bg)] cursor-pointer transition flex items-center justify-between gap-2 border-b border-[var(--ai-line)] last:border-none"
                                >
                                  <div className="flex items-center gap-2 overflow-hidden">
                                    <MessageSquare className="w-3.5 h-3.5 text-[var(--ai-muted)] shrink-0" />
                                    <span className="text-xs text-[var(--ai-ink-2)] truncate font-medium max-w-[220px]">
                                      {plainMath(thread.title)}
                                    </span>
                                  </div>
                                  <Button
                                    variant="ghost"
                                    type="button"
                                    data-glyph-cell=""
                                    title="Delete this chat from history"
                                    aria-label="Delete this chat from history"
                                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--ai-muted)] opacity-100 sm:opacity-0 transition hover:bg-[var(--ai-danger)]/10 hover:text-[var(--ai-danger)] sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus-visible:opacity-100"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      deleteAiChatThread(thread.id);
                                    }}
                                  >
                                    <X className="w-4 h-4" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="py-4 flex flex-col items-center justify-center space-y-2 text-[var(--ai-muted)]">
                          {/* Two speech bubbles icon matching screenshot */}
                          <div className="relative">
                            <MessageSquare className="w-8 h-8 text-[var(--ai-ink-2)]" />
                            <MessageSquare className="w-5 h-5 text-[var(--ai-brand)] absolute -bottom-1 -right-1" />
                          </div>
                          <p className="text-xs font-medium text-[var(--ai-muted)]">
                            No recent chats yet
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* BOTTOM FLOATING INPUT / SEARCH PORTION (MATCHING SCREENSHOT ROUNDED DOCK) */}
            <div className="p-3 sm:p-4 bg-transparent shrink-0 safe-area-pb pb-4 sm:pb-4 space-y-2">
              {/* Phone composer keeps the design's three shortcut pills even
                  mid-conversation; the hub already lists them above. */}
              {mobilePortal && isFullChatView && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                  <Chip onClick={() => handleSendMessage('Explain that again in simpler words, step by step.')}>
                    <span className="ai-chip-label">Explain simpler</span>
                  </Chip>
                  <Chip onClick={() => handleSendMessage(`Give me 3 ${currentExam} PYQs on this exact concept with answers.`)}>
                    <span className="ai-chip-label">Give 3 PYQs</span>
                  </Chip>
                  <Chip onClick={() => handleSendMessage('Turn this into a one-glance formula card I can revise later.')}>
                    <span className="ai-chip-label">Formula card</span>
                  </Chip>
                </div>
              )}

              {/* Role-aware one-tap quick actions */}
              {!isFullChatView && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                  {getQuickActions().map((a) => (
                    <Chip key={a.label} onClick={() => handleSendMessage(a.prompt)}>
                      <span className="ai-chip-label">{a.label}</span>
                    </Chip>
                  ))}
                </div>
              )}

              {/* Attached Image Preview Chip if user chose a photo */}
              {attachedImage && (
                <div className="flex items-center gap-2 p-2 bg-[var(--ai-surface)] rounded-2xl border border-[var(--ai-brand)]/50 shadow-lg animate-fadeIn">
                  <div
                    className="relative w-12 h-12 rounded-xl overflow-hidden bg-[var(--ai-surface-2)] shrink-0 cursor-pointer border border-[var(--ai-brand)]/40"
                    {...clickableProps(
                      () => setSelectedPreviewImage(attachedImage.previewUrl || attachedImage.data),
                      'Preview the attached image',
                    )}
                  >
                    <img
                      src={attachedImage.previewUrl || attachedImage.data}
                      alt="Selected upload"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/20 hover:bg-black/0 transition flex items-center justify-center">
                      <Maximize2 className="w-3.5 h-3.5 text-[#fdf8ec] drop-shadow" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[var(--ai-ink)] truncate">
                      {attachedImage.fileName || 'Question Photo'}
                    </p>
                    <p className="text-xs text-[var(--ai-brand)] font-medium flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[var(--ai-brand)] animate-pulse" />
                      Multimodal Vision analysis ready
                    </p>
                  </div>
                  <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => setAttachedImage(null)} title="Remove image"
                    aria-label="Remove image"
                    className={AI_COMPOSER_ICON}
                  >
                    <X className="w-5 h-5" />
                  </Button>
                </div>
              )}

              <div className="bg-[var(--ai-surface)] rounded-3xl p-1.5 sm:p-2 px-2.5 sm:px-3 shadow-xl border border-[var(--ai-line)] flex items-center gap-1.5 sm:gap-2">
                {/* Photo Upload from Gallery / Files */}
                <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => fileInputRef.current?.click()} title="Upload Question Photo (Gallery/Files)" aria-label="Upload a question photo" className={AI_COMPOSER_ICON}>
                  <ImageIcon className="w-5 h-5 text-[var(--ai-brand)]" />
                </Button>

                {/* Camera Snap directly on mobile / tablet */}
                <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => cameraInputRef.current?.click()} title="Snap Question with Camera" aria-label="Snap a question photo" className={AI_COMPOSER_ICON}>
                  <Camera className="w-5 h-5 text-[var(--ai-ok)]" />
                </Button>

                {/* Text Input Field */}
                <input
                  type="text"
                  placeholder={
                    attachedImage
                      ? 'Ask any question about this photo...'
                      : currentUser?.role === 'parent'
                        ? `Ask about ${childDisplayName}'s progress, scores, or guidance...`
                        : currentUser?.role === 'teacher'
                          ? 'Ask for quiz generation, batch analytics, or DPPs...'
                          : currentUser?.role === 'institution_admin'
                            ? 'Ask about institute performance, batches, or faculty...'
                            : 'Ask anything or send question photo...'
                  }
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      (inputMessage.trim() || attachedImage)
                    ) {
                      handleSendMessage();
                    }
                  }}
                  disabled={isLoading}
                  className="flex-1 bg-transparent text-sm sm:text-[15px] text-[var(--ai-ink)] placeholder-[var(--ai-muted)] focus:outline-none px-1 min-w-0"
                />

                {/* Voice Mic Button */}
                <Button variant="ghost"
                  type="button"
                  data-glyph-cell=""
                  onClick={toggleVoiceInput}
                  title={isListening ? 'Listening... Speak now' : 'Voice Input'}
                  aria-label={isListening ? 'Stop listening' : 'Start voice input'}
                  className={`${AI_VOICE_ICON} ${
                    isListening ? 'bg-[var(--ai-danger)] text-[var(--ai-on-brand)] animate-pulse motion-reduce:animate-none' : ''
                  }`} stateful>
                  {isListening ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </Button>

                {/* Circular Up Arrow Send Button (↑) */}
                <Button variant="ghost" type="button" data-glyph-cell="" onClick={() => handleSendMessage()} disabled={
                    (!inputMessage.trim() && !attachedImage) || isLoading
                  } title="Send" aria-label="Send message" className={AI_SEND_ICON}>
                  <ArrowUp className="w-5 h-5 stroke-[2.5]" />
                </Button>
              </div>

              {/* Fast Response Indicator */}
              <div className="ai-footnote flex items-center justify-center gap-1.5 text-[var(--ai-muted)]">
                <Zap className="h-3 w-3 text-[var(--ai-accent)]" aria-hidden="true" />
                <span>Ultra-Fast AI &middot; Multi-modal Image &amp; Voice Enabled</span>
              </div>

              {/* BYOK Drawer — opens from the quota-error CTA or the persistent
                  bottom button. Class 9+ students and teachers only. */}
              {canUseByok && showByokDrawer && (
                <div className="mt-3 rounded-xl border border-[var(--ai-line)] bg-[var(--ai-surface-2)] p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <KeyRound className="w-4 h-4 text-[var(--ai-accent)]" />
                    <h5 className="text-sm font-bold text-[var(--ai-ink)]">Add Your Own AI Key</h5>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setShowByokInstructions(!showByokInstructions)}>
                    {showByokInstructions ? 'Hide instructions' : 'How to get a free key?'}
                  </Button>
                  {showByokInstructions && (
                    <ol className="mt-2 space-y-1.5 text-xs text-[var(--ai-ink-2)]">
                      <li className="flex gap-2"><span className="font-bold text-[var(--ai-accent)]">1.</span> Open <span className="font-mono text-[var(--ai-accent)]">aistudio.google.com</span> and sign in with Google.</li>
                      <li className="flex gap-2"><span className="font-bold text-[var(--ai-accent)]">2.</span> Click <span className="font-semibold">Create key</span> — a free key appears instantly.</li>
                      <li className="flex gap-2"><span className="font-bold text-[var(--ai-accent)]">3.</span> Copy the key (it may look like <span className="font-mono text-[var(--ai-accent)]">AIza…</span> or <span className="font-mono text-[var(--ai-accent)]">AQ…</span>).</li>
                      <li className="flex gap-2"><span className="font-bold text-[var(--ai-accent)]">4.</span> Paste it below and click <span className="font-semibold">Save Key</span>.</li>
                    </ol>
                  )}
                  <div className="mt-3 space-y-2">
                    <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--ai-muted)]">Your Google AI Studio Access Key</label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        aria-label="Your Personal AI Access Key"
                        type="password"
                        placeholder="Paste your AI Studio key here (AIza… / AQ…)"
                        value={byokKeyDraft}
                        onChange={(e) => setByokKeyDraft(e.target.value)}
                        className="flex-1 min-w-[200px] rounded-xl border border-[var(--ai-line)] bg-[var(--ai-bg)] px-3 py-2 text-xs text-[var(--ai-ink)] font-mono"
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
                            // A key is activated only after Google answers a real
                            // request with it (`/api/ai/key-check`).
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
                              setKeyWarning(null);
                              setKeyBadge(
                                describeAiKeySource(
                                  checkAndConsumeAiQuota(currentUser, 'aiChat', institution ?? null, false),
                                ),
                              );
                              setTimeout(() => setShowByokDrawer(false), 2200);
                            }
                          } finally {
                            setByokSaving(false);
                          }
                        }}
                      >
                        {byokSaving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5 mr-1.5" />}
                        {byokSaving ? 'Testing key…' : byokSaved ? 'Saved ✓' : 'Test & Save Key'}
                      </Button>
                    </div>
                    {byokSaving && (
                      <p className="text-xs text-[var(--ai-muted)]">
                        Google par ek chhoti request chala kar dekh rahe hain ki key sach me kaam karti hai…
                      </p>
                    )}
                    {byokNotice && (
                      <div>
                        <p
                          data-byok-notice={byokNotice.ok ? 'ok' : 'error'}
                          // Amber = "could not test right now" (not the key's
                          // fault); red is reserved for an actual rejection.
                          className={`text-xs ${
                            byokNotice.ok
                              ? 'text-[var(--ai-ok)]'
                              : byokNotice.retryable
                                ? 'text-[var(--ai-accent)]'
                                : 'text-[var(--ai-danger)]'
                          }`}
                        >
                          {byokNotice.text}
                        </p>
                        {byokNotice.detail && (
                          <p data-key-check-detail className="mt-0.5 text-xs text-[var(--ai-muted)]">
                            {byokNotice.detail}
                          </p>
                        )}
                      </div>
                    )}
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
                            setKeyBadge(
                              describeAiKeySource(
                                checkAndConsumeAiQuota(currentUser, 'aiChat', institution ?? null, false),
                              ),
                            );
                          } finally {
                            setByokSaving(false);
                          }
                        }}
                        title="Saved key ko Google par dobara test karein"
                      >
                        <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                        Test saved key
                      </Button>
                    )}
                    <label className="flex items-center gap-2 text-xs text-[var(--ai-muted)]">
                      <input type="checkbox" checked={byokShareCommunity} onChange={(e) => setByokShareCommunity(e.target.checked)} className="rounded" />
                      Share with community (other users can use this key when theirs is unavailable)
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </>,
    document.body
  );
};
