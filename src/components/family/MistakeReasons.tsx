import React from 'react';
import { useApp } from '../../context/AppContext';
import { usePreparation } from '../../context/PreparationContext';
import { latestWrongAnswers } from '../../lib/revisionContent';
import { requestRevisionOpen } from '../../lib/studyHandoff';
import { MISTAKE_REASONS, mistakeReasonShares, type MistakeReason } from '../../lib/campusFamily';
import { fetchMistakeReasons, saveMistakeReason } from '../../services/campusFamilyService';
import { MobileBar, MobileButton, MobileCard, MobileSectionTitle, MobileSelect, MOBILE_TONES } from '../mobile/MobileLayout';
import { DeskEmpty, DeskNote, FamilyDesk, useDesk } from './FamilyUi';

const t = MOBILE_TONES.student;

/** The student's own tags. A tag shows at once and goes back if it was not saved. */
export function useMistakeReasons(enabled: boolean) {
  const { user, data, error } = useDesk((who) => fetchMistakeReasons(who), 'mistake-reasons', enabled);
  const [edits, setEdits] = React.useState<Record<string, MistakeReason | null>>({});
  const [failed, setFailed] = React.useState('');
  React.useEffect(() => setEdits({}), [user.id]);
  const reasons = React.useMemo(() => {
    const merged: Record<string, MistakeReason> = { ...(data?.reasons || {}) };
    for (const [id, reason] of Object.entries(edits)) {
      if (reason) merged[id] = reason;
      else delete merged[id];
    }
    return merged;
  }, [data, edits]);
  const tag = async (questionId: string, reason: MistakeReason | null) => {
    const before = reasons[questionId] || null;
    setFailed('');
    setEdits((prev) => ({ ...prev, [questionId]: reason }));
    const result = await saveMistakeReason(user, questionId, reason);
    if (result.ok === false) {
      setEdits((prev) => (prev[questionId] === reason ? { ...prev, [questionId]: before } : prev));
      setFailed(result.message);
    }
  };
  return { reasons, tag, ready: Boolean(data), error: failed || error };
}

export function MistakeReasonChart({ reasons, questionIds, error, onFix }: {
  reasons: Record<string, MistakeReason>;
  questionIds: string[];
  error?: string;
  onFix?: () => void;
}) {
  const shares = mistakeReasonShares(reasons, questionIds);
  const top = shares.tagged ? shares.rows[0] : null;
  return (
    <FamilyDesk tone="student">
      <MobileCard className="space-y-2.5">
        <MobileSectionTitle action={onFix ? <MobileButton variant="soft" onClick={onFix}>Fix mistakes</MobileButton> : null}>Why you lost marks</MobileSectionTitle>
        <DeskNote note={error ? { ok: false, text: error, quiet: true } : null} />
        {!shares.total ? (
          <DeskEmpty>No open mistakes to sort.</DeskEmpty>
        ) : !shares.tagged ? (
          <DeskEmpty>{onFix ? 'Open your mistake notebook and choose a reason for each mistake.' : 'Choose a reason on each mistake below.'} The chart fills as you go.</DeskEmpty>
        ) : (
          <>
            <ul className="space-y-2">
              {shares.rows.map((row) => (
                <li key={row.id}>
                  <div className="mb-1 flex justify-between gap-2 text-xs"><span className="font-semibold">{row.label}</span><span className={t.muted}>{row.count} · {row.percent}%</span></div>
                  <MobileBar percent={row.percent} color={row.color} />
                </li>
              ))}
            </ul>
            <p className={`sc-text-11 ${t.muted}`}>{shares.tagged} of {shares.total} mistakes sorted.{top ? ` ${top.hint}` : ''}</p>
          </>
        )}
      </MobileCard>
    </FamilyDesk>
  );
}

/** The same chart on the analytics page, with the way back to the notebook. */
export function MistakeReasonSummary() {
  const { questions, setCurrentView } = useApp();
  const { events } = usePreparation();
  const ids = React.useMemo(() => latestWrongAnswers(events, questions).map((row) => row.question.id), [events, questions]);
  const { reasons, error } = useMistakeReasons(ids.length > 0);
  if (!ids.length) return null;
  return <MistakeReasonChart reasons={reasons} questionIds={ids} error={error} onFix={() => { requestRevisionOpen({ tab: 'mistakes' }); setCurrentView('revise'); }} />;
}

export function MistakeReasonPicker({ questionId, about, value, onChange }: {
  questionId: string;
  about: string;
  value?: MistakeReason;
  onChange: (questionId: string, reason: MistakeReason | null) => void;
}) {
  return (
    <div data-family-desk="" className="max-w-xs">
      <MobileSelect tone="student" aria-label={`Why was this wrong: ${about}`} value={value || ''} onChange={(e) => onChange(questionId, (e.target.value || null) as MistakeReason | null)}>
        <option value="">Why was this wrong?</option>
        {MISTAKE_REASONS.map((reason) => <option key={reason.id} value={reason.id}>{reason.label}</option>)}
      </MobileSelect>
    </div>
  );
}
