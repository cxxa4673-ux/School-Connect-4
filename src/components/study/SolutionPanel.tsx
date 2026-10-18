import React, { useMemo } from 'react';
import { BookOpen, Brain, Lightbulb, Network, Plus, Sigma } from 'lucide-react';
import { AiAnswerBody } from '../../utils/richBlocks';
import { RichText } from '../../utils/mathRenderer';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { findChapterKnowledge, relatedFormulas, structureSolution } from '../../lib/chapterContent';
import { requestDeckOpen, requestStudyOpen } from '../../lib/studyHandoff';
import { useApp } from '../../context/AppContext';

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
  tone = 'auto',
  hideLinks,
  onSaveFlashcard,
}) => {
  const { items } = useChapterKnowledge();
  const { setCurrentView } = useApp();
  const knowledge = useMemo(() => findChapterKnowledge(items, subject, chapter), [items, subject, chapter]);
  const formulas = useMemo(
    () => (knowledge ? relatedFormulas(knowledge, topic, questionText, 4) : []),
    [knowledge, topic, questionText]
  );
  const text = useMemo(() => structureSolution(explanation || '', finalAnswer), [explanation, finalAnswer]);

  const open = (kind: 'notes' | 'formulas' | 'map') => {
    if (!knowledge) return;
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
          className={dark ? 'rounded-xl border border-[var(--brand)] bg-[var(--brand-soft)] p-3 space-y-2' : 'inset-panel p-3 space-y-2'}
          data-testid="solution-concept-box"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`flex items-center gap-1 ${dark ? 'font-bold uppercase tracking-wide text-[var(--brand-ink)]' : 'card-eyebrow mb-0'}`}
            >
              <Lightbulb className="ic" aria-hidden="true" /> Concept tested
            </span>
            {chapter && <span className={dark ? 'px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--ink)]' : 'chip chip-quiet'}>{chapter}</span>}
            {topic && topic !== chapter && (
              <span className={dark ? 'px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--ink-2)]' : 'chip chip-quiet'}>{topic}</span>
            )}
          </div>
          {formulas.length > 0 && (
            <ul className="space-y-1" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {formulas.map((f) => (
                <li key={f.name} className={`flex items-start gap-2 text-xs ${dark ? 'text-[var(--ink)]' : ''}`}>
                  <Sigma
                    className="ic mt-0.5 shrink-0"
                    aria-hidden="true"
                    style={dark ? { color: '#67e8f9' } : { color: 'var(--brand-ink)' }}
                  />
                  <span>
                    <span style={{ fontWeight: 600 }}>{f.name}:</span>{' '}
                    <span className="font-mono">{f.expr}</span>
                    {f.note && <span className="gb-note"> — {f.note}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className={`leading-relaxed font-sans ${dark ? 'text-[var(--ink)]' : ''}`}>
        {text ? (
          <AiAnswerBody text={text} tone={dark ? 'dark' : 'auto'} />
        ) : (
          <span className={dark ? 'text-[var(--muted)]' : 'gb-note'}>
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
          <span className={`text-xs ${dark ? 'text-[var(--muted)]' : 'gb-note'}`}>Revise this chapter:</span>
          <button type="button" onClick={() => open('notes')} className="btn btn-sm btn-outline">
            <BookOpen className="ic" aria-hidden="true" /> Lecture notes
          </button>
          <button type="button" onClick={() => open('formulas')} className="btn btn-sm btn-outline">
            <Sigma className="ic" aria-hidden="true" /> Formula sheet
          </button>
          <button type="button" onClick={() => open('map')} className="btn btn-sm btn-outline">
            <Network className="ic" aria-hidden="true" /> Concept map
          </button>
          <button type="button" onClick={openDeck} className="btn btn-sm btn-outline">
            <Brain className="ic" aria-hidden="true" /> Chapter flashcards
          </button>
          {onSaveFlashcard && (
            <button type="button" onClick={onSaveFlashcard} className="btn btn-sm btn-outline">
              <Plus className="ic" aria-hidden="true" /> Save as flashcard
            </button>
          )}
        </div>
      )}
      {!hideLinks && !knowledge && onSaveFlashcard && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" onClick={onSaveFlashcard} className="btn btn-sm btn-outline">
            <Plus className="ic" aria-hidden="true" /> Save as flashcard
          </button>
        </div>
      )}
    </div>
  );
};

export default SolutionPanel;
