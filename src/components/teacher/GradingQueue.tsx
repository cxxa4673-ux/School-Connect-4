import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import React from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
import { CheckCircle2, ClipboardCheck, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  gradingSummary,
  pendingGrades,
  type PendingGrade,
  DEFAULT_SUBJECTIVE_MARKS,
} from '../../lib/grading';
import { Button } from '../ui/Button';

/**
 * The teacher's grading queue for written answers.
 *
 * A student who writes a paragraph is not wrong and not right — nobody has read
 * it yet. Auto-scoring it would be a lie in one direction or the other, so the
 * attempt leaves the CBT engine with `gradingStatus: 'pending'`, and it lands
 * here. Decision #2 of the plan is visible in the UI:
 *
 *   • every row arrives with a SUGGESTED mark already in the field, plus one
 *     sentence saying why, and a warning when the signal is weak;
 *   • nothing is saved until the teacher presses "Confirm";
 *   • the row disappears from the queue only after that click.
 *
 * Rows are sorted by confidence, so the easy half of a class can be cleared
 * quickly and the ambiguous ones get read properly.
 */
export interface GradingQueueProps {
  onFlash?: (text: string, kind?: 'success' | 'error') => void;
}

export const GradingQueue: React.FC<GradingQueueProps> = ({ onFlash }) => {
  const { testAttempts, tests, currentUser, gradeAttempt } = useApp();
  const [marks, setMarks] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState<string | null>(null);
  const isMobileViewport = useIsMobileViewport();

  /** Only papers this teacher wrote (or a school admin supervises). */
  const myAttempts = React.useMemo(() => {
    const mine = new Set(
      tests
        .filter((test) => test.authorId === currentUser.id || currentUser.role === 'institution_admin')
        .map((test) => test.id),
    );
    return testAttempts.filter((attempt) => mine.has(attempt.testId) && !attempt.isSample);
  }, [tests, testAttempts, currentUser.id, currentUser.role]);

  const rows = React.useMemo(() => pendingGrades(myAttempts), [myAttempts]);
  const summary = React.useMemo(() => gradingSummary(myAttempts), [myAttempts]);

  /** Group by attempt: a teacher marks one student's paper in one go. */
  const grouped = React.useMemo(() => {
    const map = new Map<string, PendingGrade[]>();
    for (const row of rows) {
      const list = map.get(row.attemptId) || [];
      list.push(row);
      map.set(row.attemptId, list);
    }
    return Array.from(map.entries());
  }, [rows]);

  const markValue = (row: PendingGrade): string =>
    marks[row.questionId] !== undefined ? marks[row.questionId] : String(row.suggestion.marks);

  const confirmQuestion = async (row: PendingGrade) => {
    const value = Number(markValue(row));
    if (!Number.isFinite(value)) {
      onFlash?.('Enter a mark first.', 'error');
      return;
    }
    setSaving(row.questionId);
    let updated: Awaited<ReturnType<typeof gradeAttempt>>;
    try {
      updated = await gradeAttempt(row.attemptId, { [row.questionId]: value });
    } catch (err) {
      // A throw left `saving` set: every other Save in the queue stayed
      // disabled, and the teacher could not tell whether the mark was recorded.
      onFlash?.(
        `Mark save nahi hua: ${userFacingMessage(String((err as Error)?.message || err), 'connection check karke dobara try karein.')}`,
        'error',
      );
      return;
    } finally {
      setSaving(null);
    }
    if (!updated) {
      onFlash?.('That mark could not be saved. It is not recorded.', 'error');
      return;
    }
    setMarks((prev) => {
      const next = { ...prev };
      delete next[row.questionId];
      return next;
    });
    onFlash?.(`${row.studentName}: ${value} / ${row.maxMarks} saved.`);
  };

  const confirmAllForAttempt = async (attemptId: string, list: PendingGrade[]) => {
    const grades: Record<string, number> = {};
    for (const row of list) {
      const value = Number(markValue(row));
      if (Number.isFinite(value)) grades[row.questionId] = value;
    }
    setSaving(attemptId);
    let updated: Awaited<ReturnType<typeof gradeAttempt>>;
    try {
      updated = await gradeAttempt(attemptId, grades);
    } catch (err) {
      onFlash?.(
        `Marks save nahi hue: ${userFacingMessage(String((err as Error)?.message || err), 'connection check karke dobara try karein.')}`,
        'error',
      );
      return;
    } finally {
      setSaving(null);
    }
    if (!updated) {
      onFlash?.('Those marks could not be saved. Nothing was recorded.', 'error');
      return;
    }
    setMarks((prev) => {
      const next = { ...prev };
      list.forEach((row) => delete next[row.questionId]);
      return next;
    });
    onFlash?.(`${list.length} answer${list.length === 1 ? '' : 's'} graded.`);
  };

  return (<>
    {isMobileViewport && (
      <MobileShell tone="teacher">
        <MobileSectionTitle tone="teacher">Grading queue</MobileSectionTitle>
        {grouped.length === 0 && <p className="sc-text-11">No answers waiting for grading.</p>}
        {grouped.map(([attemptId, list]) => (
          <MobileCard key={attemptId} tone="teacher" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold">{list.length} answer{list.length === 1 ? '' : 's'}</p>
              <MobileButton tone="teacher" variant="solid" onClick={() => void confirmAllForAttempt(attemptId, list)}>{saving === attemptId ? 'Saving…' : 'Grade all'}</MobileButton>
            </div>
            {list.map((row) => {
              const value = markValue(row);
              const suggestion = row.suggestion;
              return (
                <div key={row.questionId} className="rounded-xl bg-slate-100 p-2 dark:bg-slate-800">
                  <p className="sc-text-11">{row.questionText.replace(/<[^>]*>/g, ' ')}</p>
                  <p className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{row.answer || '(blank)'}</p>
                  <p className={`sc-text-10 ${suggestion.lowConfidence ? 'text-amber-500' : MOBILE_TONES.teacher.muted}`}>{suggestion.lowConfidence ? 'Low confidence — read it fully. ' : ''}{suggestion.reason}{suggestion.missing.length > 0 ? ` Not mentioned: ${suggestion.missing.join(', ')}.` : ''}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <MobileInput tone="teacher" type="number" min={0} max={row.maxMarks} value={value} onChange={(e) => setMarks((prev) => ({ ...prev, [row.questionId]: e.target.value }))} aria-label={`Marks for question ${row.questionId}`} />
                    <MobileButton tone="teacher" variant="solid" onClick={() => void confirmQuestion(row)} disabled={saving === row.questionId}>Save</MobileButton>
                  </div>
                </div>
              );
            })}
          </MobileCard>
        ))}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
  return (
    <section aria-labelledby="grading-heading" className="space-y-3">
      <div className="gb-row-between">
        <div>
          <h2 id="grading-heading" className="gb-label-strong flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4" aria-hidden="true" /> Written answers to check
          </h2>
          <p className="gb-field-help">
            {summary.pending} waiting · {summary.graded} already marked. A suggested mark is filled
            in, but nothing counts until you press Confirm.
          </p>
        </div>
      </div>

      {grouped.length === 0 ? (
        <p className="gb-list-empty">
          Nothing is waiting. Written answers appear here as soon as a student submits a paper that
          contains one.
        </p>
      ) : (
        grouped.map(([attemptId, list]) => (
          <article key={attemptId} className="gb-card">
            <div className="gb-row-between">
              <div>
                <strong className="gb-item-title">{list[0].studentName || 'Student'}</strong>
                <p className="gb-field-help">
                  {list[0].testTitle} · {list.length} answer{list.length === 1 ? '' : 's'} to check
                </p>
              </div>
              <Button
                variant="primary"
                onClick={() => void confirmAllForAttempt(attemptId, list)}
                disabled={saving === attemptId}
              >
                {saving === attemptId ? 'Saving…' : 'Confirm all'}
              </Button>
            </div>

            <div className="gb-stack-sm">
              {list.map((row) => {
                const value = markValue(row);
                const suggestion = row.suggestion;
                return (
                  <div key={row.questionId} className="gb-question-row">
                    <span className="gb-flex1">
                      <span className="gb-item-title">{row.questionText.replace(/<[^>]*>/g, ' ')}</span>
                      <span className="gb-answer-block">{row.answer || '(blank)'}</span>
                      <span className={`gb-note-tight${suggestion.lowConfidence ? ' gb-warn-text' : ''}`}>
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />{' '}
                        {suggestion.lowConfidence ? 'Low confidence — read it fully. ' : ''}
                        {suggestion.reason}
                        {suggestion.missing.length > 0
                          ? ` Not mentioned: ${suggestion.missing.join(', ')}.`
                          : ''}
                      </span>
                    </span>
                    <span className="gb-row gb-shrink0">
                      <input
                        className="form-control"
                        type="number"
                        min={0}
                        max={row.maxMarks}
                        step={0.5}
                        value={value}
                        onChange={(event) =>
                          setMarks((prev) => ({ ...prev, [row.questionId]: event.target.value }))
                        }
                        aria-label={`Marks for question ${row.questionId}`}
                        style={{ maxWidth: '5.5rem' }}
                      />
                      <span className="gb-muted">/ {row.maxMarks}</span>
                      <Button
                        variant="secondary"
                        onClick={() => void confirmQuestion(row)}
                        disabled={saving === row.questionId}
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        {saving === row.questionId ? 'Saving…' : 'Confirm'}
                      </Button>
                    </span>
                  </div>
                );
              })}
            </div>
          </article>
        ))
      )}

      <p className="gb-field-help">
        Suggested marks compare the answer with the model answer set on the question (or the paper's
        default of {DEFAULT_SUBJECTIVE_MARKS} marks). They are a starting point, never a verdict.
      </p>
    </section>
    </DesktopShell>
  </>);
};
