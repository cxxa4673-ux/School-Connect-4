/**
 * Draft Auto-Save System
 * 
 * Automatically saves user's work to prevent data loss:
 * - Test attempts (answers, time spent, progress)
 * - Form data (signup, profile edit, question creation)
 * - Chat message drafts
 * - Any unsaved work
 * 
 * Features:
 * - Auto-save every 30 seconds (configurable)
 * - Save on visibility change (tab switch)
 * - Save before unload (browser close)
 * - Restore on page load
 * - Cross-tab sync (via BroadcastChannel)
 */

import { logger } from './logger';
import { storage, STORES } from './storage';

export interface Draft {
  id: string;
  type: 'test-attempt' | 'form' | 'chat' | 'question' | 'other';
  userId: string;
  data: any;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, any>;
}

// Auto-save interval (30 seconds)
const AUTO_SAVE_INTERVAL = 30 * 1000;

// Maximum drafts to keep per user (prevent storage bloat)
const MAX_DRAFTS_PER_USER = 50;

// Draft expiry (7 days)
const DRAFT_EXPIRY = 7 * 24 * 60 * 60 * 1000;

class DraftManager {
  private autoSaveTimers: Map<string, number> = new Map();
  private pendingChanges: Map<string, Draft> = new Map();
  private broadcastChannel: BroadcastChannel | null = null;

  constructor() {
    // Initialize broadcast channel for cross-tab sync
    if (typeof BroadcastChannel !== 'undefined') {
      this.broadcastChannel = new BroadcastChannel('draft-sync');
      this.broadcastChannel.onmessage = (event) => {
        if (event.data?.type === 'draft-updated') {
          // Another tab updated a draft - could notify UI
          logger.info('[drafts] Draft updated in another tab:', event.data.draftId);
        }
      };
    }

    // Save on visibility change (tab switch)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.saveAllPending();
        }
      });
    }

    // Save before unload (browser close)
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.saveAllPending();
      });
    }

    // Cleanup expired drafts on init
    this.cleanupExpired();
  }

  /**
   * Start auto-saving a draft
   */
  startAutoSave(draftId: string, getDraftData: () => Draft): void {
    // Stop any existing timer
    this.stopAutoSave(draftId);

    // Save immediately
    const draft = getDraftData();
    this.save(draft);

    // Set up interval
    const timer = window.setInterval(() => {
      const draft = getDraftData();
      this.save(draft);
    }, AUTO_SAVE_INTERVAL);

    this.autoSaveTimers.set(draftId, timer);
    logger.info(`[drafts] Auto-save started for ${draftId}`);
  }

  /**
   * Stop auto-saving a draft
   */
  stopAutoSave(draftId: string): void {
    const timer = this.autoSaveTimers.get(draftId);
    if (timer) {
      clearInterval(timer);
      this.autoSaveTimers.delete(draftId);
      logger.info(`[drafts] Auto-save stopped for ${draftId}`);
    }
  }

  /**
   * Save a draft (debounced - waits for pending changes)
   */
  async save(draft: Draft): Promise<boolean> {
    // Update timestamp
    draft.updatedAt = Date.now();

    // Queue for save (debounced)
    this.pendingChanges.set(draft.id, draft);

    // Save immediately if it's critical (test attempt)
    if (draft.type === 'test-attempt') {
      return this.saveNow(draft);
    }

    // Otherwise, batch save
    return true;
  }

  /**
   * Save draft immediately (no debounce)
   */
  async saveNow(draft: Draft): Promise<boolean> {
    try {
      const success = await storage.put(STORES.DRAFTS, draft);
      if (success) {
        // Remove from pending
        this.pendingChanges.delete(draft.id);

        // Notify other tabs
        if (this.broadcastChannel) {
          this.broadcastChannel.postMessage({
            type: 'draft-updated',
            draftId: draft.id,
          });
        }

        logger.info(`[drafts] Saved draft: ${draft.id}`);
      }
      return success;
    } catch (error) {
      logger.error(`[drafts] Failed to save draft ${draft.id}:`, error);
      return false;
    }
  }

  /**
   * Load a draft
   */
  async load<T = any>(draftId: string): Promise<Draft | null> {
    try {
      const draft = await storage.get<Draft>(STORES.DRAFTS, draftId);
      if (!draft) return null;

      // Check if expired
      if (Date.now() - draft.updatedAt > DRAFT_EXPIRY) {
        logger.info(`[drafts] Draft expired: ${draftId}`);
        await this.delete(draftId);
        return null;
      }

      return draft;
    } catch (error) {
      logger.error(`[drafts] Failed to load draft ${draftId}:`, error);
      return null;
    }
  }

  /**
   * Delete a draft (e.g., after successful submit)
   */
  async delete(draftId: string): Promise<boolean> {
    try {
      const success = await storage.del(STORES.DRAFTS, draftId);
      if (success) {
        this.stopAutoSave(draftId);
        this.pendingChanges.delete(draftId);
        logger.info(`[drafts] Deleted draft: ${draftId}`);
      }
      return success;
    } catch (error) {
      logger.error(`[drafts] Failed to delete draft ${draftId}:`, error);
      return false;
    }
  }

  /**
   * Get all drafts for a user
   */
  async getForUser(userId: string): Promise<Draft[]> {
    try {
      const all = await storage.getAll<Draft>(STORES.DRAFTS);
      return all.filter((d) => d.userId === userId);
    } catch {
      return [];
    }
  }

  /**
   * Get all drafts of a type
   */
  async getByType(type: Draft['type']): Promise<Draft[]> {
    try {
      const all = await storage.getAll<Draft>(STORES.DRAFTS);
      return all.filter((d) => d.type === type);
    } catch {
      return [];
    }
  }

  /**
   * Save all pending changes
   */
  async saveAllPending(): Promise<void> {
    const drafts = Array.from(this.pendingChanges.values());
    if (drafts.length === 0) return;

    logger.info(`[drafts] Saving ${drafts.length} pending drafts...`);
    await Promise.all(drafts.map((draft) => this.saveNow(draft)));
  }

  /**
   * Cleanup expired drafts
   */
  async cleanupExpired(): Promise<void> {
    try {
      const all = await storage.getAll<Draft>(STORES.DRAFTS);
      const now = Date.now();
      const expired = all.filter((d) => now - d.updatedAt > DRAFT_EXPIRY);

      for (const draft of expired) {
        await this.delete(draft.id);
      }

      if (expired.length > 0) {
        logger.info(`[drafts] Cleaned up ${expired.length} expired drafts`);
      }
    } catch (error) {
      logger.error('[drafts] Cleanup failed:', error);
    }
  }

  /**
   * Enforce max drafts per user
   */
  async enforceLimit(userId: string): Promise<void> {
    try {
      const drafts = await this.getForUser(userId);
      if (drafts.length <= MAX_DRAFTS_PER_USER) return;

      // Sort by updatedAt (oldest first)
      drafts.sort((a, b) => a.updatedAt - b.updatedAt);
      const toDelete = drafts.slice(0, drafts.length - MAX_DRAFTS_PER_USER);

      for (const draft of toDelete) {
        await this.delete(draft.id);
      }

      logger.info(`[drafts] Enforced limit: deleted ${toDelete.length} old drafts`);
    } catch (error) {
      logger.error('[drafts] Enforce limit failed:', error);
    }
  }
}

