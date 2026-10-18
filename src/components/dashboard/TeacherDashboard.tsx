import React, { useState } from 'react';
import { useHydratedQuestions } from '../../lib/useHydratedQuestions';
import { useApp } from '../../context/AppContext';
import type { AppView } from '../../context/AppContext';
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
/* Template form vocabulary. Every teacher form now uses the Gradebook
   control styling (Bootstrap `form-control` / `form-select` scoped under
   `.gb-portal`), not the old slate/purple dashboard fields. */
const FIELD_BASE = 'form-control';
const FIELD = FIELD_BASE;
/** Computed, read-back values (auto-reconciled total marks). */
const FIELD_TOTAL = 'form-control gb-field-total';
/** Server/derived values the teacher may read but not type into. */
const FIELD_READONLY = 'form-control gb-field-readonly';
/** Dense variant for the inline edit rows inside a list item. */
const FIELD_SM = 'form-control form-control-sm';
/** The one label style above a field (12px floor, quiet, consistent gap). */
const FIELD_LABEL = 'toolbar-label';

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
// Gradebook design layer (scoped to .gb-portal) + the shell and overview that
// use it. The CSS is lazy-loaded with this chunk and cannot leak into the rest
// of the app — every selector carries the .gb-portal prefix.
import '../../styles/teacherPortal.css';
import '../../styles/teacherPortalExtras.css';
import TeacherPortalShell, { type TeacherTab } from '../teacher/TeacherPortalShell';
import TeacherOverview from '../teacher/TeacherOverview';
import TeacherPageHead from '../teacher/TeacherPageHead';
import TeacherQuestionBank from '../teacher/TeacherQuestionBank';
import TeacherGradebook from '../teacher/TeacherGradebook';
import TeacherAttendance from '../teacher/TeacherAttendance';
import TeacherAssignments from '../teacher/TeacherAssignments';
import TeacherBatches from '../teacher/TeacherBatches';
import TeacherDoubts from '../teacher/TeacherDoubts';

interface TeacherDashboardProps {
  /**
   * A shared screen opened from the desk's own sidebar (community, library,
   * store, syllabus, chat…). The desk keeps its cream frame and renders this
   * screen in the page slot instead of the tab panels, so a teacher never drops
   * back into the old dark shell half-way through a click.
   */
  embeddedContent?: React.ReactNode;
  /** The view inside `embeddedContent`; null for the normal tabbed desk. */
  embeddedView?: string;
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
  embeddedContent,
  embeddedView,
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

  const [activeTab, setActiveTab] = useState<TeacherTab>((initialTab || 'overview') as TeacherTab);

  /** Topbar class filter — a real batch, or '' for "All batches". */
  const [batchFilter, setBatchFilter] = useState('');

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
      <TeacherPortalShell
        activeTab={activeTab as TeacherTab}
        activeView={(embeddedView as AppView | undefined) || null}
        onTabChange={(tab) => setActiveTab(tab)}
        onOpenChat={(channelId) => {
          if (channelId) setActiveChannelId(channelId);
          setCurrentView('doubt-chat');
        }}
        onOpenView={(view) => setCurrentView(view)}
        batches={myBatches}
        students={myBatchStudents}
        questions={myQuestionList}
        tests={myTests}
        doubts={openDoubts.map((channel) => ({
          id: channel.id,
          title: channel.title,
          studentName: channel.studentName,
          subject: channel.subject,
          lastMessage: channel.lastMessage,
          lastMessageTime: channel.lastMessageTime,
        }))}
        listings={myListings}
        isFounder={isFounder}
        institutionName={isLinkedToInstitution ? linkedInstitutionName : ''}
        isLinkedToInstitution={isLinkedToInstitution}
        batchFilter={batchFilter}
        onBatchFilterChange={setBatchFilter}
      >
        {embeddedContent ? (
          /* Rendered straight into the desk's page slot: `.gb-portal` already
             carries the template's page/card/chip/table rules under its own
             scope, so the screen keeps the cream sheet without nesting a
             second portal wrapper (which would repaint a white block and
             re-run the Bootstrap reset inside the desk). */
          <div className="gb-embedded" data-embedded-view={embeddedView || ''}>
            {embeddedContent}
          </div>
        ) : null}

