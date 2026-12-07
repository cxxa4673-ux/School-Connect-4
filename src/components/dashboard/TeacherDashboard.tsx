import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { AppView } from '../../context/AppContext';
import { Question, Test, Batch, EnrolledStudent } from '../../types';
import type { ExamType } from '../../types';
import {
  MAX_EXAM_NAME_LENGTH,
  NEW_EXAM_CHOICE,
  resolveExamChoice,
} from '../../lib/examCatalog';
import { setLibraryManageIntent } from '../../lib/libraryFocus';
import { QuestionPicker } from '../teacher/QuestionPicker';
import { GradingQueue } from '../teacher/GradingQueue';
import { pickerQuestions } from '../../lib/questionScope';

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
/**
 * `datetime-local` value → ISO, or `undefined` when it will not parse.
 *
 * `new Date('2026-10-29T25:00').toISOString()` throws RangeError. Because this
 * ran inside the publish payload, one malformed schedule field aborted paper
 * creation entirely; the teacher saw the composer stay open with no error.
 */
const isoOrUndefined = (value: string | undefined): string | undefined => {
  const raw = (value || '').trim();
  if (!raw) return undefined;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
};

/**
 * The embedded screens the desk hosts, with the name the phone's top bar
 * shows. Keys are AppView ids (`TEACHER_EMBEDDED_VIEWS` in App.tsx).
 */
const TITLE_FOR_EMBEDDED: Record<string, string> = {
  ncert: 'School library',
  'book-store': 'Book store',
  'ai-tools': 'AI tools',
  'study-groups': 'Study groups',
  forum: 'Forum',
  'doubt-chat': 'Doubts',
  chat: 'Chat',
  syllabus: 'Syllabus',
  institutes: 'Institutes',
  'institute-profile': 'Institute',
  'seller-panel': 'My books & payouts',
  'daily-goals': 'Goals',
};

const FIELD_BASE = 'form-control';
const FIELD = FIELD_BASE;
/** Dense variant for the inline edit rows inside a list item. */
const FIELD_SM = 'form-control form-control-sm';
/** The one label style above a field (12px floor, quiet, consistent gap). */
const FIELD_LABEL = 'toolbar-label';

import { Plus, FileText, Printer, GraduationCap } from 'lucide-react';

import { isOwnerTeacher, hasTeachCap } from '../../lib/designations';
import type { TeachCap } from '../../lib/designations';
import { PortalSwitcher } from './PortalSwitcher';
import { BecomeFounderCard } from './BecomeFounderCard';

// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { PageLoadFade } from '../ui/animations';
// Faculty design layer (scoped to .gb-portal) + the shell and overview that
// use it. The CSS is lazy-loaded with this chunk and cannot leak into the rest
// of the app — every selector carries the .gb-portal prefix.
import '../../styles/teacherPortal.css';
import '../../styles/teacherPortalExtras.css';
import TeacherPortalShell, { type TeacherTab } from '../teacher/TeacherPortalShell';
import TeacherOverview from '../teacher/TeacherOverview';
import TeacherPageHead from '../teacher/TeacherPageHead';
import TeacherGradebook from '../teacher/TeacherGradebook';
import TeacherAttendance from '../teacher/TeacherAttendance';
import TeacherAssignments from '../teacher/TeacherAssignments';
import TeacherPlans from '../teacher/TeacherPlans';
import TeacherPerformance from '../teacher/TeacherPerformance';
import TeacherBatches from '../teacher/TeacherBatches';
import { CbtMaterialPane, CbtPublishedPane } from '../teacher/TeacherCbtStudio';
import { TeacherMobilePortal } from '../teacher/mobile/TeacherMobilePortal';
import { TeacherPhoneFrame } from '../teacher/mobile/TeacherPhoneFrame';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import PaperPreview from '../teacher/PaperPreview';
import { buildCbtPaper } from '../../lib/cbtPaper';
import { PlanEntitlementBanner } from './PlanEntitlementBanner';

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
  /**
   * The teacher clicked "Add Question" in the sidebar. Same composer, but the
   * writing form is already open — that click used to land on a picker with no
   * way to add anything.
   */
  openAuthoring?: boolean;
  initialTab?:
    | 'overview'
    | 'batches'
    | 'create-test'
    | 'performance';
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  initialTab = 'overview',
  embeddedContent,
  embeddedView,
  openAuthoring = false,
}) => {
  const {
    currentUser,
    // The phone desk below has to know which screen is open: the two authoring
    // views deliberately stay on the desktop composer (see the note there).
    currentView,
    addNewQuestion,
    // FIX(T-001/T-002): edit + withdraw an authored question. Without these the
    // question bank was create-only — a published question could never be
    // corrected or removed, only abandoned.
    updateQuestion,
    deleteQuestion,
    createTest,
    // FIX(T-003): edit an authored test in place instead of delete-and-rebuild.
    updateTest,
    duplicateTest,
    questions,
    hydrateQuestions,
    institution,
    myBatches: contextMyBatches,
    myBatchStudents: contextMyBatchStudents,
    setCurrentView,
    setActiveChannelId,
    marketplaceItems,
    // FIX(T-004): edit a listing instead of remove-and-re-list.
    channels,
    tests,
    testAttempts,
    deleteTest,
    availableExams,
    // The school's syllabus maps chapter → class, which is what lets the picker
    // filter by Class without storing a class on every question.
    syllabus,
  } = useApp();

  /**
   * Phone branch (supplied teacher designs). Declared with the other hooks so
   * the portal's state order never changes between renders; the desktop markup
   * below is untouched when this is false.
   */
  const isPhoneDesk = useIsMobilePortal();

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
  // One dismiss timer for the delete/edit banner. Every call site used to arm
  // its own, so a validation error printed two actions later was cleared by
  // the timer of the previous message.
  const deleteMsgTimer = React.useRef<number | null>(null);
  const sayDelete = (message: string | null, ms = 4000) => {
    if (deleteMsgTimer.current !== null) window.clearTimeout(deleteMsgTimer.current);
    setTestDeleteMsg(message);
    if (message === null) return;
    deleteMsgTimer.current = window.setTimeout(() => setTestDeleteMsg(null), ms) as unknown as number;
  };
  const confirmDeleteTest = (testId: string) => {
    const before = tests.length;
    deleteTest(testId);
    setPendingDeleteTestId(null);
    // `tests` is the pre-render snapshot, so compare against the state setter's
    // next value rather than reading it back synchronously.
    sayDelete(
      before > 0
        ? 'Test withdrawn from the series. Recorded attempts are kept.'
        : 'Test withdrawn.',
      4000,
    );
  };

  /* FIX(T-003) — edit an authored test in place. The only option before was
     Delete, so fixing a title or a duration meant rebuilding the test and
     orphaning the attempts already recorded against it. */
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  /**
   * Staff paper preview opens here, in the desk, instead of handing the window
   * to the exam engine. Previewing your own paper must never look like a role
   * switch — see PaperPreview.tsx.
   */
  const [paperPreview, setPaperPreview] = useState<Test | null>(null);
  const [editT, setEditT] = useState({
    title: '',
    durationMinutes: 30,
    totalMarks: 100,
    difficulty: 'Moderate' as Test['difficulty'],
  });

  const startEditTest = (t: Test) => {
    setPendingDeleteTestId(null);
    // A PUBLISHED paper is not editable: students may already have sat it and
    // been scored against these very numbers. Editing happens on a draft copy
    // ("duplicate & edit"), leaving the live paper and its history intact.
    const target = t.status === 'published' ? duplicateTest(t.id) : null;
    if (t.status === 'published' && !target) {
      sayDelete('A published paper cannot be edited. Duplicate it first to make changes.', 5000);
      return;
    }
    if (target) {
      sayDelete(`⧉ “${t.title}” is live — editing a draft copy instead. The published paper is unchanged.`, 6000);
    }
    const editable = target || t;
    setEditingTestId(editable.id);
    setEditT({
      title: editable.title || '',
      durationMinutes: Number(editable.durationMinutes) || 30,
      totalMarks: Number(editable.totalMarks) || 100,
      difficulty: editable.difficulty || 'Moderate',
    });
  };

  const saveTestEdit = () => {
    if (!editingTestId) return;
    const title = editT.title.trim();
    if (title.length < 3) {
      sayDelete('Test title must be at least 3 characters.');
      return;
    }
    if (!(editT.durationMinutes > 0) || !(editT.totalMarks >= 0)) {
      sayDelete('Duration must be above 0 and marks cannot be negative.');
      return;
    }
    const ok = updateTest(editingTestId, {
      title,
      durationMinutes: editT.durationMinutes,
      totalMarks: editT.totalMarks,
      difficulty: editT.difficulty,
    });
    setEditingTestId(null);
    sayDelete(
      ok
        ? 'Test updated. Recorded attempts were kept.'
        : 'That test could not be updated — it is not yours to edit.',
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
  /**
   * The rows this teacher may put in a paper: their own, plus their school's
   * shared bank. The platform bank is deliberately NOT here — a school's seat
   * licence must never turn paid platform questions into free ones
   * (src/lib/questionScope.ts states the rule; the server's trigger and a
   * RESTRICTIVE RLS policy enforce it).
   */
  const myQuestionList = React.useMemo(
    () =>
      pickerQuestions(questions, {
        id: currentUser.id,
        institutionId: currentUser.institutionId,
        role: currentUser.role,
      }),
    [questions, currentUser.id, currentUser.institutionId, currentUser.role],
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

  // Authoring lives in <TeacherQuestionComposer>, rendered by the picker inside
  // the composer. This screen used to carry a second, unreachable copy of the
  // form: `handleCreateQuestion` + twelve `useState` rows that no JSX ever
  // rendered, so a teacher with an empty bank had a form they could not reach.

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
  // CBT Studio (migration 20261020110000): a paper targets a class AND, when
  // the teacher wants, specific batches. Empty `batchIds` = the whole class.
  const [testBatchIds, setTestBatchIds] = useState<string[]>([]);
  const [testClosesAt, setTestClosesAt] = useState('');
  const [testMaxAttempts, setTestMaxAttempts] = useState('1');
  /** Which of the Studio's three panes is open. */
  const [studioPane, setStudioPane] = useState<'compose' | 'material' | 'published' | 'grading'>('compose');
  const [testVisibility, setTestVisibility] = useState<'school' | 'public'>(
    currentUser.institutionId ? 'school' : 'public',
  );
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  /**
   * The exam a question authored inside the composer is tagged with — the same
   * one the paper is being built for, so answers are scored by the same rules.
   * `resolveExamChoice` strips the "add a new exam" sentinel and rejects an
   * empty custom name, so fall back rather than stamping `''`.
   */
  const composerExamType = (resolveExamChoice(testExam, customTestExam, availableExams).exam ||
    'JEE Main') as ExamType;
  const [createTestMsg, setCreateTestMsg] = useState<string | null>(null);
  const createMsgTimer = React.useRef<number | null>(null);
  const [createTestMsgKind, setCreateTestMsgKind] = useState<
    'success' | 'error'
  >('success');

  // F11: submitting-guard — bina iske tez double-click par do paper bante the.
  const [isPublishing, setIsPublishing] = useState(false);

  const toggleQuestionSelection = (qid: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qid) ? prev.filter((id) => id !== qid) : [...prev, qid],
    );
  };

  /**
   * Union a batch of ids into the selection (auto-paper, "pick N at random",
   * "select all matches"). Union, not replace: a teacher who has already picked
   * five questions by hand should not lose them to a random top-up.
   */
  const addQuestionIds = (ids: string[]) => {
    if (!ids.length) return;
    setSelectedQuestionIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return Array.from(next);
    });
  };

  /**
   * A question authored inside the composer: save it to the bank AND put it in
   * the paper being built. Sending the teacher back to a picker to tick the
   * question they just wrote was the step that made the old flow feel broken.
   */
  const createQuestionInline = (question: Question) => {
    addNewQuestion(question);
    addQuestionIds([question.id]);
  };

  const sayTest = (
    kind: 'success' | 'error',
    message: string,
    ms = kind === 'error' ? 6000 : 4000,
  ) => {
    setCreateTestMsgKind(kind);
    setCreateTestMsg(message);
    // Re-armed, not stacked — a publish error must stay on screen while the
    // teacher fixes the form, even if an earlier success timer is still due.
    if (createMsgTimer.current !== null) window.clearTimeout(createMsgTimer.current);
    createMsgTimer.current = window.setTimeout(() => setCreateTestMsg(null), ms) as unknown as number;
  };

  const submitPaper = (status: 'published' | 'draft') => {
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
    const test: Test = buildCbtPaper({
      id: `test_fac_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      title: testTitle,
      subject: testSubject,
      standardClass: testClass,
      batchIds: testBatchIds,
      targetExam: examChoice.exam,
      testType,
      seriesTitle,
      durationMinutes: durationNum,
      marksPerQuestion: mpqNum,
      negativeMarks: negNum,
      // A partial/garbled value in a datetime-local input parses to an Invalid
      // Date, and `.toISOString()` on one THROWS RangeError — which aborted the
      // whole publish, so the paper was never created and nothing was said.
      opensAt: isoOrUndefined(scheduledAt),
      closesAt: isoOrUndefined(testClosesAt),
      maxAttempts: Number.isFinite(Number(testMaxAttempts)) ? Number(testMaxAttempts) : 0,
      // The builder writes the marking instructions from these same numbers —
      // no second copy to drift (that drift was FIX(m7)).
      questions: chosen,
      authorId: currentUser.id,
      authorName: currentUser.name,
      institutionId: schoolScopedTest ? currentUser.institutionId : undefined,
      status,
    });
    createTest(test);
    sayTest(
      'success',
      status === 'draft'
        ? `"${test.title}" saved as a draft — students cannot see it until you publish it.${marksNote}`
        : `✅ "${test.title}" (${chosen.length} Qs · ${totalMarks} marks) published! Find it in Test Series.${marksNote}`,
    );
    setTestTitle('');
    setSelectedQuestionIds([]);
    // keep duration/marks/negatives as sensible defaults for the next paper
    setTestMarks(String(derivedTotal));
    // main's cleanup. `setCreateTestMsg(null)` is redundant now that sayTest
    // clears the banner on its own timer, but `setIsPublishing(false)` is
    // essential: it is the only thing that re-enables the Publish button, so
    // dropping it would leave the form permanently stuck on "Publishing…".
    setTimeout(() => {
      setCreateTestMsg(null);
      setIsPublishing(false);
    }, 4000);
  };

  const handleCreateTest = (e: React.FormEvent) => {
    e.preventDefault();
    submitPaper('published');
  };

  /**
   * The faculty template belongs to the TEACHER role.
   *
   * `VIEW_ROLES` already refuses these views to every other role, so this is the
   * second lock on the same door: even if a desk were mounted with a learner's
   * profile in scope (a stale role switch, a future route), the Gradebook shell
   * must never paint over another role's screen. Returning the same tree under a
   * condition — instead of an early `return null` — keeps every hook above it
   * unconditional.
   */
  const isFacultyRole =
    currentUser.role === 'teacher' || currentUser.role === 'institution_admin';

  if (!isFacultyRole) return null;

  /**
   * Authoring screens keep the desktop composer.
   *
   * The supplied teacher designs include the composer's parts (WriteQuestion,
   * CbtComposePaper, QuestionPicker, ImportQuestionPdf) but not a composed
   * phone flow, and a 47-field paper form needs a deliberate layout rather than
   * a squeezed one. Until that layout exists the phone opens the composer the
   * desk already has — which is why these two views are excluded here instead
   * of being a dead end inside the phone portal.
   */
  const authoringViews: AppView[] = ['teacher-create-test', 'teacher-create-question'];
  /** The phone desk never takes over an authoring screen — see the note above. */
  const phoneDesk = isPhoneDesk && !authoringViews.includes(currentView);

  /**
   * A shared screen opened from the desk (Library, AI tools, Forum, the store)
   * keeps the phone frame too. Without this the phone branch stood aside for
   * embedded content and the click dumped a teacher back into the desktop desk
   * on a 390px screen.
   */
  if (phoneDesk && embeddedContent) {
    return (
      <TeacherPhoneFrame
        title={TITLE_FOR_EMBEDDED[embeddedView as string] || 'Faculty'}
        onBack={() => setCurrentView('teacher-portal')}
      >
        {embeddedContent}
      </TeacherPhoneFrame>
    );
  }

  /**
   * Phone: the supplied teacher designs' desk. The props are exactly the rows
   * the desktop overview reads, so both layouts answer from one dataset.
   */
  if (phoneDesk) {
    return (
      <TeacherMobilePortal
        currentUser={currentUser}
        institutionName={linkedInstitutionName}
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
        listings={myListings.length}
        reviewCount={myReviewCount}
        avgRating={myAvgRating}
        openDoubts={(channelId) => {
          if (channelId) setActiveChannelId(channelId);
          setCurrentView('doubt-chat');
        }}
        composeTest={() => setCurrentView('teacher-create-test')}
        openView={(view) => setCurrentView(view)}
      />
    );
  }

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
          <div
            className={`gb-embedded${embeddedView === 'doubt-chat' ? ' is-chat' : ''}`}
            data-embedded-view={embeddedView || ''}
          >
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
            openStore={() => setCurrentView('book-store')}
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
            previewTest={(test) => setPaperPreview(test)}
            founderSlot={<BecomeFounderCard />}
          />
        )}

        {/* No in-page tab strip.
            The desk is navigated from its rail, which offers the same seven
            destinations plus Classroom and Publishing; a second copy of the
            navigation on every screen was pure repetition (and it pushed the
            page head below the fold on a laptop). */}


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
            actions={
              activeTab === 'plans' && myBatches.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={() => {
                    // Opens the first day's composer — the same button the
                    // board carries under Monday — and puts the caret in the
                    // title, so the action is one click, not two.
                    const add = document.querySelector<HTMLButtonElement>('.plan-add');
                    add?.click();
                    window.setTimeout(() => {
                      document
                        .querySelector<HTMLInputElement>('.plan-card input[id^="plan-title-"]')
                        ?.focus();
                    }, 0);
                  }}
                >
                  <Plus className="ic" aria-hidden="true" />
                  New plan
                </button>
              ) : activeTab === 'assignments' && myBatches.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={() => {
                    // The template's page-head action walks the eye to the
                    // create slip and puts the caret in the first field.
                    const form = document.getElementById('new-assignment');
                    form?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    window.setTimeout(() => {
                      document.getElementById('asg-title')?.focus();
                    }, 250);
                  }}
                >
                  <Plus className="ic" aria-hidden="true" />
                  Create assignment
                </button>
              ) : activeTab === 'performance' ? (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => window.print()}
                >
                  <Printer className="ic" aria-hidden="true" />
                  Print report
                </button>
              ) : activeTab === 'batches' ? (
                /* classes.html puts a single action in the page head. Ours
                   opens the same grid the cards do, because that is where a
                   teacher reads the marks behind every average on this page. */
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setActiveTab('gradebook')}
                >
                  <GraduationCap className="ic" aria-hidden="true" />
                  Open gradebook
                </button>
              ) : undefined
            }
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
            attempts={testAttempts || []}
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
            onOpenChat={() => setCurrentView('doubt-chat')}
            onOpenGradebook={() => setActiveTab('gradebook')}
            // "Plans" is the template's name for the coursework panel; the
            // desk's equivalent is Assignments (set work + rubric).
            onOpenPlans={() => setActiveTab('plans')}
            onOpenReport={() => setActiveTab('performance')}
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

        {/* Tab: Lesson plans (plans.html) — the week board */}
        {!embeddedContent && activeTab === 'plans' && (
          <TeacherPlans
            batches={
              myBatches.length
                ? myBatches
                : isLinkedToInstitution
                  ? institution.batches.filter(
                      (batch) => batch.teacherId === currentUser.id || !batch.teacherId,
                    )
                  : []
            }
          />
        )}

        {/* Tab: Class performance (reports.html) */}
        {!embeddedContent && activeTab === 'performance' && (
          <TeacherPerformance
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

        {/* Tab: Create Test (compose from question bank) */}
        {!embeddedContent && activeTab === 'create-test' && (
          <div className="gb-stack">
            {/* One rail entry, three panes. "Create Test" and "My Tests" used
                to be two buttons for this same screen. */}
            <div className="seg" role="tablist" aria-label="CBT Studio sections">
              {([
                ['compose', 'Banayein'],
                ['material', 'Upload material'],
                ['published', `Published (${myTests.length})`],
                // Only appears once a paper can actually produce written answers.
                ...(myTests.some((test) =>
                  (test.questions || []).some((q) => q.questionType === 'subjective'),
                )
                  ? ([['grading', 'Check answers']] as Array<['grading', string]>)
                  : []),
              ] as Array<['compose' | 'material' | 'published' | 'grading', string]>).map(([key, label]) => (
                <Chip
                  key={key}
                  selected={studioPane === key}
                  onClick={() => setStudioPane(key)}
                >
                  {label}
                </Chip>
              ))}
            </div>

            {studioPane === 'compose' && (
            <>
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

                {/* Batch targeting. Unticked = the whole class; ticked = only
                    those batches (a 12A paper does not reach 12B). The student
                    feed answers to src/lib/testAudience.ts. */}
                <div className="gb-col-span-2">
                  <span className={FIELD_LABEL}>Batches</span>
                  <p className="gb-field-help">
                    Leave unticked to give this paper to every student in {testClass || 'the class'}. Ticked
                    batches only — other batches will not see it.
                  </p>
                  {myBatches.length === 0 ? (
                    <p className="gb-note">No batch is assigned to you yet, so this paper is class-wide.</p>
                  ) : (
                    <div className="cbt-chip-row">
                      {myBatches.map((batch) => {
                        const on = testBatchIds.includes(batch.id);
                        return (
                          <Chip
                            key={batch.id}
                            selected={on}
                            onClick={() =>
                              setTestBatchIds((prev) =>
                                prev.includes(batch.id)
                                  ? prev.filter((id) => id !== batch.id)
                                  : [...prev, batch.id],
                              )
                            }
                          >
                            {batch.name}
                          </Chip>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="ct-closes" className={FIELD_LABEL}>
                    Closes at (optional)
                  </label>
                  <input
                    id="ct-closes"
                    type="datetime-local"
                    value={testClosesAt}
                    onChange={(e) => setTestClosesAt(e.target.value)}
                    className={FIELD}
                  />
                  <p className="gb-field-help">After this the paper stays in history but cannot be started.</p>
                </div>

                <div>
                  <label htmlFor="ct-attempts" className={FIELD_LABEL}>
                    Attempts allowed
                  </label>
                  <input
                    id="ct-attempts"
                    type="number"
                    min={0}
                    value={testMaxAttempts}
                    onChange={(e) => setTestMaxAttempts(e.target.value)}
                    className={FIELD}
                  />
                  <p className="gb-field-help">0 = unlimited. A school CBT is usually 1.</p>
                </div>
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
              {/* Question picker — syllabus filters, auto-paper and inline
                authoring live in <QuestionPicker>. */}
              <QuestionPicker
                questions={myQuestionList}
                selectedIds={selectedQuestionIds}
                onToggle={toggleQuestionSelection}
                onAddMany={addQuestionIds}
                onClearSelection={() => setSelectedQuestionIds([])}
                syllabus={syllabus}
                defaultSubject={testSubject === 'All' ? 'Physics' : testSubject}
                defaultClass={testClass}
                examType={composerExamType}
                authorId={currentUser.id}
                authorName={currentUser.name}
                openAuthoring={openAuthoring}
                onCreate={createQuestionInline}
                onFlash={(text, kind) => sayTest(kind === 'error' ? 'error' : 'success', text)}
              />


              <div className="cbt-actions">
                <Button
                  variant="secondary"
                  disabled={isPublishing}
                  onClick={() => submitPaper('draft')}
                >
                  Save as draft
                </Button>
                <button
                  type="submit"
                  className="btn btn-accent"
                  disabled={isPublishing}
                  aria-busy={isPublishing || undefined}
                >
                  {isPublishing ? 'Publishing…' : 'Publish Test to Test Series'}
                </button>
              </div>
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
                            <Button variant="secondary" onClick={() => setPaperPreview(t)} title="Preview this paper here — no attempt is recorded">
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
            </>
            )}

            {studioPane === 'material' && (
              <CbtMaterialPane
                onFlash={(text, kind) => sayTest(kind === 'err' ? 'error' : 'success', text)}
                chapters={Array.from(
                  new Set(myQuestionList.map((row) => String(row.chapter || '').trim()).filter(Boolean)),
                ).sort()}
                defaultClass={testClass}
                defaultSubject={
                  testSubject === 'All' ? 'Physics' : (testSubject as 'Physics' | 'Chemistry' | 'Mathematics' | 'Biology' | 'Science')
                }
                materials={marketplaceItems}
              />
            )}

            {studioPane === 'grading' && (
              <GradingQueue onFlash={(text, kind) => sayTest(kind === 'error' ? 'error' : 'success', text)} />
            )}

            {studioPane === 'published' && (
              <CbtPublishedPane
                onFlash={(text, kind) => sayTest(kind === 'err' ? 'error' : 'success', text)}
                tests={myTests}
                attempts={testAttempts || []}
                batches={myBatches}
                students={myBatchStudents}
                onEdit={(row) => {
                  startEditTest(row);
                  setStudioPane('compose');
                }}
              />
            )}
          </div>
        )}

        <PaperPreview test={paperPreview} onClose={() => setPaperPreview(null)} />

        {/* Paid-plan details belong to the dashboard overview, not every teacher tab. */}
        {!embeddedContent && activeTab === 'overview' && (
          <PlanEntitlementBanner />
        )}
      </TeacherPortalShell>
    </PageLoadFade>
  );
};
