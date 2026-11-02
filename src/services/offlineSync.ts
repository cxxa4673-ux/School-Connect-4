/**
 * Offline Sync Service
 * 
 * Manages synchronization of offline data when back online:
 * - Queues actions when offline (test submissions, chat messages, etc)
 * - Processes queue when back online
 * - Handles conflicts (server version vs local version)
 * - Retries failed syncs with exponential backoff
 * 
 * Usage:
 *   offlineSync.queue({
 *     type: 'submit-test',
 *     data: { testId, answers, timeSpent },
 *   });
 */

import { logger } from '../lib/logger';
import { useState, useEffect } from 'react';
import { storage, STORES } from '../lib/storage';
import { getSupabase } from '../lib/supabase';
import { isBrowserOnline } from '../lib/networkStatus';

export interface SyncAction {
  id: string;
  type: string;
  data: Record<string, unknown>;
  timestamp: number;
  attempts: number;
  lastAttempt?: number;
  error?: string;
}

/**
 * Postgres `unique_violation`. Queued inserts carry a client-generated id, so a
 * duplicate means "this row already exists" — the write succeeded somewhere else
 * (the live path, another tab, a parallel sync pass), not that data was lost.
 */
export function isDuplicateRowError(error: unknown): boolean {
  const code = String((error as { code?: unknown } | null)?.code || '');
  if (code === '23505') return true;
  const message = String((error as { message?: unknown } | null)?.message || '');
  return /duplicate key|already exists|unique constraint/i.test(message);
}

// Maximum retry attempts
const MAX_ATTEMPTS = 5;

// Base delay for exponential backoff (1 second)
const BASE_DELAY = 1000;

// Maximum delay (5 minutes)
const MAX_DELAY = 5 * 60 * 1000;

const logSyncInfo = (...args: unknown[]) => {
  if (import.meta.env.DEV) logger.info(...args);
};

class OfflineSyncService {
  // Same rule as cacheManager: assume online outside a browser rather than
  // throwing a ReferenceError on module import in Node.
  private isOnline: boolean = isBrowserOnline();
  /** Sync actions that permanently failed — surfaced to the user, not just the log. */
  private dropped: string[] = [];
  private isProcessing: boolean = false;
  /**
   * A pass that starts while another one is running must not be dropped on the
   * floor. `getQueue()` is read ONCE at the top of a pass, so an action queued
   * mid-pass was never seen by the running one and — because the offline branch
   * of `queue()` skipped the call while `isProcessing` was true — nothing else
   * ever picked it up. It sat in the queue until an `online` flap or a brand new
   * queue write happened to poke the service again.
   */
  private rerunRequested = false;
  private listeners: Set<(status: SyncStatus) => void> = new Set();

  constructor() {
    // Listen for online/offline events
    window.addEventListener('online', () => {
      logSyncInfo('[sync] Back online - processing queue');
      this.isOnline = true;
      this.processQueue();
      this.notifyListeners();
    });

    window.addEventListener('offline', () => {
      logSyncInfo('[sync] Gone offline');
      this.isOnline = false;
      this.notifyListeners();
    });

    // Process queue on init if online
    if (this.isOnline) {
      this.processQueue();
    }
  }

  /**
   * Queue an action for sync
   */
  async queue(action: Omit<SyncAction, 'id' | 'timestamp' | 'attempts'>): Promise<string> {
    const syncAction: SyncAction = {
      id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
      timestamp: Date.now(),
      attempts: 0,
      ...action,
    };

    await storage.put(STORES.DRAFTS, {
      id: syncAction.id,
      type: 'sync-action',
      userId: 'system',
      data: syncAction,
      createdAt: syncAction.timestamp,
      updatedAt: syncAction.timestamp,
    });

    logSyncInfo(`[sync] Queued action: ${action.type}`);
    this.notifyListeners();

    // Process immediately if online. `processQueue` guards itself, and it
    // remembers a request that arrives mid-pass so the new row is not stranded.
    if (this.isOnline) {
      void this.processQueue();
    }

    return syncAction.id;
  }

