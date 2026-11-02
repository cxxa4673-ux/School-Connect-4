/**
 * @vitest-environment jsdom
 *
 * A picture whose signature lapsed must heal itself — once.
 *
 * Uploads live in a private bucket and go out as time-boxed signed URLs, but the
 * URL is what gets stored on an avatar, an institution logo/banner or a book
 * cover. Those records outlive the signature, so every uploaded face in the app
 * became a blank box once the window elapsed. One capture-phase `error` listener
 * (AppContext) hands the broken element to `healBrokenImage`, which re-signs the
 * object and retries exactly once.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const net = vi.hoisted(() => ({ calls: [] as string[], nextUrl: 'https://cdn.example/fresh.png' }));

vi.mock('../../lib/config', () => ({ serverDataPlaneAvailable: () => true }));
vi.mock('../serverAuth', () => ({
  authorizedFetch: async (url: string) => {
    net.calls.push(url);
    return { ok: true, status: 200, json: async () => ({ ok: true, url: net.nextUrl }) };
  },
  authFailureMessage: () => null,
}));

import { healBrokenImage, resignUploadObject } from '../uploadService';

const SIGNED =
  'https://proj.supabase.co/storage/v1/object/sign/uploads/stu-1/1700000000-abc-logo.png?token=stale';

const imgWith = (src: string): HTMLImageElement => {
  const img = document.createElement('img');
  img.src = src;
  return img;
};

beforeEach(() => {
  net.calls = [];
  net.nextUrl = 'https://cdn.example/fresh.png';
});

describe('healBrokenImage', () => {
  it('re-signs an expired upload URL and points the element at the new one', async () => {
    const img = imgWith(SIGNED);
    await expect(healBrokenImage(img)).resolves.toBe(true);
    expect(net.calls).toHaveLength(1);
    expect(net.calls[0]).toContain('path=stu-1%2F1700000000-abc-logo.png');
    expect(img.src).toBe('https://cdn.example/fresh.png');
  });

  it('asks only once per element (a refused re-sign must not loop on error)', async () => {
    net.nextUrl = '';
    const img = imgWith(SIGNED);
    await expect(healBrokenImage(img)).resolves.toBe(false);
    await expect(healBrokenImage(img)).resolves.toBe(false);
    expect(net.calls).toHaveLength(1);
  });

  it('leaves anything that is not an upload URL alone', async () => {
    for (const src of ['data:image/png;base64,AAAA', 'https://cdn.example/book.png']) {
      const img = imgWith(src);
      await expect(healBrokenImage(img)).resolves.toBe(false);
    }
    expect(net.calls).toHaveLength(0);
  });

  it('ignores a non-image element', async () => {
    const div = document.createElement('div') as unknown as HTMLImageElement;
    await expect(healBrokenImage(div)).resolves.toBe(false);
    await expect(healBrokenImage(null)).resolves.toBe(false);
    expect(net.calls).toHaveLength(0);
  });
});

describe('resignUploadObject', () => {
  it('refuses a traversal path without calling the server', async () => {
    await expect(resignUploadObject('stu-1/../../secret')).resolves.toBeNull();
    expect(net.calls).toHaveLength(0);
  });

  it('passes the channel through when the object belongs to someone else', async () => {
    await resignUploadObject('stu-2/photo.png', 'chan-9');
    expect(net.calls[0]).toContain('channelId=chan-9');
  });
});

describe('the app-wide listener', () => {
  it('is registered with capture so an img error reaches it', async () => {
    // `error` does not bubble; a bubble-phase listener would never fire and every
    // expired picture would stay blank. AppContext uses `true` as its third arg.
    const src = await import('fs').then((fs) =>
      fs.readFileSync('src/context/AppContext.tsx', 'utf8'),
    );
    expect(src).toMatch(/addEventListener\('error',\s*onImageError,\s*true\)/);
  });
});
