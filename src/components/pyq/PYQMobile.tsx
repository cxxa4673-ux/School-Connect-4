import { Button } from '../ui/Button';
import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, Atom, BookOpen, ChevronDown, ChevronRight, FlaskConical, Leaf,
  Pi, Plus, Search, Target,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOptionalTheme } from '../../context/ThemeContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { PYQMockTests } from './PYQMockTests';
import type { ExamType } from '../../types';


/**
 * PYQ Bank / PYQ Chapters — the supplied phone designs
 * (student/mobile/PyqBank.tsx, student/mobile/PyqChapters.tsx).
 *
 * Both mockups are ONE screen pair in this app: the explorer home lists the
 * subjects with their solved/total counts, and tapping one opens its chapter
 * list. The numbers here are the same `stats` / `subjectCards` the desktop home
 * computes (`questionStats` + `latestVerdicts`), so "614 / 2,450 Solved" on a
 * phone is the learner's real solved count, never a sample. Navigation is the
 * parent's `setLevel`, so a chapter card opens the very same `ChapterPage`.
 */

interface SubjectCard {
  subject: string;
  total: number;
  chapters: number;
  attempted: number;
  accuracy: number | null;
}

const SUBJECT_ICON: Record<string, { icon: typeof Atom; tone: string }> = {
  Physics: { icon: Atom, tone: 'smp-pill--brand' },
  Chemistry: { icon: FlaskConical, tone: 'smp-pill--emerald' },
  Mathematics: { icon: Pi, tone: 'smp-pill--violet' },
  Biology: { icon: Leaf, tone: 'smp-pill--amber' },
  Science: { icon: FlaskConical, tone: 'smp-pill--emerald' },
};

interface PYQMobileProps {
  /** Same directory the desktop home renders (exam-scoped, demo-filtered). */
  questions: Array<{ id: string; subject: string; chapter: string }>;
  subjectCards: SubjectCard[];
  stats: { total: number; attempted: number; accuracy: number | null };
  yearRange: string | null;
  selectedExam: ExamType | string;
  canSwitchExam: boolean;
  examOptions: { enrolled: string[]; more: string[] };
  setCurrentExam?: (exam: ExamType) => void;
  enrollExam?: (exam: ExamType) => void;
  setIsProfileModalOpen?: (open: boolean) => void;
  onOpenSubject: (subject: string) => void;
  level: { t: 'home' } | { t: 'subject'; subject: string };
  onBackToHome: () => void;
  onStartBuilder: () => void;
}

