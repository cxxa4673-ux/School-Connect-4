/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * An upload that was cancelled BEFORE it started still went out. The abort
 * listener was attached to the XHR only, so a signal that was already aborted
 * (chooser dismissed, sheet closed while the file was being hashed) was ignored
 * and the whole book still travelled up the wire.
 */
const net = vi.hoisted(() => ({ presignCalls: 0 }));

vi.mock('../../lib/config', () => ({ serverDataPlaneAvailable: () => true }));

vi.mock('../serverAuth', () => ({
  authorizedFetch: async () => {
    net.presignCalls += 1;
    return { ok: true, status: 200, json: async () => ({ ok: true, uploadUrl: 'https://x/y', path: 'p' }) };
  },
  authFailureMessage: () => null,
}));

import { uploadDirectFile } from '../uploadService';

const file = () => new File([new Uint8Array([1, 2, 3])], 'book.pdf', { type: 'application/pdf' });

beforeEach(() => {
  net.presignCalls = 0;
});

describe('uploadDirectFile', () => {
  it('does not start an upload whose signal was already aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    const res = await uploadDirectFile(file(), { scope: 'books', signal: controller.signal });

    expect(res.ok).toBe(false);
    expect(res.error).toBe('Upload cancelled.');
    expect(net.presignCalls).toBe(0);
  });
});