  /**
   * Process all queued actions
   */
  async processQueue(): Promise<void> {
    if (!this.isOnline) return;
    if (this.isProcessing) {
      // Do not lose the wake-up: the running pass has already snapshotted the
      // queue, so anything queued after that snapshot needs a second pass.
      this.rerunRequested = true;
      return;
    }

    this.isProcessing = true;
    let nextWakeAt = 0;

    try {
      const actions = await this.getQueue();
      if (actions.length > 0) {
        logSyncInfo('[sync] Processing queue...');
      }

      for (const action of actions) {
        if (!this.isOnline) break;

        // Exponential backoff (this is what BASE_DELAY/MAX_DELAY exist for):
        // a failing action must not be retried on every online flap or queue
        // write — wait BASE_DELAY * 2^(attempts-1), capped at MAX_DELAY.
        if (action.attempts > 0) {
          const backoff = Math.min(MAX_DELAY, BASE_DELAY * 2 ** (action.attempts - 1));
          const due = (action.lastAttempt ?? 0) + backoff;
          if (Date.now() < due) {
            nextWakeAt = nextWakeAt ? Math.min(nextWakeAt, due) : due;
            continue;
          }
        }

        const success = await this.processAction(action);
        
        if (success) {
          await this.removeFromQueue(action.id);
          logSyncInfo(`[sync] ✓ Processed: ${action.type}`);
        } else {
          // Update attempt count
          action.attempts++;
          action.lastAttempt = Date.now();
          
          if (action.attempts >= MAX_ATTEMPTS) {
            logger.error(`[sync] ✗ Failed after ${MAX_ATTEMPTS} attempts: ${action.type}`);
            // A write the user made OFFLINE is being discarded — tell them
            // instead of letting it vanish silently. OfflineIndicator renders
            // this list with a dismiss button.
            this.dropped.push(action.type);
            await this.removeFromQueue(action.id);
          } else {
            // Update in queue with new attempt count
            await this.updateInQueue(action);
            logger.warn(`[sync] ↻ Will retry: ${action.type} (attempt ${action.attempts})`);
          }
        }

        this.notifyListeners();
      }
    } catch (error) {
      logger.error('[sync] Queue processing failed:', error);
    } finally {
      this.isProcessing = false;
      if (this.rerunRequested && this.isOnline) {
        // Actions arrived while the snapshot was being worked through — run
        // again immediately so a message sent during a sync is not waiting for
        // an unrelated event to be delivered.
        this.rerunRequested = false;
        void this.processQueue();
      } else {
        this.rerunRequested = false;
        // Retry-after-backoff must actually happen even without another online
        // event; a timer per pass is bounded by MAX_ATTEMPTS (each failure
        // increments attempts, the action is dropped at the budget).
        if (nextWakeAt && this.isOnline) {
          const delay = Math.max(1000, nextWakeAt - Date.now());
          window.setTimeout(() => { void this.processQueue(); }, Math.min(delay, MAX_DELAY));
        }
      }
    }
  }

  /**
   * Get all queued actions
   */
  async getQueue(): Promise<SyncAction[]> {
    const all = await storage.getAll<{ type?: string; data?: SyncAction }>(STORES.DRAFTS);
    return all
      .filter((d) => d.type === 'sync-action' && d.data)
      .map((d) => d.data as SyncAction)
      .sort((a, b) => a.timestamp - b.timestamp); // Oldest first
  }

  /**
   * Get queue status
   */
  async getStatus(): Promise<SyncStatus> {
    const queue = await this.getQueue();
    return {
      isOnline: this.isOnline,
      isProcessing: this.isProcessing,
      queueLength: queue.length,
      pendingActions: queue,
      droppedActions: [...this.dropped],
    };
  }

  /** User acknowledged the dropped-action warning. */
  clearDropped(): void {
    this.dropped = [];
    this.notifyListeners();
  }

