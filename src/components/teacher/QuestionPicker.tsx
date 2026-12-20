import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import React from 'react';
import { Shuffle, Sparkles, Wand2 } from 'lucide-react';
import type { ExamType, Question, SubjectName, SyllabusChapter } from '../../types';
import { chapterCoverage, emptyChapters } from '../../lib/questionScope';
import {
  AUTHORABLE_TYPES,
  QUESTION_CLASSES,
  TYPE_LABELS,
  autoPaper,
  buildChapterClassIndex,
  facetCounts,
  filterQuestions,
  pickRandom,
  type AuthorableType,
  type QuestionFilters,
} from '../../lib/questionBank';
import { useHydratedQuestions } from '../../lib/useHydratedQuestions';
import { Chip } from '../ui/Chip';
import { Button } from '../ui/Button';
import { TeacherQuestionComposer } from './TeacherQuestionComposer';
import { PdfQuestionImport } from './PdfQuestionImport';

/**
 * Choosing questions for a paper — by syllabus, not by scrolling.
 *
 * The old picker was a flat list of the teacher's own rows with one substring
 * box and no counts, so "give me 20 questions from Ray Optics and Laws of Motion
 * for Class 11" was a manual scroll through everything they had ever written.
 * Here the filters come first:
 *
 *   class → subject → chapter (with counts) → topic → difficulty → type
 *
 * and the chapter/topic lists keep showing their counts while one is selected
 * (`facetCounts` drops only the facet's own filter — otherwise choosing a
 * chapter would empty the list you chose it from).
 *
 * Two shortcuts cover the daily job: pick N at random from the current filter,
 * or build an even paper across the selected chapters.
 *
 * The full bank never renders: only the first `PICKER_LIMIT` matches are listed,
 * with "showing X of Y" so a teacher knows to narrow rather than assume the rest
 * is missing. Selected rows are always pinned to the top so a pick can be undone.
 */
export interface QuestionPickerProps {
  /** The questions this teacher may put in a paper (already scoped by the caller). */
  questions: Question[];
  selectedIds: string[];
  onToggle: (questionId: string) => void;
  /** Union into the selection — used by the two shortcuts and by "select all". */
  onAddMany: (questionIds: string[]) => void;
  onClearSelection: () => void;
  syllabus: SyllabusChapter[];
  defaultSubject: SubjectName;
  defaultChapter?: string;
  defaultClass?: string;
  examType: ExamType;
  authorId: string;
  /** Start with the writing form open (the "Add Question" deep link). */
  openAuthoring?: boolean;
  authorName?: string;
  onCreate: (question: Question) => void;
  /** Optional feedback hook (the composer stays silent by itself). */
  onFlash?: (text: string, kind?: 'success' | 'error') => void;
}

const PICKER_LIMIT = 60;
const FIELD = 'form-control';
const LABEL = 'toolbar-label';

