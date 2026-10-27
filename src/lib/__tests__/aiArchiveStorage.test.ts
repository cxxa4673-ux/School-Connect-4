/**
 * The AI chat archive must degrade, not stop persisting.
 *
 * Ten threads of unbounded length were written through `saveLocal`, which
 * swallows a quota error — the same failure that made the chat transcript stop
 * persisting for good once it crossed the origin budget. `saveAiChatArchive`
 * shrinks the archive (newest messages first, then the number of threads) and
 * says it had to, so nothing silently disappears in `localStorage`.
 */
import { describe, expect, it } from 'vitest';
import { AI_ARCHIVE_STEPS, saveAiChatArchive, trimAiThreads } from '../localChatStorage';

const thread = (id: string, turns: number) => ({
  id,
  title: id,
  createdAt: 1,
  updatedAt: 1,
  messages: Array.from({ length: turns }, (_, i) => ({ id: `${id}-${i}`, text: `m${i}` })),
});

describe('AI chat archive storage', () => {
  it('writes everything when it fits', () => {
    const writes: string[] = [];
    const result = saveAiChatArchive([thread('a', 5)], (v) => writes.push(v));
    expect(result.trimmed).toBe(false);
    expect(JSON.parse(writes[0])[0].messages).toHaveLength(5);
  });

  it('keeps the newest messages and threads when the browser refuses the full write', () => {
    const threads = Array.from({ length: 10 }, (_, i) => thread(`t${i}`, 300));
    let attempts = 0;
    const result = saveAiChatArchive(threads, () => {
      attempts += 1;
      // Refuse the first three shapes, accept the fourth.
      if (attempts <= 3) throw new Error('QuotaExceededError');
    });
    expect(result.trimmed).toBe(true);
    const step = AI_ARCHIVE_STEPS[3];
    expect(result.threads).toHaveLength(step.threads);
    expect(result.threads[0].messages).toHaveLength(step.messages);
    // The tail, not the head: the newest turns are the ones worth keeping.
    expect(result.threads[0].messages.at(-1)).toEqual({ id: 't0-299', text: 'm299' });
  });

  it('never throws when storage refuses everything', () => {
    const result = saveAiChatArchive([thread('a', 3)], () => {
      throw new Error('QuotaExceededError');
    });
    expect(result.trimmed).toBe(true);
    expect(result.threads).toEqual([]);
  });

  it('leaves a short thread untouched', () => {
    expect(trimAiThreads([thread('a', 2)], 5, 30)[0].messages).toHaveLength(2);
  });
});
