/**
 * Signed upload URLs — the thing that quietly blanked every face in the app.
 *
 * Uploads live in a private bucket and leave as time-boxed signed URLs, but the
 * URL is what gets stored on an avatar, an institution logo/banner or a book
 * cover. Nothing renewed those, so once the window elapsed the pictures were
 * gone. These helpers identify such a URL, pull the object path out of it, and
 * read the expiry so the app can tell "about to die" from "fine".
 */
import { describe, expect, it } from 'vitest';
import {
  isExpiredSignedUploadUrl,
  parseSignedUploadUrl,
  signedUploadExpiry,
} from '../uploadUrl';

const jwt = (payload: Record<string, unknown>): string => {
  const b64 = (value: unknown) =>
    Buffer.from(JSON.stringify(value))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.signature`;
};

const signedUrl = (path: string, expSeconds?: number): string => {
  const base = `https://proj.supabase.co/storage/v1/object/sign/uploads/${path}`;
  return expSeconds ? `${base}?token=${jwt({ exp: expSeconds })}` : base;
};

describe('recognising an upload URL', () => {
  it('pulls the bucket and object path out of a signed URL', () => {
    expect(parseSignedUploadUrl(signedUrl('stu-1/1700000000-abc123-notes.pdf'))).toEqual({
      bucket: 'uploads',
      path: 'stu-1/1700000000-abc123-notes.pdf',
    });
  });

  it('ignores the query string (and any hash) when reading the path', () => {
    expect(parseSignedUploadUrl(signedUrl('stu-1/a.png', 2000000000))?.path).toBe('stu-1/a.png');
    expect(
      parseSignedUploadUrl('https://proj.supabase.co/storage/v1/object/sign/uploads/stu-1/a.png?token=x#frag')
        ?.path,
    ).toBe('stu-1/a.png');
  });

  it('accepts an object sitting at the bucket root, but never a traversal path', () => {
    expect(parseSignedUploadUrl(
      'https://proj.supabase.co/storage/v1/object/sign/uploads/only-bucket',
    )).toEqual({ bucket: 'uploads', path: 'only-bucket' });
  });

  it('returns null for anything that is not a signed storage URL', () => {
    for (const value of [
      '',
      null,
      undefined,
      'data:image/png;base64,AAAA',
      'blob:https://app.example/1234',
      'https://cdn.example.com/book.pdf',
      'https://proj.supabase.co/storage/v1/object/public/uploads/stu-1/a.png',
      'https://proj.supabase.co/storage/v1/object/sign/uploads/stu-1/../../etc/passwd',
    ]) {
      expect(parseSignedUploadUrl(value as string)).toBeNull();
    }
  });
});

describe('reading the expiry', () => {
  it('reads exp out of the token', () => {
    expect(signedUploadExpiry(signedUrl('stu-1/a.png', 1900000000))).toBe(1900000000 * 1000);
  });

  it('says nothing when there is no readable token', () => {
    expect(signedUploadExpiry(signedUrl('stu-1/a.png'))).toBeNull();
    expect(signedUploadExpiry('https://proj.supabase.co/storage/v1/object/sign/uploads/x?token=nope')).toBeNull();
  });

  it('flags an expired signature and keeps a live one', () => {
    const expired = signedUrl('stu-1/a.png', 1_600_000_000);
    const live = signedUrl('stu-1/a.png', 1_900_000_000);
    expect(isExpiredSignedUploadUrl(expired, 1_700_000_000_000)).toBe(true);
    expect(isExpiredSignedUploadUrl(live, 1_700_000_000_000)).toBe(false);
  });

  it('never calls a plain URL expired', () => {
    expect(isExpiredSignedUploadUrl('https://cdn.example.com/a.png')).toBe(false);
    expect(isExpiredSignedUploadUrl('')).toBe(false);
  });
});
