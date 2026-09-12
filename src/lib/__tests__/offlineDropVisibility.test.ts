/**
 * @vitest-environment node
 *
 * Offline-sync drop visibility — "user ne offline me kaam kiya, retries
 * khatam, aur wo chupchap gayab" kabhi nahi hona chahiye. These source
 * contracts pin the full chain:
 *
 *   1. the service records a dropped action when it gives up (MAX_ATTEMPTS);
 *   2. getStatus() exposes `droppedActions` and clearDropped() empties it;
 *   3. OfflineIndicator shows a user-facing warning (visible even when the
 *      device is back online and nothing is syncing) with a dismiss button
 *      wired to clearDropped().
 *
 * (The service itself talks to IndexedDB, so a live-queue test needs a fake
 * storage layer; the UI + status plumbing is what these contracts protect.)
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (file: string): string => readFileSync(join(process.cwd(), file), 'utf8');

describe('dropped offline actions are never silent', () => {
  it('the service records drops and exposes them via getStatus/clearDropped', () => {
    const sync = read('src/services/offlineSync.ts');

    // Drop recording happens right where the queue gives up…
    expect(sync).toContain('this.dropped.push(action.type)');
    expect(sync).toContain('await this.removeFromQueue(action.id)');
    // …and the status carries it to the UI.
    expect(sync).toContain('droppedActions: string[];');
    expect(sync).toContain('droppedActions: [...this.dropped]');
    // The user can acknowledge the warning.
    expect(sync).toContain('clearDropped(): void');
    expect(sync).toContain('this.dropped = [];');
  });

  it('OfflineIndicator renders the warning even online-idle, with a wired dismiss', () => {
    const ui = read('src/components/layout/OfflineIndicator.tsx');

    // Visibility: not just offline/syncing — dropped actions alone must show it.
    expect(ui).toContain('status.droppedActions.length > 0');
    // The message names the failure plainly.
    expect(ui).toContain('could not be saved');
    // Dismiss is a real button on the real clearDropped().
    expect(ui).toContain("onClick={() => offlineSync.clearDropped()}");
  });
});
