import React from 'react';
import { describeStorage, fetchStorageQuota, type StorageQuotaSnapshot } from '../../services/uploadService';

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
