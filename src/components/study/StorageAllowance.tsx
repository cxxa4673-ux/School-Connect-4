import React from 'react';
import { describeStorage, fetchStorageQuota, type StorageQuotaSnapshot } from '../../services/uploadService';
import { MOBILE_TONES, type MobileTone } from '../mobile/MobileLayout';

/**
 * "12 MB of 100 MB used — one file up to 25 MB."
 *
 * One line, read from the server, shown next to the upload button. The point is
 * to make the allowance VISIBLE: the old UI printed a hard-coded "max 10MB"
 * which was neither the account's limit nor the platform's (Vercel stops a
 * function at 4.5 MB). A teacher should learn where they stand before choosing
 * a file, not from a failed upload.
 *
 * Renders nothing in local/demo mode or before the fetch resolves, so it can be
 * dropped into any upload row without changing its layout.
 */
export const StorageAllowance: React.FC<{ className?: string }> = ({ className }) => {
  const [quota, setQuota] = React.useState<StorageQuotaSnapshot | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void fetchStorageQuota()
      .then((snapshot) => {
        if (!cancelled) setQuota(snapshot);
      })
      .catch(() => { /* the meter simply stays hidden rather than throwing */ });
    return () => {
      cancelled = true;
    };
  }, []);

  const text = describeStorage(quota);
  if (!text) return null;
  return <span className={className}>{text}</span>;
};

/**
 * The allowance as a meter (label + used/total + bar), for the uploads tab's
 * storage card. Same server snapshot as `StorageAllowance`; renders an honest
 * empty track (never a fake percentage) until the quota resolves.
 */
export const StorageAllowanceMeter: React.FC<{ tone?: MobileTone }> = ({ tone = 'student' }) => {
  const [quota, setQuota] = React.useState<StorageQuotaSnapshot | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void fetchStorageQuota()
      .then((snapshot) => {
        if (!cancelled) setQuota(snapshot);
      })
      .catch(() => { /* the meter simply stays empty rather than throwing */ });
    return () => {
      cancelled = true;
    };
  }, []);

  const t = MOBILE_TONES[tone];
  const used = quota?.ok ? quota.usedBytes : undefined;
  const total = quota?.ok && quota.usedBytes !== undefined && quota.remainingBytes !== undefined
    ? quota.usedBytes + quota.remainingBytes
    : undefined;
  const pct = used !== undefined && total ? Math.min(100, Math.round((used / total) * 100)) : null;
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold">Personal Storage Allowance</span>
        <span className={`font-mono text-[11px] ${t.accent}`}>{quota?.ok ? `${quota.usedLabel} / ${quota.totalLabel}` : ''}</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-500/15"
        role="progressbar"
        aria-valuenow={pct ?? undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Personal storage used"
      >
        {pct !== null && <div className={`h-full rounded-full ${t.accentSolid}`} style={{ width: `${pct}%` }} />}
      </div>
    </div>
  );
};
