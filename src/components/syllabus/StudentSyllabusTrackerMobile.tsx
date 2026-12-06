import { Button } from '../ui/Button';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, Atom, BookOpen, ChevronDown, Circle, FlaskConical, Leaf, Pi,
  Target, TrendingUp,
} from 'lucide-react';
import { useApp, type AppView } from '../../context/AppContext';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { FullSyllabus } from './FullSyllabus';
import { ChapterLinks } from '../study/ChapterLinks';
import { formatAppDate } from '../../lib/appDate';
import { examMatches, normExamKey } from '../../lib/pyqExamMatch';
import { subjectsForExam } from '../../lib/subjectScope';
import { mergeChapterProgress } from '../../lib/syllabusProgress';
import { canSelectExam, isSchoolOnly } from '../../lib/trackRules';
import type { ExamType, SyllabusChapter } from '../../types';

/**
 * Syllabus Tracker — the supplied phone design
 * (student/mobile/SyllabusTracker.tsx).
 *
 * Exactly the same computed scope as the desktop screen (`scoped`, `overall`,
 * `subjectNames`, class / exam filters, per-chapter progress merged from the
 * learner's own record) and the same handlers: `toggleTopicCompletion`,
 * `updateChapterStatus`, `ChapterLinks` handoffs and the `FullSyllabus` view.
 *
 * The mockup's ring + three chapter cards map 1:1 onto the desktop summary:
 * "OVERALL SYLLABUS COMPLETION" is the ring's percent, "51 of 75 chapters" is
 * the completed/total line, and each card's status pill / progress bar is
 * `chapter.status` and its topic completion.
 */

type Filter = 'All' | 'Completed' | 'In Progress' | 'Not Started' | 'Needs Revision';
const FILTERS: Filter[] = ['All', 'Completed', 'In Progress', 'Not Started', 'Needs Revision'];

const tones: Record<string, { color: string; icon: typeof Atom }> = {
  Physics: { color: '#7c3aed', icon: Atom },
  Chemistry: { color: '#0891b2', icon: FlaskConical },
  Mathematics: { color: '#0056d2', icon: Pi },
  Biology: { color: '#16a34a', icon: Leaf },
  Science: { color: '#0891b2', icon: FlaskConical },
};
const tone = (subject: string) => tones[subject] || { color: '#64748b', icon: BookOpen };
const chapterKey = (ch: SyllabusChapter) => `${ch.standardClass}|${ch.subject}|${ch.name}`;

const topicStats = (chapters: SyllabusChapter[]) => {
  const total = chapters.reduce((n, c) => n + c.topics.length, 0);
  const done = chapters.reduce((n, c) => n + c.topics.filter((t) => t.completed).length, 0);
  return { total, done, percent: total ? Math.round((done / total) * 100) : null };
};

const chapterPercent = (ch: SyllabusChapter) => {
  if (!ch.topics.length) return ch.status === 'Completed' ? 100 : 0;
  return Math.round((ch.topics.filter((t) => t.completed).length / ch.topics.length) * 100);
};

const STATUS_TONE: Record<string, string> = {
  Completed: 'smp-pill--emerald',
  'In Progress': 'smp-pill--brand',
  'Needs Revision': 'smp-pill--amber',
  'Not Started': 'smp-pill--muted',
};

const BAR_COLOR: Record<string, string> = {
  Completed: 'var(--smp-emerald)',
  'In Progress': 'var(--smp-brand)',
  'Needs Revision': 'var(--smp-amber)',
  'Not Started': 'var(--smp-ink-4)',
};

const lastStudy = (ch: SyllabusChapter) =>
  ch.topics.map((t) => t.lastRevisedDate).filter((v): v is string => Boolean(v) && Number.isFinite(Date.parse(v!))).sort((a, b) => Date.parse(b) - Date.parse(a))[0];