export function PYQMobile({
  questions, subjectCards, stats, yearRange, selectedExam, canSwitchExam,
  examOptions, setCurrentExam, enrollExam, setIsProfileModalOpen,
  onOpenSubject, level, onBackToHome, onStartBuilder,
}: PYQMobileProps) {
  const { currentUser } = useApp();
  const theme = useOptionalTheme();
  const [tab, setTab] = useState<'subjects' | 'mocks'>('subjects');
  const [examOpen, setExamOpen] = useState(false);
  // The design's "Instant PYQ & Chapter Search" card: live chapter lookup over
  // the same directory the desktop home renders.
  const [chapterQuery, setChapterQuery] = useState('');

  const chaptersFor = useMemo(() => {
    if (level.t !== 'subject') return [];
    const rows = new Map<string, { total: number }>();
    for (const q of questions) {
      if (q.subject !== level.subject) continue;
      const chapter = q.chapter || 'General';
      const row = rows.get(chapter);
      if (row) row.total += 1;
      else rows.set(chapter, { total: 1 });
    }
    return [...rows.entries()].map(([name, row]) => ({ name, total: row.total })).sort((a, b) => a.name.localeCompare(b.name));
  }, [questions, level]);

  /** Unique subject+chapter rows matching the instant search text. */
  const chapterMatches = useMemo(() => {
    const q = chapterQuery.trim().toLowerCase();
    if (!q) return [];
    const seen = new Map<string, { subject: string; chapter: string; total: number }>();
    for (const row of questions) {
      const chapter = row.chapter || 'General';
      if (!`${row.subject} ${chapter}`.toLowerCase().includes(q)) continue;
      const key = `${row.subject}\u0000${chapter}`;
      const hit = seen.get(key);
      if (hit) hit.total += 1;
      else seen.set(key, { subject: row.subject, chapter, total: 1 });
    }
    return [...seen.values()].sort((a, b) => a.chapter.localeCompare(b.chapter));
  }, [questions, chapterQuery]);
  const solvedPct = stats.total ? Math.round((stats.attempted / stats.total) * 100) : 0;
  const shellClass = `smp-page smp${theme?.theme === 'light' ? '' : ' smp-dark'}`;

  /* ------------------------------ one subject: chapter list -------------- */
  if (level.t === 'subject') {
    const card = subjectCards.find((c) => c.subject === level.subject);
    return (
      <StudentNavigationPortal title={`${level.subject} PYQs`} active="pyq">
        <div className={shellClass}>
          <div className="smp-stack flex flex-col">
            <Button type="button" variant="ghost" className="smp-btn smp-btn--outline self-start" onClick={onBackToHome}>
              <ArrowLeft size={15} aria-hidden="true" /> PYQ Bank
            </Button>
            <div>
              <h1 className="text-lg font-extrabold leading-tight text-smp-ink">{level.subject} PYQ Chapters</h1>
              <p className="mt-0.5 text-xs text-smp-ink3">
                {card ? `${card.total.toLocaleString()} Questions · ${card.chapters} Chapters` : 'Chapter-wise previous-year questions'}
                {card?.accuracy !== null && card?.accuracy !== undefined ? ` · ${card.accuracy}% accuracy` : ''}
              </p>
            </div>

            {chaptersFor.length ? chaptersFor.map((chapter) => (
              <Button
                key={chapter.name}
                type="button"
                variant="ghost"
                data-glyph-cell=""
                className="smp-card smp-card--tight smp-card--tap text-left"
                onClick={() => onOpenSubject(`${level.subject}\u0000${chapter.name}`)}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-smp-ink">{chapter.name}</p>
                    <p className="mt-0.5 text-xs text-smp-ink3">{chapter.total} question{chapter.total === 1 ? '' : 's'}</p>
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-smp-brand" aria-hidden="true" />
                </div>
              </Button>
            )) : (
              <div className="smp-card smp-card--pad smp-empty">
                <strong className="block text-sm font-bold text-smp-ink">No chapters in this bank yet.</strong>
                <p className="mt-1">Questions for {level.subject} will appear when they are published.</p>
              </div>
            )}
          </div>
        </div>
      </StudentNavigationPortal>
    );
  }

  /* ------------------------------ explorer home -------------------------- */
  return (
    <StudentNavigationPortal
      title="PYQ Bank"
      active="pyq"
      actions={(
        <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Custom test" onClick={onStartBuilder}>
          <Plus size={16} aria-hidden="true" />
        </Button>
      )}
    >
      <div className={shellClass}>
        <div className="smp-stack flex flex-col">
          {/* Exam switch — same rule as desktop: hidden for a locked profile. */}
          {canSwitchExam ? (
            <div className="smp-card smp-card--tight">
              <Button
                type="button"
                variant="ghost"
                className="flex w-full items-center justify-between gap-2"
                aria-expanded={examOpen}
                aria-label={`Target exam: ${selectedExam}`}
                onClick={() => setExamOpen((open) => !open)}
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-smp-ink">
                  <Target size={15} className="text-smp-brand" aria-hidden="true" />
                  {selectedExam}
                  {yearRange ? <span className="font-normal text-smp-ink3"> · {yearRange}</span> : null}
                </span>
                <ChevronDown size={15} className={`text-smp-ink3 ${examOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </Button>
              {examOpen && (
                <div className="mt-1 border-t border-smp-line2 pt-1">
                  {[...new Set([selectedExam, ...examOptions.enrolled])].filter(Boolean).map((exam) => (
                    <Button
                      key={exam}
                      type="button"
                      variant="ghost"
                      className="flex w-full items-center justify-between py-1.5 text-xs font-bold text-smp-ink2"
                      aria-pressed={exam === selectedExam}
                      onClick={() => { setCurrentExam?.(exam as ExamType); setExamOpen(false); }}
                    >
                      {exam}
                      {exam === selectedExam && <span className="text-smp-brand">current</span>}
                    </Button>
                  ))}
                  {examOptions.more.length > 0 && (
                    <>
                      <p className="smp-eyebrow mt-1 text-smp-ink4">Add another exam</p>
                      {examOptions.more.map((exam) => (
                        <Button
                          key={exam}
                          type="button"
                          variant="ghost"
                          className="flex w-full items-center justify-between py-1.5 text-xs font-bold text-smp-ink3"
                          onClick={() => { enrollExam?.(exam as ExamType); setExamOpen(false); }}
                        >
                          {exam}
                          <Plus size={12} aria-hidden="true" />
                        </Button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="smp-note inline-flex items-center gap-1.5">
              <Target size={13} aria-hidden="true" /> {selectedExam} bank — set by your school profile.
            </p>
          )}

          {/* The design's progress card: solved / total + accuracy + ring. */}
          <section className="smp-card smp-card--pad" aria-label="Your PYQ progress">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="smp-eyebrow text-smp-brand">Your PYQ progress</p>
                <p className="mt-0.5 text-2xl font-extrabold leading-none text-smp-ink">
                  {stats.attempted.toLocaleString()} / {stats.total.toLocaleString()} Solved
                </p>
                <p className={`mt-1 text-xs font-semibold ${stats.accuracy === null ? 'text-smp-ink3' : 'text-smp-emerald'}`}>
                  {stats.accuracy === null ? 'No answers recorded yet' : `${stats.accuracy}% Accuracy`}
                </p>
              </div>
              <div className="smp-ring shrink-0" style={{ ['--smp-ring-pct' as string]: solvedPct }} role="img" aria-label={`PYQ progress ${solvedPct}%`}>
                <span>{solvedPct}%</span>
              </div>
            </div>
          </section>

          <div className="smp-tabs" role="tablist" aria-label="PYQ sections">
            <Button type="button" role="tab" variant="ghost" className="smp-tab" aria-selected={tab === 'subjects'} onClick={() => setTab('subjects')}>
              Subjects &amp; Papers
            </Button>
            <Button type="button" role="tab" variant="ghost" className="smp-tab" aria-selected={tab === 'mocks'} onClick={() => setTab('mocks')}>
              Mock Tests
            </Button>
          </div>

          {tab === 'subjects' && (
            <section className="smp-card smp-card--pad" aria-label="Instant PYQ and chapter search">
              <p className="smp-eyebrow text-smp-brand">Instant PYQ &amp; chapter search</p>
              <label className="smp-field mt-1.5 block">
                <span className="sr-only">Search chapters</span>
                <span className="flex items-center gap-2 rounded-xl border border-smp bg-smp-card2 px-2.5 py-1.5">
                  <Search size={14} className="shrink-0 text-smp-ink3" aria-hidden="true" />
                  <input
                    value={chapterQuery}
                    onChange={(e) => setChapterQuery(e.target.value)}
                    placeholder="Rotational motion, thermodynamics…"
                    className="min-w-0 flex-1 bg-transparent text-xs text-smp-ink outline-none placeholder:text-smp-ink4"
                  />
                  {chapterQuery.trim() && (
                    <span className="smp-pill smp-pill--brand shrink-0">
                      {chapterMatches.length} match{chapterMatches.length === 1 ? '' : 'es'}
                    </span>
                  )}
                </span>
              </label>
              {chapterMatches.slice(0, 4).map((hit) => (
                <Button
                  key={`${hit.subject}-${hit.chapter}`}
                  type="button"
                  variant="ghost"
                  className="mt-1.5 flex w-full items-center justify-between gap-2 rounded-xl border border-smp bg-smp-card2 px-2.5 py-2 text-left"
                  aria-label={`Open ${hit.subject} chapter ${hit.chapter}`}
                  onClick={() => onOpenSubject(`${hit.subject}\u0000${hit.chapter}`)}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-smp-ink">{hit.chapter}</span>
                    <span className="mt-0.5 block text-[10px] text-smp-ink3">
                      {hit.subject} · {hit.total} question{hit.total === 1 ? '' : 's'}
                    </span>
                  </span>
                  <ChevronRight size={14} className="shrink-0 text-smp-brand" aria-hidden="true" />
                </Button>
              ))}
              {chapterQuery.trim() && chapterMatches.length === 0 && (
                <p className="mt-1.5 text-[11px] text-smp-ink3">No chapter matches “{chapterQuery.trim()}” in this bank.</p>
              )}
            </section>
          )}

          {tab === 'mocks' ? (
            <div className="smp-card smp-card--pad">
              <PYQMockTests />
            </div>
          ) : questions.length === 0 ? (
            <div role="status" className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">No questions available yet</strong>
              <p className="mt-1">
                {String(selectedExam).toUpperCase().includes('NEET')
                  ? 'NEET-UG PYQ papers are not available yet.'
                  : 'Questions for this exam will appear when available.'}
              </p>
            </div>
          ) : subjectCards.length ? subjectCards.map((card) => {
            const { icon: Icon, tone } = SUBJECT_ICON[card.subject] || { icon: BookOpen, tone: 'smp-pill--muted' };
            const pct = card.total ? Math.round((card.attempted / card.total) * 100) : 0;
            return (
              <Button
                key={card.subject}
                type="button"
                variant="ghost"
                data-glyph-cell=""
                className="smp-card smp-card--tight smp-card--tap text-left"
                aria-label={`Open ${card.subject} PYQ chapters`}
                onClick={() => onOpenSubject(card.subject)}
              >
                <div className="flex items-center gap-2.5">
                  <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-smp-brand-tint text-smp-brand" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-smp-ink">{card.subject}</p>
                      <span className={`smp-pill shrink-0 ${tone}`}>{card.accuracy === null ? 'Not started' : `${card.accuracy}% Acc`}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-smp-ink3">
                      {card.total.toLocaleString()} Questions · {card.chapters} Chapters
                    </p>
                    <span className="smp-track smp-track--lg mt-1.5">
                      <i style={{ width: `${pct}%`, background: 'var(--smp-brand)' }} />
                    </span>
                    <p className="mt-1 text-xs text-smp-ink4">{card.attempted} solved · {Math.max(0, card.total - card.attempted)} to go</p>
                  </div>
                </div>
              </Button>
            );
          }) : (
            <div className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">No subject has questions in this bank yet.</strong>
              <p className="mt-1">Try another exam from the switch above.</p>
            </div>
          )}

          <Button type="button" variant="secondary" className="smp-btn smp-btn--outline smp-btn--block" onClick={() => setIsProfileModalOpen?.(true)}>
            <Target size={14} aria-hidden="true" /> {currentUser.targetExam ? `${currentUser.targetExam} target` : 'Set your target exam'}
          </Button>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default PYQMobile;
