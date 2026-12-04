import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useSyncStatus, offlineSync } from '../../services/offlineSync';
import { Button } from '../ui/Button';

export function OfflineIndicator() {
  const status = useSyncStatus();
  const browserOnline = useOnlineStatus();
  const effectivelyOnline = status.isOnline && browserOnline;

  // Derived directly during render — mirroring this into useState/useEffect
  // previously lagged by one frame and risked stale dependencies when
  // navigator.onLine flipped independently of offlineSync.
  const shouldShow =
    !effectivelyOnline || status.queueLength > 0 || status.droppedActions.length > 0;

  if (!shouldShow) return null;

  const isOffline = !effectivelyOnline;
  const isSyncing = status.queueLength > 0 && effectivelyOnline;
  const hasDropped = status.droppedActions.length > 0;

  return (
    // Anchored bottom-left above the mobile tab bar — `top-4 right-4` used to
    // cover the navbar's profile & sign-out menu whenever hostel Wi-Fi dropped.
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 lg:bottom-4 left-4 z-40 px-3 py-1.5 rounded-lg shadow-lg text-white text-xs font-medium transition-[color,background-color,border-color,box-shadow,transform,opacity] ${
        isOffline || hasDropped
          ? 'bg-red-500 animate-pulse'
          : isSyncing
            ? 'bg-yellow-500'
            : 'bg-green-500'
      }`}
    >
      {isOffline && (
        <div className="flex items-center gap-2">
          <span>⚠️</span>
          <span>
            You are offline. Please check your internet connection — changes will sync when back online.
          </span>
        </div>
      )}

      {isSyncing && (
        <div className="flex items-center gap-2">
          <span className="animate-spin">🔄</span>
          <span>
            Syncing {status.queueLength} item{status.queueLength > 1 ? 's' : ''}...
          </span>
        </div>
      )}

      {/* Retries exhausted — surface explicitly so work never vanishes silently. */}
      {!isOffline && hasDropped && (
        <div className="flex items-center gap-2">
          <span>⚠️</span>
          <span>
            {status.droppedActions.length === 1
              ? '1 change could not be saved — please try it again.'
              : `${status.droppedActions.length} changes could not be saved — please try them again.`}
          </span>
          <Button
            variant="ghost"
            onClick={() => offlineSync.clearDropped()}
            aria-label="Dismiss sync warning"
            title="Dismiss"
          >
            <span className="text-white">OK</span>
          </Button>
        </div>
      )}
    </div>
  );
}
