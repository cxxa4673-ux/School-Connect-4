import { useCallback, useEffect, useState } from 'react';
import { fetchCollection } from '../../services/dataService';
import { getStorageMode } from '../../lib/config';
import { subscribeToSyncRecovery } from '../../lib/syncRecovery';

/**
 * The campus activity log.
 *
 * One shape for the two screens that read it: the overview shows the last few
 * rows as "what happened while you were away", the Activity tab shows the lot
 * with filters. Both retry through the same loader so a refresh in one place
 * cannot leave the other believing a stale page.
 *
 * A demo/offline session has no `audit_logs` table; it gets an empty list, not
 * an error banner — there is nothing the office could do about it.
 */
export interface InstitutionAuditEntry {
  id: string;
  actorId?: string;
  actorRole?: string;
  action?: string;
  targetTable?: string;
  targetId?: string;
  beforeData?: unknown;
  afterData?: unknown;
  createdAt?: string;
}

const MAX_ROWS = 200;

export function useInstitutionAudit(): {
  entries: InstitutionAuditEntry[];
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const [entries, setEntries] = useState<InstitutionAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    if (getStorageMode() !== 'supabase') {
      setEntries([]);
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }

    fetchCollection<InstitutionAuditEntry>('auditLogs')
      .then((rows) => {
        if (cancelled) return;
        setEntries((rows || []).slice(0, MAX_ROWS));
      })
      .catch(() => {
        if (!cancelled) {
          setEntries([]);
          setError('The activity log could not be loaded.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  // Retry from the sync banner / reconnect must also re-read this log. The hook
  // used to load once per mount, so an `audit_logs` failure stayed in the shared
  // error store (and on the banner) even after every other collection healed.
  useEffect(() => subscribeToSyncRecovery(reload), [reload]);

  return { entries, loading, error, reload };
}
