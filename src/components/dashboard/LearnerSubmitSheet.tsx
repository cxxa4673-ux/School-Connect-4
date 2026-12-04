import React, { useEffect, useState } from 'react';
import { Paperclip, Trash2, Upload, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { useApp } from '../../context/AppContext';
import { uploadDirectFile } from '../../services/uploadService';
import { formatBytes } from '../../lib/storageQuota';
import { submitAssignmentWork, withdrawSubmission } from '../../services/learnerClassroomService';
import { shortDate, type LearnerWorkItem } from '../../lib/learnerCampus';

/**
 * "Kaam jama karo" — the one place a student hands work in.
 *
 * Two things a submission must carry: what they did (a note) and, when the work
 * is a page of sums, the page itself. The file goes straight to object storage
 * (the same presigned flow as books) and the row keeps the object PATH, never
 * the signed URL — a B2 presign dies in seven days, the homework does not.
 *
 * A note with no file is a valid submission ("I solved it in the notebook"), and
 * the API refuses a completely empty one.
 *
 * A handed-in answer can be taken back — until it has been marked. The two-step
 * confirm is deliberate: withdrawing deletes the row the teacher would grade.
 */
export const LearnerSubmitSheet: React.FC<{
  item: LearnerWorkItem;
  onClose: () => void;
  onDone: (outcome: 'saved' | 'withdrawn') => void;
}> = ({ item, onClose, onDone }) => {
  const { currentUser } = useApp();
  const [note, setNote] = useState(item.submission?.note || '');
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  const assignment = item.assignment;
  const editing = Boolean(item.submission);

  // Escape closes the sheet, like every other modal in the app. While a file is
  // uploading or saving, it stays put so the student cannot lose the progress.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const send = async () => {
    if (!note.trim() && !file) {
      setError('Ya to note likho, ya file attach karo.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      let filePath = item.submission?.filePath || '';
      let fileName = item.submission?.fileName || '';
      let fileSize = item.submission?.fileSize || 0;

      if (file) {
        setProgress(0);
        const uploaded = await uploadDirectFile(file, {
          scope: 'material',
          onProgress: (loaded, total) => {
            setProgress(total ? Math.round((loaded / total) * 100) : 0);
          },
        });
        if (!uploaded.ok || !uploaded.path) {
          setProgress(null);
          setError(uploaded.error || 'File upload nahi hui. Dobara try karo.');
          return;
        }
        filePath = uploaded.path;
        fileName = file.name;
        fileSize = file.size;
      }

      const result = await submitAssignmentWork(
        assignment.id,
        { note: note.trim(), filePath, fileName, fileSize },
        currentUser as unknown as Record<string, unknown>,
      );
      if (!result.ok) {
        setError(result.message || 'Submission save nahi hui. Dobara try karo.');
        return;
      }
      onDone('saved');
    } catch {
      // A throw in the upload/save chain used to leave the sheet busy forever
      // with the progress bar frozen — and no message at all.
      setError('Submission save nahi hui. Dobara try karo.');
    } finally {
      setProgress(null);
      setBusy(false);
    }
  };

  const withdraw = async () => {
    setBusy(true);
    setError('');
    let result: Awaited<ReturnType<typeof withdrawSubmission>>;
    try {
      result = await withdrawSubmission(
        assignment.id,
        currentUser as unknown as Record<string, unknown>,
      );
    } catch {
      setConfirmWithdraw(false);
      setError('Submission nahi hati. Dobara try karo.');
      return;
    } finally {
      setBusy(false);
    }
    if (!result.ok) {
      setConfirmWithdraw(false);
      setError(result.message || 'Submission nahi hati. Dobara try karo.');
      return;
    }
    onDone('withdrawn');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="learner-submit-title"
        className="w-full max-w-lg rounded-t-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
              {editing ? 'Apni submission badlo' : 'Kaam jama karo'}
            </p>
            <h3 id="learner-submit-title" className="mt-0.5 break-words text-base font-bold text-white">
              {assignment.title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              {assignment.subject}
              {assignment.dueDate ? ` · due ${shortDate(assignment.dueDate)}` : ''}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close submission form">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <label htmlFor="learner-submit-note" className="mb-1 block text-xs font-semibold text-slate-300">
          Note (kya kiya, kahan atka)
        </label>
        <textarea
          id="learner-submit-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={3}
          maxLength={1000}
          placeholder="Q1–Q8 kiye, Q9 me doubt hai."
          className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />

        <div className="mt-3">
          <label
            htmlFor="learner-submit-file"
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-3 text-xs text-slate-300 hover:border-emerald-600"
          >
            <Paperclip className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="min-w-0 flex-1 break-words">
              {file
                ? `${file.name} · ${formatBytes(file.size)}`
                : item.submission?.fileName
                  ? `Attached: ${item.submission.fileName}`
                  : 'File attach karo (PDF ya photo)'}
            </span>
            <Upload className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          </label>
          <input
            id="learner-submit-file"
            type="file"
            accept="application/pdf,image/*"
            className="hidden"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
          />
        </div>

        {progress !== null && (
          <div className="mt-3" aria-live="polite">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-emerald-500 transition-[width]" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-400">{progress}% uploaded</p>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        {editing && (
          <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/40 p-2">
            {confirmWithdraw ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-300">Submission hat jayegi. Pakka?</p>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setConfirmWithdraw(false)} disabled={busy}>
                    Rehne do
                  </Button>
                  <Button variant="danger" size="sm" onClick={withdraw} disabled={busy}>
                    Haan, hata do
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setConfirmWithdraw(true)} disabled={busy}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Submission hata do
              </Button>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={send} disabled={busy || progress !== null}>
            {busy ? 'Jama ho raha hai…' : editing ? 'Update submission' : 'Submit karo'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default LearnerSubmitSheet;