  /**
   * Subscribe to sync status changes
   */
  subscribe(listener: (status: SyncStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Clear all queued actions (for debugging/reset)
   */
  async clearQueue(): Promise<void> {
    const queue = await this.getQueue();
    for (const action of queue) {
      await this.removeFromQueue(action.id);
    }
    logSyncInfo('[sync] Queue cleared');
    this.notifyListeners();
  }

  /**
   * Retry a specific action
   */
  async retry(actionId: string): Promise<boolean> {
    const queue = await this.getQueue();
    const action = queue.find((a) => a.id === actionId);
    if (!action) return false;

    // The queue is the source of truth, so the outcome has to be WRITTEN back.
    // Before this, a manual retry that succeeded left the action sitting in the
    // queue: the badge never cleared and the next pass re-sent the same row
    // (duplicate key → "failed" for something that was already delivered).
    // A retry that fails counts as one attempt, otherwise `attempts = 0` would
    // also switch off the exponential backoff in `processQueue`.
    action.attempts = 0;
    action.lastAttempt = undefined;
    const ok = await this.processAction(action);
    if (ok) {
      await this.removeFromQueue(action.id);
    } else {
      action.attempts = 1;
      action.lastAttempt = Date.now();
      await this.updateInQueue(action);
    }
    this.notifyListeners();
    return ok;
  }

  // ========================================================================
  // Private methods
  // ========================================================================

  private async processAction(action: SyncAction): Promise<boolean> {
    try {
      switch (action.type) {
        case 'submit-test':
          return await this.submitTest(action.data);
        case 'send-message':
          return await this.sendMessage(action.data);
        case 'save-bookmark':
          return await this.saveBookmark(action.data);
        case 'update-profile':
          return await this.updateProfile(action.data);
        default:
          logger.warn(`[sync] Unknown action type: ${action.type}`);
          return true; // Remove from queue
      }
    } catch (error) {
      logger.error(`[sync] Action failed: ${action.type}`, error);
      action.error = error instanceof Error ? error.message : String(error);
      return false;
    }
  }

  private async submitTest(data: Record<string, unknown>): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) return false;

    const { error } = await supabase.from('test_attempts').insert(data);
    return !error || isDuplicateRowError(error);
  }

  private async sendMessage(data: Record<string, unknown>): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) return false;

    const { error } = await supabase.from('chat_messages').insert(data);
    // A row that is ALREADY in the database is not a lost write. The live path
    // (or a parallel pass) may have delivered it first; retrying then failed on the
    // primary key five times and the user was told their offline message could not
    // be saved — while it was sitting in the conversation the whole time.
    return !error || isDuplicateRowError(error);
  }

  private async saveBookmark(data: Record<string, unknown>): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) return false;

    const { error } = await supabase.from('bookmarks').upsert(data);
    return !error;
  }

  private async updateProfile(data: Record<string, unknown>): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) return false;

    const { error } = await supabase
      .from('profiles')
      .update(data.updates as Record<string, unknown>)
      .eq('id', String(data.userId || ''));
    return !error;
  }

  private async removeFromQueue(actionId: string): Promise<void> {
    await storage.del(STORES.DRAFTS, actionId);
  }

  private async updateInQueue(action: SyncAction): Promise<void> {
    await storage.put(STORES.DRAFTS, {
      id: action.id,
      type: 'sync-action',
      userId: 'system',
      data: action,
      createdAt: action.timestamp,
      updatedAt: Date.now(),
    });
  }

  private notifyListeners(): void {
    this.getStatus().then((status) => {
      this.listeners.forEach((listener) => {
        try {
          listener(status);
        } catch (error) {
          logger.error('[sync] Listener error:', error);
        }
      });
    });
  }
}

export interface SyncStatus {
  isOnline: boolean;
  isProcessing: boolean;
  queueLength: number;
  pendingActions: SyncAction[];
  /** Actions that gave up after MAX_ATTEMPTS — the user must be told. */
  droppedActions: string[];
}

// Singleton instance
export const offlineSync = new OfflineSyncService();

// ============================================================================
// React Hook
// ============================================================================

/**
 * React hook for sync status
 */
export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>({
    isOnline: isBrowserOnline(),
    isProcessing: false,
    queueLength: 0,
    pendingActions: [],
    droppedActions: [],
  });

  useEffect(() => {
    const unsubscribe = offlineSync.subscribe(setStatus);
    
    // Get initial status
    offlineSync.getStatus().then(setStatus);

    return unsubscribe;
  }, []);

  return status;
}
