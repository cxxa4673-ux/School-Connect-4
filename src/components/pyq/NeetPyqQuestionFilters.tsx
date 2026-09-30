/**
 * Student-facing NEET question explorer. Choices come ONLY from the live bank:
 * no year/subject/chapter/topic appears until a real question has that tag.
 * Never filter on the answer key/solution: those stay behind QuestionCard's
 * on-demand check endpoint, not in the student's question-list response.
 */
import React from 'react';
import { Search, RotateCcw } from 'lucide-react';
import type { Question } from '../../types';
import { QuestionCard } from './QuestionCard';

const PAGE_SIZE = 20;
const selectClass = 'w-full min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500';
const unique = (values: Array<string | undefined>) => [...new Set(values.filter((value): value is string => !!value?.trim()))].sort((a, b) => a.localeCompare(b));

export interface NeetQuestionSelection {
  year?: number;
  paper?: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  difficulty?: string;
  searchText?: string;
}

export const NeetPyqQuestionFilters: React.FC<{
  questions: Question[];
  onBuildTest?: (selection: NeetQuestionSelection, matchingCount: number) => void;
}> = ({ questions, onBuildTest }) => {
  const [year, setYear] = React.useState('');
  const [paper, setPaper] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [chapter, setChapter] = React.useState('');
  const [topic, setTopic] = React.useState('');
  const [difficulty, setDifficulty] = React.useState('');
  const [search, setSearch] = React.useState('');
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);

  // A selection only narrows the available choices to its right. When an
  // earlier filter changes, clear its dependents instead of retaining a stale
  // chapter/topic from another paper that would show a confusing empty state.
  const years = [...new Set(questions.map((q) => q.year).filter((y) => Number.isInteger(y) && y > 0))].sort((a, b) => b - a);
  const inYear = questions.filter((q) => !year || q.year === Number(year));
  const papers = unique(inYear.map((q) => q.shiftOrSet));
  const inPaper = inYear.filter((q) => !paper || q.shiftOrSet === paper);
  const subjects = unique(inPaper.map((q) => q.subject));
  const inSubject = inPaper.filter((q) => !subject || q.subject === subject);
  const chapters = unique(inSubject.map((q) => q.chapter));
  const inChapter = inSubject.filter((q) => !chapter || q.chapter === chapter);
  const topics = unique(inChapter.map((q) => q.topic));
  const inTopic = inChapter.filter((q) => !topic || q.topic === topic);
  const difficulties = unique(inTopic.map((q) => q.difficulty));
  const query = search.trim().toLocaleLowerCase();
  const results = inTopic.filter((q) =>
    (!difficulty || q.difficulty === difficulty) &&
    (!query || `${q.questionText} ${q.subject} ${q.chapter} ${q.topic || ''} ${q.shiftOrSet || ''}`.toLocaleLowerCase().includes(query))
  );

  const clear = () => {
    setYear(''); setPaper(''); setSubject(''); setChapter(''); setTopic('');
    setDifficulty(''); setSearch(''); setVisibleCount(PAGE_SIZE);
  };

  return (
    <section aria-label="Filter NEET-UG questions" className="rounded-xl border border-blue-500/30 bg-slate-900 p-3.5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-100">NEET-UG · Question & solution filters</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">Year → sitting → subject → chapter → topic se sawal dhoondein. Correct answer aur detailed solution har question par “View Solution” se milenge.</p>
        </div>
        <button type="button" onClick={clear} className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 inline-flex items-center gap-1.5">
          <RotateCcw className="w-3.5 h-3.5" /> Clear filters
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <label className="text-[11px] text-slate-400">Year
          <select aria-label="Filter by year" value={year} onChange={(e) => { setYear(e.target.value); setPaper(''); setSubject(''); setChapter(''); setTopic(''); setDifficulty(''); setVisibleCount(PAGE_SIZE); }} className={selectClass}>
            <option value="">All years</option>
            {years.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-slate-400">Paper / sitting
          <select aria-label="Filter by paper" value={paper} onChange={(e) => { setPaper(e.target.value); setSubject(''); setChapter(''); setTopic(''); setDifficulty(''); setVisibleCount(PAGE_SIZE); }} className={selectClass}>
            <option value="">All papers</option>
            {papers.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-slate-400">Subject
          <select aria-label="Filter by subject" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(''); setTopic(''); setDifficulty(''); setVisibleCount(PAGE_SIZE); }} className={selectClass}>
            <option value="">All subjects</option>
            {subjects.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-slate-400">Chapter
          <select aria-label="Filter by chapter" value={chapter} onChange={(e) => { setChapter(e.target.value); setTopic(''); setDifficulty(''); setVisibleCount(PAGE_SIZE); }} className={selectClass}>
            <option value="">All chapters</option>
            {chapters.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-slate-400">Topic
          <select aria-label="Filter by topic" value={topic} onChange={(e) => { setTopic(e.target.value); setDifficulty(''); setVisibleCount(PAGE_SIZE); }} className={selectClass}>
            <option value="">All topics</option>
            {topics.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="text-[11px] text-slate-400">Difficulty
          <select aria-label="Filter by difficulty" value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setVisibleCount(PAGE_SIZE); }} className={selectClass}>
            <option value="">All levels</option>
            {difficulties.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </div>
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input type="search" aria-label="Search question text" value={search} onChange={(e) => { setSearch(e.target.value); setVisibleCount(PAGE_SIZE); }} placeholder="Question text ya metadata search karein…" className={`${selectClass} pl-9`} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-[11px] text-slate-300">
          {results.length} of {questions.length} questions match
        </p>
        {onBuildTest && results.length > 0 && (
          <button type="button" onClick={() => onBuildTest({
            year: year ? Number(year) : undefined,
            paper: paper || undefined,
            subject: subject || undefined,
            chapter: chapter || undefined,
            topic: topic || undefined,
            difficulty: difficulty || undefined,
            searchText: search || undefined,
          }, results.length)} className="rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-200">
            Build custom test from these filters
          </button>
        )}
      </div>
      {results.length === 0 ? (
        <p className="rounded-lg border border-slate-800 p-4 text-xs text-slate-400">
          {questions.length === 0 ? 'NEET-UG questions abhi bank mein nahi hain. Admin ko verified question + answer + detailed solution upload karne honge.' : 'Is filter combination mein koi question nahi mila. Filters clear karke dekhein.'}
        </p>
      ) : (
        <div className="space-y-3">
          {results.slice(0, visibleCount).map((q, index) => <QuestionCard key={q.id} q={q} index={index + 1} />)}
          {results.length > visibleCount && (
            <button type="button" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)} className="rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-200">
              Load more ({results.length - visibleCount} remaining)
            </button>
          )}
        </div>
      )}
    </section>
  );
};
