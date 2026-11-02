import React from 'react';
import { BookOpen, Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { mergeWithOrders, splitShelf, type Entitlement } from '../../lib/entitlements';
import { fetchMyEntitlements } from '../../services/entitlementService';
import { contentUrlFor, loadOrders } from '../../services/storeService';
import { Button } from '../ui/Button';
import { displayError } from '../../lib/userFacingError';

/**
 * "Meri Library" — the books you paid for, whether or not the seller kept them.
 *
 * The old shelf was rendered from the store's catalogue, so a teacher deleting a
 * listing removed the buyer's copy from the buyer's own shelf. The order row was
 * still there, but there was nothing left to render it from: the title lived on
 * the marketplace row.
 *
 * This renders from `entitlements` (with paid orders folded in for purchases
 * that predate the table), which carries the title snapshot and the version that
 * was bought. It only shows the entries the catalogue can no longer show —
 * everything still listed appears in the normal grid with the "Owned" badge.
 */
export const PurchasedShelf: React.FC<{ catalogueIds: string[] }> = ({ catalogueIds }) => {
  const { currentUser } = useApp();
  const [rows, setRows] = React.useState<Entitlement[]>([]);
  const [opening, setOpening] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const userId = currentUser?.id || '';

  React.useEffect(() => {
    let cancelled = false;
    if (!userId) {
      setRows([]);
      return;
    }
    const local = loadOrders(userId).map((order) => ({
      id: order.id,
      itemId: order.itemId,
      itemTitle: order.itemTitle,
      status: order.status,
      createdAt: order.createdAt,
    }));
    // Show the local view immediately, then swap in the authoritative table.
    setRows(mergeWithOrders([], local));
    void fetchMyEntitlements()
      .then((remote) => {
        if (cancelled) return;
        setRows(mergeWithOrders(remote, local));
      })
      // The local view is already on screen; a cloud hiccup must not surface as
      // an unhandled rejection (which leaves the shelf looking stale but "fine").
      .catch(() => { /* keep the local rows and their own status line */ });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const { delisted } = React.useMemo(() => splitShelf(rows, catalogueIds), [rows, catalogueIds]);
  if (!delisted.length) return null;

  const open = async (row: Entitlement) => {
    setOpening(row.itemId);
    setError(null);
    try {
      const url = await contentUrlFor({ id: row.itemId });
      if (!url) {
        setError(
          `“${row.itemTitle || 'That book'}” is still yours, but its file is being restored. Please try again later.`,
        );
        return;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      // A throw here (offline, expired session, storage hiccup) used to leave the
      // button idle with no message at all — the buyer pressed Open and nothing
      // happened, so "my book is gone" was the only conclusion available.
      setError(
        displayError(
          String((err as Error)?.message || err),
          `“${row.itemTitle || 'That book'}” could not be opened just now. It is still yours — check the connection and try again.`,
        ),
      );
    } finally {
      setOpening(null);
    }
  };

  return (
    <section aria-label="Purchased books no longer in the store" className="space-y-2">
      <div className="flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-[var(--muted)]" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          Meri Library — no longer in the store
        </h2>
      </div>
      <p className="text-xs text-[var(--muted)]">
        You paid for these. They stay here even if the seller removes the listing.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {delisted.map((row) => (
          <article key={row.itemId} className="card-desk p-3.5">
            <h3 className="text-sm font-semibold text-[var(--ink)] leading-snug line-clamp-2">
              {row.itemTitle || 'Purchased book'}
            </h3>
            <p className="gb-note mt-0.5 truncate">
              {row.sellerName || 'Seller'} · version {row.versionPinned}
            </p>
            <Button
              variant="primary"
              size="sm"
              className="mt-2"
              onClick={() => void open(row)}
              disabled={opening === row.itemId}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {opening === row.itemId ? 'Opening…' : 'Open'}
            </Button>
          </article>
        ))}
      </div>
      {error && (
        <p className="text-xs text-[var(--danger-ink,#b91c1c)]" role="alert">
          {error}
        </p>
      )}
    </section>
  );
};
