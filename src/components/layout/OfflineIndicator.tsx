import React, { useEffect, useState } from 'react';
import { useSyncStatus, offlineSync } from '../../services/offlineSync';

/**
 * OfflineIndicator - Shows offline/syncing status
 * 
 * Features:
 * - Shows when user is offline
 * - Shows when data is syncing in background
 * - Auto-hides when online and synced
 */
export function OfflineIndicator() {
  const status = useSyncStatus();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Show when offline, syncing, or when offline writes were dropped —
    // the last one matters most: it is the only case where the user's work
    // did NOT make it and they would otherwise never know.
    const shouldShow = !status.isOnline || status.queueLength > 0 || status.droppedActions.length > 0;
    setVisible(shouldShow);
  }, [status.isOnline, status.queueLength, status.droppedActions.length]);

  if (!visible) return null;

  const isOffline = !status.isOnline;
  const isSyncing = status.queueLength > 0 && status.isOnline;
  const hasDropped = status.droppedActions.length > 0;

  return (
    // Bottom-left, above the mobile tab bar: the old `top-4 right-4 z-50`
    // floated ON TOP of the navbar's profile / sign-out buttons and blocked
    // them whenever the connection dropped.
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 lg:bottom-4 left-4 z-40 px-4 py-2 rounded-lg shadow-lg text-white text-sm font-medium transition-all ${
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
          <span>Offline - Changes will sync when back online</span>
        </div>
      )}
      
      {isSyncing && (
        <div className="flex items-center gap-2">
          <span className="animate-spin">🔄</span>
          <span>Syncing {status.queueLength} item{status.queueLength > 1 ? 's' : ''}...</span>
        </div>
      )}

      {/* Offline writes that gave up after every retry — the user made them, so
          they must be told instead of watching them vanish silently. */}
      {!isOffline && hasDropped && (
        <div className="flex items-center gap-2">
          <span>⚠️</span>
          <span>
            {status.droppedActions.length === 1
              ? '1 change could not be saved — please try it again.'
              : `${status.droppedActions.length} changes could not be saved — please try them again.`}
          </span>
          <button
            type="button"
            onClick={() => offlineSync.clearDropped()}
            className="ml-1 rounded-md bg-white/20 hover:bg-white/30 px-2 py-0.5 text-xs font-semibold transition"
            aria-label="Dismiss sync warning"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
}
