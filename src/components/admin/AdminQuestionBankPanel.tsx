/**
 * ADMIN CONSOLE → 📚 Question Bank.
 *
 * ExamGoal-model ka core: platform KHUD hazaaron PYQs bank karta hai. Teen
 * kaam — (1) Bulk Import: Excel/Notion me banaya CSV ya JSON yahan paste karo,
 * (2) Single add, (3) Edit/Withdraw. Har question pe exam/subject/chapter/
 * year/difficulty tags — PYQ Explorer ke filters inhi pe chalte hain, isliye
 * bank bharte hi poora practice system jag ho jata hai.
 *
 * Filtering mirrors uploading: the add form offers fixed choices, so the
 * filter bar offers the same ones as DROPDOWNS built from the bank's real
 * taxonomy (`useQuestionFilters`). Free-text filter boxes are gone — they
 * needed you to guess the exact spelling and answered a typo with an empty
 * bank.
 *
 * FIX for "Maine koi data upload nahi kiya fir bhi data dikh raha hai":
 * - Bank platform-wide hai: sabhi admins ke uploads dikhte hain
 * - "My Uploads" filter se sirf aapke uploads dekhein
 * - The explainer is one line with a "kyun?" toggle, not a permanent wall of
 *   text — the list is what the screen is for.
 *
 * FIX for "Question manager me 3 exam hain, filter me 2 kyun?" — the Exam
 * dropdown now carries the exams the platform SHIPS banks for (installed or
 * not), so it lists the same exams as the "Question banks" panel sitting right
 * above it; a not-yet-installed exam answers with an install pointer instead of
 * a silent empty bank.
 *
 * FIX for "har ek question ek-ek karke delete karna padega" — Purge now applies
 * the LIVE filters (exam/subject/chapter/topic/year/difficulty/paper/search) and
 * says exactly what it will delete, so one chapter can go in one confirmed
 * click while the row-level withdraw button stays for single questions.
 */
import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { DesktopShell, MobileShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileSectionTitle, MobileField, MobileInput, MobileSelect, MobileTextArea, MobilePillStrip } from '../mobile/MobileLayout';
import { Upload, Plus, RefreshCw, Trash2, Pencil, FileUp, CheckCircle2, AlertCircle, Info, Trash } from 'lucide-react';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { RichText } from '../../utils/mathRenderer';
import { useApp } from '../../context/AppContext';
import { neetPaperReferences } from '../../lib/neetPaperCatalog';
import { QuestionFilterBar } from './QuestionFilterBar';
import { useQuestionFilters, FILTER_ORDER } from './questionFilters';
import { Pager } from '../ui/Pager';
import { usePagedList } from '../../lib/usePagedList';
import { datedNeetPyqError } from '../../lib/neetPyqQuestionFormat';
import { normalizeIndices, optionLetters } from '../../lib/multiCorrect';
import { QUESTION_BANK_CHANGED_EVENT } from '../../services/questionBankService';
import {
  QUESTION_DIFFICULTIES,
  mergeExamChoices,
  questionYearChoices,
} from '../../lib/questionTaxonomy';
import {
  listPlatformQuestions,
  uploadPlatformQuestions,
  updatePlatformQuestion,
  withdrawPlatformQuestion,
  parseBulkImport,
  purgeQuestionBank,
  type PlatformQuestion,
  type QuestionDraft,
} from '../../services/platformContentService';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

// Blank format only — a fabricated example question must never be imported as a real PYQ.
const NEET_QUESTION_CSV_HEADER = 'questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,shiftOrSet,difficulty,explanation';

/**
 * The 4-option editor with its "which one is correct?" picker.
 * Single Add and the Edit drawer render the SAME control — the edit drawer
 * used to have no option editing at all, and duplicating the markup would
 * have been the next thing to drift apart.
 *
 * `multi` flips the picker into a TOGGLE (WBJEE Category III: one or more
 * correct options). The letter buttons stay in the same place and keep the
 * same aria contract; only the meaning of a click changes.
 */
const OptionsEditor: React.FC<{
  options: string[];
  correctIndex: number;
  /** Multi-correct mode: click toggles instead of replacing the answer. */
  multi?: boolean;
  /** Multi modes only: every ticked option. */
  correctIndices?: number[];
  onEdit: (index: number, value: string) => void;
  onPickCorrect: (index: number) => void;
}> = ({ options, correctIndex, multi = false, correctIndices = [], onEdit, onPickCorrect }) => {
  const isPicked = (i: number) => (multi ? correctIndices.includes(i) : correctIndex === i);
  return (
  <div className="grid sm:grid-cols-2 gap-2">
    {options.map((o, i) => (
      <div key={i} className="flex items-center gap-1.5">
        <Button
          variant={isPicked(i) ? 'success' : 'secondary'}
          size="sm"
          aria-pressed={isPicked(i)}
          aria-label={multi ? `Toggle correct answer ${String.fromCharCode(65 + i)}` : `Set correct answer ${String.fromCharCode(65 + i)}`}
          title={multi ? 'Ek ya zyada sahi options chuno' : 'Sahi option chuno'}
          onClick={() => onPickCorrect(i)}
          className="flex-shrink-0"
        >
          {String.fromCharCode(65 + i)}
        </Button>
        <input
          value={o}
          onChange={(e) => onEdit(i, e.target.value)}
          aria-label={`Edit option ${String.fromCharCode(65 + i)}`}
          placeholder={`Option ${String.fromCharCode(65 + i)}`}
          className={inputCls}
        />
      </div>
    ))}
  </div>
  );
};

/**
 * The textareas above store raw LaTeX source (`$n = 3$`, `$$...$$` etc.) —
 * that's intentional, admins need to edit the exact text that gets saved.
 * But raw `$...$` is unreadable, so this renders the same text through the
 * student-facing KaTeX pipeline (`RichText`, used by QuestionCard/
 * SolutionPanel) right below the inputs — "yahi dikhega student ko".
 */
const QuestionPreview: React.FC<{
  questionText: string;
  options: string[];
  correctIndex: number;
  /** Multi-correct: every ticked option is highlighted instead of one. */
  correctIndices?: number[];
  explanation?: string;
}> = ({ questionText, options, correctIndex, correctIndices = [], explanation }) => {
  const hasContent = questionText.trim() || options.some((o) => o.trim()) || explanation?.trim();
  if (!hasContent) return null;
  return (
    <div className="rounded-xl bg-slate-950 border border-dashed border-indigo-500/40 p-3 space-y-2">
      <p className="text-xs font-bold uppercase tracking-wide text-indigo-300">👁 Preview — student ko aisa dikhega</p>
      {questionText.trim() && (
        <div className="text-sm text-slate-100"><RichText text={questionText} /></div>
      )}
      {options.some((o) => o.trim()) && (
        <div className="grid sm:grid-cols-2 gap-1.5 text-xs">
          {options.map((o, i) => o.trim() ? (
            <div
              key={i}
              className={`rounded-lg px-2 py-1 border ${(correctIndices.length ? correctIndices.includes(i) : correctIndex === i) ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200' : 'border-slate-800 bg-slate-900 text-slate-300'}`}
            >
              <span className="font-bold mr-1">{String.fromCharCode(65 + i)}.</span>
              <RichText text={o} />
            </div>
          ) : null)}
        </div>
      )}
      {explanation?.trim() && (
        <div className="text-xs text-slate-300 border-t border-slate-800 pt-2">
          <RichText text={explanation} />
        </div>
      )}
    </div>
  );
};

