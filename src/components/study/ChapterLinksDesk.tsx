import React, { useMemo } from 'react';
import { BookOpen, Brain, Network, Sigma, Sparkles, Target } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { requestDeckOpen, requestPyqOpen, requestRevisionOpen, requestStudyOpen } from '../../lib/studyHandoff';
import { Button } from '../ui/Button';
import { seesPYQ } from '../../lib/trackRules';

interface ChapterLinksProps {
  subject?: string;
  chapter?: string;
  /** Compact = icon buttons only (for dense rows). */
  compact?: boolean;
  className?: string;
}

/**
 * One row of cross-links for a chapter: study guide, short notes, formula
 * sheet, mind map, flashcard deck and the previous-year questions from the
 * installed bank. Renders nothing when the chapter has neither a bundled
 * guide nor bank questions, so it is safe to drop into any chapter row.
 *
 * The PYQ link is PREP-track only (`trackRules.seesPYQ`): the router refuses
 * that view for a school-only student, so the link would have been a button
 * that bounces them back to their dashboard with a "stayed locked" notice.
 * The rest of the row (guide / notes / formulas / mind map / deck) is exactly
 * the school-side work and stays.
 */
export const ChapterLinks: React.FC<ChapterLinksProps> = ({ subject, chapter, compact, className }) => {
  const { items } = useChapterKnowledge();
  const { questions, currentExam, setCurrentView, currentUser } = useApp();
  const pyqAllowed = seesPYQ(currentUser);
  const knowledge = useMemo(() => findChapterKnowledge(items, subject, chapter), [items, subject, chapter]);

  const pyq = useMemo(() => {
    if (!chapter) return { count: 0, bankChapter: '' };
    const wanted = knowledge ? knowledge : null;
    const matches = questions.filter((q) => {
      if (currentExam && q.examType !== currentExam) return false;
      if (subject && q.subject !== subject) return false;
      if (q.chapter === chapter) return true;
      return wanted ? findChapterKnowledge(items, q.subject, q.chapter)?.id === wanted.id : false;
    });
    return { count: matches.length, bankChapter: matches[0]?.chapter || chapter };
  }, [questions, currentExam, subject, chapter, knowledge, items]);

  if (!knowledge && pyq.count === 0) return null;

  const btn = 'inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)] transition';
  const go = (kind: 'guide' | 'notes' | 'formulas' | 'map') => {
    if (!knowledge) return;
    requestStudyOpen({ knowledgeId: knowledge.id, kind });
    setCurrentView(kind === 'map' ? 'mind-maps' : 'study');
  };

  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className || ''}`} data-testid="chapter-links">
      {!compact && <span className="text-xs uppercase tracking-wide font-bold text-[var(--muted)] mr-0.5">Revise:</span>}
      {knowledge && (
        <>
          <Button variant="ghost" type="button" className={btn} onClick={() => go('guide')} title="Study guide"><BookOpen className="w-3.5 h-3.5 text-[var(--brand-ink)]" />{!compact && 'Guide'}</Button>
          <Button variant="ghost" type="button" className={btn} onClick={() => { requestRevisionOpen({ tab: 'shortnotes', knowledgeId: knowledge.id }); setCurrentView('revise'); }} title="Short notes"><Sparkles className="w-3.5 h-3.5 text-[var(--warn-ink)]" />{!compact && 'Notes'}</Button>
          <Button variant="ghost" type="button" className={btn} onClick={() => { requestRevisionOpen({ tab: 'formulas', knowledgeId: knowledge.id }); setCurrentView('revise'); }} title="Formula sheet"><Sigma className="w-3.5 h-3.5 text-[var(--brand-ink)]" />{!compact && 'Formulas'}</Button>
          <Button variant="ghost" type="button" className={btn} onClick={() => go('map')} title="Mind map"><Network className="w-3.5 h-3.5 text-[var(--phys)]" />{!compact && 'Mind map'}</Button>
          <Button variant="ghost" type="button" className={btn} onClick={() => { requestDeckOpen(knowledge.chapter); setCurrentView('mind-maps'); }} title="Flashcard deck"><Brain className="w-3.5 h-3.5 text-[var(--danger)]" />{!compact && 'Flashcards'}</Button>
        </>
      )}
      {pyqAllowed && pyq.count > 0 && (
        <Button variant="ghost" type="button" className={btn} onClick={() => { requestPyqOpen({ subject, chapter: pyq.bankChapter }); setCurrentView('pyq'); }} title={`${pyq.count} previous-year questions`}>
          <Target className="w-3.5 h-3.5 text-orange-300" />{compact ? pyq.count : `${pyq.count} PYQs`}
        </Button>
      )}
    </div>
  );
};

export default ChapterLinks;