// Singleton instance
export const draftManager = new DraftManager();

// ============================================================================
// TEST ATTEMPT DRAFT HELPERS
// ============================================================================

export interface TestAttemptDraft {
  testId: string;
  userId: string;
  answers: Record<string, any>;
  timeSpent: number;
  currentQuestionIndex: number;
  markedForReview: string[];
  startedAt: number;
  lastSavedAt: number;
}

/**
 * Save test attempt progress
 */
export async function saveTestAttemptDraft(attempt: TestAttemptDraft): Promise<boolean> {
  const draft: Draft = {
    id: `attempt_${attempt.userId}_${attempt.testId}`,
    type: 'test-attempt',
    userId: attempt.userId,
    data: attempt,
    createdAt: attempt.startedAt,
    updatedAt: Date.now(),
    metadata: {
      testId: attempt.testId,
      progress: Object.keys(attempt.answers).length,
    },
  };

  return draftManager.saveNow(draft);
}

/**
 * Load test attempt draft
 */
export async function loadTestAttemptDraft(
  userId: string,
  testId: string
): Promise<TestAttemptDraft | null> {
  const draftId = `attempt_${userId}_${testId}`;
  const draft = await draftManager.load<TestAttemptDraft>(draftId);
  return draft?.data || null;
}

/**
 * Delete test attempt draft (after submit)
 */
export async function deleteTestAttemptDraft(userId: string, testId: string): Promise<boolean> {
  const draftId = `attempt_${userId}_${testId}`;
  return draftManager.delete(draftId);
}

/**
 * Check if user has an in-progress test
 */
export async function hasInProgressTest(userId: string): Promise<{
  hasInProgress: boolean;
  testId?: string;
  progress?: number;
}> {
  const drafts = await draftManager.getByType('test-attempt');
  const userDrafts = drafts.filter((d) => d.userId === userId);

  if (userDrafts.length === 0) {
    return { hasInProgress: false };
  }

  // Return the most recent one
  const latest = userDrafts.sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const attempt = latest.data as TestAttemptDraft;

  return {
    hasInProgress: true,
    testId: attempt.testId,
    progress: Object.keys(attempt.answers).length,
  };
}

// ============================================================================
// FORM DRAFT HELPERS
// ============================================================================

/**
 * Save form data
 */
export async function saveFormDraft(
  formId: string,
  userId: string,
  formData: any
): Promise<boolean> {
  const draft: Draft = {
    id: `form_${userId}_${formId}`,
    type: 'form',
    userId,
    data: formData,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    metadata: { formId },
  };

  return draftManager.saveNow(draft);
}

/**
 * Load form draft
 */
export async function loadFormDraft(formId: string, userId: string): Promise<any | null> {
  const draftId = `form_${userId}_${formId}`;
  const draft = await draftManager.load(draftId);
  return draft?.data || null;
}

/**
 * Delete form draft (after successful submit)
 */
export async function deleteFormDraft(formId: string, userId: string): Promise<boolean> {
  const draftId = `form_${userId}_${formId}`;
  return draftManager.delete(draftId);
}
