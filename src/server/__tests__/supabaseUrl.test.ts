import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalizeSupabaseProjectUrl } from '../supabaseUrl';

describe('normalizeSupabaseProjectUrl', () => {
  it('leaves a project-root URL unchanged', () => {
    expect(normalizeSupabaseProjectUrl('https://project.supabase.co')).toBe(
      'https://project.supabase.co'
    );
  });

  it('strips the REST endpoint suffix shown in the Supabase dashboard', () => {
    expect(normalizeSupabaseProjectUrl(' https://project.supabase.co/rest/v1/ ')).toBe(
      'https://project.supabase.co'
    );
  });

  it('removes trailing slashes from a project-root URL', () => {
    expect(normalizeSupabaseProjectUrl('https://project.supabase.co///')).toBe(
      'https://project.supabase.co'
    );
  });

  it('handles an unset URL', () => {
    expect(normalizeSupabaseProjectUrl(undefined)).toBe('');
    expect(normalizeSupabaseProjectUrl('   ')).toBe('');
  });
});

describe('server Supabase Storage URL handling', () => {
  const server = readFileSync('server.ts', 'utf8');

  it('normalizes the configured URL before both upload and signed-link requests', () => {
    const uploadStart = server.indexOf("app.post(\n  '/api/uploads'");
    const signedStart = server.indexOf("app.get('/api/uploads/signed'");
    expect(uploadStart).toBeGreaterThanOrEqual(0);
    expect(signedStart).toBeGreaterThan(uploadStart);

    const uploadRoute = server.slice(uploadStart, signedStart);
    const signedRoute = server.slice(signedStart);
    expect(uploadRoute).toContain('const url = normalizeSupabaseProjectUrl(');
    expect(uploadRoute).toContain('`${url}/storage/v1/object/${bucket}/${objectPath}`');
    expect(signedRoute).toContain('const url = normalizeSupabaseProjectUrl(');
    expect(signedRoute).toContain('createSignedUploadUrl(url, key, bucket, objectPath');
  });

  it('keeps raw Storage diagnostics in server logs instead of the user-facing error', () => {
    expect(server).toContain("console.warn('[uploads] Supabase Storage rejected upload:'");
    expect(server).toContain('The file could not be uploaded right now. Please try again later.');
    expect(server).not.toContain('Storage upload failed: ${detail}');
  });
});