export function StudentSyllabusTrackerMobile() {
  const {
    currentUser, currentExam, setCurrentExam, availableExams, classes: classCatalog,
    syllabus, studentSyllabusRecords, toggleTopicCompletion, updateChapterStatus,
    setIsProfileModalOpen,
  } = useApp();

  const [classFilter, setClassFilter] = useState(() => {
    const n = parseInt(String(currentUser.standardClass || '').replace(/\D/g, ''), 10);
    return n >= 1 && n <= 12 ? `Class ${n}` : 'All';
  });
  const [subject, setSubject] = useState('All');
  const [filter, setFilter] = useState<Filter>('All');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const n = parseInt(String(currentUser.standardClass || '').replace(/\D/g, ''), 10);
    if (n >= 1 && n <= 12) setClassFilter(`Class ${n}`);
  }, [currentUser.standardClass]);

  const record = studentSyllabusRecords.find((r) => r.studentId === currentUser.id)
    || studentSyllabusRecords.find((r) => currentUser.schoolConnectId && r.schoolConnectId?.trim().toUpperCase() === currentUser.schoolConnectId.trim().toUpperCase());
  const own = useMemo(() => new Map((record?.chapters || []).map((ch) => [chapterKey(ch), ch])), [record]);
  const classes = useMemo(
    () => ['All', ...Array.from(new Set([
      ...(classCatalog || []),
      ...syllabus.map((ch) => ch.standardClass).filter(Boolean),
      ...(currentUser.standardClass ? [currentUser.standardClass] : []),
    ].filter((c) => c && c !== 'All'))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))],
    [classCatalog, syllabus, currentUser.standardClass],
  );
  const selectedClassNumber = classFilter === 'All' ? null : Number((classFilter.match(/\b(1[0-2]|[1-9])\b/) || [])[1]) || null;
  const schoolScope = isSchoolOnly(currentUser) || (selectedClassNumber !== null && selectedClassNumber <= 8);
  const scopeExam = schoolScope ? 'Boards' : currentExam;
  const knownExam = ['jeemain', 'jeeadvance', 'neetug', 'wbjee'].includes(normExamKey(scopeExam));
  const coreSubjects = !schoolScope && knownExam && (selectedClassNumber === null || selectedClassNumber >= 11) ? subjectsForExam(scopeExam) : null;
  const expectedSubjects = selectedClassNumber !== null && selectedClassNumber >= 6 && selectedClassNumber <= 10
    ? ['Science', 'Mathematics']
    : coreSubjects || [];
  const scoped = useMemo(() => syllabus.filter((ch) => {
    const tags = [...(ch.exams || []), ...(ch.targetExam ? [ch.targetExam] : [])].filter(Boolean);
    if (tags.length && !tags.some((t) => examMatches(t, scopeExam))) return false;
    if (classFilter !== 'All') {
      const a = parseInt(String(ch.standardClass || '').replace(/\D/g, ''), 10);
      const b = parseInt(classFilter.replace(/\D/g, ''), 10);
      if (Number.isFinite(a) && Number.isFinite(b) ? a !== b : Boolean(ch.standardClass && ch.standardClass.toLowerCase().replace(/\s+/g, '') !== classFilter.toLowerCase().replace(/\s+/g, ''))) return false;
    }
    if (coreSubjects && ['Physics', 'Chemistry', 'Mathematics', 'Biology'].includes(ch.subject) && !coreSubjects.includes(ch.subject)) return false;
    return true;
  }).map((ch) => {
    const progress = own.get(chapterKey(ch));
    return progress ? mergeChapterProgress(ch, progress) : ch;
  }), [syllabus, own, scopeExam, classFilter, coreSubjects?.join('|')]);

  const overall = topicStats(scoped);
  const subjectNames = Array.from(new Set([...expectedSubjects, ...scoped.map((ch) => ch.subject)]));
  const order = ['Science', 'Physics', 'Chemistry', 'Mathematics', 'Biology'];
  subjectNames.sort((a, b) => {
    const x = order.indexOf(a); const y = order.indexOf(b);
    return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.localeCompare(b);
  });

  useEffect(() => { setExpanded(null); setSubject('All'); }, [classFilter, scopeExam]);

  const displayed = scoped.filter((ch) => (subject === 'All' || ch.subject === subject) && (filter === 'All' || ch.status === filter));
  const completedChapters = scoped.filter((ch) => ch.status === 'Completed').length;

  if (full) {
    return (
      <StudentNavigationPortal title="All Chapters" active="syllabus">
        <div className="smp-page">
          <Button type="button" variant="ghost" className="smp-btn smp-btn--outline mb-3" onClick={() => setFull(false)}>
            <ArrowLeft size={15} aria-hidden="true" /> Syllabus overview
          </Button>
          <FullSyllabus
            chapters={scoped}
            classes={classes}
            classFilter={classFilter}
            setClassFilter={setClassFilter}
            subjects={subjectNames}
            exam={scopeExam}
            exams={availableExams}
            showExam={!schoolScope && canSelectExam(currentUser.standardClass)}
            onExamChange={setCurrentExam}
          />
        </div>
      </StudentNavigationPortal>
    );
  }

  return (
    <StudentNavigationPortal
      title="Syllabus Tracker"
      active="syllabus"
      actions={(
        <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Open profile" onClick={() => setIsProfileModalOpen(true)}>
          {(currentUser.name || 'S').slice(0, 1).toUpperCase()}
        </Button>
      )}
    >
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          {/* Class / exam scope — the same two selects the desktop header has. */}
          <div className="flex gap-2">
            <label className="smp-field flex-1">
              <span>Class</span>
              <select
                aria-label="Class scope"
                className="smp-select"
                value={classFilter}
                onChange={(event) => { setClassFilter(event.target.value); setSubject('All'); }}
              >
                {classes.map((c) => <option key={c} value={c}>{c === 'All' ? 'All classes' : c}</option>)}
              </select>
            </label>
            {!schoolScope && canSelectExam(currentUser.standardClass) && (
              <label className="smp-field flex-1">
                <span>Exam</span>
                <select
                  aria-label="Target Exam"
                  className="smp-select"
                  value={currentExam}
                  onChange={(event) => { setCurrentExam(event.target.value as ExamType); setSubject('All'); }}
                >
                  {(availableExams.includes(currentExam) ? availableExams : [currentExam, ...availableExams]).map((ex) => <option key={ex} value={ex}>{ex}</option>)}
                </select>
              </label>
            )}
            {schoolScope && <span className="smp-pill smp-pill--muted self-end">School syllabus</span>}
          </div>

          {/* The design's ring card: overall completion + chapter counts. */}
          <section className="smp-card smp-card--pad" aria-label="Overall syllabus completion">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="smp-eyebrow text-smp-brand">Overall syllabus completion</p>
                <p className="mt-0.5 text-2xl font-extrabold leading-none text-smp-ink">
                  {overall.percent === null ? '—' : `${overall.percent}% Completed`}
                </p>
                <p className="mt-1 text-xs text-smp-ink3">
                  {scoped.length ? `${completedChapters} of ${scoped.length} chapters completed · ${overall.done}/${overall.total} topics` : 'No chapters published for this scope yet'}
                </p>
              </div>
              <div
                className="smp-ring shrink-0"
                style={{ ['--smp-ring-pct' as string]: overall.percent ?? 0 }}
                role="img"
                aria-label={`Overall syllabus completion ${overall.percent === null ? 'unavailable' : `${overall.percent}%`}`}
              >
                <span>{overall.percent === null ? '—' : `${overall.percent}%`}</span>
              </div>
            </div>
          </section>

          {/* Subject chips. */}
          <div className="smp-tabs" aria-label="Filter by subject">
            {['All', ...subjectNames].map((name) => (
              <Button
                key={name}
                type="button"
                variant="ghost"
                className="smp-tab"
                aria-pressed={subject === name}
                onClick={() => setSubject(name)}
              >
                {name === 'Mathematics' ? 'Maths' : name}
              </Button>
            ))}
          </div>

          {/* Status filter — the desktop's Filter union, as a chip row. */}
          <div className="smp-tabs" aria-label="Filter by status">
            {FILTERS.map((name) => (
              <Button
                key={name}
                type="button"
                variant="ghost"
                className="smp-tab"
                aria-pressed={filter === name}
                onClick={() => setFilter(name)}
              >
                {name}
              </Button>
            ))}
          </div>

          {displayed.length === 0 ? (
            <div className="smp-card smp-card--pad smp-empty">
              <strong className="block text-sm font-bold text-smp-ink">No chapters match this scope.</strong>
              <p className="mt-1">Try another class, subject or status filter.</p>
            </div>
          ) : displayed.map((chapter) => {
            const percent = chapterPercent(chapter);
            const isOpen = expanded === chapter.id;
            const { color, icon: SubjectIcon } = tone(chapter.subject);
            const last = lastStudy(chapter);
            const doneTopics = chapter.topics.filter((t) => t.completed).length;
            return (
              <section key={chapter.id} className="smp-card smp-card--pad" aria-label={`${chapter.subject} ${chapter.name}`}>
                <div className="flex items-start gap-2">
                  <span
                    className="grid h-9 w-9 flex-none place-items-center rounded-xl"
                    style={{ background: `${color}18`, color }}
                    aria-hidden="true"
                  >
                    <SubjectIcon size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-snug text-smp-ink">{chapter.name}</p>
                    <p className="mt-0.5 text-xs text-smp-ink3">
                      {chapter.subject}
                      {chapter.topics.length ? ` · ${doneTopics}/${chapter.topics.length} topics` : ''}
                      {last ? ` · last studied ${formatAppDate(last)}` : ''}
                    </p>
                  </div>
                  <span className={`smp-pill shrink-0 ${STATUS_TONE[chapter.status] || 'smp-pill--muted'}`}>{chapter.status}</span>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <span className="smp-track smp-track--lg flex-1">
                    <i style={{ width: `${percent}%`, background: BAR_COLOR[chapter.status] || 'var(--smp-brand)' }} />
                  </span>
                  <span className="w-9 text-right text-xs font-bold text-smp-ink2">{percent}%</span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    className="smp-btn smp-btn--ghost smp-btn--sm"
                    aria-expanded={isOpen}
                    onClick={() => setExpanded(isOpen ? null : chapter.id)}
                  >
                    {isOpen ? 'Hide topics' : 'Topics & tools'} <ChevronDown size={13} className={isOpen ? 'rotate-180' : ''} aria-hidden="true" />
                  </Button>
                  {chapter.status !== 'Completed' && chapter.topics.length > 0 && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="smp-btn smp-btn--soft smp-btn--sm"
                      onClick={() => chapter.topics.forEach((topic) => { if (!topic.completed) toggleTopicCompletion(chapter.id, topic.id); })}
                    >
                      <Circle size={12} aria-hidden="true" /> Mark all read
                    </Button>
                  )}
                  {chapter.status === 'Completed' && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="smp-btn smp-btn--soft smp-btn--sm"
                      onClick={() => updateChapterStatus(chapter.id, 'Needs Revision')}
                    >
                      <TrendingUp size={12} aria-hidden="true" /> Needs revision
                    </Button>
                  )}
                </div>

                {isOpen && (
                  <div className="mt-2 border-t border-smp-line2 pt-2">
                    {chapter.topics.length ? (
                      <ul className="space-y-1">
                        {chapter.topics.map((topic) => (
                          <li key={topic.id}>
                            <Button
                              type="button"
                              variant="ghost"
                              className="flex w-full items-start gap-2 py-1 text-left"
                              aria-pressed={topic.completed}
                              onClick={() => toggleTopicCompletion(chapter.id, topic.id)}
                            >
                              <span
                                className={`mt-0.5 grid h-4 w-4 flex-none place-items-center rounded-full border ${topic.completed ? 'border-transparent bg-smp-emerald text-white' : 'border-smp-line2 text-transparent'}`}
                                aria-hidden="true"
                              >
                                <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M2.5 6.2 4.8 8.5 9.5 3.7" /></svg>
                              </span>
                              <span className={`min-w-0 flex-1 text-xs ${topic.completed ? 'text-smp-ink3 line-through' : 'text-smp-ink2'}`}>{topic.name}</span>
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="smp-empty">No topics published for this chapter yet.</p>
                    )}
                    <ChapterLinks subject={chapter.subject} chapter={chapter.name} className="mt-2" />
                  </div>
                )}
              </section>
            );
          })}

          <Button type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block" onClick={() => setFull(true)}>
            <Target size={15} aria-hidden="true" /> Open full syllabus
          </Button>
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default StudentSyllabusTrackerMobile;
