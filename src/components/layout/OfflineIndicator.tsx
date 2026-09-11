import React, { useEffect, useState } from 'react';
import { useSyncStatus } from '../../services/offlineSync';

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
    // Show indicator when offline or syncing
    const shouldShow = !status.isOnline || status.queueLength > 0;
    setVisible(shouldShow);
  }, [status.isOnline, status.queueLength]);

  if (!visible) return null;

  const isOffline = !status.isOnline;
  const isSyncing = status.queueLength > 0 && status.isOnline;

  return (
    // Bottom-left, above the mobile tab bar: the old `top-4 right-4 z-50`
    // floated ON TOP of the navbar's profile / sign-out buttons and blocked
    // them whenever the connection dropped.
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 lg:bottom-4 left-4 z-40 px-4 py-2 rounded-lg shadow-lg text-white text-sm font-medium transition-all ${
        isOffline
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
    </div>
  );
}
