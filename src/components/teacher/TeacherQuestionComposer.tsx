import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobileTextArea, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import React from 'react';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';
import type { ExamType, Question, SubjectName } from '../../types';
import {
  ASSERTION_OPTIONS,
  AUTHORABLE_TYPES,
  TYPE_LABELS,
  blankDraft,
  buildQuestion,
  findDuplicate,
  validateQuestionDraft,
  type AuthorableType,
  type QuestionDraft,
} from '../../lib/questionBank';
import { newId } from '../../lib/teacherRecords';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';

/**
 * Write one question — inside the paper, without leaving it.
 *
 * WHY THIS EXISTS
 * ---------------
 * The teacher's composer could only PICK questions from a bank it did not let
 * them fill: `teacher-create-question` was redirected into the composer, and the
 * picker listed only rows whose author was already the signed-in teacher. A new
 * teacher therefore met an empty list with no way forward, and a teacher with an
 * idea had to leave the paper, and there was nowhere to go.
 *
 * Two rules shaped the form:
 *
 *   • The TYPE decides the shape. A multi-correct without a full key, or a
 *     numerical without an answer, is not a half-filled question — it is an
 *     unscoreable one, so it cannot be saved at all. `validateQuestionDraft`
 *     owns that rule (and the server re-checks it on submit).
 *   • Duplicates are surfaced, not blocked. The same NCERT question typed by two
 *     teachers is common; refusing the save would just make the second teacher
 *     retype it with a typo. An exact fingerprint match is called out by name.
 *
 * Rendered inline (not a modal) on purpose: the paper being built stays visible
 * behind the form, and there is no focus trap to get wrong.
 */
export interface TeacherQuestionComposerProps {
  /** Pre-fills the subject/chapter so nothing is typed twice. */
  defaultSubject: SubjectName;
  defaultChapter?: string;
  defaultClass?: string;
  /** Chapters already in use, offered as suggestions. */
  chapterOptions: string[];
  /** The bank this question will join — used for the duplicate warning. */
  existing: Question[];
  examType: ExamType;
  authorId: string;
  authorName?: string;
  onCancel: () => void;
  onCreated: (question: Question) => void;
}

