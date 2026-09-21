import { usePreparation } from '../../context/PreparationContext';
import {
  questionStats,
  ownAttempts,
  questionHasKey,
} from '../../lib/preparation';
import {
  Panel,
  field,
  button,
  secondary,
  PrepSyncNotice,
} from '../preparation/PrepUI';
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { consumePyqOpen } from '../../lib/studyHandoff';
import { normalizeChapterKey } from '../../lib/chapterContent';
import { subjectScope } from '../../lib/subjectScope';
import { useApp } from '../../context/AppContext';
import { useStudyOptional } from '../../context/StudyContext';
import { Question, SubjectName } from '../../types';
import {
  explainQuestionAI,
  QuestionExplanationResponse,
} from '../../services/aiService';
import { authorizedFetch, explainAuthFailure } from '../../services/serverAuth';
import { serverDataPlaneAvailable } from '../../lib/config';
import { RichText } from '../../utils/mathRenderer';
import { SolutionPanel } from '../study/SolutionPanel';
import {
  Search,
  CircleCheck as CheckCircle2,
  Circle as XCircle,
  Bookmark,
  Sparkles,
  BookOpen,
} from 'lucide-react';

export const PYQExplorer: React.FC = () => {
  const {
    questions,
    toggleBookmark,
    isBookmarked,
    currentUser,
    currentExam,
    testAttempts,
    institution,
  } = useApp();

  const { events, recordAnswer, startPractice } = usePreparation();
  // Another screen (revision decks, formula sheet, mistake notebook) may have
  // asked us to open pre-filtered to a chapter. Consumed once, on first render.
  const pendingOpen = useRef(consumePyqOpen());
  const [chapter, setChapter] = useState(pendingOpen.current?.chapter || ''),
    [topic, setTopic] = useState('');
  const [practiceError, setPracticeError] = useState('');
  const importQuestionAsCard = useStudyOptional()?.importQuestionAsCard;
  const [savedCardNote, setSavedCardNote] = useState<{ id: string; text: string } | null>(null);
  const saveAsFlashcard = (q: Question) => {
    const ok = typeof importQuestionAsCard === 'function' && importQuestionAsCard(q, `PYQ · ${q.chapter}`.slice(0, 60));
    setSavedCardNote({ id: q.id, text: ok ? 'Saved to your flashcards (deck “PYQ · ' + q.chapter + '”). Open Revise & Flashcards to study it.' : 'This question is already in your flashcards.' });
  };
  const [numericDrafts, setNumericDrafts] = useState<Record<string, string>>(
    {},
  );
  const [page, setPage] = useState(1);
  const [selectedExam, setSelectedExam] = useState<string>(currentExam);
  // Students never re-pick the exam here: it is the one on their profile
  // (sign-up / navbar), and it follows that value when the profile changes.
  const examFixedByProfile = currentUser?.role === 'student';
  useEffect(() => {
    if (examFixedByProfile && currentExam && selectedExam !== currentExam) setSelectedExam(currentExam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentExam, examFixedByProfile]);
  // Exam → Subject → Chapter → Topic. The subject list is scoped: an
  // independent candidate sees the subjects of the chosen exam, a school /
  // institute account sees what its institution teaches (src/lib/subjectScope).
  const scopeInfo = useMemo(
    () => subjectScope(currentUser, institution, selectedExam),
    [currentUser, institution, selectedExam],
  );
  const subjectOptions = scopeInfo.subjects;
  const [selectedSubject, setSelectedSubject] = useState<SubjectName | 'All'>(() => {
    const scoped = subjectScope(currentUser, institution, currentExam).subjects;
    const asked = pendingOpen.current?.subject as SubjectName | undefined;
    if (asked && scoped.includes(asked)) return asked;
    return scoped[0] ?? 'All';
  });
  useEffect(() => {
    // Exam or institution changed under us: keep the pick inside the new scope.
    if (selectedSubject !== 'All' && !subjectOptions.includes(selectedSubject)) {
      setSelectedSubject(subjectOptions[0] ?? 'All');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectOptions.join('|')]);
  const [selectedYear, setSelectedYear] = useState<number | 'All'>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState(pendingOpen.current?.search || '');
  // Reset the chapter/topic only when the exam or subject actually changes —
  // not on mount, where a handoff may have pre-filled them.
  const scopeSeen = useRef(`${selectedExam}|${selectedSubject}`);
  useEffect(() => {
    const key = `${selectedExam}|${selectedSubject}`;
    if (scopeSeen.current === key) return;
    scopeSeen.current = key;
    setChapter('');
    setTopic('');
  }, [selectedExam, selectedSubject]);
  useEffect(() => {
    setPage(1);
  }, [
    selectedExam,
    selectedSubject,
    chapter,
    topic,
    searchQuery,
    selectedYear,
    selectedDifficulty,
  ]);
  const hasFilters =
    !!chapter ||
    !!topic ||
    !!searchQuery ||
    selectedSubject !== 'All' ||
    (examFixedByProfile ? selectedExam !== currentExam : selectedExam !== 'All') ||
    selectedYear !== 'All' ||
    selectedDifficulty !== 'All';
  const clearFilters = () => {
    setChapter('');
    setTopic('');
    setPage(1);
    setSearchQuery('');
    setSelectedSubject('All');
    setSelectedExam(examFixedByProfile ? currentExam : 'All');
    setSelectedYear('All');
    setSelectedDifficulty('All');
  };

  // User interaction state per question
  const [userSelectedOptions, setUserSelectedOptions] = useState<{
    [qId: string]: number;
  }>({});
  // Server-mode verdicts: Supabase questions arrive with the answer key
  // stripped, so each self-check goes to POST /api/pyq/check instead of
  // comparing against `undefined` (which showed every answer Incorrect).
  const [serverChecks, setServerChecks] = useState<{
    [qId: string]: {
      isCorrect: boolean;
      correctOptionIndex?: number;
      explanation?: string;
      error?: string;
    };
  }>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [showExplanations, setShowExplanations] = useState<{
    [qId: string]: boolean;
  }>({});
  const [aiExplanations, setAiExplanations] = useState<{
    [qId: string]: QuestionExplanationResponse;
  }>({});
  const [loadingAiId, setLoadingAiId] = useState<string | null>(null);
  /**
   * Why the last "AI Step-by-Step Breakdown" failed, per question. It used to
   * be console.error() only — the spinner stopped and the student got nothing,
   * with no way to tell "no key configured" from "server unreachable".
   */
  const [aiErrors, setAiErrors] = useState<{ [qId: string]: string }>({});

  // Filter options come from the loaded questions — never a hardcoded ladder
  // of years/exams that may not exist in the bank.
  const availableYears = useMemo(
    () =>
      Array.from(new Set(questions.map((q) => q.year).filter(Boolean))).sort(
        (a, b) => b - a,
      ),
    [questions],
  );
  const availableExams = useMemo(
    () =>
      Array.from(
        new Set(
          [currentExam, ...questions.map((q) => q.examType)].filter(Boolean),
        ),
      ).sort(),
    [questions, currentExam],
  );

  const inSubjectScope = (q: Question) =>
    selectedSubject === 'All'
      ? (subjectOptions as string[]).includes(q.subject)
      : q.subject === selectedSubject;
  const filteredQuestions = questions.filter((q) => {
    if (chapter && q.chapter !== chapter) return false;
    if (topic && q.topic !== topic) return false;
    if (!inSubjectScope(q)) return false;
    if (selectedExam !== 'All' && q.examType !== selectedExam) return false;
    if (selectedYear !== 'All' && q.year !== selectedYear) return false;
    if (selectedDifficulty !== 'All' && q.difficulty !== selectedDifficulty)
      return false;
    if (searchQuery) {
      const qText = (
        q.questionText +
        ' ' +
        q.chapter +
        ' ' +
        q.topic
      ).toLowerCase();
      if (!qText.includes(searchQuery.toLowerCase())) return false;
    }
    return true;
  });

  const runServerCheck = async (q: Question, selectedOption?: number) => {
    setCheckingId(q.id);
    try {
      // The question may already carry its key on-device (local/demo mode);
      // the server is only the source of truth when this client does not have
      // it. Prefer the local key — it can never 401. Without a selectedOption
      // this is just a key reveal (no verdict yet), same as the server path.
      if (questionHasKey(q)) {
        const hasChoice = selectedOption !== undefined;
        const isCorrect = !hasChoice
          ? false
          : q.questionType === 'numerical'
            ? Math.abs(selectedOption - (q.numericalAnswer ?? 0)) <=
              (q.numericalTolerance || 0)
            : selectedOption === q.correctOptionIndex;
        if (hasChoice) recordAnswer(q, selectedOption!, isCorrect);
        setServerChecks((prev) => ({
          ...prev,
          [q.id]: {
            isCorrect,
            correctOptionIndex: q.correctOptionIndex,
            explanation: q.explanation,
          },
        }));
        setCheckingId((cur) => (cur === q.id ? null : cur));
        return;
      }
      // /api/pyq/check needs a signed-in session AND a backend that holds the
      // answer key. authorizedFetch() supplies whichever credential this login
      // produced (Supabase JWT or the server's own app session) and retries once
      // after a refresh — without it every check answered 401 and the student
      // just saw "Answer check failed". `profile` is what lets it re-mint an
      // app session when that is the credential in play.
      const res = await authorizedFetch(
        '/api/pyq/check',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId: q.id,
            ...(q.questionType === 'numerical'
              ? { numericalAnswer: selectedOption }
              : { selectedOption }),
          }),
        },
        { profile: currentUser as unknown as Record<string, unknown> },
      );
      const data = await res.json().catch(() => null);
      if (data?.ok) {
        if (selectedOption !== undefined)
          recordAnswer(q, selectedOption, data.isCorrect === true);
        setServerChecks((prev) => ({
          ...prev,
          [q.id]: {
            isCorrect: data.isCorrect === true,
            correctOptionIndex:
              typeof data.correctOptionIndex === 'number'
                ? data.correctOptionIndex
                : undefined,
            explanation:
              typeof data.explanation === 'string'
                ? data.explanation
                : undefined,
          },
        }));
      } else {
        setServerChecks((prev) => ({
          ...prev,
          // explainAuthFailure (not the status-only authFailureMessage) because
          // the parsed body is right here, and its `code` is what separates
          // "your session died" from "this server cannot verify logins" —
          // two different fixes for the student.
          [q.id]: {
            isCorrect: false,
            error:
              res.status === 401 || res.status === 403
                ? explainAuthFailure(res.status, data)
                : data?.message || `Answer check failed (HTTP ${res.status}).`,
          },
        }));
      }
    } catch {
      setServerChecks((prev) => ({
        ...prev,
        [q.id]: {
          isCorrect: false,
          error: 'Could not reach the server. Check your connection and retry.',
        },
      }));
    } finally {
      setCheckingId((cur) => (cur === q.id ? null : cur));
    }
  };

  const handleSelectOption = (q: Question, answer: number) => {
    if (!Number.isFinite(answer)) return;
    setUserSelectedOptions((prev) => ({ ...prev, [q.id]: answer }));
    void runServerCheck(q, answer);
  };

  const handleToggleExplanation = (q: Question) => {
    const opening = !showExplanations[q.id];
    setShowExplanations((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
    // Opening the solution with no key yet (server mode, unanswered): fetch
    // the key without a verdict so the solution box is not empty.
    if (
      opening &&
      !questionHasKey(q) &&
      serverDataPlaneAvailable() &&
      !serverChecks[q.id] &&
      checkingId !== q.id
    ) {
      void runServerCheck(q);
    }
  };

  const handleFetchAIExplanation = async (q: Question) => {
    if (aiExplanations[q.id]) {
      handleToggleExplanation(q);
      return;
    }
    setLoadingAiId(q.id);
    setAiErrors((prev) => {
      if (!prev[q.id]) return prev;
      const next = { ...prev };
      delete next[q.id];
      return next;
    });
    try {
      const res = await explainQuestionAI(
        q.questionText,
        q.options,
        q.correctOptionIndex,
        q.subject,
        q.chapter,
      );
      setAiExplanations((prev) => ({ ...prev, [q.id]: res }));
      setShowExplanations((prev) => ({ ...prev, [q.id]: true }));
    } catch (e) {
      console.error(e);
      setAiErrors((prev) => ({
        ...prev,
        [q.id]: String((e as Error)?.message || e || 'unknown error'),
      }));
    } finally {
      setLoadingAiId(null);
    }
  };

  const examScope = questions.filter(
    (q) => selectedExam === 'All' || q.examType === selectedExam,
  );
  const subjectCounts = subjectOptions.reduce<Record<string, number>>((acc, sub) => {
    acc[sub] = examScope.filter((q) => q.subject === sub).length;
    return acc;
  }, {});
  const scope = examScope.filter(inSubjectScope);
  // Chapters belong to a subject; when the whole scope is shown they are
  // grouped per subject instead of one long mixed list.
  const chapterGroups = subjectOptions
    .filter((sub) => selectedSubject === 'All' || sub === selectedSubject)
    .map((sub) => {
      const counts = new Map<string, number>();
      scope
        .filter((q) => q.subject === sub)
        .forEach((q) => counts.set(q.chapter, (counts.get(q.chapter) || 0) + 1));
      return {
        subject: sub,
        chapters: [...counts.entries()]
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([name, count]) => ({ name, count })),
      };
    })
    .filter((g) => g.chapters.length);
  // A handed-off chapter may be spelled the way the study guides spell it;
  // map it onto the bank's name once the chapter list is known.
  const availableChapterNames = chapterGroups.flatMap((g) => g.chapters.map((c) => c.name));
  useEffect(() => {
    if (!chapter || availableChapterNames.includes(chapter) || availableChapterNames.length === 0) return;
    const wanted = normalizeChapterKey(chapter);
    const match =
      availableChapterNames.find((n) => normalizeChapterKey(n) === wanted) ||
      availableChapterNames.find((n) => {
        const key = normalizeChapterKey(n);
        return key.length >= 6 && wanted.length >= 6 && (key.includes(wanted) || wanted.includes(key));
      });
    setChapter(match || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, availableChapterNames.join('|')]);
  const topicCounts = new Map<string, number>();
  scope
    .filter((q) => !chapter || q.chapter === chapter)
    .forEach((q) => {
      if (q.topic) topicCounts.set(q.topic, (topicCounts.get(q.topic) || 0) + 1);
    });
  const topics = [...topicCounts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, count]) => ({ name, count }));
  const stats = questionStats(
    filteredQuestions,
    events,
    ownAttempts(testAttempts, currentUser.id),
  );
  const maxPage = Math.max(1, Math.ceil(filteredQuestions.length / 20));
  const safePage = Math.min(page, maxPage);

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-10">
      <PrepSyncNotice />
      <Panel
        title="Your PYQ learning path"
        description="Exam → Subject → Chapter → Topic. Pick a subject first; chapters and topics narrow to it. Progress survives reloads and counts checked answers, not solution views."
      >
        <div className="text-xs text-blue-300">
          {selectedExam} → {selectedSubject === 'All' ? 'All subjects' : selectedSubject} →{' '}
          {chapter || 'All chapters'} → {topic || 'All topics'}
        </div>
        <div className="grid sm:grid-cols-[minmax(0,220px)_1fr] gap-3 items-start">
          {examFixedByProfile ? (
            <div className="text-sm">
              Exam
              <div className={`${field} flex items-center justify-between gap-2`} aria-label="Exam">
                <span className="font-semibold text-white whitespace-nowrap">{selectedExam}</span>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  {currentUser?.standardClass ? `${currentUser.standardClass} · ` : ''}from your profile
                </span>
              </div>
            </div>
          ) : (
            <label className="text-sm">
              Exam
              <select
                aria-label="Exam"
                className={field}
                value={selectedExam}
                onChange={(e) => setSelectedExam(e.target.value)}
              >
                <option value="All">All exams</option>
                {availableExams.map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span>Subject</span>
              <span className="text-[11px] text-slate-400">{scopeInfo.label}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Subject">
              {subjectOptions.map((sub) => {
                const active = selectedSubject === sub;
                const count = subjectCounts[sub] || 0;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSelectedSubject(sub)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                      active
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : count
                          ? 'bg-slate-800 border-slate-700 text-slate-200 hover:border-slate-500'
                          : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-600'
                    }`}
                    title={count ? `${count} questions` : 'No questions yet for this subject'}
                  >
                    {sub}
                    <span className={`ml-1.5 font-normal ${active ? 'text-blue-100' : 'text-slate-400'}`}>{count}</span>
                  </button>
                );
              })}
            </div>
            {scopeInfo.source === 'institution' && (
              <p className="mt-1 text-[11px] text-slate-500">
                Subjects come from your institute&apos;s faculty roster; the admin can add more under Add Faculty.
              </p>
            )}
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-sm">
            Chapter
            <select
              aria-label="Chapter"
              className={field}
              value={chapter}
              onChange={(e) => {
                setChapter(e.target.value);
                setTopic('');
              }}
            >
              <option value="">
                {selectedSubject === 'All' ? 'All chapters' : `All ${selectedSubject} chapters`}
              </option>
              {chapterGroups.length === 1
                ? chapterGroups[0].chapters.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.count})
                    </option>
                  ))
                : chapterGroups.map((g) => (
                    <optgroup key={g.subject} label={g.subject}>
                      {g.chapters.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name} ({c.count})
                        </option>
                      ))}
                    </optgroup>
                  ))}
            </select>
          </label>
          <label className="text-sm">
            Topic
            <select
              aria-label="Topic"
              className={field}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            >
              <option value="">{chapter ? `All topics in ${chapter}` : 'All topics'}</option>
              {topics.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.count})
                </option>
              ))}
            </select>
          </label>
        </div>
        {selectedSubject !== 'All' && !chapterGroups.length && (
          <p className="text-xs text-amber-300/90">
            No {selectedSubject} questions for {selectedExam === 'All' ? 'any exam' : selectedExam} yet — pick another subject, or ask your teacher to add some.
          </p>
        )}
        <div className="flex flex-wrap gap-4 text-sm">
          <span>{stats.total} questions</span>
          <span>{stats.attempted} attempted</span>
          <span>
            Latest-answer accuracy:{' '}
            {stats.accuracy === null ? '—' : `${stats.accuracy}%`}
          </span>
          <span>{stats.coverage}% coverage</span>
        </div>
        <button
          className={button}
          disabled={!filteredQuestions.length}
          onClick={() => {
            try {
              startPractice(
                filteredQuestions.slice(0, 200),
                `${chapter || selectedSubject} · ${topic || 'PYQ practice'}`,
              );
            } catch (e) {
              setPracticeError((e as Error).message);
            }
          }}
        >
          Test this selection ({Math.min(filteredQuestions.length, 200)} Q)
        </button>
        <p className="text-xs text-slate-400">
          Practice below at your own pace, or take a timed selection test (up to
          200 questions, one exam, +4 / −1 practice scheme).
        </p>
        {practiceError && (
          <p role="alert" className="text-sm text-amber-300">
            {practiceError}
          </p>
        )}
      </Panel>
      {/* Header & Filter Bar */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                PYQ Practice Bank
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Real Exam Questions
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-black text-white mt-1">
              Previous Year Questions ({filteredQuestions.length} Found)
            </h1>
          </div>

          {/* Search Bar */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search questions"
              placeholder="Search chapter, topic, formula..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t border-slate-800 text-xs">
          {/* Subject Pills (Scrollable on small mobile) */}
          <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700 overflow-x-auto max-w-full custom-scrollbar shrink-0">
            {(['All', ...subjectOptions] as const).map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSubject(sub)}
                aria-pressed={selectedSubject === sub}
                className={`px-2.5 py-1 rounded-md transition font-medium whitespace-nowrap text-xs ${
                  selectedSubject === sub
                    ? 'bg-blue-600 text-white font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Exam is chosen in the learning path above (single control). */}
            {/* Year Filter */}
            <select
              aria-label="Year"
              value={selectedYear}
              onChange={(e) =>
                setSelectedYear(
                  e.target.value === 'All' ? 'All' : Number(e.target.value),
                )
              }
              className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 focus:outline-none text-xs"
            >
              <option value="All">All Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} Papers
                </option>
              ))}
            </select>

            {/* Difficulty Filter */}
            <select
              aria-label="Difficulty"
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="flex-1 sm:flex-none px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 focus:outline-none text-xs"
            >
              <option value="All">Difficulty</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>
        </div>
      </div>

      {hasFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="text-sm text-blue-300 underline"
        >
          Clear all filters
        </button>
      )}
      {filteredQuestions.length === 0 && (
        <div
          role="status"
          className="p-8 rounded-xl border border-slate-800 bg-slate-900 text-center space-y-2"
        >
          <BookOpen
            className="w-8 h-8 mx-auto text-slate-400"
            aria-hidden="true"
          />
          <h2 className="font-bold text-white">
            {questions.length === 0
              ? 'No questions available yet'
              : 'No questions match your filters'}
          </h2>
          <p className="text-sm text-slate-400">
            {questions.length === 0
              ? 'Questions will appear here when they are available. If a sync warning is shown, use its Retry action.'
              : 'Try a different search term or clear the filters above to see more questions.'}
          </p>
        </div>
      )}
      {/* Questions List */}
      <div className="space-y-4">
        {filteredQuestions
          .slice((safePage - 1) * 20, safePage * 20)
          .map((q, idx) => {
            const userChoice = userSelectedOptions[q.id];
            const hasAnswered = userChoice !== undefined;
            const keyKnown = questionHasKey(q);
            const check = serverChecks[q.id];
            const checking = checkingId === q.id;
            const effectiveCorrectIdx = keyKnown
              ? q.correctOptionIndex
              : check?.correctOptionIndex;
            const isCorrect = check && !check.error ? check.isCorrect : null;
            const explanation =
              (!keyKnown ? check?.explanation : undefined) ?? q.explanation;
            const bookmarked = isBookmarked(q.id);
            const showExp = showExplanations[q.id];
            const aiExp = aiExplanations[q.id];

            return (
              <div
                key={q.id}
                className="p-5 rounded-xl bg-slate-900 border border-slate-800 shadow-sm space-y-4 hover:border-slate-700 transition"
              >
                {/* Question Metadata Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-blue-400 font-mono">
                      Q{(safePage - 1) * 20 + idx + 1}.
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {q.examType} {q.year}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
                      {q.shiftOrSet || `${q.year} Main`}
                    </span>
                    <span className="text-[11px] text-slate-400">•</span>
                    <span className="text-[11px] text-slate-300 font-medium">
                      {q.chapter}
                    </span>
                    <span className="text-[11px] text-slate-500 font-normal">
                      ({q.topic})
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                        q.difficulty === 'Easy'
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                          : q.difficulty === 'Medium'
                            ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-300 border-rose-500/20'
                      }`}
                    >
                      {q.difficulty}
                    </span>

                    <button
                      onClick={() => toggleBookmark(q)}
                      className={`p-1.5 rounded-lg border transition ${
                        bookmarked
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                      title={
                        bookmarked ? 'Remove Bookmark' : 'Bookmark Question'
                      }
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${bookmarked ? 'fill-amber-400' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                {/* Question Statement */}
                <div className="text-xs sm:text-sm text-slate-100 font-medium leading-relaxed select-text whitespace-pre-line">
                  <RichText text={q.questionText} />
                </div>

                {q.questionType === 'numerical' && (
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const draft = numericDrafts[q.id] || '';
                      if (draft.trim()) handleSelectOption(q, Number(draft));
                    }}
                  >
                    <label className="text-sm text-slate-300">
                      Numerical answer
                      <input
                        className={field}
                        type="number"
                        step="any"
                        required
                        value={numericDrafts[q.id] || ''}
                        disabled={hasAnswered && !check?.error}
                        onChange={(e) =>
                          setNumericDrafts((prev) => ({
                            ...prev,
                            [q.id]: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <button
                      className={button}
                      disabled={checking || (hasAnswered && !check?.error)}
                    >
                      Check answer
                    </button>
                  </form>
                )}
                {/* Options Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {(q.questionType === 'numerical' ? [] : q.options).map(
                    (opt, optIdx) => {
                      let optStyle =
                        'bg-slate-800/70 border-slate-700 text-slate-200 hover:bg-slate-800 hover:border-slate-600';

                      if (hasAnswered) {
                        if (
                          effectiveCorrectIdx !== undefined &&
                          optIdx === effectiveCorrectIdx
                        ) {
                          optStyle =
                            'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-bold';
                        } else if (optIdx === userChoice) {
                          optStyle =
                            'bg-rose-950/60 border-rose-500 text-rose-200 font-bold';
                        } else {
                          optStyle =
                            'bg-slate-900 border-slate-800 text-slate-500 opacity-60';
                        }
                      }

                      return (
                        <button
                          key={optIdx}
                          disabled={checking || (hasAnswered && !check?.error)}
                          onClick={() => handleSelectOption(q, optIdx)}
                          className={`p-3 rounded-lg border text-left text-xs transition flex items-start gap-2.5 ${optStyle}`}
                        >
                          <span className="w-5 h-5 rounded-full border border-slate-600 flex items-center justify-center text-[10px] font-mono shrink-0 font-bold">
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span className="flex-1 mt-0.5 leading-snug">
                            <RichText text={opt} />
                          </span>
                          {hasAnswered &&
                            effectiveCorrectIdx !== undefined &&
                            optIdx === effectiveCorrectIdx && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            )}
                          {hasAnswered &&
                            optIdx === userChoice &&
                            optIdx !== effectiveCorrectIdx && (
                              <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                            )}
                        </button>
                      );
                    },
                  )}
                </div>

                {/* Answer Status & Explanation Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                  <div className="flex items-center gap-2">
                    {hasAnswered && (
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        {checking && !check ? (
                          <span className="text-slate-400 flex items-center gap-1">
                            Checking…
                          </span>
                        ) : check?.error ? (
                          <span className="text-amber-300 flex items-center gap-1">
                            <XCircle className="w-4 h-4" /> {check.error}{' '}
                            <button
                              onClick={() => void runServerCheck(q, userChoice)}
                              className="underline"
                            >
                              Retry answer check
                            </button>
                          </span>
                        ) : isCorrect === null ? (
                          <span className="text-slate-400 flex items-center gap-1">
                            Checking…
                          </span>
                        ) : isCorrect ? (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" /> Correct (+4
                            Marks)
                          </span>
                        ) : (
                          <span className="text-rose-400 flex items-center gap-1">
                            <XCircle className="w-4 h-4" /> Incorrect (-1 Mark)
                          </span>
                        )}
                      </div>
                    )}
                    {q.formulaUsed && (
                      <span className="text-[11px] font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700">
                        Formula: {q.formulaUsed}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleFetchAIExplanation(q)}
                      disabled={loadingAiId === q.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-semibold transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                      <span>
                        {loadingAiId === q.id
                          ? 'Analyzing...'
                          : aiErrors[q.id]
                            ? 'Retry AI Breakdown'
                            : 'AI Step-by-Step Breakdown'}
                      </span>
                    </button>

                    <button
                      onClick={() => handleToggleExplanation(q)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium transition"
                    >
                      {showExp ? 'Hide Solution' : 'View Solution'}
                    </button>
                  </div>

                  {aiErrors[q.id] && (
                    <p
                      role="alert"
                      className="text-[11px] leading-relaxed text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2"
                    >
                      AI explanation nahi mila — {aiErrors[q.id]}
                    </p>
                  )}
                </div>

                {/* Solution & AI Explanation Box */}
                {showExp && (
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 text-xs text-slate-300 animate-fadeIn">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="font-bold text-white uppercase tracking-wide flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-blue-400" />
                        Detailed Answer & Solution:
                      </span>
                      {effectiveCorrectIdx !== undefined ? (
                        <span className="text-emerald-400 font-bold font-mono">
                          Correct: Option{' '}
                          {String.fromCharCode(65 + effectiveCorrectIdx)} (
                          {q.options[effectiveCorrectIdx]})
                        </span>
                      ) : (
                        <span className="text-amber-300 font-semibold">
                          {checking
                            ? 'Fetching the answer key…'
                            : check?.error ||
                              'Answer key unavailable — answer the question above first.'}
                        </span>
                      )}
                    </div>

                    {/* Concept box + numbered steps + final answer + chapter links.
                        A one-paragraph explanation is restructured into steps here,
                        so every bank (shipped or imported) reads the same way. */}
                    <SolutionPanel
                      subject={q.subject}
                      chapter={q.chapter}
                      topic={q.topic}
                      questionText={q.questionText}
                      explanation={explanation}
                      finalAnswer={
                        effectiveCorrectIdx !== undefined && q.options[effectiveCorrectIdx] !== undefined
                          ? `Option ${String.fromCharCode(65 + effectiveCorrectIdx)} — ${q.options[effectiveCorrectIdx]}`
                          : q.questionType === 'numerical' && q.numericalAnswer !== undefined
                            ? String(q.numericalAnswer)
                            : undefined
                      }
                      tone="dark"
                      onSaveFlashcard={importQuestionAsCard ? () => saveAsFlashcard(q) : undefined}
                    />
                    {savedCardNote?.id === q.id && (
                      <p className="mt-2 text-[11px] text-emerald-300" role="status">{savedCardNote.text}</p>
                    )}

                    {aiExp && (
                      <div className="p-3 rounded-lg bg-blue-950/40 border border-blue-500/30 space-y-2 mt-3 text-xs">
                        <div className="font-bold text-blue-300 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                          <span>Connect AI Intuition & Shortcut Trick</span>
                        </div>
                        {aiExp.note && (
                          <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded p-2">
                            {aiExp.note}
                          </p>
                        )}
                        <p className="text-slate-300 font-medium">
                          <RichText text={aiExp.intuition} />
                        </p>
                        <div className="text-amber-300 font-mono text-[11px] bg-slate-900 p-2 rounded border border-slate-800">
                          <strong>Shortcut Trick:</strong>{' '}
                          <RichText text={aiExp.shortcutTrick} />
                        </div>
                        <div className="text-rose-300 text-[11px]">
                          <strong>Common Pitfall:</strong>{' '}
                          <RichText text={aiExp.commonPitfall} />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
      </div>
      {filteredQuestions.length > 0 && (
        <nav
          aria-label="PYQ pages"
          className="flex items-center justify-between text-sm text-slate-300"
        >
          <button
            className={secondary}
            disabled={safePage === 1}
            onClick={() => setPage(safePage - 1)}
          >
            Previous questions
          </button>
          <span>
            Page {safePage} of {maxPage}
          </span>
          <button
            className={secondary}
            disabled={safePage === maxPage}
            onClick={() => setPage(safePage + 1)}
          >
            Next questions
          </button>
        </nav>
      )}
    </div>
  );
};
