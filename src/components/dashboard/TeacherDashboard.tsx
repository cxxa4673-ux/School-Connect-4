import React, { useState } from 'react';
import { useHydratedQuestions } from '../../lib/useHydratedQuestions';
import { useApp } from '../../context/AppContext';
import { Question, Test, ResourceItem, Batch, EnrolledStudent } from '../../types';
import { validateMarketplaceItem, validateQuestion } from '../../lib/validate';
import { primarySubject } from '../../lib/teacherSubject';
import {
  MAX_EXAM_NAME_LENGTH,
  NEW_EXAM_CHOICE,
  resolveExamChoice,
} from '../../lib/examCatalog';
import { stripMarkup, hasMarkup } from '../../lib/plainText';
import { setLibraryManageIntent } from '../../lib/libraryFocus';

/** The four subjects the question form offers. */
type SubjectChoice = 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology';

/* -------------------------------------------------------------------------- *
 * Field vocabulary (redesign 2026-10-02)
 *
 * This portal is almost entirely forms — 47 inputs, selects and textareas —
 * and it had written NINE different recipes for them: three paddings (`p-2`,
 * `p-2.5`, `px-3 py-2`, `px-2.5 py-1.5`), two fills (`bg-slate-800` vs
 * `bg-slate-950`), two radii, a sub-12px size, and three different focus
 * colours (blue, purple, none at all). Two fields doing the same job on the
 * same screen did not match, which is most of why the page "looked wrong"
 * without any single control being obviously broken.
 *
 * This is the identical problem `Button.tsx` was written to solve for the 44
 * hand-rolled buttons, and it gets the identical answer: one closed recipe,
 * declared once.
 *
 *   FIELD      the default — same `min-h-9 px-3 py-2 text-xs` geometry as
 *              Button's `md`, so a field and a button in one row line up
 *   FIELD_SM   dense inline editors — matches Button's `sm` (`min-h-8`)
 *
 * Colour is kept OUT of the base so a variant can set it without two
 * `text-*` utilities fighting over stylesheet order.
 * -------------------------------------------------------------------------- */
const FIELD_BASE =
  'w-full min-h-9 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 ' +
  'text-xs placeholder:text-slate-500 outline-none transition-colors ' +
  'focus:border-purple-500 disabled:opacity-60';
const FIELD = `${FIELD_BASE} text-slate-200`;
/** Computed, read-back values (auto-reconciled total marks). */
const FIELD_TOTAL = `${FIELD_BASE} text-emerald-400 font-bold`;
/** Server/derived values the teacher may read but not type into. */
const FIELD_READONLY = `${FIELD} read-only:opacity-70 read-only:cursor-not-allowed`;
/** Dense variant for the inline edit rows inside a list item. */
const FIELD_SM =
  'w-full min-h-8 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 ' +
  'text-xs text-slate-200 placeholder:text-slate-500 outline-none transition-colors ' +
  'focus:border-purple-500 disabled:opacity-60';
/** The one label style above a field (12px floor, quiet, consistent gap). */
const FIELD_LABEL = 'block text-xs text-slate-400 mb-1';

/**
 * FIX(m6): the four standard Assertion–Reason choices (NTA / CBSE wording).
 * The A–R format has a FIXED option set, but the form reused the plain
 * "Option 1..4" free-text boxes for it — so a teacher could publish an A–R
 * question whose options were not the standard ones, and the CBT engine would
 * still score it as single-correct.
 */
const ASSERTION_REASON_OPTIONS = [
  'Both A and R are true and R is the correct explanation of A',
  'Both A and R are true but R is NOT the correct explanation of A',
  'A is true but R is false',
  'A is false but R is true',
] as const;
import {
  Plus,
  Star,
  Search,
  X,
  CircleCheck as CheckCircle2,
  CircleAlert as AlertCircle,
  Circle as HelpCircle,
  Award,
  FilePlus,
  Timer,
  ShoppingBag,
  Users,
  Sparkles,
  ArrowRight,
  ChevronRight,
  BookOpen,
  FileText,
  ListChecks,
  Calendar,
  MessageCircle,
  GraduationCap,
} from 'lucide-react';
import { avatarSrc } from '../../lib/avatar';
import { isOwnerTeacher, hasTeachCap } from '../../lib/designations';
import type { TeachCap } from '../../lib/designations';
import { QuestionBankManager } from '../admin/QuestionBankManager';
import { PortalSwitcher } from './PortalSwitcher';
import { BecomeFounderCard } from './BecomeFounderCard';
import { RichText } from '../../utils/mathRenderer';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import {
  PageLoadFade,
  AnimatedCard,
  StaggerList,
  StaggerItem,
} from '../ui/animations';

