/**
 * ExamScopeNotice — the Revision Studio's honesty panel for the current exam.
 *
 * The bundled editorial revision content is authored for JEE Main and NEET UG.
 * When a student moves to another exam (a WBJEE bank, or an exam the admin added
 * like IIT JAM), the old behaviour quietly re-served the JEE/NEET chapter list
 * under the new heading — an exam switch that changed nothing. This panel says
 * what is on screen instead, offers the exam's own chapters when its bank /
 * syllabus has them, and offers a way forward (AI-built sheet, or the general
 * material) when it does not.
 */
import React from 'react';
import { Info, Sparkles, TriangleAlert } from 'lucide-react';
import type { ExamChapterScope } from '../../lib/examChapterScope';

/** Template button vocabulary for this screen (see ChapterPage's adapter). */
type StudioButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  stateful?: boolean;
  align?: 'left' | 'center';
  wrap?: boolean;
};

const Btn: React.FC<StudioButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  fullWidth,
  stateful: _stateful,
  align: _align,
  wrap: _wrap,
  className,
  children,
  ...rest
}) => (
  <button
    type="button"
    className={[
      'btn',
      variant === 'primary'
        ? 'btn-primary'
        : variant === 'ghost'
          ? 'btn-quiet'
          : variant === 'danger'
            ? 'btn-danger-text'
            : 'btn-outline',
      size === 'sm' ? 'btn-sm' : '',
      fullWidth ? 'w-full' : '',
      className ?? '',
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </button>
);

interface ExamScopeNoticeProps {
  scope: ExamChapterScope;
  /** True while the general (exam-agnostic) chapter list is revealed. */
  showGeneral: boolean;
  onToggleGeneral: (on: boolean) => void;
  /** Opens the AI assistant with an exam-specific revision request. */
  onGenerate: () => void;
}

export const ExamScopeNotice: React.FC<ExamScopeNoticeProps> = ({
  scope,
  showGeneral,
  onToggleGeneral,
  onGenerate,
}) => {
  if (scope.source === 'all' || scope.source === 'bundle') return null;

  if (!scope.covered) {
    return (
      <div
        className="p-4 rounded-2xl bg-[var(--warn-soft)] border border-[var(--warn-ink)] space-y-3"
        data-testid="exam-scope-notice"
        data-exam-source={scope.source}
      >
        <div className="flex items-start gap-2">
          <TriangleAlert className="w-4 h-4 text-[var(--warn-ink)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[var(--warn-ink)]">No {scope.exam} revision content yet</h3>
            <p className="text-xs text-[var(--warn-ink)] leading-relaxed">
              {scope.note} The bundled chapter decks, formula sheets, short notes and trap lists are
              authored for JEE Main and NEET UG — nothing on this page is pretending to be{' '}
              {scope.exam} material.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pl-6">
          <Btn variant="primary" onClick={onGenerate} data-testid="exam-scope-ai">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Build a {scope.exam} revision sheet with AI</span>
          </Btn>
          <Btn
            variant="secondary"
            onClick={() => onToggleGeneral(!showGeneral)}
            data-testid="exam-scope-general"
          >
            {showGeneral ? `Hide general (JEE/NEET) material` : 'Show general (JEE/NEET) material'}
          </Btn>
        </div>
        {showGeneral && (
          <p className="text-xs text-[var(--warn-ink)] pl-6">
            General material below is written for the JEE Main / NEET UG syllabus — it is not
            tailored to {scope.exam}.
          </p>
        )}
      </div>
    );
  }

  // The exam has its own chapters (its question bank / published syllabus), but
  // the formula-sheet and notes text comes from the bundled record for each one.
  return (
    <div
      className="px-4 py-3 rounded-2xl bg-[var(--brand-soft)] border border-[var(--line)] text-[var(--brand-ink)] text-xs flex flex-wrap items-center gap-x-3 gap-y-1"
      data-testid="exam-scope-notice"
      data-exam-source={scope.source}
    >
      <span className="inline-flex items-center gap-1.5 font-semibold">
        <Info className="w-3.5 h-3.5 text-[var(--brand-ink)]" />
        {scope.exam}
      </span>
      <span className="text-[var(--brand-ink)]">
        {scope.note} Formula-sheet and notes text is the bundled editorial version for each chapter.
      </span>
      <Btn variant="ghost" onClick={onGenerate}>
        <Sparkles className="w-3 h-3" />
        <span>Extend with AI</span>
      </Btn>
    </div>
  );
};

export default ExamScopeNotice;
