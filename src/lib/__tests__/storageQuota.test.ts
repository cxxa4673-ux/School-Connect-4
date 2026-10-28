import { describe, expect, it } from 'vitest';
import {
  STORAGE_QUOTA,
  buildStoragePath,
  canStore,
  extensionFor,
  formatBytes,
  isAllowedUploadType,
  resolveStoragePlan,
  slugifyFilename,
} from '../storageQuota';

const MB = 1024 * 1024;
const GB = 1024 * MB;

describe('resolveStoragePlan', () => {
  it('gives an independent teacher the free allowance', () => {
    expect(resolveStoragePlan({ role: 'teacher' })).toBe('free');
  });

  it('puts a school admin on the institution pool', () => {
    expect(resolveStoragePlan({ role: 'institution_admin' })).toBe('institution');
  });

  it('a paid pass does NOT buy storage any more', () => {
    // `profiles.storage_plan` is retired. A paying teacher stays on the
    // personal allowance; only a campus admin reaches the school pool.
    expect(resolveStoragePlan({ role: 'teacher' })).toBe('free');
    expect(resolveStoragePlan({ role: 'institution_admin' })).toBe('institution');
  });

  it('never leaks the institution pool to a student', () => {
    expect(resolveStoragePlan({ role: 'student' })).toBe('free');
    expect(resolveStoragePlan({ role: 'parent' })).toBe('free');
  });
});

describe('canStore — the quota table', () => {
  it('has exactly two scopes — no paid tier', () => {
    expect(Object.keys(STORAGE_QUOTA).sort()).toEqual(['free', 'institution']);
    expect(STORAGE_QUOTA.free.totalBytes).toBe(100 * MB);
    expect(STORAGE_QUOTA.institution.totalBytes).toBe(20 * GB);
  });

  it('allows a book that fits both the file cap and the remaining pool', () => {
    const decision = canStore('free', { usedBytes: 0, usedFiles: 0 }, 20 * MB);
    expect(decision.ok).toBe(true);
    expect(decision.remainingBytes).toBe(100 * MB);
  });

  it('refuses a single file over the per-file cap even on an empty account', () => {
    const decision = canStore('free', { usedBytes: 0, usedFiles: 0 }, 26 * MB);
    expect(decision.ok).toBe(false);
    expect(decision.reason).toMatch(/at most 25 MB/);
  });

  it('refuses when the pool is full, and says how much is left', () => {
    const decision = canStore('free', { usedBytes: 95 * MB, usedFiles: 3 }, 10 * MB);
    expect(decision.ok).toBe(false);
    expect(decision.reason).toMatch(/Only 5 MB/);
  });

  it('refuses on the file count before it refuses on bytes', () => {
    const decision = canStore('free', { usedBytes: 0, usedFiles: 10 }, 1 * MB);
    expect(decision.ok).toBe(false);
    expect(decision.reason).toMatch(/10 files/);
  });

  it('counts a replacing version against the freed bytes, not the old total', () => {
    const decision = canStore('free', { usedBytes: 90 * MB, usedFiles: 5 }, 20 * MB, {
      replacingBytes: 25 * MB,
    });
    // 90 − 25 = 65 used, 35 free → a 20 MB replacement fits.
    expect(decision.ok).toBe(true);
  });

  it('does not let a replacement free more bytes than the account holds', () => {
    const decision = canStore('free', { usedBytes: 10 * MB, usedFiles: 1 }, 100 * MB, {
      replacingBytes: 500 * MB,
    });
    expect(decision.ok).toBe(false);
  });

  it('rejects an empty file rather than recording a zero-byte object', () => {
    expect(canStore('free', { usedBytes: 0, usedFiles: 0 }, 0).ok).toBe(false);
  });

  it('lets the school pool hold a 120 MB scan that the personal allowance refuses', () => {
    expect(canStore('free', { usedBytes: 0, usedFiles: 0 }, 120 * MB).ok).toBe(false);
    expect(canStore('institution', { usedBytes: 0, usedFiles: 0 }, 120 * MB).ok).toBe(true);
  });
});

describe('paths and names', () => {
  it('builds an owner-first path with a random segment', () => {
    const path = buildStoragePath({
      ownerId: 't-42',
      scope: 'books',
      filename: 'Ray Optics Notes.pdf',
      mimetype: 'application/pdf',
      now: 1_700_000_000_000,
      random: 'abc123',
    });
    expect(path.startsWith('t-42/books/')).toBe(true);
    expect(path.endsWith('.pdf')).toBe(true);
    expect(path).toContain('abc123');
    expect(path).not.toContain(' ');
  });

  it('never trusts the name for the extension', () => {
    expect(extensionFor('text/html', 'notes.pdf')).toBe('bin');
    expect(extensionFor('image/png', 'scan.pdf')).toBe('png');
    expect(extensionFor('', 'voice.mp3')).toBe('mp3');
  });

  it('strips path traversal out of the owner id and the name', () => {
    const path = buildStoragePath({
      ownerId: '../../etc',
      scope: 'material',
      filename: '../../passwd',
      mimetype: 'application/pdf',
      random: 'zz',
    });
    expect(path).not.toContain('..');
    expect(path.split('/')).toHaveLength(3);
  });

  it('caps a very long name', () => {
    expect(slugifyFilename(`${'a'.repeat(200)}.pdf`).length).toBeLessThanOrEqual(48);
  });

  it('allows PDF and media, and nothing executable', () => {
    expect(isAllowedUploadType('application/pdf')).toBe(true);
    expect(isAllowedUploadType('image/jpeg')).toBe(true);
    expect(isAllowedUploadType('audio/webm')).toBe(true);
    expect(isAllowedUploadType('application/x-msdownload')).toBe(false);
    expect(isAllowedUploadType('text/html')).toBe(false);
  });

  it('formats the numbers a teacher reads', () => {
    expect(formatBytes(900)).toBe('900 B');
    expect(formatBytes(25 * MB)).toBe('25 MB');
    expect(formatBytes(1 * GB)).toBe('1.0 GB');
    expect(formatBytes(1.5 * GB)).toBe('1.5 GB');
  });
});