export const QuestionPicker: React.FC<QuestionPickerProps> = ({
  questions,
  selectedIds,
  onToggle,
  onAddMany,
  onClearSelection,
  syllabus,
  defaultSubject,
  defaultChapter,
  defaultClass,
  examType,
  authorId,
  authorName,
  openAuthoring = false,
  onCreate,
  onFlash,
}) => {
  const [classLevel, setClassLevel] = React.useState<string>(defaultClass || '');
  const [subject, setSubject] = React.useState<SubjectName | 'All'>('All');
  const [chapters, setChapters] = React.useState<string[]>([]);
  const [topics, setTopics] = React.useState<string[]>([]);
  const [difficulty, setDifficulty] = React.useState<Question['difficulty'] | 'All'>('All');
  const [types, setTypes] = React.useState<AuthorableType[]>([]);
  const [search, setSearch] = React.useState('');
  const [randomCount, setRandomCount] = React.useState('20');
  const [writing, setWriting] = React.useState(openAuthoring);
  /** Which chapter the form should pre-fill, when opened from a coverage gap. */
  const [writingChapter, setWritingChapter] = React.useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();
  const [importing, setImporting] = React.useState(false);
  const [showAllChapters, setShowAllChapters] = React.useState(false);

  const chapterIndex = React.useMemo(() => buildChapterClassIndex(syllabus), [syllabus]);

  const filters: QuestionFilters = React.useMemo(
    () => ({
      subject,
      classes: classLevel ? [classLevel] : [],
      chapters,
      topics,
      difficulty,
      types,
      search,
    }),
    [subject, classLevel, chapters, topics, difficulty, types, search],
  );

  const matching = React.useMemo(
    () => filterQuestions(questions, filters, chapterIndex),
    [questions, filters, chapterIndex],
  );

  const facets = React.useMemo(
    () => facetCounts(questions, filters, chapterIndex),
    [questions, filters, chapterIndex],
  );

  /**
   * "What is missing?" — per syllabus chapter, how many questions exist.
   * Empty chapters come first because that IS the authoring to-do list; the
   * chips below open the form pre-filled with that chapter instead of making a
   * teacher retype a name the syllabus already knows.
   */
  const coverage = React.useMemo(() => chapterCoverage(questions, syllabus), [questions, syllabus]);
  const gaps = React.useMemo(() => emptyChapters(coverage).slice(0, 6), [coverage]);

  /**
   * Selected rows are pinned; the rest fill the remaining budget.
   *
   * A pinned row is taken from the WHOLE bank, not from the filter: a question
   * picked under one chapter must stay visible (and un-pickable) after the
   * teacher switches chapter, otherwise a stale selection rides into the paper
   * with no way to see it.
   */
  const visibleRows = React.useMemo(() => {
    const selected = new Set(selectedIds);
    const pinned = questions.filter((row) => selected.has(row.id));
    const rest = matching
      .filter((row) => !selected.has(row.id))
      .slice(0, Math.max(0, PICKER_LIMIT - pinned.length));
    const matchedSelected = matching.filter((row) => selected.has(row.id)).length;
    return {
      rows: [...pinned, ...rest],
      hidden: Math.max(0, matching.length - matchedSelected - rest.length),
    };
  }, [questions, matching, selectedIds]);

  // Cloud mode keeps a tags-only bank in context; fetch only what is on screen.
  useHydratedQuestions(visibleRows.rows);

  const anyFilter =
    Boolean(classLevel) || subject !== 'All' || chapters.length > 0 || topics.length > 0 ||
    difficulty !== 'All' || types.length > 0 || Boolean(search.trim());

  const reset = () => {
    setClassLevel(defaultClass || '');
    setSubject('All');
    setChapters([]);
    setTopics([]);
    setDifficulty('All');
    setTypes([]);
    setSearch('');
  };

  const toggleIn = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];

  const addRandom = () => {
    const wanted = Number(randomCount);
    if (!Number.isFinite(wanted) || wanted <= 0) {
      onFlash?.('Enter how many questions to pick.', 'error');
      return;
    }
    const picked = pickRandom(matching, wanted);
    if (!picked.length) {
      onFlash?.('No question matches the current filter.', 'error');
      return;
    }
    onAddMany(picked.map((row) => row.id));
    onFlash?.(`Added ${picked.length} question${picked.length === 1 ? '' : 's'} at random.`);
  };

  const addAutoPaper = () => {
    const wanted = Number(randomCount);
    if (!Number.isFinite(wanted) || wanted <= 0) {
      onFlash?.('Enter how many questions the paper should have.', 'error');
      return;
    }
    const picked = autoPaper(matching, { total: wanted });
    if (!picked.length) {
      onFlash?.('No question matches the current filter.', 'error');
      return;
    }
    onAddMany(picked.map((row) => row.id));
    onFlash?.(`Built a ${picked.length}-question spread across the chapters in this filter.`);
  };

  const chapterChoices = showAllChapters ? facets.chapters : facets.chapters.slice(0, 12);
  const chapterOptions = React.useMemo(
    () => Array.from(new Set(questions.map((row) => row.chapter).filter(Boolean))).sort(),
    [questions],
  );

  return (<>
    {isMobileViewport && (
      <MobileShell tone="teacher">
        <MobileSectionTitle tone="teacher">Question bank</MobileSectionTitle>
        <MobileInput tone="teacher" placeholder="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} />
        <MobilePillStrip items={[{ id: 'All', label: 'All subjects', active: subject === 'All' }, ...(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as SubjectName[]).map((subName) => ({ id: subName, label: subName, active: subject === subName }))]} onSelect={(id) => setSubject(id as SubjectName | 'All')} />
        <MobilePillStrip items={[{ id: 'All', label: 'Any difficulty', active: difficulty === 'All' }, ...(['Easy', 'Medium', 'Hard'] as const).map((d) => ({ id: d, label: d, active: difficulty === d }))]} onSelect={(id) => setDifficulty(id as Question['difficulty'] | 'All')} />
        <div className="flex gap-2">
          <MobileInput tone="teacher" placeholder="How many" value={randomCount} onChange={(e) => setRandomCount(e.target.value)} />
          <MobileButton tone="teacher" variant="solid" onClick={addRandom}>Pick at random</MobileButton>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <MobileButton tone="teacher" variant="ghost" onClick={() => { setWriting((v) => !v); setImporting(false); }}>{writing ? 'Close composer' : 'Write question'}</MobileButton>
          <MobileButton tone="teacher" variant="soft" onClick={() => { setImporting((v) => !v); setWriting(false); }}>{importing ? 'Close PDF import' : 'Import from PDF'}</MobileButton>
        </div>
        {importing && (
          <PdfQuestionImport
            defaults={{
              subject: subject === 'All' ? defaultSubject : subject,
              chapter: chapters[0] || defaultChapter || '',
              examType,
            }}
            authorId={authorId}
            authorName={authorName}
            onImport={(importedQuestions) => {
              importedQuestions.forEach((question) => onCreate(question));
              setImporting(false);
              onFlash?.(`${importedQuestions.length} question${importedQuestions.length === 1 ? '' : 's'} imported and added to this paper.`);
            }}
            onCancel={() => setImporting(false)}
            onFlash={onFlash}
          />
        )}
        {writing && (
          <TeacherQuestionComposer
            defaultSubject={subject === 'All' ? defaultSubject : subject}
            defaultChapter={writingChapter || (chapters.length === 1 ? chapters[0] : defaultChapter)}
            defaultClass={classLevel || defaultClass}
            chapterOptions={chapterOptions}
            existing={questions}
            examType={examType}
            authorId={authorId}
            authorName={authorName}
            onCreated={(question) => { onCreate(question); setWriting(false); }}
            onCancel={() => setWriting(false)}
          />
        )}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <MobileBadge tone="teacher">{selectedIds.length} selected</MobileBadge>
            <MobileButton tone="teacher" variant="solid" onClick={() => onAddMany([...selectedIds])}>Add selected</MobileButton>
            <MobileButton tone="teacher" variant="ghost" onClick={onClearSelection}>Clear</MobileButton>
          </div>
        )}
        {visibleRows.rows.map((row) => (
          <MobileRowCard key={row.id} tone="teacher" title={row.questionText.replace(/<[^>]*>/g, ' ').slice(0, 90)} sub={`${row.subject} · ${row.chapter}${row.topic && row.topic !== row.chapter ? ` · ${row.topic}` : ''} · ${TYPE_LABELS[row.questionType as AuthorableType] || row.questionType}`} right={
            <MobileButton tone="teacher" variant={selectedIds.includes(row.id) ? 'solid' : 'ghost'} onClick={() => onToggle(row.id)}>{selectedIds.includes(row.id) ? 'Added' : 'Add'}</MobileButton>
          } />
        ))}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div role="group" aria-labelledby="qp-heading" className="gb-stack">
      <div className="gb-row-between">
        <div>
          <span id="qp-heading" className="gb-label-strong">
            Select questions ({selectedIds.length} selected)
          </span>
          <p className="gb-field-help">
            {anyFilter ? `${matching.length} of ${questions.length} match` : `${questions.length} in your bank`}
            {selectedIds.length > 0 ? ' — selected rows stay pinned at the top.' : ''}
          </p>
        </div>
        <div className="gb-row">
          {selectedIds.length > 0 && (
            <Button variant="ghost" onClick={onClearSelection}>
              Clear selection
            </Button>
          )}
          <Button variant="secondary" onClick={() => setImporting((open) => !open)}>
            Import PDF
          </Button>
          <Button variant="primary" onClick={() => setWriting((open) => !open)}>
            {writing ? 'Close question form' : 'Write a question'}
          </Button>
        </div>
      </div>

      {importing && (
        <PdfQuestionImport
          defaults={{
            subject: subject === 'All' ? defaultSubject : subject,
            chapter: chapters[0] || defaultChapter || '',
            examType,
          }}
          authorId={authorId}
          authorName={authorName}
          onImport={(questions) => {
            questions.forEach((question) => onCreate(question));
            setImporting(false);
            onFlash?.(`${questions.length} question${questions.length === 1 ? '' : 's'} imported and added to this paper.`);
          }}
          onCancel={() => setImporting(false)}
          onFlash={onFlash}
        />
      )}

      {writing && (
        <TeacherQuestionComposer
          defaultSubject={subject === 'All' ? defaultSubject : subject}
          defaultChapter={writingChapter || (chapters.length === 1 ? chapters[0] : defaultChapter)}
          defaultClass={classLevel || defaultClass}
          chapterOptions={chapterOptions}
          existing={questions}
          examType={examType}
          authorId={authorId}
          authorName={authorName}
          onCancel={() => {
            setWriting(false);
            setWritingChapter(null);
          }}
          onCreated={(question) => {
            onCreate(question);
            onFlash?.(`“${question.questionText.replace(/<[^>]*>/g, ' ').slice(0, 40)}…” added to your bank and to this paper.`);
          }}
        />
      )}

      {/* ---- Filters -------------------------------------------------- */}
      <div className="gb-form-grid gb-form-grid-2">
        <label className={LABEL}>
          Class
          <select className={FIELD} value={classLevel} onChange={(e) => setClassLevel(e.target.value)}>
            <option value="">All classes</option>
            {QUESTION_CLASSES.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </label>

        <label className={LABEL}>
          Subject
          <select
            className={FIELD}
            value={subject}
            onChange={(e) => setSubject(e.target.value as SubjectName | 'All')}
          >
            <option value="All">All subjects</option>
            {facets.subjects.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.value} ({entry.count})
              </option>
            ))}
          </select>
        </label>

        <label className={LABEL}>
          Difficulty
          <select
            className={FIELD}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Question['difficulty'] | 'All')}
          >
            <option value="All">Any</option>
            {facets.difficulties.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.value} ({entry.count})
              </option>
            ))}
          </select>
        </label>

        <label className={LABEL}>
          Search
          <input
            className={FIELD}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Text, chapter, topic or year…"
          />
        </label>
      </div>

      {facets.chapters.length > 0 && (
        <div>
          <span className={LABEL}>Chapters</span>
          <div className="cbt-chip-row">
            {chapterChoices.map((entry) => (
              <Chip
                key={entry.value}
                selected={chapters.includes(entry.value)}
                onClick={() => setChapters((prev) => toggleIn(prev, entry.value))}
              >
                {entry.value} · {entry.count}
              </Chip>
            ))}
            {facets.chapters.length > 12 && (
              <Button variant="ghost" onClick={() => setShowAllChapters((open) => !open)}>
                {showAllChapters ? 'Show fewer' : `+${facets.chapters.length - 12} more`}
              </Button>
            )}
          </div>
        </div>
      )}

      {facets.topics.length > 0 && (
        <div>
          <span className={LABEL}>Topics</span>
          <div className="cbt-chip-row">
            {facets.topics.slice(0, 10).map((entry) => (
              <Chip
                key={entry.value}
                selected={topics.includes(entry.value)}
                onClick={() => setTopics((prev) => toggleIn(prev, entry.value))}
              >
                {entry.value} · {entry.count}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {gaps.length > 0 && (
        <div>
          <span className={LABEL}>No question yet in these syllabus chapters</span>
          <div className="cbt-chip-row">
            {gaps.map((gap) => (
              <Chip
                key={gap.chapter}
                onClick={() => {
                  setWritingChapter(gap.chapter);
                  setWriting(true);
                }}
              >
                {gap.chapter} · write
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div>
        <span className={LABEL}>Type</span>
        <div className="cbt-chip-row">
          {AUTHORABLE_TYPES.map((type) => (
            <Chip
              key={type}
              selected={types.includes(type)}
              onClick={() => setTypes((prev) => toggleIn(prev, type))}
            >
              {TYPE_LABELS[type]}
            </Chip>
          ))}
        </div>
      </div>

      {/* ---- Shortcuts ------------------------------------------------ */}
      <div className="gb-callout">
        <label className="gb-row">
          <span className="gb-muted">Questions:</span>
          <input
            className={FIELD}
            type="number"
            min={1}
            max={200}
            value={randomCount}
            onChange={(e) => setRandomCount(e.target.value)}
            aria-label="Number of questions"
            style={{ maxWidth: '6rem' }}
          />
        </label>
        <Button variant="secondary" onClick={addRandom}>
          <Shuffle className="w-4 h-4" aria-hidden="true" /> Pick at random
        </Button>
        <Button variant="secondary" onClick={addAutoPaper}>
          <Wand2 className="w-4 h-4" aria-hidden="true" /> Auto-paper
        </Button>
        <Button
          variant="ghost"
          onClick={() => onAddMany(matching.slice(0, 200).map((row) => row.id))}
          disabled={matching.length === 0}
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" /> Select all matches
        </Button>
        {anyFilter && (
          <Button variant="ghost" onClick={reset}>
            Reset filters
          </Button>
        )}
      </div>

      {/* ---- Results -------------------------------------------------- */}
      {questions.length === 0 ? (
        <div className="gb-list">
          <p className="gb-list-empty">
            Your bank is empty. Write your first question above — the picker fills up as you save.
            A school admin can also publish a CSV/JSON bank to your school account.
          </p>
        </div>
      ) : matching.length === 0 && visibleRows.rows.length === 0 ? (
        <div className="gb-list">
          <p className="gb-list-empty">
            No question matches this filter. Try another chapter, or clear the filters.
          </p>
        </div>
      ) : (
        <>
          {visibleRows.hidden > 0 && (
            <p className="gb-note-tight">
              Showing first {visibleRows.rows.length} of {matching.length} — narrow the filter to see the
              rest.
            </p>
          )}
          <div className="gb-list">
            {visibleRows.rows.map((row) => {
              const checked = selectedIds.includes(row.id);
              return (
                <label
                  key={row.id}
                  className={`gb-question-row${checked ? ' is-selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="gb-check"
                    checked={checked}
                    onChange={() => onToggle(row.id)}
                  />
                  <span className="gb-flex1">
                    <span className="gb-item-title">
                      {row.subject} · {row.chapter}
                      {row.topic && row.topic !== row.chapter ? ` · ${row.topic}` : ''} ·{' '}
                      {TYPE_LABELS[row.questionType as AuthorableType] || row.questionType}
                    </span>
                    <span className="gb-meta-clamp">{row.questionText}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </>
      )}
    </div>
    </DesktopShell>
  </>);
};