export const AdminQuestionBankPanel: React.FC = () => {
  const isMobileViewport = useIsMobileViewport();
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [showWhy, setShowWhy] = React.useState(false);

  // Page resets are owned by the paged-list hook (its cache key carries every
  // filter), so the filter hook's onChange is a no-op here.
  const noop = React.useCallback(() => {}, []);
  const f = useQuestionFilters(me, { onChange: noop });
  const [filterPaper, setFilterPaper] = React.useState('');

  // Single-add form
  const [showAdd, setShowAdd] = React.useState(false);
  const [draft, setDraft] = React.useState<QuestionDraft>({
    questionText: '', options: ['', '', '', ''], correctOptionIndex: -1,
    questionType: 'single_correct', correctOptionIndices: [],
    examType: 'JEE Main', subject: 'Physics', chapter: '', topic: '', difficulty: 'Medium', explanation: '',
  });

  // Bulk import
  const [showBulk, setShowBulk] = React.useState(false);
  const [rawPaste, setRawPaste] = React.useState('');
  const [parsed, setParsed] = React.useState<ReturnType<typeof parseBulkImport> | null>(null);
  const [uploading, setUploading] = React.useState(false);

  // Edit
  const [editId, setEditId] = React.useState('');
  // The edit drawer used to hold only text + explanation, so a question
  // imported under the wrong exam/subject/chapter/year could never be
  // re-filed — and those tags are exactly what every filter and the test
  // composer run on. Now it carries the whole row.
  const [editDraft, setEditDraft] = React.useState<QuestionDraft>({
    questionText: '', options: ['', '', '', ''], correctOptionIndex: 0,
    questionType: 'single_correct', correctOptionIndices: [],
    examType: '', subject: '', chapter: '', topic: '', difficulty: 'Medium', explanation: '',
  });
  const [savingEdit, setSavingEdit] = React.useState(false);
  /** Row awaiting a second click before another admin's question is withdrawn. */
  const [confirmWithdrawId, setConfirmWithdrawId] = React.useState('');

  // Purge is a hard, platform-wide delete — it gets a typed confirmation
  // panel instead of a browser confirm() that one stray Enter dismisses.
  const [purgeOpen, setPurgeOpen] = React.useState(false);
  const [purgeScope, setPurgeScope] = React.useState<'mine' | 'all'>('mine');
  const [purgeTyped, setPurgeTyped] = React.useState('');
  const [purging, setPurging] = React.useState(false);

  /**
   * One timer per panel.
   *
   * The old `flash` armed a fresh timeout for every message, so a message that
   * replaced another was cleared by the EARLIER timer — the teacher/office saw a
   * confirmation blink away in a few hundred milliseconds.
   */
  const flashTimer = React.useRef<number | null>(null);
  const flash = (ok: boolean, text: string) => {
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    setMsg({ ok, text });
    flashTimer.current = window.setTimeout(() => setMsg(null), 6000) as unknown as number;
  };

  const { apiFilters, onlyMine, ingestQuestions, reloadFacets } = f;

  /**
   * Server-paged bank: 25 rows a page (switchable), numbered pager, every
   * filter + search sent to the server. The exact COUNT(*) is requested only on
   * page 0 / after a filter change; later pages are a single range read. The
   * hook also keeps the previous page on screen while the next loads, caches
   * visited pages and prefetches the following one during idle time.
   */
  const listKey = React.useMemo(
    () => JSON.stringify({ ...apiFilters, paper: filterPaper || undefined, onlyMine, uid: currentUser.id }),
    [apiFilters, filterPaper, onlyMine, currentUser.id],
  );
  const paged = usePagedList<PlatformQuestion, { mineTotal: number }>({
    key: listKey,
    pageSize: 25,
    urlParam: 'qbPage',
    fetchPage: React.useCallback(async (_page, { withCount, signal, pageSize: limit, offset }) => {
      const res = await listPlatformQuestions(
        {
          ...apiFilters,
          paper: filterPaper || undefined,
          limit,
          offset,
          authorId: onlyMine ? currentUser.id : undefined,
          // `mineOf` makes the server count the admin's own rows under the SAME
          // filters in the same response (only when counting at all).
          mineOf: withCount ? currentUser.id : undefined,
          withCount,
          signal,
        },
        me,
      );
      if (!res.ok || !res.data) {
        if (res.code === 'ABORTED') return { rows: [], error: null };
        // A failed read is not an empty bank: surface an explicit error so the
        // console never reports a fabricated zero count.
        return { rows: [], error: res.message || 'Bank load nahi hua.' };
      }
      // Keeps the dropdowns alive on a deploy whose facets endpoint is missing.
      ingestQuestions(res.data.questions);
      return {
        rows: res.data.questions,
        total: typeof res.data.total === 'number' ? res.data.total : undefined,
        extra: withCount
          ? { mineTotal: res.data.mineTotal ?? (onlyMine && typeof res.data.total === 'number' ? res.data.total : 0) }
          : undefined,
      };
    }, [apiFilters, filterPaper, onlyMine, currentUser.id, me, ingestQuestions]),
  });
  const { rows: questions, total, loading, stale, error: loadError, page, pageSize, setPage, setPageSize } = paged;
  const myTotal = paged.extra?.mineTotal ?? 0;
  const load = paged.refresh;

  const refresh = React.useCallback(() => {
    load();
    reloadFacets();
  }, [load, reloadFacets]);

  /**
   * The "Question banks" installer sits on this same screen. Installing a bank
   * changes what the Exam filter can find (a shipped exam sitting at 0 gains
   * thousands of rows), so re-read both the list and the taxonomy the moment an
   * install finishes — the admin should not have to guess that a manual refresh
   * is what makes the new questions appear.
   */
  React.useEffect(() => {
    const onBankChanged = () => refresh();
    window.addEventListener(QUESTION_BANK_CHANGED_EVENT, onBankChanged);
    return () => window.removeEventListener(QUESTION_BANK_CHANGED_EVENT, onBankChanged);
  }, [refresh]);

  const purgePhrase = purgeScope === 'all' ? 'PURGE ALL' : 'PURGE';
  const purgeArmed = purgeTyped.trim().toUpperCase() === purgePhrase;

  /**
   * Purge targets the CURRENT FILTER, not the whole table. Same filter object
   * the list request sends, so "jo list me dikh raha hai wahi delete hoga" is
   * literally true — one chapter/topic/exam's questions can go in one click
   * instead of hundreds of withdraw clicks, and the confirm buttons stay (the
   * typed phrase + scope chips are still the last line of defence).
   */
  const purgeFilters = React.useMemo(
    () => ({ ...apiFilters, paper: filterPaper || undefined }),
    [apiFilters, filterPaper],
  );
  const purgeFilterChips = React.useMemo(() => {
    const chips: string[] = [];
    if (f.filters.exam) chips.push(`Exam: ${f.filters.exam}`);
    if (f.filters.difficulty) chips.push(`Difficulty: ${f.filters.difficulty}`);
    if (f.filters.subject) chips.push(`Subject: ${f.filters.subject}`);
    if (f.filters.chapter) chips.push(`Chapter: ${f.filters.chapter}`);
    if (f.filters.topic) chips.push(`Topic: ${f.filters.topic}`);
    if (f.filters.year) chips.push(`Year: ${f.filters.year}`);
    if (filterPaper) chips.push(`Paper: ${filterPaper}`);
    if (f.debouncedSearch.trim()) chips.push(`Search: "${f.debouncedSearch.trim()}"`);
    return chips;
  }, [f.filters, f.debouncedSearch, filterPaper]);
  /** What the chosen scope would delete right now (both counts are filtered). */
  const purgeMatched = purgeScope === 'mine' ? myTotal : total;
  // The filter bar's "My Uploads" scope and a platform-wide purge contradict
  // each other; the narrower one wins, because the list on screen is the thing
  // the admin is looking at.
  const purgeAllLocked = f.onlyMine;
  React.useEffect(() => {
    if (purgeAllLocked && purgeScope === 'all') setPurgeScope('mine');
  }, [purgeAllLocked, purgeScope]);

  // Filters (or the scope) changing under an open purge panel invalidates the
  // typed confirmation — a phrase typed for 2,499 WBJEE rows must not unlock a
  // different set.
  const purgeTargetKey = `${purgeScope}::${listKey}`;
  const purgeTargetRef = React.useRef(purgeTargetKey);
  React.useEffect(() => {
    if (purgeTargetRef.current !== purgeTargetKey) {
      purgeTargetRef.current = purgeTargetKey;
      setPurgeTyped('');
    }
  }, [purgeTargetKey]);

  const closePurge = () => { setPurgeOpen(false); setPurgeTyped(''); setPurgeScope('mine'); };

  const clearPurgeFilters = () => { f.clearAll(); setFilterPaper(''); };

  const handlePurge = async () => {
    if (!purgeArmed || purgeMatched === 0) return;
    setPurging(true);
    let res: Awaited<ReturnType<typeof purgeQuestionBank>>;
    try {
      res = await purgeQuestionBank({ scope: purgeScope, confirm: purgePhrase, filters: purgeFilters }, me);
    } catch {
      // A throw skipped setPurging(false): the destructive Purge button stayed
      // disabled with no message about whether anything was deleted.
      flash(false, 'Purge request server tak nahi pahunch payi. Kuch delete nahi hua — dobara try karein.');
      return;
    } finally {
      setPurging(false);
    }
    if (res.ok) {
      closePurge();
      flash(true, (res.data as any)?.message || `${(res.data as any)?.deleted || 0} questions delete ho gaye.`);
      refresh();
    } else flash(false, res.message || 'Purge fail hua.');
  };

  React.useEffect(() => {
    if (f.filters.exam !== 'NEET UG' && filterPaper) setFilterPaper('');
  }, [f.filters.exam, filterPaper]);

  const submitSingle = async () => {
    const filledOptions = draft.options.filter((o) => o.trim());
    if (!draft.questionText.trim() || filledOptions.length < 2 || !draft.chapter.trim()) {
      flash(false, 'Question, kam se kam 2 options aur chapter zaroori hain.');
      return;
    }
    const isMulti = draft.questionType === 'multi_correct';
    const key = isMulti ? normalizeIndices(draft.correctOptionIndices) : [draft.correctOptionIndex];
    if (!key.length || key.some((i) => !draft.options[i]?.trim()) || !draft.options.slice(0, filledOptions.length).every((o) => o.trim())) {
      flash(false, isMulti
        ? 'Options bina gap ke bharein aur kam se kam ek sahi option tick karein.'
        : 'Options bina gap ke bharein aur sahi answer wala option chunen.');
      return;
    }
    const neetError = datedNeetPyqError({ ...draft, options: filledOptions, correctOptionIndex: key[0] });
    if (neetError) { flash(false, neetError); return; }
    setUploading(true);
    let res: Awaited<ReturnType<typeof uploadPlatformQuestions>>;
    try {
      res = await uploadPlatformQuestions(
        {
          ...draft,
          options: filledOptions,
          // The scalar key is the FIRST correct option — the server derives the
          // same value, this keeps the pre-migration schema readable too.
          correctOptionIndex: key[0],
          correctOptionIndices: isMulti ? key : undefined,
        },
        me
      );
    } catch {
      // Without this the Add form stayed on "Saving…" and the admin could not
      // tell whether the question landed.
      flash(false, 'Question server tak nahi pahuncha. Kuch add nahi hua — dobara try karein.');
      return;
    } finally {
      setUploading(false);
    }
    if (res.ok) {
      flash(true, res.message || 'Question add ho gaya.');
      setShowAdd(false);
      setDraft({ ...draft, questionText: '', options: ['', '', '', ''], correctOptionIndex: -1, correctOptionIndices: [], chapter: '', topic: '', explanation: '' });
      refresh();
    } else flash(false, res.message || 'Add fail hua.');
  };

  const runParse = () => setParsed(parseBulkImport(rawPaste));

  const submitBulk = async () => {
    if (!parsed?.items.length || parsed.errors.length) return;
    setUploading(true);
    let res: Awaited<ReturnType<typeof uploadPlatformQuestions>>;
    try {
      res = await uploadPlatformQuestions(parsed.items, me);
    } catch {
      // "Import ho gaya!" could never be printed here, but the panel stayed
      // disabled with the parsed list still on screen and no explanation.
      flash(false, 'Import server tak nahi pahuncha. Kuch add nahi hua — dobara try karein.');
      return;
    } finally {
      setUploading(false);
    }
    if (res.ok) {
      const inserted = res.data?.inserted ?? parsed.items.length;
      const dupes = (res.data?.duplicates ?? 0) + parsed.duplicates;
      flash(
        inserted > 0,
        `${inserted} questions import ho gaye!` +
          (dupes ? ` ${dupes} duplicate skip kiye.` : '') +
          (parsed.errors.length ? ` (${parsed.errors.length} parse warnings)` : ''),
      );
      setShowBulk(false);
      setRawPaste('');
      setParsed(null);
      refresh();
    } else flash(false, res.message || 'Import fail hua.');
  };

  const openEdit = (q: PlatformQuestion) => {
    setEditId(q.id);
    setEditDraft({
      questionText: q.questionText,
      options: q.options?.length ? [...q.options] : ['', '', '', ''],
      correctOptionIndex: q.correctOptionIndex >= 0 ? q.correctOptionIndex : -1,
      // A multi-correct row must open in multi mode even when the array is
      // missing on a pre-migration deploy — the questionType says so.
      questionType: q.questionType === 'multi_correct' ? 'multi_correct' : 'single_correct',
      correctOptionIndices: q.questionType === 'multi_correct'
        ? (normalizeIndices(q.correctOptionIndices).length ? normalizeIndices(q.correctOptionIndices) : normalizeIndices(q.correctOptionIndex))
        : [],
      examType: q.examType || '',
      subject: q.subject || '',
      chapter: q.chapter || '',
      topic: q.topic || '',
      year: q.year,
      shiftOrSet: q.shiftOrSet || '',
      difficulty: q.difficulty || 'Medium',
      explanation: q.explanation || '',
    });
  };

  const saveEdit = async (q: PlatformQuestion) => {
    const options = editDraft.options.filter((o) => o.trim());
    if (!editDraft.questionText.trim() || options.length < 2 || !editDraft.chapter.trim() || !editDraft.examType.trim() || !editDraft.subject.trim()) {
      flash(false, 'Question, 2+ options, exam, subject aur chapter zaroori hain.');
      return;
    }
    const isMulti = editDraft.questionType === 'multi_correct';
    const editKey = isMulti
      ? normalizeIndices(editDraft.correctOptionIndices).filter((i) => i < options.length)
      : [Math.min(editDraft.correctOptionIndex, options.length - 1)];
    if (!editKey.length || editKey.some((i) => i < 0 || !options[i]?.trim())) {
      flash(false, isMulti ? 'Kam se kam ek sahi option tick karein.' : 'Options aur correct answer theek se bharein.');
      return;
    }
    const neetError = datedNeetPyqError({ ...editDraft, options, correctOptionIndex: editKey[0] });
    if (neetError) { flash(false, neetError); return; }
    setSavingEdit(true);
    let res: Awaited<ReturnType<typeof updatePlatformQuestion>>;
    try {
      res = await updatePlatformQuestion(
        q.id,
        {
          ...editDraft,
          options,
          correctOptionIndex: editKey[0],
          // [] demotes a question back to single-answer on the server (the
          // questionType sent alongside says single_correct).
          correctOptionIndices: isMulti ? editKey : [],
          // The row's owner is visible on screen; sending this says the admin
          // saw the warning and still means to rewrite someone else's question.
          ...(q.authorId && q.authorId !== currentUser.id ? { confirmOther: true } : {}),
        },
        me,
      );
    } catch {
      // The edit stayed open on "Saving…" with no word about whether the change
      // reached the bank.
      flash(false, 'Update server tak nahi pahuncha. Kuch badla nahi — dobara try karein.');
      return;
    } finally {
      setSavingEdit(false);
    }
    if (res.ok) {
      flash(true, 'Update ho gaya.');
      setEditId('');
      // Re-tagging changes which facets exist, so the dropdowns reload too.
      refresh();
    } else flash(false, res.message || 'Update fail hua.');
  };

  const withdraw = async (q: PlatformQuestion) => {
    const isOthers = Boolean(q.authorId) && q.authorId !== currentUser.id;
    // Withdrawing your own upload is a normal undo; withdrawing another
    // admin's is not, and the list gives no other signal before it happens.
    if (isOthers && confirmWithdrawId !== q.id) {
      setConfirmWithdrawId(q.id);
      flash(false, 'Ye question kisi aur admin ka hai — withdraw confirm karne ke liye dobara dabayein.');
      return;
    }
    setConfirmWithdrawId('');
    let res: Awaited<ReturnType<typeof withdrawPlatformQuestion>>;
    try {
      res = await withdrawPlatformQuestion(q.id, { confirmOther: isOthers }, me);
    } catch {
      flash(false, 'Withdraw server tak nahi pahuncha. Question abhi bhi bank me hai.');
      return;
    }
    if (res.ok) {
      flash(true, `"${q.questionText.slice(0, 40)}…" withdraw ho gaya.`);
      refresh();
    } else flash(false, res.message || 'Withdraw fail hua.');
  };

  const visible = questions;
  // An exam the platform SHIPS a bank for, but that nobody has installed yet:
  // the filtered list is legitimately empty, and the empty state must say so
  // (with the fix) instead of looking like a broken filter.
  const examBankMissing = Boolean(f.filters.exam)
    && f.options.exam.find((o) => o.value === f.filters.exam)?.count === 0;
  // Defaults PLUS whatever the bank actually holds: a CSV can introduce an
  // exam the hardcoded list never had, and that exam then had to be
  // unselectable in every form on this screen.
  const examChoices = React.useMemo(
    () => mergeExamChoices(f.knownValues.exam, draft.examType),
    [f.knownValues.exam, draft.examType],
  );
  const editExamChoices = React.useMemo(
    () => mergeExamChoices(f.knownValues.exam, editDraft.examType),
    [f.knownValues.exam, editDraft.examType],
  );
  const yearChoices = React.useMemo(() => questionYearChoices(), []);

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileSectionTitle tone="admin">Question bank</MobileSectionTitle>
          <MobileCard tone="admin">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="sc-text-11 opacity-80">Bank: <b>{loadError ? 'unknown (read failed)' : total}</b> · Aapke manual: <b>{myTotal}</b>{loading ? ' · loading...' : ''}</p>
              <MobileButton tone="admin" variant="ghost" onClick={() => setShowWhy(!showWhy)}>Why?</MobileButton>
            </div>
            {showWhy && <p className="mt-2 sc-text-11 opacity-70 leading-relaxed">Every question is tagged by exam, subject, chapter and topic so the Test Composer and PYQ Explorer can find it. Withdraw keeps the row in the audit trail.</p>}
          </MobileCard>
          {msg && <MobileCard tone="admin"><p className={`sc-text-11 ${msg.ok ? 'text-emerald-500' : 'text-rose-500'}`}>{msg.text}</p></MobileCard>}
          <MobileCard tone="admin" className="space-y-2">
            <MobileField tone="admin" label="Search">
              <MobileInput tone="admin" value={f.search} onChange={(e: React.ChangeEvent<HTMLInputElement>) => f.setSearch(e.target.value)} placeholder="Text, tag, or topic..." />
            </MobileField>
            <div className="grid grid-cols-2 gap-2">
              {FILTER_ORDER.map((key) => (
                <MobileField key={key} tone="admin" label={key}>
                  <MobileSelect tone="admin" value={f.filters[key] || ''} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => f.setFilter(key, e.target.value)}>
                    <option value="">All</option>
                    {(f.options[key] || []).map((o) => <option key={o.value} value={o.value}>{o.value} ({o.count})</option>)}
                  </MobileSelect>
                </MobileField>
              ))}
            </div>
            <MobileField tone="admin" label="Paper">
              <MobileInput tone="admin" value={filterPaper} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilterPaper(e.target.value)} placeholder="e.g. 2024 Shift 1" />
            </MobileField>
            <div className="flex flex-wrap gap-2">
              <MobileButton tone="admin" variant={onlyMine ? 'solid' : 'ghost'} onClick={f.toggleOnlyMine}>Only mine</MobileButton>
              <MobileButton tone="admin" variant="ghost" onClick={() => { f.clearAll(); setFilterPaper(''); }}>Clear filters</MobileButton>
            </div>
          </MobileCard>
          <div className="flex flex-wrap gap-2">
            <MobileButton tone="admin" variant={showAdd ? 'solid' : 'ghost'} onClick={() => setShowAdd(!showAdd)}>{showAdd ? 'Close add' : 'Add question'}</MobileButton>
            <MobileButton tone="admin" variant={showBulk ? 'solid' : 'ghost'} onClick={() => setShowBulk(!showBulk)}>{showBulk ? 'Close bulk' : 'Bulk import'}</MobileButton>
            <MobileButton tone="admin" variant="ghost" onClick={() => setPurgeOpen(!purgeOpen)}>{purgeOpen ? 'Close purge' : 'Purge'}</MobileButton>
          </div>
          {showAdd && (
            <MobileCard tone="admin" className="space-y-2">
              <MobileField tone="admin" label="Question text"><MobileTextArea tone="admin" rows={3} value={draft.questionText} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDraft({ ...draft, questionText: e.target.value })} /></MobileField>
              {draft.options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <MobileButton tone="admin" variant={draft.correctOptionIndex === i ? 'solid' : 'ghost'} onClick={() => setDraft({ ...draft, correctOptionIndex: i })}>{String.fromCharCode(65 + i)}</MobileButton>
                  <MobileInput tone="admin" value={opt} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { const options = [...draft.options]; options[i] = e.target.value; setDraft({ ...draft, options }); }} placeholder={`Option ${String.fromCharCode(65 + i)}`} />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2">
                <MobileField tone="admin" label="Exam"><MobileInput tone="admin" value={draft.examType} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, examType: e.target.value })} /></MobileField>
                <MobileField tone="admin" label="Subject"><MobileInput tone="admin" value={draft.subject} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, subject: e.target.value })} /></MobileField>
                <MobileField tone="admin" label="Chapter"><MobileInput tone="admin" value={draft.chapter} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, chapter: e.target.value })} /></MobileField>
                <MobileField tone="admin" label="Topic"><MobileInput tone="admin" value={draft.topic || ''} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, topic: e.target.value })} /></MobileField>
              </div>
              <MobileField tone="admin" label="Difficulty">
                <MobileSelect tone="admin" value={draft.difficulty} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setDraft({ ...draft, difficulty: e.target.value })}>
                  {['Easy', 'Medium', 'Hard'].map((d) => <option key={d} value={d}>{d}</option>)}
                </MobileSelect>
              </MobileField>
              <MobileButton tone="admin" variant="solid" onClick={() => void submitSingle()} disabled={!draft.questionText.trim() || draft.correctOptionIndex < 0}>Add to bank</MobileButton>
            </MobileCard>
          )}
          {showBulk && (
            <MobileCard tone="admin" className="space-y-2">
              <MobileField tone="admin" label="Paste CSV / JSON lines"><MobileTextArea tone="admin" rows={5} value={rawPaste} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRawPaste(e.target.value)} placeholder="questionText,optionA,optionB,optionC,optionD,correct,exam,subject,chapter" /></MobileField>
              <MobileButton tone="admin" variant="ghost" onClick={runParse} disabled={!rawPaste.trim()}>Parse</MobileButton>
              {parsed && (
                <p className="sc-text-11 opacity-80">{parsed.items.length} ready · {parsed.duplicates} duplicates · {parsed.errors.length} warnings</p>
              )}
              <MobileButton tone="admin" variant="solid" onClick={() => void submitBulk()} disabled={uploading || !parsed?.items.length || parsed.errors.length > 0}>{uploading ? 'Importing...' : 'Import questions'}</MobileButton>
            </MobileCard>
          )}
          {editId && (
            <MobileCard tone="admin" className="space-y-2">
              <MobileField tone="admin" label="Edit question text"><MobileTextArea tone="admin" rows={3} value={editDraft.questionText} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditDraft({ ...editDraft, questionText: e.target.value })} /></MobileField>
              {editDraft.options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <MobileButton tone="admin" variant={editDraft.correctOptionIndex === i ? 'solid' : 'ghost'} onClick={() => setEditDraft({ ...editDraft, correctOptionIndex: i })}>{String.fromCharCode(65 + i)}</MobileButton>
                  <MobileInput tone="admin" value={opt} onChange={(e: React.ChangeEvent<HTMLInputElement>) => { const options = [...editDraft.options]; options[i] = e.target.value; setEditDraft({ ...editDraft, options }); }} placeholder={`Option ${String.fromCharCode(65 + i)}`} />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2">
                <MobileField tone="admin" label="Exam"><MobileInput tone="admin" value={editDraft.examType} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditDraft({ ...editDraft, examType: e.target.value })} /></MobileField>
                <MobileField tone="admin" label="Subject"><MobileInput tone="admin" value={editDraft.subject} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditDraft({ ...editDraft, subject: e.target.value })} /></MobileField>
                <MobileField tone="admin" label="Chapter"><MobileInput tone="admin" value={editDraft.chapter} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditDraft({ ...editDraft, chapter: e.target.value })} /></MobileField>
                <MobileField tone="admin" label="Difficulty">
                  <MobileSelect tone="admin" value={editDraft.difficulty} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditDraft({ ...editDraft, difficulty: e.target.value })}>
                    {['Easy', 'Medium', 'Hard'].map((d) => <option key={d} value={d}>{d}</option>)}
                  </MobileSelect>
                </MobileField>
              </div>
              <MobileField tone="admin" label="Explanation"><MobileTextArea tone="admin" rows={2} value={editDraft.explanation || ''} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditDraft({ ...editDraft, explanation: e.target.value })} /></MobileField>
              <div className="flex gap-2">
                {(() => { const q = questions.find((row) => row.id === editId); return q ? (
                  <MobileButton tone="admin" variant="solid" onClick={() => void saveEdit(q)} disabled={savingEdit}>{savingEdit ? 'Saving...' : 'Save changes'}</MobileButton>
                ) : null; })()}
                <MobileButton tone="admin" variant="ghost" onClick={() => setEditId('')}>Cancel</MobileButton>
              </div>
            </MobileCard>
          )}
          {purgeOpen && (
            <MobileCard tone="admin" className="space-y-2">
              <MobilePillStrip tone="admin" items={[{ id: 'mine', label: `Mine (${myTotal})` }, { id: 'all', label: `All (${purgeMatched})` }]} onSelect={(id) => setPurgeScope(id as 'mine' | 'all')} />
              <p className="sc-text-11 opacity-80">Type <b>{purgePhrase}</b> to delete {purgeMatched} matching questions. This cannot be undone.</p>
              <MobileInput tone="admin" value={purgeTyped} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPurgeTyped(e.target.value)} placeholder={purgePhrase} />
              <div className="flex gap-2">
                <MobileButton tone="admin" variant="solid" onClick={() => void handlePurge()} disabled={!purgeArmed || purging}>{purging ? 'Purging...' : `Purge ${purgeMatched}`}</MobileButton>
                <MobileButton tone="admin" variant="ghost" onClick={closePurge}>Cancel</MobileButton>
                <MobileButton tone="admin" variant="ghost" onClick={clearPurgeFilters}>Clear filters</MobileButton>
              </div>
            </MobileCard>
          )}
          {questions.map((q) => (
            <MobileRowCard
              key={q.id}
              tone="admin"
              title={q.questionText}
              sub={<span className="opacity-70">{q.examType} · {q.subject} · {q.chapter}{q.topic ? ` · ${q.topic}` : ''}{q.year ? ` · ${q.year}` : ''} · {q.difficulty || 'Medium'}</span>}
              right={<MobileBadge tone="admin">{q.questionType === 'multi_correct' ? 'Multi' : 'Single'}</MobileBadge>}
            >
              <div className="flex flex-wrap gap-2">
                <MobileButton tone="admin" variant="ghost" onClick={() => openEdit(q)}>Edit</MobileButton>
                <MobileButton tone="admin" variant="ghost" onClick={() => (confirmWithdrawId === q.id ? void withdraw(q) : setConfirmWithdrawId(q.id))}>
                  {confirmWithdrawId === q.id ? 'Confirm withdraw' : 'Withdraw'}
                </MobileButton>
              </div>
            </MobileRowCard>
          ))}
          {questions.length === 0 && !loading && <MobileCard tone="admin"><p className="sc-text-11 opacity-70">No questions match these filters.</p></MobileCard>}
          <div className="flex items-center justify-between">
            <p className="sc-text-11 opacity-70">Page {page + 1}</p>
            <div className="flex gap-2">
              <MobileButton tone="admin" variant="ghost" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>Prev</MobileButton>
              <MobileButton tone="admin" variant="ghost" onClick={() => setPage(page + 1)} disabled={questions.length < pageSize}>Next</MobileButton>
            </div>
          </div>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-3">
      {/* Shared by the add form AND the edit drawer, so both suggest the
          taxonomy the bank already uses. */}
      <datalist id="qb-subjects">{f.knownValues.subject.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="qb-chapters">{f.knownValues.chapter.map((v) => <option key={v} value={v} />)}</datalist>
      <datalist id="qb-topics">{f.knownValues.topic.map((v) => <option key={v} value={v} />)}</datalist>

      {/* Header + the counts that used to need their own banner. */}
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div className="min-w-[220px]">
          <h3 className="font-bold text-slate-100 text-sm">📚 Question Bank (PYQ + Practice)</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Bank: <b className="text-indigo-300">{loadError ? 'unknown (read failed)' : total}</b> · Aapke manual uploads: <b className="text-emerald-300">{myTotal}</b> · fresh deploy = 0
            <Button variant="ghost" onClick={() => setShowWhy((v) => !v)} className="ml-1.5 text-indigo-300 hover:text-indigo-200 underline underline-offset-2">
              {showWhy ? 'band karein' : 'ye kyun?'}
            </Button>
          </p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <Button variant="primary" onClick={() => { setShowBulk(true); setParsed(null); }}>
            <FileUp className="w-3.5 h-3.5" /> Bulk Import
          </Button>
          <Button
            variant="ghost"
            onClick={() => setShowAdd(!showAdd)}
            className="h-8 px-3 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Single Add
          </Button>
          <Button variant="ghost" onClick={refresh} title="Refresh" aria-label="Refresh question bank" className="h-8 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
          {total > 0 && (
            <Button variant="ghost" onClick={() => (purgeOpen ? closePurge() : setPurgeOpen(true))} className="h-8 px-3 rounded-lg bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5">
              <Trash className="w-3.5 h-3.5" /> Purge…
            </Button>
          )}
        </div>
      </div>

      {showWhy && (
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
          <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-slate-400 leading-relaxed">
            <b className="text-slate-200">Zero fake data policy:</b> Naye deploy pe bank 0 se start hota hai. Demo seed kabhi Supabase me nahi jata.
            {total > 0 ? (
              <>
                {' '}Abhi bank me <b className="text-slate-200">{total}</b> questions hain — ye platform-wide hain (dusre admins ya purane test rows). Aapke manual uploads: <b className="text-emerald-300">{myTotal}</b>.
                {myTotal === 0 && <span className="text-amber-300"> Installed Question Banks platform content hote hain, isliye "My Uploads" me count nahi hote. Unhe filtered option 2 se delete kiya ja sakta hai.</span>}
              </>
            ) : (
              <span className="text-emerald-300"> Abhi bank khali hai — sahi hai, koi fake data nahi.</span>
            )}
          </div>
        </div>
      )}

      {/* Keep filters directly under the Question Bank header/Purge action.
          They used to render after the large Single Add and Bulk Import panels;
          opening either one pushed the controls below the fold and made the
          filtered-purge feature look absent. */}
      {/* The exam filter's descriptive label. `QuestionFilterBar` renders the
          select (id `question-filter-exam`) with a terse "Exam filter"
          aria-label; this sr-only label names it the same way the NEET paper
          select below is named ("Filter bank by NEET paper"), because a screen
          reader must be able to tell the two filters apart. It is a real
          `<label for>`, not decoration — do not delete it. */}
      <label htmlFor="question-filter-exam" className="sr-only">Filter bank by exam</label>
      <QuestionFilterBar
        filters={f.filters}
        options={f.options}
        onFilterChange={f.setFilter}
        search={f.search}
        onSearchChange={f.setSearch}
        onlyMine={f.onlyMine}
        onToggleMine={f.toggleOnlyMine}
        onClear={f.clearAll}
        activeCount={f.activeCount}
        total={total}
        myTotal={myTotal}
        facetsLoading={f.facetsLoading}
        truncated={f.facetsTruncated}
      />
      {f.filters.exam === 'NEET UG' && (
        <select value={filterPaper} aria-label="Filter bank by NEET paper" onChange={(e) => setFilterPaper(e.target.value)} className={`${inputCls} max-w-md text-xs`}>
          <option value="">Sab NEET papers & practice</option>
          {neetPaperReferences.map((paper) => <option key={paper.shiftOrSet} value={paper.shiftOrSet}>{paper.shiftOrSet}</option>)}
        </select>
      )}

      {/* PURGE — hard delete, so the TARGET is spelled out (scope + the filters
          the delete carries) and the phrase must be typed. Defaults to "only
          mine": the bank is shared, and the old one-click confirm() wiped every
          other admin's uploads too. */}
      {purgeOpen && (
        <div className="rounded-2xl bg-rose-950/40 border border-rose-500/40 p-4 space-y-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-300 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-rose-100 text-sm">Questions permanently delete karein</h4>
              <p className="text-xs text-rose-300 mt-0.5">
                Ye hard delete hai — undo nahi hota, backup nahi banta. Upar filter bar mein jo filters active hain wahi apply honge;
                filters hata denge to selected scope ka poora bank target ho jayega.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950/60 border border-rose-500/20 p-2.5 space-y-1.5" data-testid="purge-target">
            <p className="text-xs text-rose-100/90">
              {purgeFilterChips.length > 0 ? (
                <>Target: <b>{purgeScope === 'mine' ? 'aapke manual uploads' : 'sabhi filtered questions'}</b> — in filters ke matches:</>
              ) : (
                <>Koi filter nahi — target: <b>{purgeScope === 'mine' ? 'aapke saare manual uploads' : 'poora bank'}</b>.</>
              )}
            </p>
            {purgeFilterChips.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {purgeFilterChips.map((chip) => (
                  <span key={chip} className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-xs text-rose-100">{chip}</span>
                ))}
                <Button variant="ghost" onClick={clearPurgeFilters} className="text-xs text-rose-200 underline underline-offset-2">
                  Filters hatao
                </Button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              // Number both scopes so the two destructive systems stay visible
              // and map directly to the explanation next to them.
              { id: 'mine', label: `1 · Mere uploads (${myTotal})` },
              // With filters on, "(total)" is the FILTERED total — calling that
              // "Poora bank" would promise a bigger delete than it does.
              { id: 'all', label: purgeFilterChips.length > 0 ? `2 · Sabhi filtered (${total})` : `2 · Poora bank (${total})` },
            ] as const).map((opt) => (
              <Chip
                key={opt.id}
                selected={purgeScope === opt.id}
                disabled={opt.id === 'all' && purgeAllLocked}
                title={opt.id === 'all' && purgeAllLocked
                  ? 'Filter bar "My Uploads" pe hai — pehle wahan All chunein ya filters hataayein.'
                  : undefined}
                onClick={() => { if (opt.id === 'all' && purgeAllLocked) return; setPurgeScope(opt.id); setPurgeTyped(''); }}
              >
                {opt.label}
              </Chip>
            ))}
            <span className="text-xs text-rose-300">
              {purgeAllLocked
                ? 'Filter bar "My Uploads" pe hai — sirf aapke Single Add/Bulk Import questions delete ho sakte hain.'
                : purgeScope === 'mine'
                  ? myTotal === 0
                    ? 'Aapke manual matches 0 hain. Installed platform bank option 2 me aata hai.'
                    : 'Sirf aapke Single Add/Bulk Import questions; platform bank aur dusre admins safe rahenge.'
                  : 'Platform bank aur dusre admins ke matching questions bhi delete ho jayenge.'}
            </span>
          </div>
          <p className="text-xs text-rose-300">
            {purgeMatched === 0
              ? 'Is target me abhi koi question nahi hai — delete karne ke liye kuch nahi.'
              : <>Is target me <b className="text-rose-100">{purgeMatched}</b> questions hain — sabhi permanently delete honge.</>}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <label className="text-xs text-rose-300">
              Confirm karne ke liye <b className="text-rose-100">{purgePhrase}</b> type karein:
            </label>
            <input
              value={purgeTyped}
              onChange={(e) => setPurgeTyped(e.target.value)}
              placeholder={purgePhrase}
              aria-label={`Type ${purgePhrase} to confirm`}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-rose-500/40 text-rose-100 text-xs font-mono w-40 focus:outline-none focus:border-rose-400"
            />
            <Button variant="danger" size="sm" onClick={handlePurge} disabled={!purgeArmed || purging || purgeMatched === 0}>
              {purging ? 'Delete ho raha…' : 'Delete karein'}
            </Button>
            <Button variant="secondary" size="sm" onClick={closePurge}>Cancel</Button>
          </div>
        </div>
      )}

      {msg && (
        <p className={`text-xs rounded-xl px-3 py-2 border inline-flex items-center gap-1.5 ${msg.ok ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-rose-300 bg-rose-500/10 border-rose-500/30'}`}>
          {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />} {msg.text}
        </p>
      )}
      {loadError && !loading && (
        <p role="alert" className="text-xs rounded-xl px-3 py-2 border text-rose-200 bg-rose-500/10 border-rose-500/30">
          Question Bank read failed: {loadError} Actual question count unknown. Refresh karke retry karein;
          zarurat ho to admin session aur database connection check karein.
        </p>
      )}

      {/* SINGLE ADD */}
      {showAdd && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
          <textarea value={draft.questionText} onChange={(e) => setDraft((d) => ({ ...d, questionText: e.target.value }))} rows={2} placeholder="Question ka text…" className={inputCls} />
          <p className="text-xs text-slate-500">Repo image: <code className="text-slate-300">![diagram](/question-assets/folder/file.png)</code> — image file ko <code>public/question-assets/</code> mein commit/push karein. Yahi syntax option aur solution mein bhi use hota hai.</p>
          {/* Question type: single answer (default) or WBJEE Category III
              (one or more correct). Switching modes carries the key across so
              picking a type never silently drops the answer you just chose. */}
          <label className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
            Question type:
            <select
              aria-label="Question type"
              value={draft.questionType || 'single_correct'}
              onChange={(e) => setDraft((d) => {
                const next = e.target.value;
                if (next === 'multi_correct') {
                  const seed = normalizeIndices(d.correctOptionIndices).length
                    ? normalizeIndices(d.correctOptionIndices)
                    : normalizeIndices(d.correctOptionIndex);
                  return { ...d, questionType: next, correctOptionIndices: seed, correctOptionIndex: seed[0] ?? -1 };
                }
                const seed = normalizeIndices(d.correctOptionIndices);
                return { ...d, questionType: next, correctOptionIndices: [], correctOptionIndex: seed.length ? seed[0] : d.correctOptionIndex };
              })}
              className={`${inputCls} w-auto`}
            >
              <option value="single_correct">Single correct (MCQ)</option>
              <option value="multi_correct">Multi-correct (WBJEE Category III)</option>
            </select>
            {draft.questionType === 'multi_correct' && (
              <span className="text-amber-300">Aap ek se zyada option tick kar sakte hain — sab tick karne par full marks, adhoore par partial, galat par 0 (negative nahi).</span>
            )}
          </label>
          <OptionsEditor
            options={draft.options}
            correctIndex={draft.correctOptionIndex}
            multi={draft.questionType === 'multi_correct'}
            correctIndices={draft.correctOptionIndices}
            onEdit={(i, value) => setDraft((d) => { const options = [...d.options]; options[i] = value; return { ...d, options }; })}
            onPickCorrect={(i) => setDraft((d) => {
              if (d.questionType !== 'multi_correct') return { ...d, correctOptionIndex: i };
              const current = normalizeIndices(d.correctOptionIndices);
              const next = current.includes(i) ? current.filter((x) => x !== i) : [...current, i];
              const sorted = normalizeIndices(next);
              return { ...d, correctOptionIndices: sorted, correctOptionIndex: sorted[0] ?? -1 };
            })}
          />
          {/* The same vocabulary the filters use: pick an existing subject/
              chapter/topic from the list, or type a brand-new one. Picking keeps
              the bank's tags consistent, which is what makes filtering work. */}
          <div className="grid sm:grid-cols-3 gap-2">
            <select aria-label="Question exam" value={draft.examType} onChange={(e) => setDraft((d) => ({ ...d, examType: e.target.value }))} className={inputCls}>
              {examChoices.map((x) => <option key={x}>{x}</option>)}
            </select>
            <input aria-label="Question subject" list="qb-subjects" value={draft.subject} onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))} placeholder="Subject" className={inputCls} />
            <input aria-label="Question chapter" list="qb-chapters" value={draft.chapter} onChange={(e) => setDraft((d) => ({ ...d, chapter: e.target.value }))} placeholder="Chapter *" className={inputCls} />
            <input aria-label="Question topic" list="qb-topics" value={draft.topic} onChange={(e) => setDraft((d) => ({ ...d, topic: e.target.value }))} placeholder="Topic" className={inputCls} />
            {/* A free-text year accepted "20233" and the row then matched no
                filter. A picker cannot produce a year that does not exist. */}
            <select aria-label="Question year" value={draft.year ?? ''} onChange={(e) => setDraft((d) => ({ ...d, year: Number(e.target.value) || undefined }))} className={inputCls}>
              <option value="">Year (optional)</option>
              {yearChoices.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            {/* Easy/Medium/Hard — the scale the student PYQ UI actually reads. */}
            <input aria-label="Question paper or sitting" value={draft.shiftOrSet || ''} onChange={(e) => setDraft((d) => ({ ...d, shiftOrSet: e.target.value }))} maxLength={120} placeholder="Paper/sitting (catalog ka shiftOrSet)" className={inputCls} />
            <select aria-label="Question difficulty" value={draft.difficulty} onChange={(e) => setDraft((d) => ({ ...d, difficulty: e.target.value }))} className={inputCls}>
              {QUESTION_DIFFICULTIES.map((x) => <option key={x}>{x}</option>)}
            </select>
          </div>
          <div className="text-xs text-slate-400">
            {draft.questionType === 'multi_correct' ? (
              <>Sahi answer (ek ya zyada): {normalizeIndices(draft.correctOptionIndices).length === 0
                ? <span className="text-amber-300">kam se kam ek option tick karein</span>
                : <span className="text-emerald-300">{optionLetters(draft.correctOptionIndices)} — {normalizeIndices(draft.correctOptionIndices).map((i) => draft.options[i]).filter(Boolean).join(' / ')}</span>}</>
            ) : (
              <>Sahi answer: {draft.correctOptionIndex < 0 ? <span className="text-amber-300">A/B/C/D mein se ek option select karein</span> : <span className="text-emerald-300">{String.fromCharCode(65 + draft.correctOptionIndex)} — {draft.options[draft.correctOptionIndex]}</span>}</>
            )}
          </div>
          <textarea value={draft.explanation} onChange={(e) => setDraft((d) => ({ ...d, explanation: e.target.value }))} rows={8} maxLength={10000} placeholder="Detailed solution / explanation (dated NEET PYQ ke liye zaroori)" className={inputCls} />
          <QuestionPreview questionText={draft.questionText} options={draft.options} correctIndex={draft.correctOptionIndex} correctIndices={draft.questionType === 'multi_correct' ? normalizeIndices(draft.correctOptionIndices) : []} explanation={draft.explanation} />
          <Button variant="ghost" onClick={submitSingle} disabled={uploading} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold">
            {uploading ? 'Save ho raha…' : 'Bank me add karein'}
          </Button>
        </div>
      )}

      {/* BULK IMPORT */}
      {showBulk && (
        <div className="rounded-2xl bg-slate-900 border border-indigo-500/40 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="font-bold text-slate-100 text-sm inline-flex items-center gap-1.5">
              <Upload className="w-4 h-4 text-indigo-400" /> Bulk Import — CSV ya JSON paste karein
            </h4>
            <Button variant="ghost" onClick={() => { setRawPaste(NEET_QUESTION_CSV_HEADER); setParsed(null); }} className="text-xs text-indigo-300 hover:text-indigo-200 underline">
              Blank NEET CSV header dikhein
            </Button>
          </div>
          <p className="text-xs text-slate-400">
            Excel me banao → rows copy → yahan paste → Parse. Header row zaroori:
            <code className="ml-1 text-xs text-slate-300">questionText, optionA..D, correctOption(A-D), examType, subject, chapter, topic, year, shiftOrSet, difficulty, explanation</code>
          </p>
          <textarea value={rawPaste} onChange={(e) => { setRawPaste(e.target.value); setParsed(null); }} rows={6} placeholder="Ya JSON array paste karein: [{ questionText, options:[…], correctOptionIndex, examType, subject, chapter, year, shiftOrSet, … }]" className={`${inputCls} font-mono text-xs`} />
          <div className="flex gap-2">
            <Button variant="ghost" onClick={runParse} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold">Parse karein</Button>
            {parsed && (
              <Button variant="ghost" onClick={submitBulk} disabled={uploading || !parsed.items.length || parsed.errors.length > 0} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold">
                {uploading ? 'Import ho raha…' : `${parsed.items.length} questions import karein`}
              </Button>
            )}
          </div>
          {parsed && (
            <div className="text-xs space-y-1">
              <p className={parsed.items.length ? 'text-emerald-300' : 'text-rose-300'}>
                {parsed.items.length} valid question{parsed.items.length !== 1 ? 's' : ''} mile
                {parsed.duplicates > 0 && <span className="text-amber-300"> · {parsed.duplicates} duplicate paste me hi skip kiye</span>}
              </p>
              {parsed.items.length > 0 && (
                <p className="text-slate-500">Jo questions bank me pehle se hain wo import ke waqt apne aap skip ho jayenge.</p>
              )}
              {parsed.errors.length > 0 && <p className="text-amber-300">Sabhi errors theek karein; tabhi import hoga. Galat answer ko A maan kar save nahi karenge.</p>}
              {parsed.errors.slice(0, 5).map((e, i) => <p key={i} className="text-amber-300">⚠ {e}</p>)}
              {parsed.items.slice(0, 3).map((q, i) => (
                <div key={i} className="text-slate-400 border-t border-slate-800 pt-1.5 space-y-0.5">
                  <div className="line-clamp-2 max-h-16 overflow-hidden">• <RichText text={q.questionText} /> [{q.examType} · {q.subject} · {q.chapter} · {q.topic || 'topic missing'} · {q.year || 'year missing'}]</div>
                  <div>
                    Paper: {q.shiftOrSet || 'unspecified'} · Answer:{' '}
                    {q.questionType === 'multi_correct' ? (
                      <>
                        {optionLetters(q.correctOptionIndices)} (
                        {normalizeIndices(q.correctOptionIndices).map((optionIndex, answerIndex) => (
                          <React.Fragment key={optionIndex}>
                            {answerIndex > 0 ? ' / ' : null}
                            <RichText text={String(q.options[optionIndex] ?? '')} />
                          </React.Fragment>
                        ))})
                      </>
                    ) : (
                      <>
                        {String.fromCharCode(65 + q.correctOptionIndex)} (
                        <RichText text={String(q.options[q.correctOptionIndex] ?? '')} />)
                      </>
                    )}
                  </div>
                  <div className="line-clamp-2 max-h-16 overflow-hidden"><strong>Solution:</strong> <RichText text={q.explanation?.trim() || '⚠ Not provided'} /></div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* List — skeleton rows only on the very first load; later page/filter
          changes keep the previous rows visible (dimmed) until the next page
          arrives, so the layout never jumps and the pager stays reachable. */}
      {loading && questions.length === 0 ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading questions">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-16 rounded-xl bg-slate-900 border border-slate-800 animate-pulse" />)}
        </div>
      ) : loadError ? null : questions.length === 0 && total === 0 && !loading ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <p className="text-slate-200 font-semibold text-sm">Is filter mein abhi questions nahi hain.</p>
          <p className="text-xs text-slate-500 mt-1">
            {examBankMissing
              ? <>
                  <b className="text-slate-300">{f.filters.exam}</b> ka bank platform ke saath ship hota hai, lekin abhi install nahi hua —
                  isliye yahan 0 dikh raha hai. Upar <b className="text-slate-300">"Question banks"</b> panel me us exam ko install karein
                  (ek click), ya Bulk Import se questions add karein.
                </>
              : f.activeCount > 0
                ? 'Filters thode dheele karein ya Clear dabayein — dropdown me sirf wahi values aati hain jo bank me hain.'
                : f.onlyMine
                  ? 'Ye normal hai — aap naye admin hain. "All" pe jayein to platform ka total data dikhega, ya Bulk Import se shuruaat karein.'
                  : 'Bulk Import se shuruaat karein — ek baar me 50-100 questions aa sakte hain.'}
          </p>
        </div>
      ) : (
        <div className={`space-y-2 transition-opacity ${stale ? 'opacity-60 pointer-events-none' : ''}`} aria-busy={stale || undefined}>
          {visible.map((q) => (
            <div key={q.id} className="rounded-xl bg-slate-900 border border-slate-800 p-3.5">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="flex-1 min-w-[220px]">
                  <div className="text-sm text-slate-100 line-clamp-2 max-h-20 overflow-hidden"><RichText text={q.questionText} /></div>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-x-2">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{q.examType}</span>
                    <span>{q.subject}</span><span>· {q.chapter}</span>
                    {q.topic ? <span>· {q.topic}</span> : null}
                    {q.year ? <span>· {q.year}</span> : null}
                    {q.shiftOrSet ? <span>· {q.shiftOrSet}</span> : null}
                    {q.difficulty ? <span>· {q.difficulty}</span> : null}
                    {q.questionType === 'multi_correct' && normalizeIndices(q.correctOptionIndices).length ? (
                      <>
                        <span className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 text-xs">MULTI</span>
                        <div className="text-emerald-300">✓ {optionLetters(q.correctOptionIndices)}: {normalizeIndices(q.correctOptionIndices).map((i) => q.options[i]).filter(Boolean).map((o, i2) => <RichText key={i2} text={String(o)} />).reduce<React.ReactNode[]>((acc, node, idx) => idx === 0 ? [node] : [...acc, ' / ', node], [])}</div>
                      </>
                    ) : q.correctOptionIndex >= 0 && q.correctOptionIndex < q.options.length
                      ? <div className="text-emerald-300">✓ {String.fromCharCode(65 + q.correctOptionIndex)}: <RichText text={q.options[q.correctOptionIndex]} /></div>
                      : <span className="text-rose-300">⚠ Correct key missing</span>}
                    <span>{q.explanation?.trim() ? 'Detailed solution added' : '⚠ Solution missing'}</span>
                    {q.source === 'repository'
                      ? <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-xs" title="Repository bank — content this repository me bundled hai; edit/withdraw yahan se nahi hota">REPO BANK</span>
                      : q.authorId === currentUser.id
                      ? <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-xs">MY UPLOAD</span>
                      : q.authorId
                        ? <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-xs" title="Dusre admin ka upload — edit/withdraw karne se pehle confirm karna hoga">DUSRE ADMIN KA</span>
                        : <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-xs" title="Question Banks installer se aaya official platform content">PLATFORM BANK</span>}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {editId === q.id ? (
                    <>
                      <Button variant="ghost" onClick={() => saveEdit(q)} disabled={savingEdit} className="px-2.5 py-1 rounded-lg bg-emerald-600 disabled:opacity-50 text-white text-xs font-bold">{savingEdit ? 'Save…' : 'Save'}</Button>
                      <Button variant="ghost" onClick={() => setEditId('')} className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs">Cancel</Button>
                    </>
                  ) : q.source === 'repository' ? (
                    <span className="text-xs text-slate-500 italic self-center px-1" title="Repository bank — content is repository me bundled hai. Badla gaya content agli release se sabko milega.">read-only</span>
                  ) : (
                    <>
                      <Button variant="ghost" onClick={() => openEdit(q)} title="Edit" aria-label="Edit question" className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 hover:text-white">
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost"
                        onClick={() => withdraw(q)}
                        aria-label={confirmWithdrawId === q.id ? 'Confirm withdraw question' : 'Withdraw question'}
                        title={confirmWithdrawId === q.id ? 'Are you sure? Click again to confirm' : 'Withdraw'}
                        className={`p-1.5 rounded-lg border ${confirmWithdrawId === q.id ? 'bg-rose-500/20 border-rose-400 text-rose-100' : 'bg-slate-800 border-slate-700 text-rose-300 hover:bg-rose-500/10'}`} stateful>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {editId === q.id && (
                <div className="mt-2.5 space-y-2">
                  {q.authorId && q.authorId !== currentUser.id && (
                    <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                      ⚠ Ye question kisi aur admin ka hai. Save karne pe unka original badal jayega.
                    </p>
                  )}
                  <textarea value={editDraft.questionText} onChange={(e) => setEditDraft((d) => ({ ...d, questionText: e.target.value }))} rows={2} placeholder="Question text" className={inputCls} />
                  <label className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                    Question type:
                    <select
                      aria-label="Edit question type"
                      value={editDraft.questionType || 'single_correct'}
                      onChange={(e) => setEditDraft((d) => {
                        const next = e.target.value;
                        if (next === 'multi_correct') {
                          const seed = normalizeIndices(d.correctOptionIndices).length
                            ? normalizeIndices(d.correctOptionIndices)
                            : normalizeIndices(d.correctOptionIndex);
                          return { ...d, questionType: next, correctOptionIndices: seed, correctOptionIndex: seed[0] ?? -1 };
                        }
                        const seed = normalizeIndices(d.correctOptionIndices);
                        return { ...d, questionType: next, correctOptionIndices: [], correctOptionIndex: seed.length ? seed[0] : d.correctOptionIndex };
                      })}
                      className={`${inputCls} w-auto`}
                    >
                      <option value="single_correct">Single correct (MCQ)</option>
                      <option value="multi_correct">Multi-correct (WBJEE Category III)</option>
                    </select>
                  </label>
                  <OptionsEditor
                    options={editDraft.options}
                    correctIndex={editDraft.correctOptionIndex}
                    multi={editDraft.questionType === 'multi_correct'}
                    correctIndices={editDraft.correctOptionIndices}
                    onEdit={(i, value) => setEditDraft((d) => { const options = [...d.options]; options[i] = value; return { ...d, options }; })}
                    onPickCorrect={(i) => setEditDraft((d) => {
                      if (d.questionType !== 'multi_correct') return { ...d, correctOptionIndex: i };
                      const current = normalizeIndices(d.correctOptionIndices);
                      const next = current.includes(i) ? current.filter((x) => x !== i) : [...current, i];
                      const sorted = normalizeIndices(next);
                      return { ...d, correctOptionIndices: sorted, correctOptionIndex: sorted[0] ?? -1 };
                    })}
                  />
                  <p className="text-xs text-emerald-300">
                    {editDraft.questionType === 'multi_correct'
                      ? `Correct answers: ${normalizeIndices(editDraft.correctOptionIndices).length ? normalizeIndices(editDraft.correctOptionIndices).map((i) => String.fromCharCode(65 + i)).join(', ') : 'not selected'}`
                      : `Correct answer: ${editDraft.correctOptionIndex >= 0
                        ? `${String.fromCharCode(65 + editDraft.correctOptionIndex)} — ${editDraft.options[editDraft.correctOptionIndex] || ''}`
                        : 'not selected'}`}
                  </p>
                  <div className="grid sm:grid-cols-3 gap-2">
                    <select value={editDraft.examType} onChange={(e) => setEditDraft((d) => ({ ...d, examType: e.target.value }))} className={inputCls}>
                      {editExamChoices.map((x) => <option key={x}>{x}</option>)}
                    </select>
                    <input list="qb-subjects" value={editDraft.subject} onChange={(e) => setEditDraft((d) => ({ ...d, subject: e.target.value }))} placeholder="Subject *" className={inputCls} />
                    <input list="qb-chapters" value={editDraft.chapter} onChange={(e) => setEditDraft((d) => ({ ...d, chapter: e.target.value }))} placeholder="Chapter *" className={inputCls} />
                    <input list="qb-topics" value={editDraft.topic} onChange={(e) => setEditDraft((d) => ({ ...d, topic: e.target.value }))} aria-label="Edit topic" placeholder="Topic" className={inputCls} />
                    <select value={editDraft.year ?? ''} onChange={(e) => setEditDraft((d) => ({ ...d, year: Number(e.target.value) || undefined }))} className={inputCls}>
                      <option value="">Year (optional)</option>
                      {yearChoices.map((y) => <option key={y} value={y}>{y}</option>)}
                    </select>
                    <input value={editDraft.shiftOrSet || ''} onChange={(e) => setEditDraft((d) => ({ ...d, shiftOrSet: e.target.value }))} maxLength={120} placeholder="Paper / sitting" className={inputCls} />
                    <select value={editDraft.difficulty} onChange={(e) => setEditDraft((d) => ({ ...d, difficulty: e.target.value }))} className={inputCls}>
                      {QUESTION_DIFFICULTIES.map((x) => <option key={x}>{x}</option>)}
                    </select>
                  </div>
                  <textarea value={editDraft.explanation} onChange={(e) => setEditDraft((d) => ({ ...d, explanation: e.target.value }))} rows={8} maxLength={10000} aria-label="Edit detailed explanation" placeholder="Detailed step-by-step solution" className={inputCls} />
                  <QuestionPreview questionText={editDraft.questionText} options={editDraft.options} correctIndex={editDraft.correctOptionIndex} correctIndices={editDraft.questionType === 'multi_correct' ? normalizeIndices(editDraft.correctOptionIndices) : []} explanation={editDraft.explanation} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {total > 0 && (
        <Pager
          page={page}
          pageSize={pageSize}
          total={total}
          loading={loading}
          noun="questions"
          onPageChange={setPage}
          pageSizeOptions={[25, 50, 100]}
          onPageSizeChange={setPageSize}
        />
      )}
    </div>
      </DesktopShell>
    </>
  );
};
