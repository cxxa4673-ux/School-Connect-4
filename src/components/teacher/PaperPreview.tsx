import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { FileText, X } from 'lucide-react';
import type { Test } from '../../types';
import { Button } from '../ui/Button';
import '../../styles/paperPreview.css';

/**
 * Staff preview of a paper — IN PLACE, in the role you are already in.
 *
 * The Preview button on a published paper used to call `startCBTTest`, which
 * hands the whole window to the exam engine. The engine is a learner surface:
 * the rail disappears, the palette changes, and the account on screen can read
 * as somebody else's — a teacher who only wanted to check their own questions
 * looked like they had switched role. Nothing about checking a paper needs
 * that. This dialog shows the same questions with the key marked, and says in
 * as many words that no attempt is recorded.
 *
 * It is deliberately free of `.gb-portal` scoping: the campus console opens the
 * same papers, and its palette comes from the `--rg-*` tokens, so the dialog
 * reads the shared token names with sensible fallbacks.
 */

const labelFor = (test: Test): string => {
  const bits = [
    test.standardClass || test.classLevel || '',
    test.subject && test.subject !== 'All' ? test.subject : '',
    test.testType,
  ].filter(Boolean);
  return bits.join(' · ');
};

const PaperPreview: React.FC<{ test: Test | null; onClose: () => void }> = ({ test, onClose }) => {
  const titleId = useId();

  useEffect(() => {
    if (!test) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [test, onClose]);

  if (!test || typeof document === 'undefined') return null;
  const questions = Array.isArray(test.questions) ? test.questions : [];
  // A Question carries no mark of its own — the paper's total is split across
  // its questions (subjective rows keep their own cap).
  const marks = Number(test.totalMarks) || 0;
  const perQuestion =
    questions.length && marks ? Math.round((marks / questions.length) * 10) / 10 : 0;

  // Portalled to <body>: the desk's page frame animates with a transform, and a
  // transformed ancestor makes `position: fixed` mean "this page", not
  // "this window" — the overlay would centre itself in the document instead of
  // on the screen.
  return createPortal(
    <div
      className="paper-preview"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="paper-preview-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="paper-preview-head">
          <div className="paper-preview-heading">
            <p className="paper-preview-eyebrow">
              <FileText size={13} aria-hidden="true" />
              Paper preview · staff only
            </p>
            <h2 id={titleId} className="paper-preview-title">
              {test.title}
            </h2>
            <p className="paper-preview-sub">
              {labelFor(test)}
              {test.durationMinutes ? ` · ${test.durationMinutes} min` : ''}
            </p>
          </div>
          <Button
            autoFocus
            variant="ghost"
            size="sm"
            className="paper-preview-close"
            onClick={onClose}
            aria-label="Close paper preview"
          >
            <X size={18} aria-hidden="true" />
          </Button>
        </header>

        <ul className="paper-preview-facts">
          <li>
            <strong>{questions.length || test.questionCount || 0}</strong> questions
          </li>
          <li>
            <strong>{marks}</strong> marks
          </li>
          <li>
            <strong>{test.durationMinutes || 0}</strong> min
          </li>
          <li className="is-quiet">Nothing is saved — no attempt is recorded.</li>
        </ul>

        <div className="paper-preview-body">
          {questions.length === 0 ? (
            <p className="paper-preview-empty">
              The questions for this paper are not on this device. They stay on the server until
              the paper opens, so there is nothing to preview here yet.
            </p>
          ) : (
            <ol className="paper-preview-list">
              {questions.map((question, index) => {
                const correct = new Set<number>(
                  question.correctOptionIndices?.length
                    ? question.correctOptionIndices
                    : [question.correctOptionIndex],
                );
                return (
                  <li className="paper-preview-q" key={question.id || `q-${index}`}>
                    <div className="paper-preview-q-head">
                      <span className="paper-preview-q-no">Q{index + 1}</span>
                      <span className="paper-preview-q-meta">
                        {question.difficulty ? `${question.difficulty} · ` : ''}
                        {question.subjectiveMarks
                          ? `${question.subjectiveMarks} mark${question.subjectiveMarks === 1 ? '' : 's'}`
                          : perQuestion
                            ? `${perQuestion} mark${perQuestion === 1 ? '' : 's'}`
                            : 'unmarked'}
                      </span>
                    </div>
                    <p className="paper-preview-q-text">{question.questionText}</p>
                    <ul className="paper-preview-options">
                      {(question.options || []).map((option, optionIndex) => (
                        <li
                          key={`${question.id || index}-opt-${optionIndex}`}
                          className={correct.has(optionIndex) ? 'is-correct' : undefined}
                        >
                          <span className="paper-preview-opt-letter">
                            {String.fromCharCode(65 + optionIndex)}
                          </span>
                          <span>{option}</span>
                          {correct.has(optionIndex) ? (
                            <span className="paper-preview-key">key</span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                    {question.explanation ? (
                      <p className="paper-preview-why">
                        <strong>Why:</strong> {question.explanation}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <footer className="paper-preview-foot">
          <p>You stay as you are — this preview never changes your role or your lens.</p>
          <Button variant="primary" size="sm" onClick={onClose}>
            Close preview
          </Button>
        </footer>
      </div>
    </div>,
    document.body,
  );
};

export default PaperPreview;