        {!embeddedContent && activeTab === 'overview' && (
          <TeacherOverview
            currentUser={currentUser}
            isLinkedToInstitution={isLinkedToInstitution}
            institutionName={linkedInstitutionName}
            institutionStudents={institution.totalStudents}
            institutionStudentsLabel={
              institution.totalStudents === 1 ? 'Student' : 'Students'
            }
            batches={myBatches}
            students={myBatchStudents}
            questions={myQuestionList}
            tests={myTests}
            attempts={testAttempts || []}
            doubts={openDoubts.map((channel) => ({
              id: channel.id,
              title: channel.title,
              studentName: channel.studentName,
              subject: channel.subject,
              lastMessage: channel.lastMessage,
              lastMessageTime: channel.lastMessageTime,
            }))}
            doubtChannels={myDoubtChannels}
            listings={myListings.length}
            reviewCount={myReviewCount}
            avgRating={myAvgRating}
            reviewLabel={`${myReviewCount} Verified Student Review${
              myReviewCount === 1 ? '' : 's'
            }`}
            goTo={(tab) => setActiveTab(tab)}
            openChat={(channelId) => {
              if (channelId) setActiveChannelId(channelId);
              setCurrentView('doubt-chat');
            }}
            openGroups={() => setCurrentView('study-groups' as never)}
            openSyllabus={() => setCurrentView('syllabus' as never)}
            openLibrary={() => setCurrentView('ncert' as never)}
            publishBook={() => {
              // Same hand-off the desk has always used: open the Library with
              // the publish panel already on "Book" (Library + Store + Study).
              setLibraryManageIntent({ contentType: 'Book', publishToStore: true });
              setCurrentView('ncert' as never);
            }}
            // A teacher opens their own test desk here. The student catalogue
            // (`test-series`) is where a LEARNER sits a paper — sending a
            // faculty member there gave them "Start test" buttons on public
            // mock papers, which is not theirs to take.
            openClassroomTests={() => setActiveTab('create-test')}
            previewTest={(test) => startCBTTest(test)}
            founderSlot={<BecomeFounderCard />}
          />
        )}

