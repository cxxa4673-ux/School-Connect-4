/**
 * The one filter bar both bank screens use (📚 Question Bank, 🧪 Test Composer).
 *
 * Every field is a DROPDOWN fed by the bank's real taxonomy, in the order an
 * admin thinks in: exam → difficulty → subject → chapter → topic → year.
 * Uploading a question offers fixed choices; filtering now offers exactly the
 * same ones, with a row count per option, so you can never type a value the
 * bank does not have and get a mysteriously empty list.
 *
 * Layout is deliberately two short rows (search + scope, then the six selects)
 * — the old version spent the same height on four free-text boxes that could
 * not tell you what to type.
 */
import React from 'react';
import { Search, User, X, SlidersHorizontal, Download } from 'lucide-react';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { FILTER_ORDER, type FacetOptions, type QuestionFilterKey, type QuestionFilterState } from './questionFilters';

const LABELS: Record<QuestionFilterKey, { label: string; all: string }> = {
  exam: { label: 'Exam', all: 'Sab exams' },
  difficulty: { label: 'Difficulty', all: 'Sab difficulty' },
  subject: { label: 'Subject', all: 'Sab subjects' },
  chapter: { label: 'Chapter', all: 'Sab chapters' },
  topic: { label: 'Topic', all: 'Sab topics' },
  year: { label: 'Year', all: 'Sab years' },
};

const selectCls =
  'w-full h-8 px-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed';

interface Props {
  filters: QuestionFilterState;
  options: FacetOptions;
  onFilterChange: (key: QuestionFilterKey, value: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onlyMine: boolean;
  onToggleMine: () => void;
  onClear: () => void;
  activeCount: number;
  total: number;
  myTotal: number;
  /** First taxonomy fetch in flight — an empty dropdown is "wait", not "none". */
  facetsLoading?: boolean;
  /** Shown when the bank is bigger than one facet scan — the lists are then a
   *  sample, and search stays the honest way to reach the rest. */
  truncated?: boolean;
}

export const QuestionFilterBar: React.FC<Props> = ({
  filters,
  options,
  onFilterChange,
  search,
  onSearchChange,
  onlyMine,
  onToggleMine,
  onClear,
  activeCount,
  total,
  myTotal,
  facetsLoading,
  truncated,
}) => {
  // An exam the platform ships a bank for but that nobody installed yet: the
  // option exists (so this dropdown and the "Question banks" panel agree on the
  // exam list) and the row below says what to do about it, instead of the
  // admin picking it and staring at an unexplained empty bank.
  const examOption = (options.exam || []).find((o) => o.value === filters.exam);
  const examBankMissing = Boolean(filters.exam) && examOption?.count === 0;
  return (
  <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-2.5 space-y-2">
    <div className="flex gap-2 items-center flex-wrap">
      <div className="relative flex-1 min-w-[180px]">
        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Question, subject, chapter ya topic search…"
          aria-label="Question search"
          className="w-full h-8 pl-8 pr-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
        />
      </div>
      {/* Ownership is a real two-way choice, not a mystery toggle. Previously
          this rendered ONE button labelled with the current state (`All`) and
          clicking that button silently switched to My Uploads — so an admin
          quite reasonably concluded that the "mine" system did not exist.
          Keep both choices visible and mark the active one. */}
      <div role="group" aria-label="Question ownership filter" className="flex items-center gap-1.5 flex-wrap">
        <Chip selected={!onlyMine} onClick={() => { if (onlyMine) onToggleMine(); }}>
          All ({total})
        </Chip>
        <Chip selected={onlyMine} onClick={() => { if (!onlyMine) onToggleMine(); }}>
          <User className="w-3.5 h-3.5" /> My Uploads ({myTotal})
        </Chip>
      </div>
      {activeCount > 0 && (
        <Button size="sm" variant="secondary" onClick={onClear}>
          <X className="w-3.5 h-3.5" /> Clear ({activeCount})
        </Button>
      )}
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-2 gap-y-1.5">
      {FILTER_ORDER.map((key) => {
        const list = options[key] || [];
        const selected = filters[key];
        // A value can survive a facet reload that no longer lists it (scan cap,
        // slow refresh). Keep it selectable rather than silently blanking the box.
        const shown = selected && !list.some((o) => o.value === selected) ? [{ value: selected, count: 0 }, ...list] : list;
        const empty = shown.length === 0;
        return (
          <label key={key} className="block min-w-0">
            <span className="block text-[9px] uppercase tracking-wider text-slate-500 font-bold mb-0.5">
              {LABELS[key].label}
              {!empty && <span className="text-slate-600 font-semibold normal-case tracking-normal"> · {shown.length}</span>}
            </span>
            <select
              id={`question-filter-${key}`}
              value={selected}
              disabled={empty}
              aria-label={`${LABELS[key].label} filter`}
              title={selected || LABELS[key].all}
              onChange={(e) => onFilterChange(key, e.target.value)}
              className={`${selectCls} ${selected ? 'border-indigo-500/60 text-indigo-100' : ''}`}
            >
              <option value="">
                {!empty ? LABELS[key].all : facetsLoading ? 'Load ho raha…' : `Koi ${LABELS[key].label.toLowerCase()} nahi`}
              </option>
              {shown.map((o) => (
                <option key={o.value} value={o.value}>
                  {/* 0 is meaningful on Exam: the bank ships but is not installed. */}
                  {`${o.value} (${o.count})`}
                </option>
              ))}
            </select>
          </label>
        );
      })}
    </div>

    {examBankMissing && (
      <p className="text-[10px] text-amber-300/90 inline-flex items-start gap-1">
        <Download className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        <span>
          <b>{filters.exam}</b> ke questions platform ke saath ship hote hain, lekin abhi install nahi hue — isliye 0 dikh raha hai.
          {' '}Admin Console ke <b>Question banks</b> panel se install karein (ya Bulk Import se add karein).
        </span>
      </p>
    )}

    {truncated && (
      <p className="text-[10px] text-slate-500 inline-flex items-center gap-1">
        <SlidersHorizontal className="w-3.5 h-3.5" /> Bank bahut bada hai — dropdown me pehle 5000 questions ke tags hain. Baaki ke liye search use karein.
      </p>
    )}
  </div>
  );
};
