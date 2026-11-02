import React, { useEffect, useState } from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
import { UserPlus, Search, Sparkles, X, ShieldCheck, ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { useApp } from '../../context/AppContext';
import { CLASSMATE_DIRECTORY } from '../../data/mockData';
import { isDemoUser } from '../../lib/userScope';
import { getStorageMode } from '../../lib/config';
import { listLocalProfilesByRole } from '../../services/authService';
import { findProfileDirectory, type DirectoryProfile } from '../../services/dataService';

interface AddClassmateModalProps {
  onClose: () => void;
  /**
   * FIX(M15): who is opening this. A teacher uses the exact same ID lookup to
   * reach a STUDENT, but the copy said "classmate" and the demo directory was
   * labelled "Apex Academy Classmates Directory" — nonsense for faculty. The
   * underlying addPeerChatByUniqueId() now mints the right channel type per
   * role, so only the wording has to change.
   */
  variant?: 'classmate' | 'student';
}

export const AddClassmateModal: React.FC<AddClassmateModalProps> = ({ onClose, variant = 'classmate' }) => {
  const isTeacherVariant = variant === 'student';
  const { addPeerChatByUniqueId, currentUser } = useApp();
  const [uniqueIdInput, setUniqueIdInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [directorySearch, setDirectorySearch] = useState('');

  const handleAddById = async (idToAdd: string) => {
    setFeedback(null);
    try {
      const res = await addPeerChatByUniqueId(idToAdd);
      if (res.success) {
        setFeedback({ type: 'success', text: res.message });
        setTimeout(() => {
          onClose();
        }, 700);
      } else {
        setFeedback({ type: 'error', text: res.message });
      }
    } catch (err) {
      // A throw left the dialog with no feedback at all — the Add button simply
      // did nothing, which reads as "this ID is broken".
      setFeedback({
        type: 'error',
        text: userFacingMessage(String((err as Error)?.message || err), 'Classmate add nahi hua. Dobara try karein.'),
      });
    }
  };

  const [profiles, setProfiles] = useState<DirectoryProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (isDemoUser(currentUser)) return;
    let cancelled = false;
    setLoading(true);
    setDirectoryError(null);
    const timer = window.setTimeout(async () => {
      try {
        const rows = getStorageMode() === 'supabase'
          ? await findProfileDirectory('student', directorySearch)
          : listLocalProfilesByRole('student');
        if (!cancelled) setProfiles(rows);
      } catch {
        if (!cancelled) { setProfiles([]); setDirectoryError('Could not load classmates. Please retry.'); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [currentUser.id, directorySearch, retry]);

  const directory = isDemoUser(currentUser) ? CLASSMATE_DIRECTORY : profiles.map((p) => ({
    ...p, standardClass: p.standardClass || '', batchName: p.institutionName || '',
    bio: p.institutionName || '', status: 'Offline',
  }));

  const filteredDirectory = directory.filter((cm) => {
    if (cm.schoolConnectId === currentUser.schoolConnectId) return false;
    if (!directorySearch) return true;
    const q = directorySearch.toLowerCase();
    return (
      cm.name.toLowerCase().includes(q) ||
      cm.schoolConnectId.toLowerCase().includes(q) ||
      cm.standardClass.toLowerCase().includes(q) ||
      cm.batchName.toLowerCase().includes(q)
    );
  });

  // Escape / backdrop click close the modal (standard dismiss affordances).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isTeacherVariant ? 'Add a student by ID' : 'Start chat with classmate'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-[var(--bg)] backdrop-blur-sm z-50 flex items-center justify-center p-4"
    >
      <div className="animate-scaleUp max-h-[90vh] overflow-y-auto custom-scrollbar bg-[var(--surface)] border border-[var(--line)] rounded-3xl max-w-lg w-full p-5 sm:p-6 space-y-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--line)] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--brand-fill)] border border-[var(--brand)] flex items-center justify-center text-[var(--on-brand)]">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--ink)]">
                {isTeacherVariant ? 'Add a Student by ID' : 'Start Chat with Classmate'}
              </h3>
              <p className="text-xs text-[var(--muted)]">Connect using unique School-Connect ID</p>
            </div>
          </div>
          <Button variant="ghost" onClick={onClose} aria-label="Close" title="Close">
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Input by Custom Unique ID */}
        <div className="space-y-2">
          <label htmlFor="student-school-connect-id" className="block text-xs font-bold text-[var(--ink-2)]">
            Enter the student&apos;s School-Connect Unique ID (e.g., SC-STU-4822):
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                id="student-school-connect-id"
                type="text"
                placeholder="SC-STU-XXXX"
                value={uniqueIdInput}
                onChange={(e) => setUniqueIdInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddById(uniqueIdInput);
                }}
                className="w-full px-4 py-2.5 bg-[var(--bg)] border border-[var(--line)] rounded-xl text-sm font-mono text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--brand)] uppercase font-bold"
              />
            </div>
            <Button
              variant="primary"
              onClick={() => handleAddById(uniqueIdInput)}
              disabled={!uniqueIdInput.trim()}
              aria-describedby={!uniqueIdInput.trim() ? 'add-chat-requirement' : undefined}
              className="shrink-0"
            >
              <span>Add &amp; Chat</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </div>
          <p id="add-chat-requirement" className="text-xs text-[var(--muted)]">
            {uniqueIdInput.trim()
              ? 'ID verify karke chat shuru karein.'
              : 'Pehle School-Connect ID daalein — tab Add & Chat active hoga.'}
          </p>

          {feedback && (
            <div
              className={`p-2.5 rounded-xl text-xs font-semibold ${
                feedback.type === 'success'
                  ? 'bg-[var(--brand-soft)] border border-[var(--brand)] text-[var(--brand-ink)]'
                  : 'bg-[var(--accent-soft)] border border-[var(--danger)] text-[var(--danger)]'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        {/* Directory Suggestions */}
        <div className="space-y-3 pt-2 border-t border-[var(--line)]">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[var(--ink-2)] uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--warn-ink)]" />
              <span>{isTeacherVariant ? 'Student Directory' : 'Classmates Directory'}</span>
            </h4>
            <span className="text-xs text-[var(--muted)]">{currentUser.standardClass}</span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search classmates by name or ID..."
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-[var(--bg)] border border-[var(--line)] rounded-lg text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-2 pr-1 divide-y divide-[var(--line)]">
            {loading && <p role="status">Loading classmates…</p>}
            {directoryError && (
              <p role="alert">
                {directoryError}{' '}
                <Button variant="ghost" onClick={() => setRetry((n) => n + 1)}>
                  Retry
                </Button>
              </p>
            )}
            {!loading && !directoryError && filteredDirectory.length === 0 && (
              <p className="text-xs text-[var(--muted)] py-4 text-center">
                {directorySearch
                  ? isTeacherVariant
                    ? 'No student matches that search.'
                    : 'No classmate matches that search.'
                  : isTeacherVariant
                    ? 'No student directory yet. Add a student by their School-Connect ID above — the chat then appears in your Students tab and their doubts land in your Doubt Resolution Queue.'
                    : 'No classmate directory yet. Add someone by their School-Connect ID above.'}
              </p>
            )}
            {filteredDirectory.map((cm) => (
              <div
                key={cm.id}
                className="pt-2 flex items-center justify-between gap-3 group hover:bg-[var(--surface-2)] p-2 rounded-xl transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={cm.avatar}
                      alt={cm.name}
                      className="w-10 h-10 rounded-xl object-contain border border-[var(--line)]"
                      referrerPolicy="no-referrer"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[var(--line)] ${
                        cm.status === 'Online' ? 'bg-[var(--brand-fill)]' : 'bg-[var(--surface-2)]'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h5 className="text-xs font-bold text-[var(--ink)] truncate">{cm.name}</h5>
                      <span className="text-xs font-mono font-bold px-1.5 py-0.2 rounded bg-[var(--surface-2)] text-[var(--brand-ink)] border border-[var(--line)]">
                        {cm.schoolConnectId}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--muted)] truncate">{cm.standardClass}</p>
                    <p className="text-xs text-[var(--muted)] truncate">{cm.bio}</p>
                  </div>
                </div>

                {/* a row action is a Button. The name stays "Chat" —
                    it is the contract the discovery tests and the muscle memory
                    of the list rely on. */}
                <Button
                  variant="secondary"
                  onClick={() => handleAddById(cm.schoolConnectId)}
                  className="shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Chat</span>
                </Button>
              </div>
            ))}
          </div>
        </div>

        {/* Info notice */}
        <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--line)] flex items-start gap-2.5 text-xs text-[var(--muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--brand-ink)] shrink-0 mt-0.5" />
          <span>
            School-Connect peer chats are end-to-end moderated for academic safety. You can share formulas, notes, test doubts, and voice explanations.
          </span>
        </div>
      </div>
    </div>
  );
};
