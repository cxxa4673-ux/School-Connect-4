import React, { useMemo } from 'react';
import { BookOpen, Brain, Lightbulb, Network, Plus, Sigma } from 'lucide-react';
import { AiAnswerBody } from '../../utils/richBlocks';
import { RichText } from '../../utils/mathRenderer';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge, relatedFormulas, structureSolution } from '../../lib/chapterContent';
import { requestDeckOpen, requestStudyOpen, requestRevisionOpen } from '../../lib/studyHandoff';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';

/**
 * The written solution of a question, presented the way a student can follow:
 *
 *   1. Concept box — which chapter/topic is being tested and the formulas
 *      from the bundled formula sheet that this question uses;
 *   2. the solution itself as numbered steps (a plain multi-line explanation is
 *      restructured; solutions authored with headings render as written);
 *   3. the final answer in its own card;
 *   4. one-tap links to the chapter's notes / formula sheet / concept map.
 *
 * It only needs the question fields every bank has, so imported banks get the
 * same treatment as the shipped ones.
 */
export interface SolutionPanelProps {
  subject?: string;
  chapter?: string;
  topic?: string;
  questionText?: string;
  explanation?: string;
  /** e.g. "Option B (784)" — rendered in the final-answer card. */
  finalAnswer?: string;
  tone?: 'dark' | 'auto';
  /** Hide the chapter-resource links (e.g. inside a timed test). */
  hideLinks?: boolean;
  /** When provided, shows a "Save as flashcard" action (the caller owns the question object). */
  onSaveFlashcard?: () => void;
}

export const SolutionPanel: React.FC<SolutionPanelProps> = ({
  subject,
  chapter,
  topic,
  questionText,
  explanation,
  finalAnswer,
  tone = 'dark',
  hideLinks,
  onSaveFlashcard,
}) => {
  const { items } = useChapterKnowledge();
  const { setCurrentView, currentUser } = useApp();
  const knowledge = useMemo(() => findChapterKnowledge(items, subject, chapter), [items, subject, chapter]);
  const formulas = useMemo(
    () => (knowledge ? relatedFormulas(knowledge, topic, questionText, 4) : []),
    [knowledge, topic, questionText]
  );
  const text = useMemo(() => structureSolution(explanation || '', finalAnswer), [explanation, finalAnswer]);

  const open = (kind: 'notes' | 'formulas' | 'map') => {
    if (!knowledge) return;
    if (kind === 'formulas' && currentUser?.role === 'student') {
      requestRevisionOpen({tab:'formulas', knowledgeId:knowledge.id});
      setCurrentView('revise');
      return;
    }
    requestStudyOpen({ knowledgeId: knowledge.id, kind });
    setCurrentView(kind === 'map' ? 'mind-maps' : 'study');
  };
  const openDeck = () => {
    if (!knowledge) return;
    requestDeckOpen(knowledge.chapter);
    setCurrentView('mind-maps');
  };

  const dark = tone === 'dark';

  return (
    <div className="space-y-3">
      {(chapter || topic || formulas.length > 0) && (
        <div
          className={`rounded-xl border p-3 space-y-2 ${
            dark ? 'bg-blue-950/30 border-blue-500/30' : 'bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-500/30'
          }`}
          data-testid="solution-concept-box"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`font-bold uppercase tracking-wide flex items-center gap-1 ${dark ? 'text-blue-300' : 'text-blue-700 dark:text-blue-300'}`}>
              <Lightbulb className="w-3.5 h-3.5" /> Concept tested
            </span>
            {chapter && <span className={`px-2 py-0.5 rounded ${dark ? 'bg-slate-800 text-slate-200' : 'bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}>{chapter}</span>}
            {topic && topic !== chapter && (
              <span className={`px-2 py-0.5 rounded ${dark ? 'bg-slate-800 text-slate-300' : 'bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{topic}</span>
            )}
          </div>
          {formulas.length > 0 && (
            <ul className="space-y-1">
              {formulas.map((f) => (
                <li key={f.name} className={`flex items-start gap-2 text-xs ${dark ? 'text-slate-200' : 'text-slate-700 dark:text-slate-200'}`}>
                  <Sigma className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${dark ? 'text-cyan-300' : 'text-cyan-600 dark:text-cyan-300'}`} />
                  <span>
                    <span className="font-semibold">{f.name}:</span> <span className="font-mono">{f.expr}</span>
                    {f.note && <span className={dark ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}> — {f.note}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={`leading-relaxed font-sans ${dark ? 'text-slate-200' : ''}`}>
        {text ? (
          <AiAnswerBody text={text} tone={tone} />
        ) : (
          <span className={dark ? 'text-slate-400' : 'text-slate-500'}>
            No written solution is available for this question yet.
            {finalAnswer && (
              <>
                {' '}
                Answer: <RichText text={finalAnswer} />
              </>
            )}
          </span>
        )}
      </div>

      {!hideLinks && knowledge && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Revise this chapter:</span>
          <Button variant="ghost" type="button" onClick={() => open('notes')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200">
            <BookOpen className="w-3.5 h-3.5 text-emerald-300" /> Lecture notes
          </Button>
          <Button variant="ghost" type="button" onClick={() => open('formulas')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200">
            <Sigma className="w-3.5 h-3.5 text-cyan-300" /> Formula sheet
          </Button>
          <Button variant="ghost" type="button" onClick={() => open('map')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200">
            <Network className="w-3.5 h-3.5 text-purple-300" /> Concept map
          </Button>
          <Button variant="ghost" type="button" onClick={openDeck} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200">
            <Brain className="w-3.5 h-3.5 text-amber-300" /> Chapter flashcards
          </Button>
          {onSaveFlashcard && (
            <Button variant="ghost" type="button" onClick={onSaveFlashcard} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200">
              <Plus className="w-3.5 h-3.5 text-cyan-300" /> Save as flashcard
            </Button>
          )}
        </div>
      )}
      {!hideLinks && !knowledge && onSaveFlashcard && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button variant="ghost" type="button" onClick={onSaveFlashcard} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200">
            <Plus className="w-3.5 h-3.5 text-cyan-300" /> Save as flashcard
          </Button>
        </div>
      )}
    </div>
  );
};

export default SolutionPanel;