const FIELD = 'form-control';
const LABEL = 'toolbar-label';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const TeacherQuestionComposer: React.FC<TeacherQuestionComposerProps> = ({
  defaultSubject,
  defaultChapter,
  defaultClass,
  chapterOptions,
  existing,
  examType,
  authorId,
  authorName,
  onCancel,
  onCreated,
}) => {
  const [draft, setDraft] = React.useState<QuestionDraft>(() => ({
    ...blankDraft(defaultSubject),
    chapter: defaultChapter || '',
    standardClass: defaultClass || '',
  }));
  const [touched, setTouched] = React.useState(false);
  const isMobileViewport = useIsMobileViewport();

  const patch = (next: Partial<QuestionDraft>) => setDraft((prev) => ({ ...prev, ...next }));

  const validation = React.useMemo(() => validateQuestionDraft(draft), [draft]);

  /**
   * Duplicate check runs on the normalised meaning, not the raw string, so
   * `"Find the shift."` and `"find the   shift"` are recognised as one question.
   */
  const duplicate = React.useMemo(() => {
    if (draft.questionText.trim().length < 12) return null;
    return findDuplicate(
      {
        questionText: draft.questionText,
        options: draft.questionType === 'assertion_reason' ? ASSERTION_OPTIONS : draft.options,
        questionType: draft.questionType,
      },
      existing.filter((row) => Boolean(row.questionText)),
    );
  }, [draft.questionText, draft.options, draft.questionType, existing]);

  const isOptionType = draft.questionType !== 'numerical' && draft.questionType !== 'subjective';
  const options = draft.questionType === 'assertion_reason' ? ASSERTION_OPTIONS : draft.options;

  const setOption = (index: number, value: string) => {
    if (draft.questionType === 'assertion_reason') return; // fixed wording
    const next = [...draft.options];
    next[index] = value;
    patch({ options: next });
  };

  const addOption = () => {
    if (draft.options.length >= 6) return;
    patch({ options: [...draft.options, ''] });
  };

  const removeOption = (index: number) => {
    if (draft.options.length <= 2) return;
    const next = draft.options.filter((_, i) => i !== index);
    patch({
      options: next,
      // Re-point the key at the option that now sits in its place; dropping an
      // option must never leave a key aimed at nothing.
      correctOptionIndex:
        draft.correctOptionIndex === index
          ? -1
          : draft.correctOptionIndex > index
            ? draft.correctOptionIndex - 1
            : draft.correctOptionIndex,
      correctOptionIndices: draft.correctOptionIndices
        .filter((i) => i !== index)
        .map((i) => (i > index ? i - 1 : i)),
    });
  };

  const toggleCorrect = (index: number) => {
    if (draft.questionType === 'multi_correct') {
      const has = draft.correctOptionIndices.includes(index);
      patch({
        correctOptionIndices: has
          ? draft.correctOptionIndices.filter((i) => i !== index)
          : [...draft.correctOptionIndices, index],
      });
      return;
    }
    patch({ correctOptionIndex: index });
  };

  const save = () => {
    setTouched(true);
    const question = buildQuestion(draft, {
      id: newId('q'),
      authorId,
      authorName,
      examType,
    });
    if (!question) return;
    onCreated(question);
    // Ready for the next one: the filter and chapter stay, the content does not.
    setDraft((prev) => ({
      ...blankDraft(prev.subject),
      chapter: prev.chapter,
      standardClass: prev.standardClass,
      difficulty: prev.difficulty,
    }));
    setTouched(false);
  };

  return (<>
    {isMobileViewport && (
      <MobileShell tone="teacher">
        <MobileSectionTitle tone="teacher">Write a question</MobileSectionTitle>
        <MobileSelect tone="teacher" value={draft.questionType} onChange={(e) => patch({ questionType: e.target.value as QuestionDraft['questionType'] })} aria-label="Question type">
          {AUTHORABLE_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
        </MobileSelect>
        <MobileSelect tone="teacher" value={draft.subject} onChange={(e) => patch({ subject: e.target.value as SubjectName })} aria-label="Subject">
          {(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as SubjectName[]).map((subject) => <option key={subject} value={subject}>{subject}</option>)}
        </MobileSelect>
        <div className="flex gap-2">
          <MobileInput tone="teacher" placeholder="Chapter" value={draft.chapter} onChange={(e) => patch({ chapter: e.target.value })} />
          <MobileInput tone="teacher" placeholder="Topic" value={draft.topic || ''} onChange={(e) => patch({ topic: e.target.value })} />
        </div>
        <MobileSelect tone="teacher" value={draft.difficulty} onChange={(e) => patch({ difficulty: e.target.value as Question['difficulty'] })} aria-label="Difficulty">
          {['easy', 'medium', 'hard'].map((d) => <option key={d} value={d}>{d}</option>)}
        </MobileSelect>
        <MobileInput tone="teacher" placeholder="Class (e.g. Class 11)" value={draft.standardClass || ''} onChange={(e) => patch({ standardClass: e.target.value })} />
        <MobileTextArea tone="teacher" rows={3} placeholder="Question text" value={draft.questionText} onChange={(e) => patch({ questionText: e.target.value })} />
        {isOptionType && (
          <div className="space-y-2">
            {options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <MobileButton tone="teacher" variant={draft.questionType === 'multi_correct' ? (draft.correctOptionIndices?.includes(i) ? 'solid' : 'ghost') : (draft.correctOptionIndex === i ? 'solid' : 'ghost')} onClick={() => toggleCorrect(i)}>{String.fromCharCode(65 + i)}</MobileButton>
                <MobileInput tone="teacher" value={opt} onChange={(e) => setOption(i, e.target.value)} placeholder={`Option ${String.fromCharCode(65 + i)}`} />
              </div>
            ))}
            <div className="flex gap-2">
              <MobileButton tone="teacher" variant="ghost" onClick={addOption}>Add option</MobileButton>
            </div>
          </div>
        )}
        {draft.questionType === 'numerical' && (
          <>
            <MobileInput tone="teacher" placeholder="Numerical answer" value={draft.numericalAnswer || ''} onChange={(e) => patch({ numericalAnswer: e.target.value })} />
            <MobileInput tone="teacher" placeholder="Tolerance" value={draft.numericalTolerance || ''} onChange={(e) => patch({ numericalTolerance: e.target.value })} />
          </>
        )}
        {draft.questionType === 'subjective' && (
          <>
            <MobileInput tone="teacher" placeholder="Marks" value={draft.subjectiveMarks || ''} onChange={(e) => patch({ subjectiveMarks: e.target.value })} />
            <MobileTextArea tone="teacher" rows={2} placeholder="Model answer" value={draft.modelAnswer || ''} onChange={(e) => patch({ modelAnswer: e.target.value })} />
          </>
        )}
        <MobileTextArea tone="teacher" rows={2} placeholder="Explanation (shown in solutions)" value={draft.explanation || ''} onChange={(e) => patch({ explanation: e.target.value })} />
        {duplicate && <p className="sc-text-11 text-amber-500">Possible duplicate of an existing bank question — review before saving.</p>}
        {touched && validation && !(validation as { ok?: boolean }).ok && (
          <p className="sc-text-11 text-rose-500">{((validation as { messages?: string[] }).messages || []).join(' ') || 'Complete the required fields.'}</p>
        )}
        <div className="flex gap-2">
          <MobileButton tone="teacher" variant="solid" onClick={() => { setTouched(true); save(); }}>Save question</MobileButton>
          <MobileButton tone="teacher" variant="ghost" onClick={onCancel}>Cancel</MobileButton>
        </div>
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="gb-card" role="group" aria-label="Write a new question">
      <div className="gb-row-between">
        <strong className="gb-label-strong">Write a question</strong>
        <Button variant="ghost" onClick={onCancel} aria-label="Close the question form">
          <X className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="gb-form-grid gb-form-grid-2">
        <label className={LABEL}>
          Question type
          <select
            className={FIELD}
            value={draft.questionType}
            onChange={(e) => {
              const next = e.target.value as AuthorableType;
              patch({
                questionType: next,
                // Switching to a fixed-choice type must not carry a key from a
                // different option set.
                correctOptionIndex: next === 'numerical' ? 0 : -1,
                correctOptionIndices: [],
              });
            }}
          >
            {AUTHORABLE_TYPES.map((type) => (
              <option key={type} value={type}>
                {TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </label>

        <label className={LABEL}>
          Subject
          <select
            className={FIELD}
            value={draft.subject}
            onChange={(e) => patch({ subject: e.target.value as SubjectName })}
          >
            {(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'] as SubjectName[]).map(
              (subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ),
            )}
          </select>
        </label>

        <label className={LABEL}>
          Chapter
          <input
            className={FIELD}
            list="tq-chapters"
            value={draft.chapter}
            onChange={(e) => patch({ chapter: e.target.value })}
            placeholder="e.g. Ray Optics"
          />
          <datalist id="tq-chapters">
            {chapterOptions.map((chapter) => (
              <option key={chapter} value={chapter} />
            ))}
          </datalist>
        </label>

        <label className={LABEL}>
          Topic (optional)
          <input
            className={FIELD}
            value={draft.topic}
            onChange={(e) => patch({ topic: e.target.value })}
            placeholder="e.g. Refraction at a plane surface"
          />
        </label>

        <label className={LABEL}>
          Difficulty
          <select
            className={FIELD}
            value={draft.difficulty}
            onChange={(e) =>
              patch({ difficulty: e.target.value as Question['difficulty'] })
            }
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </label>

        <label className={LABEL}>
          Class (optional)
          <input
            className={FIELD}
            value={draft.standardClass || ''}
            onChange={(e) => patch({ standardClass: e.target.value })}
            placeholder="e.g. Class 12"
          />
        </label>
      </div>

      <label className={LABEL}>
        Question
        <textarea
          className={FIELD}
          rows={3}
          value={draft.questionText}
          onChange={(e) => patch({ questionText: e.target.value })}
          placeholder="Type the question. Basic HTML (<b>, <sub>, <sup>) and $…$ for maths are rendered."
        />
      </label>

      {isOptionType && (
        <fieldset className="gb-stack-sm">
          <legend className="toolbar-label">
            {draft.questionType === 'multi_correct'
              ? 'Options — tick every correct one'
              : 'Options — tick the correct one'}
          </legend>

          {draft.questionType === 'assertion_reason' && (
            <p className="gb-field-help">
              The four NTA choices are fixed for Assertion–Reason. Put the assertion and the reason in
              the question text, then tick which relation holds.
            </p>
          )}

          <div className="gb-stack-sm">
            {options.map((option, index) => {
              const isCorrect =
                draft.questionType === 'multi_correct'
                  ? draft.correctOptionIndices.includes(index)
                  : draft.correctOptionIndex === index;
              return (
                <div key={index} className="gb-row">
                  <label className="gb-check-inline" title="Mark as correct">
                    <input
                      type={draft.questionType === 'multi_correct' ? 'checkbox' : 'radio'}
                      name="tq-correct"
                      className="gb-check"
                      checked={isCorrect}
                      onChange={() => toggleCorrect(index)}
                      aria-label={`Mark option ${OPTION_LETTERS[index]} correct`}
                    />
                    <span className="gb-opt-letter">{OPTION_LETTERS[index]}</span>
                  </label>
                  <input
                    className={FIELD}
                    value={option}
                    disabled={draft.questionType === 'assertion_reason'}
                    onChange={(e) => setOption(index, e.target.value)}
                    placeholder={`Option ${OPTION_LETTERS[index]}`}
                    aria-label={`Option ${OPTION_LETTERS[index]}`}
                  />
                  {draft.questionType !== 'assertion_reason' && draft.options.length > 2 && (
                    <Button
                      variant="ghost"
                      onClick={() => removeOption(index)}
                      aria-label={`Remove option ${OPTION_LETTERS[index]}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          {draft.questionType !== 'assertion_reason' && draft.options.length < 6 && (
            <Button variant="ghost" onClick={addOption}>
              <Plus className="w-4 h-4" aria-hidden="true" /> Add option
            </Button>
          )}
        </fieldset>
      )}

      {draft.questionType === 'subjective' && (
        <div className="gb-form-grid gb-form-grid-2">
          <label className={LABEL}>
            Marks for this answer
            <input
              className={FIELD}
              inputMode="decimal"
              value={draft.subjectiveMarks ?? ''}
              onChange={(e) => patch({ subjectiveMarks: e.target.value })}
              placeholder="e.g. 5"
            />
          </label>
          <p className="gb-field-help">
            A written answer is never auto-scored. It goes to your grading queue, where a suggested
            mark is waiting for you to confirm.
          </p>
          <label className={`${LABEL} gb-col-span-2`}>
            Model answer (what a full-mark answer contains)
            <textarea
              className={FIELD}
              rows={3}
              value={draft.modelAnswer ?? ''}
              onChange={(e) => patch({ modelAnswer: e.target.value })}
              placeholder="The key points a correct answer must mention."
            />
          </label>
        </div>
      )}

      {draft.questionType === 'numerical' && (
        <div className="gb-form-grid gb-form-grid-2">
          <label className={LABEL}>
            Correct answer
            <input
              className={FIELD}
              inputMode="decimal"
              value={draft.numericalAnswer}
              onChange={(e) => patch({ numericalAnswer: e.target.value })}
              placeholder="e.g. 12.5"
            />
          </label>
          <label className={LABEL}>
            Tolerance (±, optional)
            <input
              className={FIELD}
              inputMode="decimal"
              value={draft.numericalTolerance}
              onChange={(e) => patch({ numericalTolerance: e.target.value })}
              placeholder="e.g. 0.1 — blank means exact"
            />
          </label>
          <p className="gb-field-help gb-col-span-2">
            The student types one number. It is scored on the server: correct when
            <code className="gb-mono"> |answer − key| ≤ tolerance</code>. This is the JEE-Advanced
            style one-line answer.
          </p>
        </div>
      )}

      <label className={LABEL}>
        Explanation (optional)
        <textarea
          className={FIELD}
          rows={2}
          value={draft.explanation}
          onChange={(e) => patch({ explanation: e.target.value })}
          placeholder="Shown to the student after the paper is submitted."
        />
      </label>

      {duplicate && (
        <div className="gb-callout" role="status">
          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          <span>
            {duplicate.exact ? 'This exact question is already in your bank' : 'Very similar question already in your bank'}
            {duplicate.question.chapter ? ` (${duplicate.question.chapter})` : ''}:{' '}
            <em>{(duplicate.question.questionText || '').replace(/<[^>]*>/g, ' ').slice(0, 90)}</em>
            {!duplicate.exact && ` — ${Math.round(duplicate.similarity * 100)}% match`}
          </span>
        </div>
      )}

      {touched && !validation.ok && (
        <ul className="gb-warn-text" role="alert">
          {validation.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <div className="gb-form-actions">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" onClick={save} disabled={!validation.ok}>
          Save &amp; add to paper
        </Button>
      </div>

      {!validation.ok && !touched && (
        <p className="gb-field-help">
          {validation.errors[0]} {validation.errors.length > 1 ? `(+${validation.errors.length - 1} more)` : ''}
        </p>
      )}
    </div>
  );
    </DesktopShell>
  </>);
};

/** Kept for callers that only need the type list (the picker's filter row). */
export { AUTHORABLE_TYPES, TYPE_LABELS };