        {/*
          Tab bar — the desk's own navigation.

          The redesign moved the portal onto its own shell, which dropped this
          row: every screen stayed reachable from the sidebar, but the in-page
          tabs a teacher actually clicks were gone. Restored here in the
          template's segmented-control styling, same seven destinations as
          before plus the three new ones (gradebook, attendance, assignments).

          The rows still follow the teaching caps: an institute account that
          also teaches only sees the halves its designation grants, so a tab can
          never lead to a screen the guard would bounce.
        */}
        {!embeddedContent && <div className="gb-tabbar">
          <div className="seg seg-sm" role="tablist" aria-label="Faculty portal sections">
            {([
              { id: 'overview', label: 'Dashboard', count: null as number | null, cap: null },
              { id: 'batches', label: 'My Batches', count: myBatches.length || null, cap: null },
              { id: 'create-question', label: 'Add Question', count: null, cap: 'T1' as TeachCap },
              { id: 'my-questions', label: 'Question Bank', count: myQuestions || null, cap: 'T1' as TeachCap },
              { id: 'create-test', label: 'Create Test', count: null, cap: 'T2' as TeachCap },
              { id: 'gradebook', label: 'Gradebook', count: null, cap: 'T2' as TeachCap },
              { id: 'attendance', label: 'Attendance', count: null, cap: 'T3' as TeachCap },
              { id: 'assignments', label: 'Assignments', count: null, cap: 'T2' as TeachCap },
              { id: 'doubts', label: 'Doubts', count: openDoubts.length || null, cap: 'T3' as TeachCap },
              { id: 'marketplace', label: 'Marketplace', count: myListings.length || null, cap: 'T4' as TeachCap },
            ] as const)
              .filter((tab) => !tab.cap || canTeach(tab.cap))
              .map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  className="seg-btn"
                  aria-selected={activeTab === tab.id}
                  aria-current={activeTab === tab.id ? 'true' : undefined}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                  {tab.count != null && <span className="gb-tab-count">{tab.count}</span>}
                </button>
              ))}
          </div>
        </div>}

        {!embeddedContent && activeTab !== 'overview' && (
          <TeacherPageHead
            tab={activeTab as TeacherTab}
            institutionName={isLinkedToInstitution ? linkedInstitutionName : ''}
            counts={{
              batches: myBatches.length,
              students: myBatchStudentCount,
              questions: myQuestions,
              tests: myTests.length,
              doubts: openDoubts.length,
              listings: myListings.length,
            }}
          />
        )}

        {/* Tab: Batches */}
        {!embeddedContent && activeTab === 'batches' && (
          <TeacherBatches
            batches={
              myBatches.length
                ? myBatches
                : isLinkedToInstitution
                  ? institution.batches.filter(
                      (batch) => batch.teacherId === currentUser.id || !batch.teacherId,
                    )
                  : []
            }
            students={myBatchStudents}
            tests={myTests}
            isLinkedToInstitution={isLinkedToInstitution}
            institutionName={linkedInstitutionName || institution.name}
            independentNote={
              'You are not attached to an institution, so there is no campus roster to show. ' +
              'Your institution admin creates batches and adds your School-Connect ID to their faculty; ' +
              'their batches and students appear here once that happens. Meanwhile you can still ' +
              'Message a student or parent by ID and teach them directly.'
            }
            independentActionLabel="Message a student or parent by ID"
            batchFilter={batchFilter}
            onClearFilter={() => setBatchFilter('')}
            onAssignDrill={(batch) => {
              setTestTitle(`${batch.name} — Practice Drill`);
              setActiveTab('create-test');
            }}
            onOpenChat={() => setCurrentView('doubt-chat')}
            onOpenDoubts={() => setActiveTab('doubts')}
          />
        )}

        {/* Tab: Gradebook (derived from submitted attempts) */}
        {!embeddedContent && activeTab === 'gradebook' && (
          <TeacherGradebook
            batches={
              myBatches.length
                ? myBatches
                : isLinkedToInstitution
                  ? institution.batches.filter(
                      (batch) => batch.teacherId === currentUser.id || !batch.teacherId,
                    )
                  : []
            }
            students={myBatchStudents}
            tests={myTests}
            attempts={testAttempts || []}
          />
        )}

        {/* Tab: Attendance register (per-account local record) */}
        {!embeddedContent && activeTab === 'attendance' && (
          <TeacherAttendance
            batches={
              myBatches.length
                ? myBatches
                : isLinkedToInstitution
                  ? institution.batches.filter(
                      (batch) => batch.teacherId === currentUser.id || !batch.teacherId,
                    )
                  : []
            }
            students={myBatchStudents}
          />
        )}

        {/* Tab: Assignments + rubric */}
        {!embeddedContent && activeTab === 'assignments' && (
          <TeacherAssignments
            batches={
              myBatches.length
                ? myBatches
                : isLinkedToInstitution
                  ? institution.batches.filter(
                      (batch) => batch.teacherId === currentUser.id || !batch.teacherId,
                    )
                  : []
            }
            students={myBatchStudents}
          />
        )}

        {/* Tab: Doubts */}
        {!embeddedContent && activeTab === 'doubts' && (
          <TeacherDoubts
            doubts={openDoubts.map((channel) => ({
              id: channel.id,
              title: channel.title,
              studentName: channel.studentName,
              subject: channel.subject,
              lastMessage: channel.lastMessage,
              lastMessageTime: channel.lastMessageTime,
            }))}
            totalThreads={myDoubtChannels.length}
            onReply={(channelId) => {
              setActiveChannelId(channelId);
              setCurrentView('doubt-chat');
            }}
            onStartChat={() => setCurrentView('doubt-chat')}
          />
        )}

        {/* Tab 2: Create Question Form */}
        {!embeddedContent && activeTab === 'create-question' && (
          <div className="card-desk gb-form-card">
            <h2 className="card-title gb-form-title">
              <Plus className="ic" />
              <span>Question details</span>
            </h2>

            {/* FIX(M9): this banner was hardcoded emerald + CheckCircle2 even
              when savedMsg held a validation ERROR, so a rejection looked like
              a success. Colour and icon now follow the message kind. */}
            {savedMsg && (
              <div
                role={savedMsgKind === 'error' ? 'alert' : 'status'}
                className={`gb-banner ${savedMsgKind === 'error' ? 'is-red' : 'is-ok'}`}
              >
                {savedMsgKind === 'error' ? (
                  <AlertCircle className="ic" />
                ) : (
                  <CheckCircle2 className="ic" />
                )}
                <span>{savedMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateQuestion} className="gb-form">
              <div className="gb-form-grid gb-form-grid-4">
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
                  <p className="gb-field-help">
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

              <div className="gb-form-grid gb-form-grid-2">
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
                <p className="gb-field-help">
                  Repo image: <code className="gb-code">![diagram](/question-assets/folder/file.png)</code>. GitHub par file ko <code>public/question-assets/</code> mein rakhein; yahi syntax options aur solution mein bhi chalega.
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
                  <p className="gb-field-help">
                    Multiple Correct: tick one or more correct options below.
                    Grading follows the WBJEE Category III rule — full marks for
                    the complete set, partial marks for a correct subset, zero
                    (no negative) if a wrong option is ticked.
                  </p>
                )}
                {newQuestionType === 'assertion_reason' && (
                  <p className="gb-field-help">
                    Assertion–Reason uses the four standard choices (locked).
                    Put both the Assertion (A) and the Reason (R) in the
                    Question Text.
                  </p>
                )}
              </div>

              {newQuestionType === 'numerical' ? (
                <div className="gb-form-grid gb-form-grid-2">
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
                <div className="gb-form-grid gb-form-grid-2">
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

              <div className="gb-form-grid gb-form-grid-2">
                {newQuestionType === 'multi_correct' ? (
                  <div>
                    <span className={FIELD_LABEL}>Correct Options (tick every correct one)</span>
                    <div className="gb-form-actions">
                      {[opt1, opt2, opt3, opt4].map((opt, idx) => (
                        <label
                          key={idx}
                          htmlFor={`correct-option-${idx}`}
                          className="gb-check-inline"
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
                          <span className="gb-mono">{String.fromCharCode(65 + idx)}</span>
                          {opt.trim() ? <div className="gb-cell-clamp"><RichText text={opt} /></div> : null}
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
                <div className="gb-form-preview">
                  <p className="card-eyebrow">Preview — student ko aise dikhega</p>
                  {newQuestionText.trim() && <div className="gb-form-preview-q"><RichText text={newQuestionText} /></div>}
                  {newQuestionType !== 'numerical' && (
                    <div className="gb-form-preview-opts">
                      {[opt1, opt2, opt3, opt4].map((opt, idx) => opt.trim() ? (
                        <div key={idx} className="gb-opt-tile">
                          <span className="gb-opt-letter">{String.fromCharCode(65 + idx)}.</span>
                          <RichText text={opt} />
                        </div>
                      ) : null)}
                    </div>
                  )}
                  {explanation.trim() && (
                    <div className="gb-form-preview-expl">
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
        {!embeddedContent && activeTab === 'my-questions' && (
          <TeacherQuestionBank
            questions={myQuestionList}
            tests={myTests}
            onUpdate={updateQuestion}
            onDelete={deleteQuestion}
            onGoCreate={() => setActiveTab('create-question')}
          />
        )}

        {/* Tab: Create Test (compose from question bank) */}
        {!embeddedContent && activeTab === 'create-test' && (
          <div className="gb-stack">
            <div className="gb-row-between">
              <h2 className="card-title gb-form-title">
                <FileText className="ic" />
                <span>Test composer</span>
              </h2>
              <span className="gb-meta">
                {selectedQuestionIds.length} question(s) selected
              </span>
            </div>

            {/* No bank installer here. That panel seeds the SHARED exam bank
                (JEE Main / WBJEE papers, NEET-UG sets) for independent
                candidates — an admin/owner decision that lives in the admin
                console and the campus dashboard. A school teacher composes
                from their own questions, so the composer starts where their
                work does. */}

            {/* FIX(M9): same hardcoded-green problem as the question banner. */}
            {createTestMsg && (
              <div
                role={createTestMsgKind === 'error' ? 'alert' : 'status'}
                className={`gb-banner ${createTestMsgKind === 'error' ? 'is-red' : 'is-ok'}`}
              >
                {createTestMsg}
              </div>
            )}

            <form noValidate onSubmit={handleCreateTest} className="gb-stack-sm">
              <div className="gb-form-grid gb-form-grid-2">
                <div className="gb-col-span-2">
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
                  <p className="gb-field-help">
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
                  <p className="gb-note-tight">
                    {selectedQuestionIds.length} selected ×{' '}
                    {marksPerQuestion || '0'} ={' '}
                    <span
                      className={
                        Number(testMarks) ===
                        selectedQuestionIds.length *
                          Number(marksPerQuestion || 0)
                          ? 'gb-ok-text gb-bold'
                          : 'gb-warn-text gb-bold'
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
                  <p className="gb-field-help">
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

              <div className="gb-form-grid gb-form-grid-2 mb-4">
                <label
                  htmlFor="series-title"
                  className="toolbar-label"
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
                  className="toolbar-label"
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
                  className="form-control mb-2"
                />
                {pickerRows.hidden > 0 && (
                  <p className="gb-note-tight">
                    Showing first {pickerRows.rows.length} of {pickerRows.total} — refine the search to find others.
                  </p>
                )}
                <div className="gb-list">
                  {pickerRows.rows.map((q) => (
                    <label
                      key={q.id}
                      className={`gb-question-row${selectedQuestionIds.includes(q.id) ? ' is-selected' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedQuestionIds.includes(q.id)}
                        onChange={() => toggleQuestionSelection(q.id)}
                        className="gb-check"
                      />
                      <span className="gb-flex1">
                        <span className="gb-item-title">
                          {q.subject} · {q.chapter}
                        </span>
                        <div className="gb-meta-clamp">
                          <RichText text={q.questionText} />
                        </div>
                      </span>
                    </label>
                  ))}
                  {questions.length === 0 && (
                    <p className="gb-list-empty">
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
            <div className="gb-section">
              <div className="gb-row-between">
                <h3 className="gb-label-strong">
                  My Published Tests ({myTests.length})
                </h3>
                {testDeleteMsg && (
                  <span className="gb-warn-text">
                    {testDeleteMsg}
                  </span>
                )}
              </div>

              {myTests.length === 0 ? (
                <p className="gb-note">
                  Nothing published by you yet. Compose a test above and it will
                  appear here.
                </p>
              ) : (
                <div className="gb-list">
                  {myTests.map((t) => {
                    const attempts = (testAttempts || []).filter(
                      (a) => a.testId === t.id,
                    ).length;
                    return (
                      <div
                        key={t.id}
                        className="gb-list-row"
                      >
                        <div className="gb-row-between">
                          <div className="gb-min0">
                            <p className="gb-item-title">
                              {t.title}
                            </p>
                            <p className="gb-meta-tight">
                              {t.targetExam} · {t.testType} ·{' '}
                              {t.durationMinutes} min · {attempts} attempt
                              {attempts === 1 ? '' : 's'}
                            </p>
                          </div>
                          <div className="gb-row gb-shrink0">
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
                          /*
                            The inline editor keeps the legacy `border-t` hook the
                            audit suite locates it by; `.gb-section` already draws
                            that hairline, so the colour override below keeps the
                            template's soft rule rather than Tailwind's ink one.
                          */
                          <div className="gb-section border-t">
                            <label
                              className="gb-block"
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
                            <div className="gb-form-grid gb-form-grid-3">
                              <label
                                className="gb-block"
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
                                className="gb-block"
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
                                className="gb-block"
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
                            <p className="gb-note">
                              The {t.questions?.length ?? 0} question
                              {t.questions?.length === 1 ? '' : 's'} and all
                              recorded attempts stay as they are.
                            </p>
                            <div className="gb-row">
                              <Button variant="success" className="gb-flex1" onClick={saveTestEdit} title="Save the changes to this test">
                                Save changes
                              </Button>
                              <Button variant="secondary" className="gb-flex1" onClick={() => setEditingTestId(null)} title="Discard the changes">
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
        {!embeddedContent && activeTab === 'marketplace' && (
          <div className="gb-stack">
            {/* Every other tab opens with a heading that says where you are;
                this one opened straight onto a yellow advisory banner, so the
                tab read as an error state rather than a section. */}
            <div className="gb-row-between">
              <h2 className="card-title gb-form-title">
                <ShoppingBag className="ic" />
                <span>Your listings</span>
              </h2>
              <span className="gb-meta">
                Apne notes aur books portal par bech sakte ho
              </span>
            </div>

            {/* Book Store (2026-09-24): yahan ki listings portal ke liye hain.
                Paid book bechne ke liye class/subject/chapter ke saath Library se
                publish hota hai — ek hi jagah se sab jagah (Study, PYQ, Store). */}
            <div className="gb-callout">
              <span className="gb-warn-text">
                Book Store me bechna hai (free ya paid)? Library me class → subject →
                chapter ke saath publish karo — wahi listing Study, PYQ aur Store sab
                jagah dikhegi, aur bikri/earning "Meri Books / Bikri" me.
              </span>
              <Button
                variant="primary"
                className="gb-ml-auto"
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

            <div className="gb-row-between">
              <h2 className="gb-label-strong">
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
                  className="gb-ok-text"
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
              <div className="gb-search">
                <Search className="ic gb-muted" />
                <label htmlFor="listing-search" className="sr-only">
                  Search your marketplace listings
                </label>
                <input
                  id="listing-search"
                  type="search"
                  value={listingSearch}
                  onChange={(e) => setListingSearch(e.target.value)}
                  placeholder="Search listings by title, tag, type or author…"
                  className="gb-search-input"
                />
                {listingSearch && (
                  <Button variant="ghost" onClick={() => setListingSearch('')} aria-label="Clear listing search" title="Clear listing search">
                    <X className="ic" />
                  </Button>
                )}
                <span className="gb-note gb-shrink0">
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
                className={`gb-banner ${resMsgKind === 'error' ? 'is-red' : 'is-ok'}`}
              >
                {resMsgKind === 'error' ? (
                  <AlertCircle className="ic" />
                ) : (
                  <CheckCircle2 className="ic" />
                )}
                <span>{resMsg}</span>
              </div>
            )}

            {/* Add resource form (real, functional) */}
            {showAddResource && (
              <form
                onSubmit={handleAddResource}
                className="gb-card"
              >
                <div className="gb-form-grid gb-form-grid-2">
                  <div className="gb-col-span-2">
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
                  <div className="gb-col-span-2">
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
                  <div className="gb-col-span-2">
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
                <p className="gb-note">
                  Leave Price empty to list it as free. A number like{' '}
                  <span className="gb-mono">299</span> or{' '}
                  <span className="gb-mono">₹299</span> sets a price.
                </p>
              </form>
            )}

            <StaggerList className="gb-card-grid">
              {visibleListings.map((item) => (
                <StaggerItem key={item.id}>
                  <AnimatedCard className="gb-card">
                    <div className="gb-row-between gb-items-start">
                      <span className="pill pill-marking">
                        {item.tag}
                      </span>
                      <span className="gb-price">
                        {item.price}
                      </span>
                    </div>

                    <h3 className="gb-item-title">
                      {item.title}
                    </h3>
                    <p className="gb-note">
                      by {item.authorName}
                      {item.authorId === currentUser.id ? ' (you)' : ''} ·{' '}
                      {item.contentType}
                      {item.url ? '' : ' · no file attached'}
                    </p>

                    <div className="gb-row-between gb-meta gb-rule-top">
                      <span>{item.downloads} downloads</span>
                      <span className="gb-rating">
                        <Star className="ic gb-star" />
                        {item.rating}
                      </span>
                    </div>
                    {/* Only the author can edit or unlist their own item.
                    FIX(T-004): Edit joins Remove — a wrong price or typo used to
                    force a Remove + re-list, which reset downloads and rating. */}
                    {item.authorId === currentUser.id ? (
                      editingItemId === item.id ? (
                        <div className="gb-section">
                          <label
                            className="gb-block"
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
                          <div className="gb-form-grid gb-form-grid-2">
                            <label
                              className="gb-block"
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
                              className="gb-block"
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
                            className="gb-block"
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
                          <div className="gb-row">
                            <Button variant="success" className="gb-flex1" onClick={saveItemEdit} title="Save the changes to this listing">
                              Save
                            </Button>
                            <Button variant="secondary" className="gb-flex1" onClick={() => setEditingItemId(null)} title="Discard the changes">
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="gb-row">
                          <Button variant="secondary" className="gb-flex1" onClick={() => startEditItem(item)} title="Edit this listing">
                            Edit
                          </Button>
                          <Button variant="danger" className="gb-flex1" onClick={() => removeMarketplaceItem(item.id)} title="Unlist this resource">
                            Remove
                          </Button>
                        </div>
                      )
                    ) : (
                      <p className="gb-note gb-text-center">
                        Listed by another creator — read-only for you.
                      </p>
                    )}
                  </AnimatedCard>
                </StaggerItem>
              ))}
              {marketplaceItems.length === 0 && (
                <p className="gb-note gb-col-span-3">
                  No resources yet. Click "+ Add New Resource" to publish your
                  first one.
                </p>
              )}
              {marketplaceItems.length > 0 && visibleListings.length === 0 && (
                <p className="gb-note gb-col-span-3">
                  No listing matches “{listingSearch}”.{' '}
                  <Button variant="ghost" onClick={() => setListingSearch('')}>
                    Clear the search
                  </Button>
                </p>
              )}
            </StaggerList>
          </div>
        )}
      </TeacherPortalShell>
    </PageLoadFade>
  );
};