interface TeacherDashboardProps {
  initialTab?:
    | 'overview'
    | 'batches'
    | 'create-question'
    | 'create-test'
    | 'marketplace'
    | 'doubts'
    | 'my-questions';
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  initialTab = 'overview',
}) => {
  const {
    currentUser,
    addNewQuestion,
    // FIX(T-001/T-002): edit + withdraw an authored question. Without these the
    // question bank was create-only — a published question could never be
    // corrected or removed, only abandoned.
    updateQuestion,
    deleteQuestion,
    createTest,
    // FIX(T-003): edit an authored test in place instead of delete-and-rebuild.
    updateTest,
    questions,
    hydrateQuestions,
    institution,
    myBatches: contextMyBatches,
    myBatchStudents: contextMyBatchStudents,
    setCurrentView,
    setActiveChannelId,
    marketplaceItems,
    addMarketplaceItem,
    removeMarketplaceItem,
    // FIX(T-004): edit a listing instead of remove-and-re-list.
    updateMarketplaceItem,
    channels,
    tests,
    testAttempts,
    deleteTest,
    startCBTTest,
    availableExams,
  } = useApp();

  /**
   * Does this teacher actually belong to the institution in context?
   *
   * `institution` is shared state: for an independent teacher it holds the
   * "Independent Candidate" placeholder, and the dashboard used to print its
   * name and student count as if the teacher were on that school's staff.
   */
  const isLinkedToInstitution =
    Boolean(currentUser.institutionId) && currentUser.institutionId !== 'indep';

  /**
   * The campus this teacher belongs to.
   *
   * The owner reads the name from the institute row they own. A faculty
   * member cannot read that row (RLS), so their profile carries the name —
   * which is exactly what the "Add Faculty" link wrote on it.
   */
  const linkedInstitutionName =
    (isLinkedToInstitution && institution.id === currentUser.institutionId ? institution.name : '') ||
    currentUser.institutionName ||
    '';

  /**
   * A FOUNDER: this account owns the institute (role stays
   * 'institution_admin' — that is what the data layer trusts for owning the
   * institution row) AND teaches there. Their teaching desk shows the campus
   * batches, and the portal switcher lets them hop back to the campus
   * console. A plain faculty member sees neither.
   */
  const isFounder = isOwnerTeacher(currentUser);

  /** Tests this teacher authored — the ones they are allowed to withdraw. */
  const myTests = tests.filter(
    (t) =>
      t.authorId === currentUser.id ||
      (t.authorName && t.authorName === currentUser.name),
  );
  const [pendingDeleteTestId, setPendingDeleteTestId] = useState<string | null>(
    null,
  );
  const [testDeleteMsg, setTestDeleteMsg] = useState<string | null>(null);
  const confirmDeleteTest = (testId: string) => {
    const before = tests.length;
    deleteTest(testId);
    setPendingDeleteTestId(null);
    // `tests` is the pre-render snapshot, so compare against the state setter's
    // next value rather than reading it back synchronously.
    setTestDeleteMsg(
      before > 0
        ? 'Test withdrawn from the series. Recorded attempts are kept.'
        : 'Test withdrawn.',
    );
    setTimeout(() => setTestDeleteMsg(null), 4000);
  };

  /* FIX(T-001/T-002/T-005/T-006) — "My Question Bank" management state.
     Mirrors the pendingDeleteTestId/confirmDeleteTest pair above so the two
     management screens behave identically (inline confirm, transient message). */
  const [pendingDeleteQuestionId, setPendingDeleteQuestionId] = useState<
    string | null
  >(null);
  const [questionMsg, setQuestionMsg] = useState<string | null>(null);
  const [questionMsgKind, setQuestionMsgKind] = useState<'ok' | 'err'>('ok');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null,
  );
  const [editQ, setEditQ] = useState({
    questionText: '',
    chapter: '',
    explanation: '',
    difficulty: 'Medium' as Question['difficulty'],
    options: ['', '', '', ''],
    correctOptionIndex: 0,
  });

  const flashQuestionMsg = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setQuestionMsg(text);
    setQuestionMsgKind(kind);
    setTimeout(() => setQuestionMsg(null), 4000);
  };

  const startEditQuestion = (q: Question) => {
    setPendingDeleteQuestionId(null);
    setEditingQuestionId(q.id);
    setEditQ({
      questionText: q.questionText || '',
      chapter: q.chapter || '',
      explanation: q.explanation || '',
      difficulty: q.difficulty || 'Medium',
      options: [0, 1, 2, 3].map((i) => q.options?.[i] ?? ''),
      correctOptionIndex:
        typeof q.correctOptionIndex === 'number' ? q.correctOptionIndex : 0,
    });
  };

  const saveQuestionEdit = () => {
    if (!editingQuestionId) return;
    const text = editQ.questionText.trim();
    // Same floor the create form applies — an empty or stub question text would
    // silently replace a good published question with junk.
    if (text.length < 10) {
      flashQuestionMsg('Question text must be at least 10 characters.', 'err');
      return;
    }
    const options = editQ.options.map((o) => o.trim());
    if (options.some((o) => !o)) {
      flashQuestionMsg('Every option needs text before you can save.', 'err');
      return;
    }
    const ok = updateQuestion(editingQuestionId, {
      questionText: text,
      chapter: editQ.chapter.trim(),
      explanation: editQ.explanation.trim(),
      difficulty: editQ.difficulty,
      options,
      correctOptionIndex: editQ.correctOptionIndex,
    });
    if (!ok) {
      flashQuestionMsg(
        'That question could not be updated — it is not yours to edit.',
        'err',
      );
      return;
    }
    setEditingQuestionId(null);
    flashQuestionMsg(
      'Question updated. Every test built from it picks up the change.',
    );
  };

  const confirmDeleteQuestion = (questionId: string) => {
    const ok = deleteQuestion(questionId);
    setPendingDeleteQuestionId(null);
    if (editingQuestionId === questionId) setEditingQuestionId(null);
    if (!ok) {
      flashQuestionMsg(
        'That question could not be deleted — it is not yours to withdraw.',
        'err',
      );
      return;
    }
    flashQuestionMsg(
      'Question withdrawn from the bank. Tests already composed from it keep their copy.',
    );
  };

  /* FIX(T-003) — edit an authored test in place. The only option before was
     Delete, so fixing a title or a duration meant rebuilding the test and
     orphaning the attempts already recorded against it. */
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [editT, setEditT] = useState({
    title: '',
    durationMinutes: 30,
    totalMarks: 100,
    difficulty: 'Moderate' as Test['difficulty'],
  });

  const startEditTest = (t: Test) => {
    setPendingDeleteTestId(null);
    setEditingTestId(t.id);
    setEditT({
      title: t.title || '',
      durationMinutes: Number(t.durationMinutes) || 30,
      totalMarks: Number(t.totalMarks) || 100,
      difficulty: t.difficulty || 'Moderate',
    });
  };

  const saveTestEdit = () => {
    if (!editingTestId) return;
    const title = editT.title.trim();
    if (title.length < 3) {
      setTestDeleteMsg('Test title must be at least 3 characters.');
      setTimeout(() => setTestDeleteMsg(null), 4000);
      return;
    }
    if (!(editT.durationMinutes > 0) || !(editT.totalMarks >= 0)) {
      setTestDeleteMsg(
        'Duration must be above 0 and marks cannot be negative.',
      );
      setTimeout(() => setTestDeleteMsg(null), 4000);
      return;
    }
    const ok = updateTest(editingTestId, {
      title,
      durationMinutes: editT.durationMinutes,
      totalMarks: editT.totalMarks,
      difficulty: editT.difficulty,
    });
    setEditingTestId(null);
    setTestDeleteMsg(
      ok
        ? 'Test updated. Recorded attempts were kept.'
        : 'That test could not be updated — it is not yours to edit.',
    );
    setTimeout(() => setTestDeleteMsg(null), 4000);
  };

  /* FIX(T-004) — edit an authored marketplace listing. Correcting a wrong price
     or title previously meant Remove + re-list, which threw away the downloads
     and rating the listing had earned. */
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemMsg, setItemMsg] = useState<string | null>(null);
  /* FIX(T-010): the student-facing marketplace (Study page) has a search box;
     the teacher's own Content Marketplace tab did not, so the one screen where
     a teacher manages their listings could only be scrolled. */
  const [listingSearch, setListingSearch] = useState('');
  const visibleListings = marketplaceItems.filter((i) => {
    const q = listingSearch.trim().toLowerCase();
    if (!q) return true;
    return [i.title, i.tag, i.contentType, i.authorName, i.price]
      .filter(Boolean)
      .some((field) => String(field).toLowerCase().includes(q));
  });
  const [editItem, setEditItem] = useState({
    title: '',
    price: '',
    tag: '',
    contentType: 'Notes' as ResourceItem['contentType'],
  });

  const startEditItem = (item: ResourceItem) => {
    setEditingItemId(item.id);
    setEditItem({
      title: item.title || '',
      price: item.price || '',
      tag: item.tag || '',
      contentType: item.contentType || 'Notes',
    });
  };

  const flashItemMsg = (text: string) => {
    setItemMsg(text);
    setTimeout(() => setItemMsg(null), 4000);
  };

  const saveItemEdit = () => {
    if (!editingItemId) return;
    const title = editItem.title.trim();
    if (title.length < 3) {
      flashItemMsg('Listing title must be at least 3 characters.');
      return;
    }
    // An empty price means Free (parsePrice treats '' as free) — that is the
    // existing convention, so it is allowed here rather than rejected.
    const ok = updateMarketplaceItem(editingItemId, {
      title,
      price: editItem.price.trim(),
      tag: editItem.tag.trim(),
      contentType: editItem.contentType,
    });
    setEditingItemId(null);
    flashItemMsg(
      ok
        ? 'Listing updated. Downloads and rating were kept.'
        : 'That listing could not be updated — it is not yours to edit.',
    );
  };

  // Real doubts queue: unresolved doubt channels this teacher participates
  // in (a student asked, nobody resolved it yet). Empty for a fresh teacher
  // instead of a hardcoded showcase doubt.
  const openDoubts = (channels || []).filter(
    (ch) =>
      ch.isDoubtChannel &&
      !ch.isResolved &&
      (ch.teacherId === currentUser.id ||
        (ch.participantIds || []).includes(currentUser.id)),
  );

  /**
   * Questions this teacher authored.
   *
   * FIX(T-005/T-006): this used to be computed as a bare `.length` for the stat
   * card, so the dashboard knew HOW MANY questions existed but there was no
   * screen listing them — hence nowhere to edit or withdraw one. The list is now
   * kept and rendered in the "My Question Bank" tab.
   */
  const myQuestionList = questions.filter(
    (q) => q.authorId === currentUser.id || q.teacherId === currentUser.id,
  );
  const myQuestions = myQuestionList.length;

  // Overview ke metric cards — sab asli state se, koi hardcoded number nahi.
  /** Meri marketplace listings (resource items jinke author main hoon). */
  const myListings = marketplaceItems.filter((i) => i.authorId === currentUser.id);
  /** Mere published tests par ab tak hue total attempts. */
  const myTestIds = new Set(myTests.map((t) => t.id));
  const myTotalAttempts = (testAttempts || []).filter((a) => myTestIds.has(a.testId)).length;
  /**
   * Batches jinka teacher main hoon.
   *
   * The context computes it; the defaults keep a consumer that renders the
   * desk without the full provider (a test harness, a preview) honest —
   * empty, never a crash.
   *
   * These come from the app context, which reads them from the institute row
   * for the OWNER and from the server for a FACULTY member (who cannot read
   * that row). The ownership check accepts the account uid OR the
   * School-Connect ID — the roster stores the latter, and comparing it with
   * the uid is why this list used to be empty for everybody.
   */

  // FIX(m8): the faculty banner hardcoded a "New ★" badge and "0 Verified
  // Student Reviews" — a teacher with 500 reviews still showed New / 0.
  const myRatings = marketplaceItems
    .filter((i) => i.authorId === currentUser.id)
    .map((i) => Number(i.rating) || 0)
    .filter((r) => r > 0);
  const myReviewCount = myRatings.length;
  const myAvgRating = myReviewCount
    ? Math.round((myRatings.reduce((a, b) => a + b, 0) / myReviewCount) * 10) /
      10
    : 0;

  /* ------------------------------------------------------------------ *
   * Dashboard (overview tab) — derived, honest numbers.
   *
   * Redesign (2026-10-02): the faculty portal opened on a tab called
   * "Faculty Overview" that was really just four counters, so a teacher
   * signing in had no sense of what needed doing TODAY. These derived values
   * feed the new dashboard: a single priority strip at the top, metric cards
   * that carry a proportion (not only a count), and a question-bank mix.
   * Every one of them is computed from state the teacher actually owns — a
   * fresh account reads 0 / "—", never a seeded showcase number.
   * ------------------------------------------------------------------ */

  /** My next scheduled classroom test — today's first, else the next upcoming. */
  const nextScheduledTest = (() => {
    const now = Date.now();
    const byDate = (a: { scheduledAt?: string }, b: { scheduledAt?: string }) =>
      (a.scheduledAt || '').localeCompare(b.scheduledAt || '');
    const dated = myTests.filter((t) => t.scheduledAt);
    const today = dated
      .filter(
        (t) =>
          new Date(t.scheduledAt as string).toDateString() ===
          new Date().toDateString(),
      )
      .sort(byDate)[0];
    const upcoming = dated
      .filter((t) => Date.parse(t.scheduledAt as string) > now)
      .sort(byDate)[0];
    return { pick: today || upcoming, isToday: Boolean(today) };
  })();

  /** Question bank mix by difficulty — a bank that is 100% "Easy" is a weak bank. */
  const questionMix = (['Easy', 'Medium', 'Hard'] as const).map((level) => ({
    level,
    count: myQuestionList.filter((q) => (q.difficulty || 'Medium') === level).length,
  }));

  /**
   * May this account use this part of the teaching desk?
   *
   * A faculty member (role = teacher) may use all of it. An institute
   * account that also teaches may use what its designation grants.
   */
  const canTeach = (cap: TeachCap): boolean =>
    currentUser.role === 'teacher' ? true : hasTeachCap(currentUser, cap);

  /** The batches this account teaches. */
  const myBatches: Batch[] = contextMyBatches || [];
  /** The students sitting in those batches. */
  const myBatchStudents: EnrolledStudent[] = contextMyBatchStudents || [];

  /** Learners on MY batches (shared-institution placeholder never counted). */
  const myBatchStudentCount = myBatchStudents.length
    ? myBatchStudents.length
    : myBatches.reduce((sum, b) => sum + (Number(b.studentCount) || 0), 0);

  /** Average attempts per published test — "is anybody actually sitting these?" */
  const attemptsPerTest = myTests.length
    ? Math.round((myTotalAttempts / myTests.length) * 10) / 10
    : 0;

  /** How many of my tests have been sat at least once (the reach, not the count). */
  const testsWithAttempts = myTests.filter((t) =>
    (testAttempts || []).some((a) => a.testId === t.id),
  ).length;
  const testReachPercent = myTests.length
    ? Math.round((testsWithAttempts / myTests.length) * 100)
    : 0;

  /** Every doubt thread I am on, so "open" can be shown as a share of the total. */
  const myDoubtChannels = (channels || []).filter(
    (ch) =>
      ch.isDoubtChannel &&
      (ch.teacherId === currentUser.id ||
        (ch.participantIds || []).includes(currentUser.id)),
  );
  const clearedDoubtPercent = myDoubtChannels.length
    ? Math.round(
        ((myDoubtChannels.length - openDoubts.length) / myDoubtChannels.length) * 100,
      )
    : 0;

  const [activeTab, setActiveTab] = useState<
    | 'overview'
    | 'batches'
    | 'create-question'
    | 'create-test'
    | 'marketplace'
    | 'doubts'
    | 'my-questions'
  >(initialTab);

  React.useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // New Question Form state
  // FIX(M4): the subject defaulted to 'Physics' and the chapter/micro-topic were
  // pre-filled with PHYSICS values ('Ray Optics & Optical Instruments' / 'Lens
  // Maker Formula & Combination') for EVERY teacher — a Chemistry teacher who
  // did not notice filed all their questions under a Physics chapter, and
  // changing the Subject dropdown left those values behind because subject and
  // chapter were never linked. Default to the teacher's own subject and start
  // the chapter/topic empty.
  // The `fallback` here is the one place a default subject is acceptable: this
  // seeds a <select> the teacher is looking at and can change, so nothing is
  // silently mislabelled. teacherSubject.ts warns against inventing a subject
  // for READ-ONLY surfaces (the syllabus portal, the sidebar badge) — those pass
  // no fallback and show an honest "not set" instead. See FIX(M1).
  const ownSubject = primarySubject(currentUser, {
    fallback: 'Physics',
  }) as SubjectChoice;
  const [newSubject, setNewSubject] = useState<SubjectChoice>(ownSubject);
  const [newChapter, setNewChapter] = useState('');
  const [newTopic, setNewTopic] = useState('');
  // FIX(m1): was `useState(2025)` with `onChange={setNewYear(Number(e.target.value))}`
  // and no min/max — clearing it stored year 0, and 99999 was accepted.
  const [newYear, setNewYear] = useState('2025');
  // Any known exam plus a free-text "new exam" — see examCatalog.ts. Publishing
  // the first question of a new exam makes it appear for students automatically.
  const [newExam, setNewExam] = useState<string>('JEE Main');
  const [customExam, setCustomExam] = useState('');
  const [newQuestionText, setNewQuestionText] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [opt4, setOpt4] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  /** Multi-correct (WBJEE Category III): every option ticked as correct. */
  const [correctIdxs, setCorrectIdxs] = useState<number[]>([]);
  const [explanation, setExplanation] = useState('');
  const [formulaUsed, setFormulaUsed] = useState('');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>(
    'Medium',
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  // FIX(M9): `savedMsg` was a single state used for BOTH success and error text
  // and rendered only inside the create-question tab — always green, with a
  // CheckCircle2 tick. So an error looked like a success, and marketplace
  // errors (which also called setSavedMsg) were invisible on their own tab.
  const [savedMsgKind, setSavedMsgKind] = useState<'success' | 'error'>(
    'success',
  );
  const [resMsg, setResMsg] = useState<string | null>(null);
  const [resMsgKind, setResMsgKind] = useState<'success' | 'error'>('success');
  // Item 12: question type + numerical answer fields (JEE Advanced/NEET format).
  const [newQuestionType, setNewQuestionType] = useState<
    'single_correct' | 'multi_correct' | 'numerical' | 'assertion_reason'
  >('single_correct');
  const [numericalAnswer, setNumericalAnswer] = useState('');
  const [numericalTolerance, setNumericalTolerance] = useState('0');

  /** Show a question-form message in the right colour, then clear it. */
  const sayQuestion = (
    kind: 'success' | 'error',
    message: string,
    ms = kind === 'error' ? 6000 : 3000,
  ) => {
    setSavedMsgKind(kind);
    setSavedMsg(message);
    setTimeout(() => setSavedMsg(null), ms);
  };

  const handleCreateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    // FIX(M8): all three of these used to `return` silently. A teacher who left
    // the question or an option blank pressed Publish and got NOTHING — no
    // error, no hint, the form just sat there. Say what is missing.
    if (!newQuestionText.trim()) {
      sayQuestion('error', '⚠️ Question Text is required.');
      return;
    }

    const isNumerical = newQuestionType === 'numerical';
    // Guarded parse: Number('') is 0 but Number('abc') is NaN, and a NaN
    // tolerance makes every submission wrong no matter what the student typed.
    const parsedTolerance = Number(numericalTolerance.replace(',', '.'));
    const safeTolerance = Number.isFinite(parsedTolerance)
      ? Math.max(0, parsedTolerance)
      : 0;
    // MCQ/assertion need all 4 options; numerical needs a numeric answer.
    if (!isNumerical && (!opt1 || !opt2 || !opt3 || !opt4)) {
      const missing = [opt1, opt2, opt3, opt4]
        .map((v, i) => (v.trim() ? null : `Option ${i + 1}`))
        .filter(Boolean)
        .join(', ');
      sayQuestion(
        'error',
        `⚠️ ${missing} ${missing.includes(',') ? 'are' : 'is'} required for a ${newQuestionType === 'assertion_reason' ? 'Assertion–Reason' : 'multiple-choice'} question.`,
      );
      return;
    }
    if (isNumerical && numericalAnswer.trim() === '') {
      sayQuestion('error', '⚠️ The numerical answer is required.');
      return;
    }

    // FIX(m1): the year box had no range and `Number('')` stored 0, so a cleared
    // box silently published a year-0 question into every year filter.
    const yearNum = Number(newYear);
    const maxYear = new Date().getFullYear() + 2;
    if (
      !newYear.trim() ||
      !Number.isInteger(yearNum) ||
      yearNum < 1990 ||
      yearNum > maxYear
    ) {
      sayQuestion(
        'error',
        `⚠️ Enter a valid year between 1990 and ${maxYear}.`,
      );
      return;
    }

    const examChoice = resolveExamChoice(newExam, customExam, availableExams);
    if (!examChoice.exam) {
      sayQuestion('error', `⚠️ ${examChoice.error}`);
      return;
    }

    const isMulti = newQuestionType === 'multi_correct';
    const check = validateQuestion({
      questionText: newQuestionText,
      subject: newSubject,
      chapter: newChapter,
      questionType: newQuestionType,
      options: isNumerical ? [] : [opt1, opt2, opt3, opt4],
      correctOptionIndex: isNumerical ? 0 : isMulti ? (correctIdxs[0] ?? -1) : correctIdx,
      correctOptionIndices: isMulti ? correctIdxs : undefined,
      numericalAnswer: isNumerical ? Number(numericalAnswer) : undefined,
      numericalTolerance: isNumerical ? safeTolerance : undefined,
    });
    if (!check.valid) {
      sayQuestion('error', `⚠️ ${check.message}`);
      return;
    }

    const q: Question = {
      id: `q_user_${Date.now()}`,
      subject: newSubject,
      chapter: newChapter,
      topic: newTopic,
      examType: examChoice.exam,
      year: yearNum,
      // FIX(m4): the set name was hardcoded "… Faculty Curated Set" whatever the
      // exam, so a CBSE or NEET paper was filed as a curated set too.
      shiftOrSet: `${yearNum} ${examChoice.exam} — Faculty Curated`,
      questionText: newQuestionText,
      questionType: newQuestionType,
      options: isNumerical ? [] : [opt1, opt2, opt3, opt4],
      // `correctOptionIndex` stays the first key so every pre-multi reader and
      // the NOT NULL column keep working; the array is the real Category III key.
      correctOptionIndex: isNumerical ? 0 : isMulti ? (correctIdxs[0] ?? 0) : correctIdx,
      correctOptionIndices: isMulti ? correctIdxs : undefined,
      numericalAnswer: isNumerical ? Number(numericalAnswer) : undefined,
      numericalTolerance: isNumerical ? safeTolerance : undefined,
      explanation,
      formulaUsed,
      difficulty,
      // FIX(M2): the stored question had NO author field at all, while
      // handleCreateTest() and handleAddResource() both set authorId. That
      // orphaned every teacher question: the Faculty Overview "Total Questions
      // Curated" counter filters on authorId/teacherId so it stayed at 0
      // forever, and the teacher could never list, edit or withdraw their own
      // question (no attribution for RLS or moderation either).
      authorId: currentUser.id,
      teacherId: currentUser.id,
      authorName: currentUser.name,
      // FIX(m3): 'NTA CBT Standard' was stamped on EVERY question — including
      // CBSE Class 12 and NEET papers — and 'Teacher Verified' was self-awarded
      // by the act of publishing, with no verification step anywhere.
      tags: ['Faculty Curated', newSubject, examChoice.exam],
    };

    addNewQuestion(q);
    sayQuestion(
      'success',
      '✅ Question successfully published to School-Connect Practice Bank!',
    );
    setNewQuestionText('');
    setOpt1('');
    setOpt2('');
    setOpt3('');
    setOpt4('');
    setExplanation('');
    setNumericalAnswer('');
    setNumericalTolerance('0');
    setNewQuestionType('single_correct');
    // FIX(m2): chapter/topic/formula/difficulty were left behind after publish,
    // so the next question silently inherited the previous one's chapter and
    // micro-topic. Subject and exam are kept on purpose — a teacher curating a
    // set usually stays in the same subject.
    setNewChapter('');
    setNewTopic('');
    setFormulaUsed('');
    setDifficulty('Medium');
    setCorrectIdx(0);
    setCorrectIdxs([]);
  };

  // ===== CREATE TEST FORM STATE =====
  const [testTitle, setTestTitle] = useState('');
  const [seriesTitle, setSeriesTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  // FIX(M6): these were `number` states fed by `Number(e.target.value) || 60`.
  // Number("") is 0 and `0 || 60` is 60, so the box snapped back the instant you
  // cleared it — select-all-and-retype was impossible. Keep the raw string while
  // typing and parse on submit.
  const [testDuration, setTestDuration] = useState('60');
  const [testMarks, setTestMarks] = useState('100');
  const [marksPerQuestion, setMarksPerQuestion] = useState('4');
  // FIX(m7): negative marking was hardcoded to 0 and the printed instruction was
  // the same sentence for every exam, although JEE Main/Advanced have negatives.
  const [negativeMarks, setNegativeMarks] = useState('0');
  const [testExam, setTestExam] = useState<string>('JEE Main');
  const [customTestExam, setCustomTestExam] = useState('');
  const [testType, setTestType] = useState<Test['testType']>('Chapter Test');
  const [testSubject, setTestSubject] = useState<
    'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'Science' | 'All'
  >('Physics');
  const [testClass, setTestClass] = useState<string>('Class 12');
  const [testVisibility, setTestVisibility] = useState<'school' | 'public'>(
    currentUser.institutionId ? 'school' : 'public',
  );
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  // Create-test picker: the bank can hold 15k+ rows, so never render them all.
  // Search narrows; the first PICKER_LIMIT matches are listed and their text
  // fetched on demand (cloud mode keeps a tags-only bank in context).
  const PICKER_LIMIT = 60;
  const [pickerSearch, setPickerSearch] = useState('');
  const pickerRows = React.useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const selected = new Set(selectedQuestionIds);
    const matches = q
      ? questions.filter((row) =>
          `${row.subject} ${row.chapter} ${row.topic || ''} ${row.year || ''} ${row.questionText || ''}`
            .toLowerCase()
            .includes(q),
        )
      : questions;
    // Selected rows always stay visible so a pick can be reviewed and undone.
    const pinned = matches.filter((row) => selected.has(row.id));
    const rest = matches.filter((row) => !selected.has(row.id)).slice(0, Math.max(0, PICKER_LIMIT - pinned.length));
    const rows = [...pinned, ...rest];
    return { rows, total: matches.length, hidden: Math.max(0, matches.length - rows.length) };
  }, [questions, pickerSearch, selectedQuestionIds]);
  useHydratedQuestions(pickerRows.rows);
  const [createTestMsg, setCreateTestMsg] = useState<string | null>(null);
  const [createTestMsgKind, setCreateTestMsgKind] = useState<
    'success' | 'error'
  >('success');

  // ===== ADD RESOURCE FORM STATE =====
  const [resTitle, setResTitle] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resTag, setResTag] = useState('JEE Main');
  // FIX(C4): this defaulted to the literal 'Free'. validateMarketplaceItem()
  // rejects a digit-less price ON PURPOSE (see bugSweep.test.ts: 'free!!', 'N/A'
  // and 'Free' must all be invalid, while an EMPTY price means free). So the
  // form shipped pre-filled with a value its own validator refuses — Publish did
  // nothing at all. Default to empty, which the validator documents as free.
  const [resPrice, setResPrice] = useState('');
  const [resType, setResType] = useState<
    'Notes' | 'Guide' | 'Course' | 'Test Series' | 'Formula Sheet' | 'Practice Set' | 'Concept Map'
  >('Notes');
  const [resClass, setResClass] = useState<string>('Class 12');
  const [resSubject, setResSubject] = useState<string>(ownSubject);
  const [resChapter, setResChapter] = useState<string>('');
  const [resAudience, setResAudience] = useState<'school' | 'global'>(
    currentUser.institutionId ? 'school' : 'global',
  );
  const [showAddResource, setShowAddResource] = useState(false);
  // F11: submitting-guard — bina iske tez double-click par do paper bante the.
  const [isPublishing, setIsPublishing] = useState(false);

  const toggleQuestionSelection = (qid: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qid) ? prev.filter((id) => id !== qid) : [...prev, qid],
    );
  };

  const sayTest = (
    kind: 'success' | 'error',
    message: string,
    ms = kind === 'error' ? 6000 : 4000,
  ) => {
    setCreateTestMsgKind(kind);
    setCreateTestMsg(message);
    setTimeout(() => setCreateTestMsg(null), ms);
  };

  const handleCreateTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPublishing) return;
    if (scheduledAt && !Number.isFinite(Date.parse(scheduledAt))) {
      sayTest('error', 'Choose a valid recommended practice date.');
      return;
    }
    const examChoice = resolveExamChoice(
      testExam,
      customTestExam,
      availableExams,
    );
    if (!examChoice.exam) {
      sayTest('error', `⚠️ ${examChoice.error}`);
      return;
    }
    const chosen = questions.filter((q) => selectedQuestionIds.includes(q.id));
    if (!testTitle.trim() || chosen.length === 0) {
      sayTest('error', '⚠️ Enter a title and select at least 1 question.');
      return;
    }
    // Cloud mode's compact bank carries tags only; a paper must embed the real
    // question text. Selection already triggers the fetch, so this is rare.
    if (chosen.some((q) => !q.questionText)) {
      if (typeof hydrateQuestions === 'function') void hydrateQuestions(chosen).catch(() => {});
      sayTest('error', '⏳ Question text is still loading — press Publish again in a moment.');
      return;
    }
    // MERGE: kept ours. Our block is a strict superset of main's - it ends with the
    // same setIsPublishing(true) double-submit guard main added, deliberately placed
    // AFTER the M5/M6/M7 validation returns (setting it first would leave the flag
    // true forever on an invalid form and permanently disable Publish). The test
    // object below reads durationNum / mpqNum / negNum / totalMarks, which only this
    // block defines, so main's one-line side would not even compile here.
    // FIX(M6/M7): the boxes declared min=5 but nothing enforced it, and the
    // `Number(value) || 60` pattern meant the fields could not even be cleared.
    // Parse the raw strings here and validate for real.
    const durationNum = Number(testDuration);
    if (
      !testDuration.trim() ||
      !Number.isFinite(durationNum) ||
      durationNum < 5
    ) {
      sayTest('error', '⚠️ Duration must be at least 5 minutes.');
      return;
    }
    const mpqNum = Number(marksPerQuestion);
    if (!marksPerQuestion.trim() || !Number.isFinite(mpqNum) || mpqNum <= 0) {
      sayTest('error', '⚠️ Marks per question must be a positive number.');
      return;
    }
    const negNum = Number(negativeMarks || '0');
    if (!Number.isFinite(negNum) || negNum < 0) {
      sayTest('error', '⚠️ Negative marks must be 0 or more.');
      return;
    }

    // FIX(M5): Total Marks was free text and never reconciled with the paper —
    // a test with 1 question × 4 marks was published declaring "500". Derive the
    // real total; if the typed value disagrees, use the derived one and say so.
    const derivedTotal = Math.round(chosen.length * mpqNum * 100) / 100;
    const typedTotal = Number(testMarks);
    const totalMarks =
      Number.isFinite(typedTotal) && typedTotal === derivedTotal
        ? derivedTotal
        : derivedTotal;
    const marksNote =
      Number.isFinite(typedTotal) && typedTotal !== derivedTotal
        ? ` (Total Marks corrected from ${typedTotal} to ${derivedTotal} = ${chosen.length} questions × ${mpqNum})`
        : '';

    // main's double-submit guard, deliberately placed AFTER the validation
    // returns above. Setting the flag first and then returning early on an
    // invalid form would leave `isPublishing` true forever — the Publish button
    // would stay disabled and the only recovery would be a reload.
    setIsPublishing(true);

    const schoolScopedTest =
      Boolean(currentUser.institutionId) && testVisibility === 'school';
    const test: Test = {
      // F11: random suffix — same-ms double submit par bhi id kabhi collide na ho.
      id: `test_fac_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      title: testTitle.trim(),
      seriesTitle: seriesTitle.trim() || undefined,
      scheduledAt: scheduledAt
        ? new Date(scheduledAt).toISOString()
        : undefined,
      durationMinutes: durationNum,
      totalMarks,
      targetExam: examChoice.exam,
      testType,
      subject: testSubject,
      standardClass: testClass || undefined,
      classLevel: testClass || undefined,
      institutionId: schoolScopedTest ? currentUser.institutionId : undefined,
      questions: chosen,
      // FIX(m7): the instruction list was the same three sentences for every
      // exam, always claiming there is no negative marking.
      instructions: [
        'Read each question carefully.',
        `Each correct answer carries ${mpqNum} mark${mpqNum === 1 ? '' : 's'}.`,
        negNum > 0
          ? `Each wrong answer deducts ${negNum} mark${negNum === 1 ? '' : 's'}.`
          : 'There is no negative marking in this paper.',
        `Total: ${chosen.length} questions · ${totalMarks} marks · ${durationNum} minutes.`,
      ],
      authorName: currentUser.name,
      authorId: currentUser.id,
      difficulty: 'Moderate',
      marksPerQuestion: mpqNum,
      negativeMarks: negNum,
      attemptsCount: 0,
      avgScore: 0,
    };
    createTest(test);
    sayTest(
      'success',
      `✅ "${test.title}" (${chosen.length} Qs · ${totalMarks} marks) published! Find it in Test Series.${marksNote}`,
    );
    setTestTitle('');
    setSelectedQuestionIds([]);
    // keep duration/marks/negatives as sensible defaults for the next paper
    setTestMarks(String(derivedTotal));
    setShowAddResource(false);
    // main's cleanup. `setCreateTestMsg(null)` is redundant now that sayTest
    // clears the banner on its own timer, but `setIsPublishing(false)` is
    // essential: it is the only thing that re-enables the Publish button, so
    // dropping it would leave the form permanently stuck on "Publishing…".
    setTimeout(() => {
      setCreateTestMsg(null);
      setIsPublishing(false);
    }, 4000);
  };

  const sayResource = (
    kind: 'success' | 'error',
    message: string,
    ms = kind === 'error' ? 6000 : 4000,
  ) => {
    setResMsgKind(kind);
    setResMsg(message);
    setTimeout(() => setResMsg(null), ms);
  };

  const handleAddResource = (e: React.FormEvent) => {
    e.preventDefault();
    // FIX(C4): was a silent `return` — the teacher typed nothing and Publish
    // simply did not react.
    if (!resTitle.trim()) {
      sayResource('error', '⚠️ Resource Title is required.');
      return;
    }
    // FIX(T-014): a title is human prose, but the box accepted raw markup and
    // stored it verbatim, so students saw literal `<img …>` text in a listing.
    // React escapes it (the audit confirmed it never reaches innerHTML), so this
    // is hygiene, not XSS — strip the tag syntax and keep the author's words.
    const cleanTitle = stripMarkup(resTitle);
    if (!cleanTitle) {
      sayResource('error', '⚠️ Resource Title is required.');
      return;
    }
    if (hasMarkup(resTitle)) {
      sayResource(
        'success',
        `ℹ️ Markup was removed from the title — published as “${cleanTitle}”.`,
      );
    }
    // FIX(C4): pass the raw price. An EMPTY price means free (validate.ts falls
    // back to '0' and bugSweep.test.ts documents that as intended); the literal
    // string 'Free' is rejected on purpose because parsePrice cannot tell it
    // from 'free!!' or 'N/A'. The old code passed `resPrice.trim() || 'Free'`,
    // which guaranteed the default value could never validate.
    const check = validateMarketplaceItem({
      title: cleanTitle,
      tag: resTag,
      price: resPrice.trim(),
      authorName: currentUser.name,
      url: resUrl.trim(),
    });
    if (!check.valid) {
      // FIX(C4/M9): this error used to go into `savedMsg`, which renders ONLY
      // inside the create-question tab — so on the marketplace tab the teacher
      // saw nothing at all and Publish looked completely dead.
      sayResource('error', `⚠️ ${check.message}`);
      return;
    }
    const item: ResourceItem = {
      id: `res_${Date.now()}`,
      title: cleanTitle,
      tag: resTag.trim() || 'General',
      price: resPrice.trim() || 'Free',
      downloads: 0,
      // FIX(m5): a brand-new listing was created with rating 5 — five stars
      // before anybody had rated it — while the faculty banner simultaneously
      // claims "0 Verified Student Reviews".
      rating: 0,
      authorName: currentUser.name,
      authorId: currentUser.id,
      createdAt: new Date().toISOString(),
      contentType: resType,
      url: resUrl.trim() || undefined,
      classLevel: resClass || 'Class 12',
      subject: (resSubject || undefined) as never,
      chapter: resChapter.trim() || undefined,
      audience:
        currentUser.institutionId && resAudience === 'school'
          ? 'school'
          : 'global',
      schoolId:
        currentUser.institutionId && resAudience === 'school'
          ? currentUser.institutionId
          : undefined,
      institutionId:
        currentUser.institutionId && resAudience === 'school'
          ? currentUser.institutionId
          : undefined,
    };
    addMarketplaceItem(item);
    sayResource(
      'success',
      `✅ "${item.title}" published — ${
        currentUser.institutionId && resAudience === 'school'
          ? 'aapke school ke students ko'
          : 'sabhi students ko'
      } Library & Marketplace me dikhega.`,
    );
    setResTitle('');
    setResUrl('');
    setResChapter('');
    setShowAddResource(false);
  };

  return (
    <PageLoadFade>
      {/* `min-w-0` + `max-w-full`: the content column (App.tsx `<main>`) is an
          overflow-y-auto flex child, so ANY descendant wider than it turns the
          whole page into a left-right scroller. Pinning the portal root to the
          column width means an over-wide child clips/wraps instead of dragging
          a horizontal scrollbar under every screen. */}
      <div className="space-y-4 max-w-7xl w-full min-w-0 mx-auto pb-8">
        {/* ------------------------------------------------------------------
            Faculty header.

            Redesign (2026-10-02): this used to be a purple-bordered "profile
            banner" whose <h1> was the teacher's own NAME — so the faculty
            portal's biggest line of text told you who you were, not what
            screen you were on, and it looked nothing like the student
            dashboard's header. It now follows exactly the same recipe as
            StudentDashboard's greeting: `rounded-2xl`, the slate→accent
            gradient, an <h1> that names the PAGE, and the person's name in
            the supporting line beneath it.
            ------------------------------------------------------------------ */}
        <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-purple-950 shadow-sm text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <img
              src={avatarSrc(currentUser.avatar)}
              alt={currentUser.name || 'Faculty avatar'}
              width={48}
              height={48}
              className="w-12 h-12 shrink-0 rounded-xl object-cover border border-purple-400/40"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-400/30">
                  {isFounder ? 'Teaching Desk' : 'Faculty Desk'}
                </span>
                <span className="text-xs text-slate-400 font-mono break-all">
                  ID: {currentUser.schoolConnectId}
                </span>
              </div>
              {/* The H1 names the SCREEN. The teacher's name belongs in the
                  line below it — same rule the student dashboard follows. */}
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                {isFounder ? 'Teaching Desk' : 'Faculty Dashboard'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 break-words">
                Welcome back, {currentUser.name}!{' '}
                {currentUser.qualifications ? `${currentUser.qualifications} • ` : ''}
                {isFounder
                  ? `Founder at ${institution.name} — you teach here and run the campus`
                  : isLinkedToInstitution
                    ? `Faculty at ${institution.name}`
                    : 'Independent faculty — not attached to an institution'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* FIX(m8): was hardcoded "New ★" + "0 Verified Student Reviews". */}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/60">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" aria-hidden="true" />
              <span className="text-sm font-bold text-amber-300">
                {myReviewCount ? myAvgRating.toFixed(1) : 'New'}
              </span>
              <span className="text-xs text-slate-400">
                {myReviewCount} review{myReviewCount === 1 ? '' : 's'}
              </span>
            </div>
            <Button
              variant="primary"
              onClick={() => setActiveTab('create-question')}
              aria-pressed={activeTab === 'create-question'}
              className="flex-1 sm:flex-none"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Question</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => setActiveTab('create-test')}
              aria-pressed={activeTab === 'create-test'}
            >
              <span>New Test</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* A founder has a second portal (their campus console). The switch
            renders nothing for a plain faculty member. */}
        {isFounder && (
          <div className="flex flex-wrap items-center gap-2">
            <PortalSwitcher active="teaching" />
          </div>
        )}

        {/* ------------------------------------------------------------------
            Tab bar.

            this row was
            `flex … overflow-x-auto` holding SEVEN chips whose labels ran to
            ~150 characters ("Faculty Overview", "My Batches & Students",
            "+ Add Question / PYQ", "My Question Bank (n)", "+ Create Test",
            "Student Doubts Queue (n)", "Content Marketplace (Freemium)").
            Chips are `whitespace-nowrap`, so the row was ~1100px wide and
            every teacher — on a laptop, not just a phone — got a sideways
            scrollbar with half the portal hidden off-screen to the right.

            Two changes kill it for good:
              1. `flex-wrap` — the row reflows onto a second line instead of
                 scrolling. Nothing is ever hidden off-screen.
              2. Short labels. The count moves into its own badge so the label
                 itself stays one or two words.
            ------------------------------------------------------------------ */}
        <nav
          aria-label="Faculty portal sections"
          className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3"
        >
          {/* FIX(a11y): the selected tab used to be colour-only (bg-purple-600 vs
              text-slate-400). Chip's `selected` prop adds aria-pressed, and
              aria-current keeps the tab-bar semantics the audit suite asserts. */}
          {([
            { id: 'overview', label: 'Dashboard', count: null, cap: null },
            { id: 'batches', label: 'My Batches', count: myBatches.length || null, cap: null },
            // FIX(T-005/T-006): entry point to manage questions already
            // published. "Add Question" could only ever create — there was no
            // way back in to correct or withdraw one.
            { id: 'my-questions', label: 'Question Bank', count: myQuestions || null, cap: 'T1' as TeachCap },
            { id: 'create-question', label: 'Add Question', count: null, cap: 'T1' as TeachCap },
            { id: 'create-test', label: 'Create Test', count: null, cap: 'T2' as TeachCap },
            { id: 'doubts', label: 'Doubts', count: openDoubts.length || null, cap: 'T3' as TeachCap },
            { id: 'marketplace', label: 'Marketplace', count: myListings.length || null, cap: 'T4' as TeachCap },
          ] as const)
            // THE TABS FOLLOW THE TEACHING CAPS.
            //
            // A faculty member (role = teacher) does all of it. An institute
            // account that also teaches only gets the halves its designation
            // grants — a Director writes papers and resolves doubts, but does
            // not run a marketplace. A tab that leads to a screen the guard
            // bounces is a dead button.
            .filter((tab) => !tab.cap || canTeach(tab.cap))
            .map((tab) => (
            <Chip
              key={tab.id}
              selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              aria-current={activeTab === tab.id ? 'true' : undefined}
            >
              <span>{tab.label}</span>
              {tab.count != null && (
                <span
                  className={`px-1.5 rounded font-mono ${
                    activeTab === tab.id
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-900/80 text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </Chip>
          ))}
        </nav>

        {/* Tab: Batches */}
        {activeTab === 'batches' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-400" />
                <span>Assigned Batches & Student Performance Roster</span>
              </h2>
              <span className="text-xs text-purple-400 font-semibold">
                {isLinkedToInstitution
                  ? linkedInstitutionName
                  : 'Independent (no institution)'}
              </span>
            </div>

            {!isLinkedToInstitution ? (
              <div className="p-8 text-center bg-slate-900 rounded-2xl shadow-sm space-y-2">
                <p className="text-sm font-bold text-white">
                  You are not attached to an institution
                </p>
                <p className="text-xs text-slate-400">
                  This account is independent, so there is no campus roster to
                  show. Once an institution admin adds your School-Connect ID to
                  their faculty, their batches and students appear here.
                </p>
              </div>
            ) : /* the heading promised "Assigned" batches but
              the tab listed every batch on campus. Now it is a real filter: my
              own plus still-unassigned ones (which the admin shares with all
              faculty until someone is picked). */
            institution.batches.filter(
                (b) => b.teacherId === currentUser.id || !b.teacherId,
              ).length === 0 ? (
              <div className="p-8 text-center bg-slate-900 rounded-2xl shadow-sm space-y-2">
                <p className="text-sm font-bold text-white">
                  No batches assigned yet
                </p>
                <p className="text-xs text-slate-400">
                  Your institution admin creates batches and enrolls students —
                  they will appear here.
                </p>
                {/* FIX(INFO): accurate, but it stopped there — an independent
                  teacher with no institution admin had no next step at all.
                  Batches cannot be self-created (that portal is role-gated to
                  institution admins), so point at what works without a batch:
                  reaching a student or parent directly by School-Connect ID. */}
                <Button variant="secondary" onClick={() => setCurrentView('doubt-chat')} title="Add a student or a parent by their School-Connect ID">
                  Message a student or parent by ID
                </Button>
              </div>
            ) : (
              <StaggerList className="grid grid-cols-1 md:grid-cols-3 gap-4 [&>*]:min-w-0">
                {institution.batches
                  .filter((b) => b.teacherId === currentUser.id || !b.teacherId)
                  .map((batch) => (
                    <StaggerItem key={batch.id}>
                      <AnimatedCard className="p-4 rounded-2xl bg-slate-900 shadow-sm space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold border border-purple-500/30">
                              {batch.targetExam}
                            </span>
                            <h3 className="text-sm font-bold text-white mt-1.5">
                              {batch.name}
                            </h3>
                          </div>
                          <span className="text-xs font-mono text-slate-400 font-bold">
                            {batch.studentCount} Aspirants
                          </span>
                        </div>

                        <div className="text-xs text-slate-300 space-y-1 pt-1 border-t border-slate-800">
                          <p className="flex justify-between">
                            <span className="text-slate-400">Class:</span>{' '}
                            <strong>{batch.standardClass}</strong>
                          </p>
                          <p className="flex justify-between">
                            <span className="text-slate-400">
                              Verified enrollments:
                            </span>{' '}
                            <strong className="text-emerald-400">
                              {
                                (institution.enrolledStudents || []).filter(
                                  (r) => r.batchId === batch.id,
                                ).length
                              }
                            </strong>
                          </p>
                          <p className="text-xs text-slate-400 font-mono">
                            {batch.schedule}
                          </p>
                        </div>

                        {/* `flex-wrap`: three batch cards sit side by side from
                            `md`, so each card is ~300px — two nowrap buttons do
                            not fit on one line there and used to push the card
                            (and the page) sideways. */}
                        <div className="flex flex-wrap items-center gap-2 pt-2">
                          <Button variant="primary" className="flex-1" onClick={() => { setTestTitle(batch.name + ' — Practice Drill'); setActiveTab('create-test'); }} title="Compose a drill for this batch — the test appears in Test Series on creation.">
                            Assign Practice Drill
                          </Button>
                          <Button variant="secondary" onClick={() => setCurrentView('teacher-batches')}>
                            Student Roster
                          </Button>
                        </div>
                      </AnimatedCard>
                    </StaggerItem>
                  ))}
              </StaggerList>
            )}
          </div>
        )}

        {/* Tab: Doubts */}
        {activeTab === 'doubts' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-amber-400" />
                <span>Active Student Doubts & Inquiries</span>
              </h2>
              <span className="text-xs text-slate-400">
                {openDoubts.length} Unresolved Doubt
                {openDoubts.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 shadow-sm space-y-3">
              {openDoubts.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <HelpCircle className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="text-sm font-bold text-white">No open doubts</p>
                  <p className="text-xs text-slate-400">
                    When a student sends you a doubt, it lands here with their
                    latest message.
                  </p>
                  {/* FIX(T-012 / completes M15): the queue waits for a student to
                    write first, and until now an empty queue was a dead end —
                    there was nothing a teacher with no linked students could DO.
                    M15 added "Add Student" on the Chat screen (where a
                    student_teacher channel actually gets created); this links to
                    it so the empty state offers the one action that can fill it. */}
                  <Button variant="primary" type="button" onClick={() => setCurrentView('doubt-chat')}>
                    <Plus className="w-3.5 h-3.5" />
                    Add a Student to start receiving doubts
                  </Button>
                  <p className="text-xs text-slate-500 pt-1">
                    Opens Chat, where you can add a student by their
                    School-Connect ID.
                  </p>
                </div>
              ) : (
                openDoubts.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-3.5 rounded-lg bg-slate-800/80 border border-slate-700 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-white text-xs truncate">
                          {ch.studentName || ch.title}
                        </span>
                        {ch.subject && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold shrink-0">
                            {ch.subject}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">
                        {ch.lastMessageTime}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 line-clamp-3">
                      {ch.lastMessage ||
                        'New doubt thread — open it to read the question.'}
                    </p>

                    <div className="pt-2 border-t border-slate-700 flex items-center justify-end">
                      <div className="flex items-center gap-2">
                        <Button variant="primary" onClick={() => { setActiveChannelId(ch.id); setCurrentView('doubt-chat'); }}>
                          Reply in Doubt Chat
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          /* ✨ Student dashboard jaisa box layout: priority strip → metric
             cards → quick tools → main grid. Har number asli state se aata
             hai, khaali jagah par imaandaar empty state. */
          <div className="space-y-4">
            {/* ----------------------------------------------------------------
                "Aaj ka kaam" — the one thing that needs this teacher NOW.

                Redesign (2026-10-02): the overview opened straight onto four
                counters, which answer "how much have I made?" but never
                "what should I do next?". The student dashboard solves the
                same problem with its "Aaj ka test" strip, so the faculty
                dashboard gets the matching control, in priority order:
                  1. students are waiting on a doubt   → answer it
                  2. a test of mine runs today / next  → open the series
                  3. bank is empty                     → publish question #1
                When none of those is true the strip renders nothing at all
                rather than inventing a chore.
                ---------------------------------------------------------------- */}
            {openDoubts.length > 0 ? (
              <Button
                variant="secondary"
                fullWidth
                align="left"
                onClick={() => setActiveTab('doubts')}
                className="gap-x-3 gap-y-1"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-amber-500/20 border border-amber-500/30 text-amber-300">
                  <HelpCircle className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-amber-300">Aaj ka kaam</span>
                  <span className="block text-sm font-bold text-white">
                    {openDoubts.length} student doubt{openDoubts.length === 1 ? '' : 's'} waiting
                  </span>
                  <span className="block text-xs text-slate-400 truncate">
                    {openDoubts[0].studentName || openDoubts[0].title} ·{' '}
                    {openDoubts[0].subject || 'General'}
                  </span>
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-amber-300">
                  Answer <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </Button>
            ) : nextScheduledTest.pick ? (
              <Button
                variant="secondary"
                fullWidth
                align="left"
                onClick={() => setCurrentView('test-series' as never)}
                className="gap-x-3 gap-y-1"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-500/20 border border-blue-500/30 text-blue-300">
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-blue-300">
                    {nextScheduledTest.isToday ? 'Aaj ka test' : 'Agla test'}
                  </span>
                  <span className="block text-sm font-bold text-white truncate">
                    {nextScheduledTest.pick.title}
                  </span>
                  <span className="block text-xs text-slate-400">
                    {new Date(nextScheduledTest.pick.scheduledAt as string).toLocaleString([], {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · {nextScheduledTest.pick.durationMinutes} min
                  </span>
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-blue-300">
                  Open <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </Button>
            ) : myQuestions === 0 ? (
              <Button
                variant="secondary"
                fullWidth
                align="left"
                onClick={() => setActiveTab('create-question')}
                className="gap-x-3 gap-y-1"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-purple-500/20 border border-purple-500/30 text-purple-300">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-purple-300">Pehla kadam</span>
                  <span className="block text-sm font-bold text-white">
                    Publish your first question
                  </span>
                  <span className="block text-xs text-slate-400">
                    Bank bharne ke baad hi tests compose kiye ja sakte hain.
                  </span>
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-purple-300">
                  Start <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </Button>
            ) : null}

            {/* The Independent Teacher's next step: a teacher with no institute
                cannot enrol a single student. This card promotes THIS account
                into the institute they run (campus console + teaching desk).
                It renders nothing for a founder or for attached faculty. */}
            <BecomeFounderCard />

            {/* 4 Faculty Metric Cards — ek nazar me poora kaam.
                Geometry/palette is copied verbatim from StudentDashboard's
                metric row (`bg-slate-900/90 shadow-sm`, `min-h-36`, a 2px
                progress rail) so the two portals read as one product. */}
            <StaggerList className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 [&>*]:min-w-0">
              <StaggerItem className="h-full">
                <AnimatedCard
                  onClick={() => setActiveTab('my-questions')}
                  className="h-full min-h-36 p-4 rounded-2xl bg-slate-900/90 shadow-sm flex flex-col justify-between cursor-pointer hover:shadow-md"
                  title="Open my question bank"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-xs font-semibold text-slate-300">Question Bank</span>
                    <FilePlus className="w-4 h-4 text-purple-400" aria-hidden="true" />
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-white">{myQuestions}</span>
                      <span className="text-xs text-slate-400 font-mono font-medium">
                        {myQuestions === 1 ? 'question' : 'questions'} authored
                      </span>
                    </div>
                    {/* The rail is the DIFFICULTY MIX, not a vanity bar: a bank
                        that is 100% Easy cannot build an honest mock, and this
                        is the only place a teacher would notice. */}
                    {myQuestions > 0 ? (
                      <>
                        <div className="w-full bg-slate-800/90 h-2 rounded-full mt-2 overflow-hidden flex">
                          {questionMix.map((m) => (
                            <div
                              key={m.level}
                              className={
                                m.level === 'Easy'
                                  ? 'bg-emerald-500 h-full'
                                  : m.level === 'Medium'
                                  ? 'bg-amber-500 h-full'
                                  : 'bg-rose-500 h-full'
                              }
                              style={{ width: `${(m.count / myQuestions) * 100}%` }}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          {questionMix.map((m) => `${m.count} ${m.level}`).join(' · ')}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-400 mt-1">
                        No questions authored yet — publish one to start the bank.
                      </p>
                    )}
                  </div>
                </AnimatedCard>
              </StaggerItem>

              <StaggerItem className="h-full">
                <AnimatedCard
                  onClick={() => setActiveTab('create-test')}
                  className="h-full min-h-36 p-4 rounded-2xl bg-slate-900/90 shadow-sm flex flex-col justify-between cursor-pointer hover:shadow-md"
                  title="Compose or manage my tests"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-xs font-semibold text-slate-300">Tests Published</span>
                    <Timer className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-blue-300">{myTests.length}</span>
                      <span className="text-xs text-blue-300 font-mono font-semibold">
                        {myTotalAttempts} attempt{myTotalAttempts === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-800/90 h-2 rounded-full mt-2 overflow-hidden">
                      <div
                        className="bg-blue-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-blue-500/50"
                        style={{ width: `${testReachPercent}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {myTests.length === 0
                        ? 'No test composed yet.'
                        : testsWithAttempts === 0
                        ? 'Published, but nobody has sat one yet.'
                        : `${testsWithAttempts}/${myTests.length} sat · ${attemptsPerTest} attempts per test`}
                    </p>
                  </div>
                </AnimatedCard>
              </StaggerItem>

              <StaggerItem className="h-full">
                <AnimatedCard
                  onClick={() => setActiveTab('doubts')}
                  className="h-full min-h-36 p-4 rounded-2xl bg-slate-900/90 shadow-sm flex flex-col justify-between cursor-pointer hover:shadow-md"
                  title="Open the student doubt queue"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-xs font-semibold text-slate-300">Open Doubts</span>
                    <HelpCircle className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`text-2xl font-black ${
                          openDoubts.length > 0 ? 'text-amber-300' : 'text-white'
                        }`}
                      >
                        {openDoubts.length}
                      </span>
                      <span className="text-xs text-slate-400 font-mono font-medium">
                        of {myDoubtChannels.length} thread
                        {myDoubtChannels.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-800/90 h-2 rounded-full mt-2 overflow-hidden">
                      <div
                        className="bg-emerald-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-emerald-500/50"
                        style={{ width: `${clearedDoubtPercent}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {myDoubtChannels.length === 0
                        ? 'No student has raised a doubt with you yet.'
                        : openDoubts.length > 0
                        ? `${clearedDoubtPercent}% cleared — students are waiting on the rest.`
                        : 'Every doubt is cleared. Nice.'}
                    </p>
                  </div>
                </AnimatedCard>
              </StaggerItem>

              <StaggerItem className="h-full">
                <AnimatedCard
                  onClick={() => setActiveTab('marketplace')}
                  className="h-full min-h-36 p-4 rounded-2xl bg-slate-900/90 shadow-sm flex flex-col justify-between cursor-pointer hover:shadow-md"
                  title="Open the content marketplace"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-xs font-semibold text-slate-300">Marketplace Listings</span>
                    <ShoppingBag className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-black text-emerald-300">
                        {myListings.length}
                      </span>
                      <span className="text-xs text-emerald-300 font-mono font-semibold">
                        {myReviewCount > 0 ? `${myAvgRating.toFixed(1)}★ avg` : 'New seller'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-800/90 h-2 rounded-full mt-2 overflow-hidden">
                      <div
                        className="bg-amber-500 h-full rounded-full transition-all duration-500 shadow-sm shadow-amber-500/50"
                        style={{ width: `${(myAvgRating / 5) * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {myListings.length === 0
                        ? 'Nothing listed yet — publish your first resource.'
                        : myReviewCount === 0
                        ? 'Live for your students. No reviews yet.'
                        : `Rated by ${myReviewCount} student${myReviewCount === 1 ? '' : 's'}.`}
                    </p>
                  </div>
                </AnimatedCard>
              </StaggerItem>
            </StaggerList>

            {/* Quick tools box — ek tap me kaam shuru.
                Tile copy obeys the 12px type floor (the old `text-xs`
                sub-labels were below it) and every tile keeps the same
                geometry, so the row reads as one control family. */}
            <div className="p-4 rounded-2xl bg-slate-900 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-400" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-white">Teaching &amp; Content Tools</h2>
                </div>
                <span className="text-xs text-slate-400">Ek tap me kaam shuru</span>
              </div>
              <StaggerList className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 [&>*]:min-w-0">
                {([
                  {
                    key: 'add-question',
                    icon: FilePlus,
                    tone: 'text-purple-300',
                    label: 'Add Question / PYQ',
                    hint: 'Bank me jayega, tests me use hoga',
                    title: 'Naya question ya PYQ banao',
                    onClick: () => setActiveTab('create-question'),
                  },
                  {
                    key: 'compose-test',
                    icon: Timer,
                    tone: 'text-blue-300',
                    label: 'Compose Test',
                    hint: 'CBT exam, Classroom Tests me jayega',
                    title: 'Question bank se test banao',
                    onClick: () => setActiveTab('create-test'),
                  },
                  {
                    key: 'publish-book',
                    icon: BookOpen,
                    tone: 'text-emerald-300',
                    label: 'Publish a book',
                    hint: 'Library + Store + Study, sab jagah dikhega',
                    title: 'Library ka publish panel khulega — Book type chuna hua',
                    onClick: () => {
                      setLibraryManageIntent({ contentType: 'Book', publishToStore: true });
                      setCurrentView('ncert' as never);
                    },
                  },
                  {
                    key: 'classroom-tests',
                    icon: ListChecks,
                    tone: 'text-amber-300',
                    label: 'Classroom Tests',
                    hint: 'Published tests + student attempts',
                    title: 'Classroom Tests page kholo',
                    onClick: () => setCurrentView('test-series' as never),
                  },
                ] as const).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <StaggerItem key={tool.key} className="h-full">
                      <AnimatedCard
                        onClick={tool.onClick}
                        className="h-full min-h-24 p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 cursor-pointer flex flex-col items-start justify-between gap-2"
                        title={tool.title}
                      >
                        <Icon className={`w-4 h-4 ${tool.tone}`} aria-hidden="true" />
                        <span className="text-xs font-bold text-white text-left">{tool.label}</span>
                        <span className="text-xs text-slate-400 text-left">{tool.hint}</span>
                      </AnimatedCard>
                    </StaggerItem>
                  );
                })}
              </StaggerList>
            </div>

            {/* Main grid: doubts + mera content (left) | stats + batches (right) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 [&>*]:min-w-0">
              <div className="lg:col-span-2 space-y-4">
                {/* Recent Student Doubts Queue */}
                <div className="p-4 rounded-2xl bg-slate-900 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <HelpCircle className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      <h2 className="text-sm font-bold text-white">Recent Student Doubts Queue</h2>
                    </div>
                    {openDoubts.length > 0 && (
                      <Button variant="ghost" onClick={() => setActiveTab('doubts')}>
                        <span className="text-blue-400">View all</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                  <StaggerList className="space-y-2.5">
                    {openDoubts.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No open doubts right now. New student questions will
                        appear here.
                      </p>
                    ) : (
                      openDoubts.slice(0, 3).map((ch) => (
                        <StaggerItem key={ch.id}>
                          <div className="p-3 rounded-xl bg-slate-800/70 text-xs flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-white truncate">{ch.studentName || ch.title}</span>
                                {ch.subject && (
                                  <span className="text-xs text-blue-400 font-semibold px-1.5 py-0.5 rounded bg-blue-500/10 shrink-0">
                                    {ch.subject}
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-300 mt-1 line-clamp-2">
                                {ch.lastMessage || 'New doubt thread — open it to read the question.'}
                              </p>
                            </div>
                            <Button
                              variant="primary"
                              className="shrink-0"
                              onClick={() => {
                                setActiveChannelId(ch.id);
                                setCurrentView('doubt-chat');
                              }}
                            >
                              Reply
                            </Button>
                          </div>
                        </StaggerItem>
                      ))
                    )}
                  </StaggerList>
                </div>

                {/* My Recent Tests — jo maine publish kiye */}
                <div className="p-4 rounded-2xl bg-slate-900 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Timer className="w-4 h-4 text-blue-400" aria-hidden="true" />
                      <h2 className="text-sm font-bold text-white">My Recent Tests</h2>
                    </div>
                    {myTests.length > 0 && (
                      <Button variant="ghost" onClick={() => setActiveTab('create-test')}>
                        <span className="text-blue-400">Manage tests</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                  {myTests.length === 0 ? (
                    <div className="p-3 rounded-xl bg-slate-800/50 text-xs text-slate-400 flex items-center justify-between gap-3 flex-wrap">
                      <span>Abhi koi test publish nahi kiya.</span>
                      <Button variant="primary" onClick={() => setActiveTab('create-test')}>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Compose your first test</span>
                      </Button>
                    </div>
                  ) : (
                    <StaggerList className="space-y-2.5">
                      {[...myTests]
                        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
                        .slice(0, 3)
                        .map((t) => {
                          const attempts = (testAttempts || []).filter((a) => a.testId === t.id).length;
                          return (
                            <StaggerItem key={t.id}>
                              <div className="p-3 rounded-xl bg-slate-800/70 flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-white truncate">{t.title}</p>
                                  <p className="text-xs text-slate-400 mt-0.5">
                                    {t.testType} · {t.targetExam} · {t.questions?.length || t.questionCount || 0} Qs · {t.totalMarks} marks
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="text-xs text-slate-400 font-mono">
                                    {attempts} attempt{attempts === 1 ? '' : 's'}
                                  </span>
                                  <Button variant="secondary" onClick={() => startCBTTest(t)} title="Preview this test in the CBT engine">
                                    Preview
                                  </Button>
                                </div>
                              </div>
                            </StaggerItem>
                          );
                        })}
                    </StaggerList>
                  )}
                </div>
              </div>

              {/* Right column: profile stats + batches */}
              <div className="space-y-4">
                {/* Teaching Stats */}
                <div className="p-4 rounded-2xl bg-slate-900 shadow-sm">
                  <div className="flex items-center gap-2 mb-3">
                    <Award className="w-4 h-4 text-purple-400" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-white">Teaching Stats</h2>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">Total Questions Curated:</span>
                      <span className="font-bold text-white">{myQuestions}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">Active Learners:</span>
                      {/* MERGE (M3 resolved by main, m12 kept): institution.totalStudents is the
                          SHARED default institution record for an independent teacher — gate on
                          isLinkedToInstitution and show an honest em dash instead. */}
                      <span className="font-bold text-emerald-400">
                        {isLinkedToInstitution
                          ? `${institution.totalStudents} ${institution.totalStudents === 1 ? 'Student' : 'Students'}`
                          : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 py-1 border-b border-slate-800">
                      <span className="text-slate-400 shrink-0">Assigned Institution:</span>
                      <span className="font-bold text-blue-400 min-w-0 truncate text-right">
                        {isLinkedToInstitution ? linkedInstitutionName : '—'}
                      </span>
                    </div>
                    {/* "Active Learners" above is the whole campus. This row is
                        the number a teacher is actually responsible for — the
                        two differ a lot at a large institute, and only one of
                        them is their workload. */}
                    <div className="flex justify-between py-1 border-b border-slate-800">
                      <span className="text-slate-400">On My Batches:</span>
                      <span className="font-bold text-white">
                        {myBatches.length === 0
                          ? '—'
                          : `${myBatchStudentCount} across ${myBatches.length} batch${
                              myBatches.length === 1 ? '' : 'es'
                            }`}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-400">Student Rating:</span>
                      <span className="font-bold text-amber-400">
                        {myReviewCount ? `${myAvgRating.toFixed(1)}★ (${myReviewCount})` : 'New'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* ------------------------------------------------------------
                    "Reach your students" — the teacher's counterpart to the
                    student dashboard's "My people" box.

                    Redesign (2026-10-02): every communication surface a teacher
                    has (chat, groups, the forum) lived only in the sidebar, so
                    the portal itself had no way to actually reach a class. The
                    student dashboard has had this card for a while; the faculty
                    dashboard now has the same one.
                    ------------------------------------------------------------ */}
                <div className="p-4 rounded-2xl bg-slate-900 shadow-sm">
                  <div className="flex items-center gap-2 mb-3">
                    <GraduationCap className="w-4 h-4 text-purple-400" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-white">Reach your students</h2>
                  </div>
                  <div className="grid grid-cols-1 gap-2 [&>*]:min-w-0">
                    <Button
                      variant="secondary"
                      fullWidth
                      align="left"
                      onClick={() => setCurrentView('doubt-chat')}
                      title="Open chat — add a student or parent by School-Connect ID"
                    >
                      <MessageCircle className="w-4 h-4 text-blue-400" aria-hidden="true" />
                      <span className="min-w-0 flex-1">Chat with a student or parent</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="secondary"
                      fullWidth
                      align="left"
                      onClick={() => setCurrentView('study-groups' as never)}
                      title="Open study groups"
                    >
                      <Users className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      <span className="min-w-0 flex-1">Study groups</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="secondary"
                      fullWidth
                      align="left"
                      onClick={() => setCurrentView('syllabus' as never)}
                      title="Open the syllabus mastery matrix"
                    >
                      <ListChecks className="w-4 h-4 text-amber-400" aria-hidden="true" />
                      <span className="min-w-0 flex-1">Syllabus mastery matrix</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                {/* My Batches — sirf mere naam wale, asli roster se */}
                <div className="p-4 rounded-2xl bg-slate-900 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-400" aria-hidden="true" />
                      <h2 className="text-sm font-bold text-white">My Batches</h2>
                    </div>
                    <Button variant="ghost" onClick={() => setActiveTab('batches')}>
                      <span className="text-blue-400">Roster</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </Button>
                  </div>
                  {!isLinkedToInstitution ? (
                    <p className="text-xs text-slate-400">
                      Independent (no institution) — jab admin aapko campus se
                      jodega, batches yahan dikhenge.
                    </p>
                  ) : myBatches.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {institution.name} ne aapko abhi koi batch assign nahi kiya.
                    </p>
                  ) : (
                    <StaggerList className="space-y-2">
                      {myBatches.slice(0, 4).map((b) => (
                        <StaggerItem key={b.id}>
                          <div className="p-2.5 rounded-lg bg-slate-800/70 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{b.name}</p>
                              <p className="text-xs text-slate-400">{b.standardClass} · {b.targetExam}</p>
                            </div>
                            <span className="shrink-0 text-xs font-mono text-slate-300">
                              {b.studentCount} student{b.studentCount === 1 ? '' : 's'}
                            </span>
                          </div>
                        </StaggerItem>
                      ))}
                      {myBatches.length > 4 && (
                        <p className="text-xs text-slate-500">
                          +{myBatches.length - 4} more — poora roster &ldquo;Roster&rdquo; me.
                        </p>
                      )}
                    </StaggerList>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Create Question Form */}
        {activeTab === 'create-question' && (
          <div className="p-5 rounded-2xl bg-slate-900 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
              <Plus className="w-4 h-4 text-purple-400" />
              <span>Curate New CBT Exam / PYQ Question</span>
            </h2>

            {/* FIX(M9): this banner was hardcoded emerald + CheckCircle2 even
              when savedMsg held a validation ERROR, so a rejection looked like
              a success. Colour and icon now follow the message kind. */}
            {savedMsg && (
              <div
                role={savedMsgKind === 'error' ? 'alert' : 'status'}
                className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
                  savedMsgKind === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {savedMsgKind === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{savedMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateQuestion} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 [&>*]:min-w-0">
                <div>
                  <label
                    htmlFor="tq-subject"
                    className={FIELD_LABEL}
                  >
                    Subject
                  </label>
                  <select
                    id="tq-subject"
                    value={newSubject}
                    onChange={(e: any) => {
                      setNewSubject(e.target.value);
                      // FIX(M4): a chapter belongs to one subject — carrying the
                      // old one over files the next question under the wrong
                      // chapter.
                      setNewChapter('');
                      setNewTopic('');
                    }}
                    className={FIELD}
                  >
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Biology">Biology</option>
                    <option value="Science">Science</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="target-exam"
                    className={FIELD_LABEL}
                  >
                    Target Exam
                  </label>
                  <select
                    id="target-exam"
                    value={newExam}
                    onChange={(e: any) => setNewExam(e.target.value)}
                    className={FIELD}
                  >
                    {availableExams.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                    <option value={NEW_EXAM_CHOICE}>➕ New exam…</option>
                  </select>
                  {newExam === NEW_EXAM_CHOICE && (
                    <input
                      aria-label="New exam name"
                      value={customExam}
                      onChange={(e) => setCustomExam(e.target.value)}
                      maxLength={MAX_EXAM_NAME_LENGTH}
                      placeholder="e.g. WBJEE, CUET"
                      className={`mt-1 ${FIELD}`}
                    />
                  )}
                  <p className="text-xs text-slate-500 mt-1">
                    A new exam becomes selectable for students automatically
                    once its first question is published.
                  </p>
                </div>

                <div>
                  {/* FIX(M16): every label in this dashboard was unassociated —
                    30 label tags, 0 htmlFor. Screen readers could not tell which
                    box each caption belonged to. (Spelled without the literal tag
                    so the label-association count in teacherFixVerification stays
                    honest.) */}
                  <label
                    htmlFor="tq-year"
                    className={FIELD_LABEL}
                  >
                    Year / Shift
                  </label>
                  <input
                    id="tq-year"
                    type="number"
                    min={1990}
                    max={new Date().getFullYear() + 2}
                    value={newYear}
                    onChange={(e) => setNewYear(e.target.value)}
                    className={FIELD}
                  />
                </div>

                <div>
                  <label
                    htmlFor="difficulty"
                    className={FIELD_LABEL}
                  >
                    Difficulty
                  </label>
                  <select
                    id="difficulty"
                    value={difficulty}
                    onChange={(e: any) => setDifficulty(e.target.value)}
                    className={FIELD}
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>*]:min-w-0">
                <div>
                  <label
                    htmlFor="tq-chapter"
                    className={FIELD_LABEL}
                  >
                    Chapter Name
                  </label>
                  <input
                    id="tq-chapter"
                    type="text"
                    maxLength={120}
                    value={newChapter}
                    onChange={(e) => setNewChapter(e.target.value)}
                    placeholder={`e.g. a ${newSubject} chapter`}
                    className={FIELD}
                  />
                </div>
                <div>
                  <label
                    htmlFor="specific-micro-topic"
                    className={FIELD_LABEL}
                  >
                    Specific Micro-Topic
                  </label>
                  <input
                    id="specific-micro-topic"
                    type="text"
                    maxLength={120}
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
                    className={FIELD}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="question-text-markdown-formu"
                  className={FIELD_LABEL}
                >
                  Question Text (Markdown & Formula formatted)
                </label>
                <textarea
                  id="question-text-markdown-formu"
                  rows={3}
                  maxLength={4000}
                  value={newQuestionText}
                  onChange={(e) => setNewQuestionText(e.target.value)}
                  placeholder="Enter complete question statement..."
                  className={FIELD}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Repo image: <code className="text-slate-300">![diagram](/question-assets/folder/file.png)</code>. GitHub par file ko <code>public/question-assets/</code> mein rakhein; yahi syntax options aur solution mein bhi chalega.
                </p>
              </div>

              <div>
                <label
                  htmlFor="question-type"
                  className={FIELD_LABEL}
                >
                  Question Type
                </label>
                <select
                  id="question-type"
                  value={newQuestionType}
                  onChange={(e) => {
                    const next = e.target.value as typeof newQuestionType;
                    setNewQuestionType(next);
                    // FIX(m6): A–R uses the fixed standard option set — fill it in
                    // and lock it, so a non-standard A–R question cannot be
                    // published. Switching back to MCQ clears them for typing.
                    if (next === 'assertion_reason') {
                      setOpt1(ASSERTION_REASON_OPTIONS[0]);
                      setOpt2(ASSERTION_REASON_OPTIONS[1]);
                      setOpt3(ASSERTION_REASON_OPTIONS[2]);
                      setOpt4(ASSERTION_REASON_OPTIONS[3]);
                    } else if (opt1 === ASSERTION_REASON_OPTIONS[0]) {
                      setOpt1('');
                      setOpt2('');
                      setOpt3('');
                      setOpt4('');
                    }
                  }}
                  className={FIELD}
                >
                  <option value="single_correct">Single Correct (MCQ)</option>
                  <option value="multi_correct">Multiple Correct (WBJEE Category III)</option>
                  <option value="numerical">Numerical Value</option>
                  <option value="assertion_reason">Assertion–Reason</option>
                </select>
                {newQuestionType === 'multi_correct' && (
                  <p className="text-xs text-slate-500 mt-1">
                    Multiple Correct: tick one or more correct options below.
                    Grading follows the WBJEE Category III rule — full marks for
                    the complete set, partial marks for a correct subset, zero
                    (no negative) if a wrong option is ticked.
                  </p>
                )}
                {newQuestionType === 'assertion_reason' && (
                  <p className="text-xs text-slate-500 mt-1">
                    Assertion–Reason uses the four standard choices (locked).
                    Put both the Assertion (A) and the Reason (R) in the
                    Question Text.
                  </p>
                )}
              </div>

              {newQuestionType === 'numerical' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>*]:min-w-0">
                  <div>
                    <label
                      htmlFor="correct-numerical-answer"
                      className={FIELD_LABEL}
                    >
                      Correct Numerical Answer
                    </label>
                    <input
                      id="correct-numerical-answer"
                      type="number"
                      step="any"
                      value={numericalAnswer}
                      onChange={(e) => setNumericalAnswer(e.target.value)}
                      placeholder="e.g. 12.5"
                      className={FIELD_TOTAL}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="tolerance"
                      className={FIELD_LABEL}
                    >
                      Tolerance (±)
                    </label>
                    <input
                      id="tolerance"
                      type="number"
                      step="any"
                      value={numericalTolerance}
                      onChange={(e) => setNumericalTolerance(e.target.value)}
                      placeholder="e.g. 0.01"
                      className={FIELD}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>*]:min-w-0">
                  <div>
                    <label
                      htmlFor="option-1"
                      className={FIELD_LABEL}
                    >
                      Option 1
                    </label>
                    <input
                      id="option-1"
                      type="text"
                      maxLength={500}
                      value={opt1}
                      onChange={(e) => setOpt1(e.target.value)}
                      readOnly={newQuestionType === 'assertion_reason'}
                      className={FIELD_READONLY}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="option-2"
                      className={FIELD_LABEL}
                    >
                      Option 2
                    </label>
                    <input
                      id="option-2"
                      type="text"
                      maxLength={500}
                      value={opt2}
                      onChange={(e) => setOpt2(e.target.value)}
                      readOnly={newQuestionType === 'assertion_reason'}
                      className={FIELD_READONLY}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="option-3"
                      className={FIELD_LABEL}
                    >
                      Option 3
                    </label>
                    <input
                      id="option-3"
                      type="text"
                      maxLength={500}
                      value={opt3}
                      onChange={(e) => setOpt3(e.target.value)}
                      readOnly={newQuestionType === 'assertion_reason'}
                      className={FIELD_READONLY}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="option-4"
                      className={FIELD_LABEL}
                    >
                      Option 4
                    </label>
                    <input
                      id="option-4"
                      type="text"
                      maxLength={500}
                      value={opt4}
                      onChange={(e) => setOpt4(e.target.value)}
                      readOnly={newQuestionType === 'assertion_reason'}
                      className={FIELD_READONLY}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>*]:min-w-0">
                {newQuestionType === 'multi_correct' ? (
                  <div>
                    <span className={FIELD_LABEL}>Correct Options (tick every correct one)</span>
                    <div className="flex flex-wrap gap-3 pt-1">
                      {[opt1, opt2, opt3, opt4].map((opt, idx) => (
                        <label
                          key={idx}
                          htmlFor={`correct-option-${idx}`}
                          className="inline-flex items-center gap-1.5 text-xs text-slate-300"
                        >
                          <input
                            id={`correct-option-${idx}`}
                            type="checkbox"
                            checked={correctIdxs.includes(idx)}
                            onChange={(e) =>
                              setCorrectIdxs((prev) =>
                                e.target.checked
                                  ? [...prev, idx].sort((a, b) => a - b)
                                  : prev.filter((i) => i !== idx),
                              )
                            }
                          />
                          <span className="font-mono">{String.fromCharCode(65 + idx)}</span>
                          {opt.trim() ? <div className="max-w-[12rem] max-h-10 overflow-hidden"><RichText text={opt} /></div> : null}
                        </label>
                      ))}
                    </div>
                  </div>
                ) : newQuestionType !== 'numerical' ? (
                  <div>
                    <label
                      htmlFor="correct-option"
                      className={FIELD_LABEL}
                    >
                      Correct Option
                    </label>
                    <select
                      id="correct-option"
                      value={correctIdx}
                      onChange={(e) => setCorrectIdx(Number(e.target.value))}
                      className={FIELD_TOTAL}
                    >
                      <option value={0}>Option 1</option>
                      <option value={1}>Option 2</option>
                      <option value={2}>Option 3</option>
                      <option value={3}>Option 4</option>
                    </select>
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="key-formula-used"
                    className={FIELD_LABEL}
                  >
                    Key Formula Used
                  </label>
                  <input
                    id="key-formula-used"
                    type="text"
                    maxLength={500}
                    value={formulaUsed}
                    onChange={(e) => setFormulaUsed(e.target.value)}
                    placeholder="e.g. 1/f = (μ-1)(1/R1 - 1/R2)"
                    className={FIELD}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="detailed-step-by-step-soluti"
                  className={FIELD_LABEL}
                >
                  Detailed Step-by-Step Solution & Teacher Notes
                </label>
                <textarea
                  id="detailed-step-by-step-soluti"
                  rows={3}
                  maxLength={4000}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Explain the intuition and derivation..."
                  className={FIELD}
                />
              </div>

              {(newQuestionText.trim() || explanation.trim() || (newQuestionType !== 'numerical' && [opt1, opt2, opt3, opt4].some((opt) => opt.trim()))) && (
                <div className="rounded-xl border border-dashed border-purple-500/40 bg-slate-950 p-3 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-purple-300">Preview — student ko aise dikhega</p>
                  {newQuestionText.trim() && <div className="text-sm text-slate-100"><RichText text={newQuestionText} /></div>}
                  {newQuestionType !== 'numerical' && (
                    <div className="grid sm:grid-cols-2 gap-1.5 text-xs">
                      {[opt1, opt2, opt3, opt4].map((opt, idx) => opt.trim() ? (
                        <div key={idx} className="rounded-lg px-2 py-1 border border-slate-800 bg-slate-900 text-slate-300">
                          <span className="font-bold mr-1">{String.fromCharCode(65 + idx)}.</span>
                          <RichText text={opt} />
                        </div>
                      ) : null)}
                    </div>
                  )}
                  {explanation.trim() && (
                    <div className="border-t border-slate-800 pt-2 text-xs text-slate-300">
                      <RichText text={explanation} />
                    </div>
                  )}
                </div>
              )}

              <Button variant="primary" type="submit">
                Publish to Question Bank
              </Button>
            </form>
          </div>
        )}

        {/* FIX(T-005/T-006): Tab — My Question Bank.
          The only place a question was listed before was the Compose-Test
          picker, which is read-only by design (you tick questions to include).
          A teacher who published a question with a wrong answer key had no way
          to fix it and no way to withdraw it. */}
        {activeTab === 'my-questions' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-purple-400" />
                <span>My Question Bank ({myQuestionList.length})</span>
              </h2>
              {questionMsg && (
                <span
                  role="status"
                  className={`text-xs font-semibold ${questionMsgKind === 'err' ? 'text-rose-300' : 'text-emerald-300'}`}
                >
                  {questionMsg}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Questions you authored. Edit to correct the text, options, answer
              key or explanation; withdraw to pull it out of every student's
              practice pool.
            </p>

            {myQuestionList.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-6 text-center">
                <p className="text-xs text-slate-400">
                  You have not published any questions yet.
                </p>
                <Button variant="primary" className="mt-3" onClick={() => setActiveTab('create-question')}>
                  + Add your first question
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 overflow-hidden">
                {myQuestionList.map((q) => {
                  const usedInTests = tests.filter((t) =>
                    (t.questions || []).some((tq) => tq.id === q.id),
                  ).length;
                  const isEditing = editingQuestionId === q.id;
                  return (
                    <div
                      key={q.id}
                      className="p-3 bg-slate-900/70 hover:bg-slate-800/60 transition"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-300 font-semibold">
                            {q.subject} · {q.chapter || 'No chapter'} ·{' '}
                            {q.difficulty}
                          </p>
                          <div className="text-xs text-slate-400 mt-0.5 line-clamp-2 max-h-20 overflow-hidden">
                            <RichText text={q.questionText} />
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {q.examType}
                            {q.year ? ` ${q.year}` : ''} · used in {usedInTests}{' '}
                            of your test
                            {usedInTests === 1 ? '' : 's'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isEditing ? (
                            <>
                              <Button variant="success" onClick={saveQuestionEdit} title="Save the changes to this question">
                                Save
                              </Button>
                              <Button variant="secondary" onClick={() => setEditingQuestionId(null)} title="Discard the changes">
                                Cancel
                              </Button>
                            </>
                          ) : pendingDeleteQuestionId === q.id ? (
                            <>
                              <Button variant="danger" onClick={() => confirmDeleteQuestion(q.id)} title="Withdraw this question for good">
                                Confirm
                              </Button>
                              <Button variant="secondary" onClick={() => setPendingDeleteQuestionId(null)} title="Keep this question">
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button variant="secondary" onClick={() => startEditQuestion(q)} title="Edit this question">
                                Edit
                              </Button>
                              <Button variant="danger" onClick={() => setPendingDeleteQuestionId(q.id)} title="Withdraw this question from the bank">
                                Delete
                              </Button>
                            </>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-3 pt-3 border-t border-slate-800 space-y-3">
                          <label className="block" htmlFor={`eq-text-${q.id}`}>
                            <span className={FIELD_LABEL}>
                              Question text
                            </span>
                            <textarea
                              id={`eq-text-${q.id}`}
                              maxLength={4000}
                              value={editQ.questionText}
                              onChange={(e) =>
                                setEditQ((p) => ({
                                  ...p,
                                  questionText: e.target.value,
                                }))
                              }
                              rows={3}
                              className={FIELD}
                            />
                            <span className="mt-1 block text-xs text-slate-500">
                              Image: <code className="text-slate-300">![diagram](/question-assets/folder/file.png)</code> — file repo ke <code>public/question-assets/</code> mein pehle add/deploy karein.
                            </span>
                          </label>

                          <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
                            <label
                              className="block"
                              htmlFor={`eq-chapter-${q.id}`}
                            >
                              <span className={FIELD_LABEL}>
                                Chapter
                              </span>
                              <input
                                id={`eq-chapter-${q.id}`}
                                maxLength={120}
                                value={editQ.chapter}
                                onChange={(e) =>
                                  setEditQ((p) => ({
                                    ...p,
                                    chapter: e.target.value,
                                  }))
                                }
                                className={FIELD}
                              />
                            </label>
                            <label
                              className="block"
                              htmlFor={`eq-difficulty-${q.id}`}
                            >
                              <span className={FIELD_LABEL}>
                                Difficulty
                              </span>
                              <select
                                id={`eq-difficulty-${q.id}`}
                                value={editQ.difficulty}
                                onChange={(e) =>
                                  setEditQ((p) => ({
                                    ...p,
                                    difficulty: e.target
                                      .value as Question['difficulty'],
                                  }))
                                }
                                className={FIELD}
                              >
                                <option value="Easy">Easy</option>
                                <option value="Medium">Medium</option>
                                <option value="Hard">Hard</option>
                              </select>
                            </label>
                          </div>

                          <div
                            role="group"
                            aria-label="Options and correct answer"
                          >
                            <span className={FIELD_LABEL}>
                              Options (tick the correct one)
                            </span>
                            <div className="space-y-2">
                              {editQ.options.map((optText, i) => (
                                <div
                                  key={i}
                                  className="flex items-center gap-2"
                                >
                                  <input
                                    type="radio"
                                    name={`correct-option-${q.id}`}
                                    checked={editQ.correctOptionIndex === i}
                                    onChange={() =>
                                      setEditQ((p) => ({
                                        ...p,
                                        correctOptionIndex: i,
                                      }))
                                    }
                                    aria-label={`Mark option ${String.fromCharCode(65 + i)} as correct`}
                                    className="accent-emerald-500 shrink-0"
                                  />
                                  <label
                                    className="flex-1 flex items-center gap-2"
                                    htmlFor={`eq-opt-${q.id}-${i}`}
                                  >
                                    <span className="text-xs font-bold text-slate-500 w-4 shrink-0">
                                      {String.fromCharCode(65 + i)}
                                    </span>
                                    <input
                                      id={`eq-opt-${q.id}-${i}`}
                                      maxLength={500}
                                      value={optText}
                                      onChange={(e) =>
                                        setEditQ((p) => ({
                                          ...p,
                                          options: p.options.map((o, oi) =>
                                            oi === i ? e.target.value : o,
                                          ),
                                        }))
                                      }
                                      aria-label={`Option ${String.fromCharCode(65 + i)} text`}
                                      className={`flex-1 ${FIELD}`}
                                    />
                                  </label>
                                </div>
                              ))}
                            </div>
                          </div>

                          <label
                            className="block"
                            htmlFor={`eq-explanation-${q.id}`}
                          >
                            <span className={FIELD_LABEL}>
                              Explanation
                            </span>
                            <textarea
                              id={`eq-explanation-${q.id}`}
                              maxLength={4000}
                              value={editQ.explanation}
                              onChange={(e) =>
                                setEditQ((p) => ({
                                  ...p,
                                  explanation: e.target.value,
                                }))
                              }
                              rows={2}
                              className={FIELD}
                            />
                          </label>

                          <div className="rounded-xl border border-dashed border-purple-500/40 bg-slate-950 p-3 space-y-2">
                            <p className="text-xs font-bold uppercase tracking-wide text-purple-300">Student preview</p>
                            <div className="text-sm text-slate-100"><RichText text={editQ.questionText} /></div>
                            <div className="grid sm:grid-cols-2 gap-1.5 text-xs">
                              {editQ.options.map((option, optionIndex) => option.trim() ? (
                                <div key={optionIndex} className={`rounded-lg px-2 py-1 border ${editQ.correctOptionIndex === optionIndex ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200' : 'border-slate-800 bg-slate-900 text-slate-300'}`}>
                                  <span className="font-bold mr-1">{String.fromCharCode(65 + optionIndex)}.</span>
                                  <RichText text={option} />
                                </div>
                              ) : null)}
                            </div>
                            {editQ.explanation.trim() && (
                              <div className="border-t border-slate-800 pt-2 text-xs text-slate-300"><RichText text={editQ.explanation} /></div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab: Create Test (compose from question bank) */}
        {activeTab === 'create-test' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-400" />
                <span>Compose a Test from the Question Bank</span>
              </h2>
              <span className="text-xs text-slate-400">
                {selectedQuestionIds.length} question(s) selected
              </span>
            </div>

            {/* Ready-made papers (official JEE Main PYQs with solutions, NEET
                practice sets) — one click fills the bank below with them. */}
            <QuestionBankManager />

            {/* FIX(M9): same hardcoded-green problem as the question banner. */}
            {createTestMsg && (
              <div
                role={createTestMsgKind === 'error' ? 'alert' : 'status'}
                className={`p-2.5 rounded-lg text-xs border ${
                  createTestMsgKind === 'error'
                    ? 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                    : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                }`}
              >
                {createTestMsg}
              </div>
            )}

            <form noValidate onSubmit={handleCreateTest} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>*]:min-w-0">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="test-title"
                    className={FIELD_LABEL}
                  >
                    Test Title
                  </label>
                  <input
                    id="test-title"
                    type="text"
                    maxLength={120}
                    value={testTitle}
                    onChange={(e) => setTestTitle(e.target.value)}
                    placeholder="e.g. Physics Rotational Motion Chapter Test"
                    className={FIELD}
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="ct-duration"
                    className={FIELD_LABEL}
                  >
                    Duration (minutes)
                  </label>
                  <input
                    id="ct-duration"
                    type="number"
                    min={5}
                    max={240}
                    value={testDuration}
                    onChange={(e) => setTestDuration(e.target.value)}
                    className={FIELD}
                  />
                  {/* FIX(M7): min=5 is only native form validation, which this
                    submit bypassed — a 1-minute paper could be published. */}
                  <p className="text-xs text-slate-500 mt-1">
                    Minimum 5 minutes.
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="ct-marks"
                    className={FIELD_LABEL}
                  >
                    Total Marks
                  </label>
                  <input
                    id="ct-marks"
                    type="number"
                    min={1}
                    value={testMarks}
                    onChange={(e) => setTestMarks(e.target.value)}
                    className={FIELD}
                  />
                  {/* FIX(M5): live reconciliation so the declared total cannot
                    silently disagree with the paper. */}
                  <p className="text-xs mt-1 text-slate-500">
                    {selectedQuestionIds.length} selected ×{' '}
                    {marksPerQuestion || '0'} ={' '}
                    <span
                      className={
                        Number(testMarks) ===
                        selectedQuestionIds.length *
                          Number(marksPerQuestion || 0)
                          ? 'text-emerald-400 font-bold'
                          : 'text-amber-400 font-bold'
                      }
                    >
                      {selectedQuestionIds.length *
                        Number(marksPerQuestion || 0)}
                    </span>{' '}
                    {Number(testMarks) !==
                    selectedQuestionIds.length * Number(marksPerQuestion || 0)
                      ? '— will be corrected on publish'
                      : ''}
                  </p>
                </div>
                <div>
                  <label htmlFor="ct-mpq" className={FIELD_LABEL}>
                    Marks per question
                  </label>
                  <input
                    id="ct-mpq"
                    type="number"
                    min={1}
                    value={marksPerQuestion}
                    onChange={(e) => setMarksPerQuestion(e.target.value)}
                    className={FIELD}
                  />
                </div>
                <div>
                  <label
                    htmlFor="ct-negative"
                    className={FIELD_LABEL}
                  >
                    Negative marks
                  </label>
                  <input
                    id="ct-negative"
                    type="number"
                    min={0}
                    step="0.25"
                    value={negativeMarks}
                    onChange={(e) => setNegativeMarks(e.target.value)}
                    className={FIELD}
                  />
                  {/* FIX(m7): negative marking was hardcoded to 0 with no control,
                    yet JEE Main/Advanced papers have it. */}
                  <p className="text-xs text-slate-500 mt-1">
                    0 for CBSE-style papers.
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="target-exam-2"
                    className={FIELD_LABEL}
                  >
                    Target Exam
                  </label>
                  <select
                    id="target-exam-2"
                    value={testExam}
                    onChange={(e: any) => setTestExam(e.target.value)}
                    className={FIELD}
                  >
                    {availableExams.map((ex) => (
                      <option key={ex} value={ex}>
                        {ex}
                      </option>
                    ))}
                    <option value={NEW_EXAM_CHOICE}>➕ New exam…</option>
                  </select>
                  {testExam === NEW_EXAM_CHOICE && (
                    <input
                      aria-label="New exam name"
                      value={customTestExam}
                      onChange={(e) => setCustomTestExam(e.target.value)}
                      maxLength={MAX_EXAM_NAME_LENGTH}
                      placeholder="e.g. WBJEE, CUET"
                      className={`mt-1 ${FIELD}`}
                    />
                  )}
                </div>
                <div>
                  <label
                    htmlFor="test-type"
                    className={FIELD_LABEL}
                  >
                    Test Type
                  </label>
                  <select
                    id="test-type"
                    value={testType}
                    onChange={(e: any) => setTestType(e.target.value)}
                    className={FIELD}
                  >
                    <option>Full Mock</option>
                    <option>Chapter Test</option>
                    <option>Topic Test</option>
                    <option>Part Test</option>
                    <option>PYQ Paper</option>
                    <option>Institution Assessment</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="subject"
                    className={FIELD_LABEL}
                  >
                    Subject
                  </label>
                  <select
                    id="subject"
                    value={testSubject}
                    onChange={(e: any) => setTestSubject(e.target.value)}
                    className={FIELD}
                  >
                    <option>Physics</option>
                    <option>Chemistry</option>
                    <option>Mathematics</option>
                    <option>Biology</option>
                    <option>Science</option>
                    <option>All</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="ct-target-class"
                    className={FIELD_LABEL}
                  >
                    Target Class
                  </label>
                  <select
                    id="ct-target-class"
                    value={testClass}
                    onChange={(e) => setTestClass(e.target.value)}
                    className={FIELD}
                  >
                    {[
                      'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
                      'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
                      'Class 11', 'Class 12', 'Dropper',
                    ].map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
                {currentUser.institutionId && (
                  <div>
                    <label
                      htmlFor="ct-visibility"
                      className={FIELD_LABEL}
                    >
                      Visibility
                    </label>
                    <select
                      id="ct-visibility"
                      value={testVisibility}
                      onChange={(e) =>
                        setTestVisibility(e.target.value as 'school' | 'public')
                      }
                      className={FIELD}
                    >
                      <option value="school">My School / Batches</option>
                      <option value="public">Public Test Series</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3 mb-4 [&>*]:min-w-0">
                <label
                  htmlFor="series-title"
                  className="block text-xs text-slate-400"
                >
                  Series name (optional)
                  <input
                    id="series-title"
                    className={FIELD}
                    value={seriesTitle}
                    maxLength={100}
                    placeholder="e.g. JEE 2027 complete preparation"
                    onChange={(e) => setSeriesTitle(e.target.value)}
                  />
                </label>
                <label
                  htmlFor="series-scheduled-at"
                  className="block text-xs text-slate-400"
                >
                  Recommended practice date (optional)
                  <input
                    id="series-scheduled-at"
                    className={FIELD}
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                </label>
              </div>
              {/* Question picker */}
              {/* FIX(M16): this was a <label> heading a checkbox list — a label
                with no single control to bind to. Expose it as a named group so
                assistive tech announces the heading with the list. */}
              <div role="group" aria-labelledby="ct-question-picker">
                <span
                  id="ct-question-picker"
                  className={FIELD_LABEL}
                >
                  Select questions to include ({questions.length} in bank)
                </span>
                <input
                  type="search"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search subject, chapter, topic or text…"
                  aria-label="Search question bank"
                  className="w-full mb-2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                />
                {pickerRows.hidden > 0 && (
                  <p className="text-xs text-slate-500 mb-1">
                    Showing first {pickerRows.rows.length} of {pickerRows.total} — refine the search to find others.
                  </p>
                )}
                <div className="max-h-72 overflow-y-auto round-lg border border-slate-800 rounded-lg divide-y divide-slate-800">
                  {pickerRows.rows.map((q) => (
                    <label
                      key={q.id}
                      className={`flex items-start gap-3 p-3 cursor-pointer transition ${selectedQuestionIds.includes(q.id) ? 'bg-blue-600/10' : 'hover:bg-slate-800/50'}`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedQuestionIds.includes(q.id)}
                        onChange={() => toggleQuestionSelection(q.id)}
                        className="mt-0.5 accent-blue-500"
                      />
                      <span className="flex-1">
                        <span className="text-xs text-slate-300 font-semibold">
                          {q.subject} · {q.chapter}
                        </span>
                        <div className="text-xs text-slate-400 mt-0.5 line-clamp-2 max-h-20 overflow-hidden">
                          <RichText text={q.questionText} />
                        </div>
                      </span>
                    </label>
                  ))}
                  {questions.length === 0 && (
                    <p className="p-3 text-xs text-slate-500">
                      Question bank is empty. Add questions first via "+ Add
                      Question / PYQ".
                    </p>
                  )}
                </div>
              </div>

              <Button variant="primary" type="submit" disabled={isPublishing}>
                {isPublishing ? 'Publishing…' : 'Publish Test to Test Series'}
              </Button>
            </form>

            {/* My published tests — the author can withdraw one for real.
              `deleteTest` enforces ownership (author or institution admin),
              soft-deletes in Supabase mode and writes an admin audit row. */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-300 tracking-wide">
                  My Published Tests ({myTests.length})
                </h3>
                {testDeleteMsg && (
                  <span className="text-xs text-amber-300">
                    {testDeleteMsg}
                  </span>
                )}
              </div>

              {myTests.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nothing published by you yet. Compose a test above and it will
                  appear here.
                </p>
              ) : (
                <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 overflow-hidden">
                  {myTests.map((t) => {
                    const attempts = (testAttempts || []).filter(
                      (a) => a.testId === t.id,
                    ).length;
                    return (
                      <div
                        key={t.id}
                        className="p-3 bg-slate-900/70 hover:bg-slate-800/60 transition"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {t.title}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {t.targetExam} · {t.testType} ·{' '}
                              {t.durationMinutes} min · {attempts} attempt
                              {attempts === 1 ? '' : 's'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {/* FIX(T-003): edit in place — previously the only way to
                            change a published test was Delete and rebuild it. */}
                            {editingTestId !== t.id && (
                              <Button variant="secondary" onClick={() => startEditTest(t)} title="Edit this test">
                                Edit
                              </Button>
                            )}
                            <Button variant="secondary" onClick={() => startCBTTest(t)} title="Preview this test in the CBT engine">
                              Preview
                            </Button>
                            {pendingDeleteTestId === t.id ? (
                              <>
                                <Button variant="danger" onClick={() => confirmDeleteTest(t.id)}>
                                  Confirm
                                </Button>
                                <Button variant="secondary" onClick={() => setPendingDeleteTestId(null)}>
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Button variant="danger" onClick={() => setPendingDeleteTestId(t.id)} title="Withdraw this test from the series">
                                Delete
                              </Button>
                            )}
                          </div>
                        </div>

                        {editingTestId === t.id && (
                          <div className="mt-3 pt-3 border-t border-slate-800 space-y-3">
                            <label
                              className="block"
                              htmlFor={`et-title-${t.id}`}
                            >
                              <span className={FIELD_LABEL}>
                                Test title
                              </span>
                              <input
                                id={`et-title-${t.id}`}
                                maxLength={120}
                                value={editT.title}
                                onChange={(e) =>
                                  setEditT((p) => ({
                                    ...p,
                                    title: e.target.value,
                                  }))
                                }
                                className={FIELD}
                              />
                            </label>
                            <div className="grid grid-cols-3 gap-3 [&>*]:min-w-0">
                              <label
                                className="block"
                                htmlFor={`et-duration-${t.id}`}
                              >
                                <span className={FIELD_LABEL}>
                                  Duration (min)
                                </span>
                                <input
                                  id={`et-duration-${t.id}`}
                                  type="number"
                                  min={1}
                                  value={editT.durationMinutes}
                                  onChange={(e) =>
                                    setEditT((p) => ({
                                      ...p,
                                      durationMinutes: Number(e.target.value),
                                    }))
                                  }
                                  className={FIELD}
                                />
                              </label>
                              <label
                                className="block"
                                htmlFor={`et-marks-${t.id}`}
                              >
                                <span className={FIELD_LABEL}>
                                  Total marks
                                </span>
                                <input
                                  id={`et-marks-${t.id}`}
                                  type="number"
                                  min={0}
                                  value={editT.totalMarks}
                                  onChange={(e) =>
                                    setEditT((p) => ({
                                      ...p,
                                      totalMarks: Number(e.target.value),
                                    }))
                                  }
                                  className={FIELD}
                                />
                              </label>
                              <label
                                className="block"
                                htmlFor={`et-difficulty-${t.id}`}
                              >
                                <span className={FIELD_LABEL}>
                                  Difficulty
                                </span>
                                <select
                                  id={`et-difficulty-${t.id}`}
                                  value={editT.difficulty}
                                  onChange={(e) =>
                                    setEditT((p) => ({
                                      ...p,
                                      difficulty: e.target
                                        .value as Test['difficulty'],
                                    }))
                                  }
                                  className={FIELD}
                                >
                                  <option value="Easy">Easy</option>
                                  <option value="Moderate">Moderate</option>
                                  <option value="Challenging">
                                    Challenging
                                  </option>
                                </select>
                              </label>
                            </div>
                            <p className="text-xs text-slate-500">
                              The {t.questions?.length ?? 0} question
                              {t.questions?.length === 1 ? '' : 's'} and all
                              recorded attempts stay as they are.
                            </p>
                            <div className="flex items-center gap-2">
                              <Button variant="success" className="flex-1" onClick={saveTestEdit} title="Save the changes to this test">
                                Save changes
                              </Button>
                              <Button variant="secondary" className="flex-1" onClick={() => setEditingTestId(null)} title="Discard the changes">
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 3: Marketplace */}
        {activeTab === 'marketplace' && (
          <div className="space-y-4">
            {/* Every other tab opens with a heading that says where you are;
                this one opened straight onto a yellow advisory banner, so the
                tab read as an error state rather than a section. */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-purple-400" />
                <span>Marketplace</span>
              </h2>
              <span className="text-xs text-slate-400">
                Apne notes aur books portal par bech sakte ho
              </span>
            </div>

            {/* Book Store (2026-09-24): yahan ki listings portal ke liye hain.
                Paid book bechne ke liye class/subject/chapter ke saath Library se
                publish hota hai — ek hi jagah se sab jagah (Study, PYQ, Store). */}
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-amber-200">
                Book Store me bechna hai (free ya paid)? Library me class → subject →
                chapter ke saath publish karo — wahi listing Study, PYQ aur Store sab
                jagah dikhegi, aur bikri/earning "Meri Books / Bikri" me.
              </span>
              <Button
                variant="primary"
                className="ml-auto"
                type="button"
                onClick={() => {
                  // Sirf Library kholna kaafi nahi tha — publish ka mauka andar
                  // chhupe toggle ke peeche tha. Intent bhejte hain to publish
                  // panel khula milega (Book type chuna hua).
                  setLibraryManageIntent({ contentType: 'Book', publishToStore: true });
                  setCurrentView('ncert' as never);
                }}
              >
                Nayi book publish karo
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide">
                Marketplace Listings (
                {
                  marketplaceItems.filter((i) => i.authorId === currentUser.id)
                    .length
                }{' '}
                by you · {marketplaceItems.length} total)
              </h2>
              {/* FIX(T-004): surfaces the edit result — a silent failure here would
                look exactly like a button that does nothing. */}
              {itemMsg && (
                <span
                  role="status"
                  className="text-xs font-semibold text-emerald-300"
                >
                  {itemMsg}
                </span>
              )}
              <Button variant="primary" onClick={() => setShowAddResource((v) => !v)}>
                {showAddResource ? 'Cancel' : '+ Add New Resource'}
              </Button>
            </div>

            {/* FIX(T-010): search the listings, matching the student marketplace. */}
            {marketplaceItems.length > 0 && (
              <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5">
                <Search className="w-4 h-4 text-slate-500 shrink-0" />
                <label htmlFor="listing-search" className="sr-only">
                  Search your marketplace listings
                </label>
                <input
                  id="listing-search"
                  type="search"
                  value={listingSearch}
                  onChange={(e) => setListingSearch(e.target.value)}
                  placeholder="Search listings by title, tag, type or author…"
                  className="bg-transparent text-sm text-slate-200 placeholder:text-slate-500 outline-none flex-1 min-w-0"
                />
                {listingSearch && (
                  <Button variant="ghost" onClick={() => setListingSearch('')} aria-label="Clear listing search" title="Clear listing search">
                    <X className="w-4 h-4" />
                  </Button>
                )}
                <span className="text-xs text-slate-500 shrink-0">
                  {visibleListings.length}/{marketplaceItems.length}
                </span>
              </div>
            )}

            {/* FIX(C4): the marketplace tab rendered no message area whatsoever.
              handleAddResource() wrote its validation errors into `savedMsg`,
              which only exists inside the create-question tab — so a rejected
              publish (including the default 'Free' price and a bad URL) was
              completely invisible and the button looked dead. */}
            {resMsg && (
              <div
                role={resMsgKind === 'error' ? 'alert' : 'status'}
                className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
                  resMsgKind === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {resMsgKind === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{resMsg}</span>
              </div>
            )}

            {/* Add resource form (real, functional) */}
            {showAddResource && (
              <form
                onSubmit={handleAddResource}
                className="p-4 rounded-xl bg-slate-900 border border-slate-700 space-y-3 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>*]:min-w-0">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="resource-title"
                      className={FIELD_LABEL}
                    >
                      Resource Title
                    </label>
                    <input
                      id="resource-title"
                      type="text"
                      maxLength={120}
                      value={resTitle}
                      onChange={(e) => setResTitle(e.target.value)}
                      placeholder="e.g. Rotational Motion Formula Sheet"
                      className={FIELD}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="tag" className={FIELD_LABEL}>
                      Tag
                    </label>
                    <input
                      id="tag"
                      type="text"
                      maxLength={40}
                      value={resTag}
                      onChange={(e) => setResTag(e.target.value)}
                      placeholder="e.g. JEE Main"
                      className={FIELD}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mr-price"
                      className={FIELD_LABEL}
                    >
                      Price
                    </label>
                    <input
                      id="mr-price"
                      type="text"
                      value={resPrice}
                      onChange={(e) => setResPrice(e.target.value)}
                      placeholder="Empty = free · or ₹299"
                      className={FIELD}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="file-link-url-optional"
                      className={FIELD_LABEL}
                    >
                      File / link URL (optional)
                    </label>
                    <input
                      id="file-link-url-optional"
                      type="url"
                      maxLength={400}
                      value={resUrl}
                      onChange={(e) => setResUrl(e.target.value)}
                      placeholder="https://… — students open this from their library"
                      className={FIELD}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="content-type"
                      className={FIELD_LABEL}
                    >
                      Content Type
                    </label>
                    <select
                      id="content-type"
                      value={resType}
                      onChange={(e: any) => setResType(e.target.value)}
                      className={FIELD}
                    >
                      <option>Notes</option>
                      <option>Guide</option>
                      <option>Concept Map</option>
                      <option>Formula Sheet</option>
                      <option>Practice Set</option>
                      <option>Course</option>
                      <option>Test Series</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="res-class"
                      className={FIELD_LABEL}
                    >
                      Class
                    </label>
                    <select
                      id="res-class"
                      value={resClass}
                      onChange={(e) => setResClass(e.target.value)}
                      className={FIELD}
                    >
                      {[
                        'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
                        'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
                        'Class 11', 'Class 12',
                      ].map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="res-subject"
                      className={FIELD_LABEL}
                    >
                      Subject
                    </label>
                    <select
                      id="res-subject"
                      value={resSubject}
                      onChange={(e) => setResSubject(e.target.value)}
                      className={FIELD}
                    >
                      <option value="Physics">Physics</option>
                      <option value="Chemistry">Chemistry</option>
                      <option value="Mathematics">Mathematics</option>
                      <option value="Biology">Biology</option>
                      <option value="Science">Science</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="res-chapter"
                      className={FIELD_LABEL}
                    >
                      Chapter (optional)
                    </label>
                    <input
                      id="res-chapter"
                      type="text"
                      maxLength={120}
                      value={resChapter}
                      onChange={(e) => setResChapter(e.target.value)}
                      placeholder="e.g. Ray Optics"
                      className={FIELD}
                    />
                  </div>
                  {currentUser.institutionId && (
                    <div>
                      <label
                        htmlFor="res-audience"
                        className={FIELD_LABEL}
                      >
                        Audience
                      </label>
                      <select
                        id="res-audience"
                        value={resAudience}
                        onChange={(e) =>
                          setResAudience(e.target.value as 'school' | 'global')
                        }
                        className={FIELD}
                      >
                        <option value="school">My School Only</option>
                        <option value="global">Global (All Students)</option>
                      </select>
                    </div>
                  )}
                </div>
                <Button variant="primary" type="submit">
                  Publish Resource
                </Button>
                {/* FIX(C4): publishing gave no confirmation either way. */}
                <p className="text-xs text-slate-500">
                  Leave Price empty to list it as free. A number like{' '}
                  <span className="font-mono">299</span> or{' '}
                  <span className="font-mono">₹299</span> sets a price.
                </p>
              </form>
            )}

            <StaggerList className="grid grid-cols-1 md:grid-cols-3 gap-4 [&>*]:min-w-0">
              {visibleListings.map((item) => (
                <StaggerItem key={item.id}>
                  <AnimatedCard className="p-4 rounded-2xl bg-slate-900 shadow-sm space-y-3">
                    <div className="flex items-start justify-between">
                      <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold border border-purple-500/30">
                        {item.tag}
                      </span>
                      <span className="text-xs font-bold text-emerald-400">
                        {item.price}
                      </span>
                    </div>

                    <h3 className="text-xs font-bold text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      by {item.authorName}
                      {item.authorId === currentUser.id ? ' (you)' : ''} ·{' '}
                      {item.contentType}
                      {item.url ? '' : ' · no file attached'}
                    </p>

                    <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800">
                      <span>{item.downloads} downloads</span>
                      <span className="flex items-center gap-1 text-amber-400 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        {item.rating}
                      </span>
                    </div>
                    {/* Only the author can edit or unlist their own item.
                    FIX(T-004): Edit joins Remove — a wrong price or typo used to
                    force a Remove + re-list, which reset downloads and rating. */}
                    {item.authorId === currentUser.id ? (
                      editingItemId === item.id ? (
                        <div className="space-y-2 pt-2 border-t border-slate-800">
                          <label
                            className="block"
                            htmlFor={`ei-title-${item.id}`}
                          >
                            <span className={FIELD_LABEL}>
                              Title
                            </span>
                            <input
                              id={`ei-title-${item.id}`}
                              maxLength={120}
                              value={editItem.title}
                              onChange={(e) =>
                                setEditItem((p) => ({
                                  ...p,
                                  title: e.target.value,
                                }))
                              }
                              className={FIELD_SM}
                            />
                          </label>
                          <div className="grid grid-cols-2 gap-2 [&>*]:min-w-0">
                            <label
                              className="block"
                              htmlFor={`ei-price-${item.id}`}
                            >
                              <span className={FIELD_LABEL}>
                                Price (blank = Free)
                              </span>
                              <input
                                id={`ei-price-${item.id}`}
                                value={editItem.price}
                                onChange={(e) =>
                                  setEditItem((p) => ({
                                    ...p,
                                    price: e.target.value,
                                  }))
                                }
                                placeholder="Free"
                                className={FIELD_SM}
                              />
                            </label>
                            <label
                              className="block"
                              htmlFor={`ei-tag-${item.id}`}
                            >
                              <span className={FIELD_LABEL}>
                                Tag
                              </span>
                              <input
                                id={`ei-tag-${item.id}`}
                                maxLength={40}
                                value={editItem.tag}
                                onChange={(e) =>
                                  setEditItem((p) => ({
                                    ...p,
                                    tag: e.target.value,
                                  }))
                                }
                                className={FIELD_SM}
                              />
                            </label>
                          </div>
                          <label
                            className="block"
                            htmlFor={`ei-type-${item.id}`}
                          >
                            <span className={FIELD_LABEL}>
                              Content type
                            </span>
                            <select
                              id={`ei-type-${item.id}`}
                              value={editItem.contentType}
                              onChange={(e) =>
                                setEditItem((p) => ({
                                  ...p,
                                  contentType: e.target
                                    .value as ResourceItem['contentType'],
                                }))
                              }
                              className={FIELD_SM}
                            >
                              <option value="Notes">Notes</option>
                              <option value="Course">Course</option>
                              <option value="Test Series">Test Series</option>
                              <option value="Formula Sheet">
                                Formula Sheet
                              </option>
                              <option value="Practice Set">Practice Set</option>
                            </select>
                          </label>
                          <div className="flex items-center gap-2">
                            <Button variant="success" className="flex-1" onClick={saveItemEdit} title="Save the changes to this listing">
                              Save
                            </Button>
                            <Button variant="secondary" className="flex-1" onClick={() => setEditingItemId(null)} title="Discard the changes">
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Button variant="secondary" className="flex-1" onClick={() => startEditItem(item)} title="Edit this listing">
                            Edit
                          </Button>
                          <Button variant="danger" className="flex-1" onClick={() => removeMarketplaceItem(item.id)} title="Unlist this resource">
                            Remove
                          </Button>
                        </div>
                      )
                    ) : (
                      <p className="text-xs text-slate-500 text-center">
                        Listed by another creator — read-only for you.
                      </p>
                    )}
                  </AnimatedCard>
                </StaggerItem>
              ))}
              {marketplaceItems.length === 0 && (
                <p className="col-span-3 text-slate-500 text-xs">
                  No resources yet. Click "+ Add New Resource" to publish your
                  first one.
                </p>
              )}
              {marketplaceItems.length > 0 && visibleListings.length === 0 && (
                <p className="col-span-3 text-slate-500 text-xs">
                  No listing matches “{listingSearch}”.{' '}
                  <Button variant="ghost" onClick={() => setListingSearch('')}>
                    Clear the search
                  </Button>
                </p>
              )}
            </StaggerList>
          </div>
        )}
      </div>
    </PageLoadFade>
  );
};
