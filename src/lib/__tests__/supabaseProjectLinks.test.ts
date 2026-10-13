import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRuntimeConfig } from '../config';
import {
  getExpectedSupabaseCallbackUrl,
  getRedirectMismatchHelp,
  googleRedirectUriChecklist,
  supabaseDashboardAuthProvidersUrl,
} from '../oauthErrors';

beforeEach(() => {
  resetRuntimeConfig();
  vi.stubEnv('VITE_SUPABASE_URL', '');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
});
afterEach(() => {
  vi.unstubAllEnvs();
  resetRuntimeConfig();
});

describe('Supabase project links', () => {
  it('uses this build’s URL for both OAuth and dashboard links, not another tenant', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://classroom-a.supabase.co/rest/v1/');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-test');
    expect(getExpectedSupabaseCallbackUrl()).toBe('https://classroom-a.supabase.co/auth/v1/callback');
    expect(supabaseDashboardAuthProvidersUrl()).toBe(
      'https://supabase.com/dashboard/project/classroom-a/auth/providers'
    );
    expect(googleRedirectUriChecklist({ firebaseAuthDomain: '' })[0].url).toBe(
      'https://classroom-a.supabase.co/auth/v1/callback'
    );

    vi.stubEnv('VITE_SUPABASE_URL', 'https://classroom-b.supabase.co');
    expect(supabaseDashboardAuthProvidersUrl()).toContain('/project/classroom-b/');
    expect(getExpectedSupabaseCallbackUrl()).toContain('classroom-b.supabase.co');
  });

  it('never invents a project URL when missing, local, custom-domain or malformed', () => {
    expect(getExpectedSupabaseCallbackUrl()).toBe('');
    expect(supabaseDashboardAuthProvidersUrl()).toBe('');
    expect(googleRedirectUriChecklist({ supabaseUrl: '', firebaseAuthDomain: '' })).toEqual([]);
    expect(getRedirectMismatchHelp('')).toContain('Set VITE_SUPABASE_URL');

    expect(supabaseDashboardAuthProvidersUrl('http://localhost:54321')).toBe('');
    expect(supabaseDashboardAuthProvidersUrl('https://api.my-school.example')).toBe('');
    expect(supabaseDashboardAuthProvidersUrl('https://project.supabase.co.evil.example')).toBe('');
    expect(getExpectedSupabaseCallbackUrl('javascript:alert(1)')).toBe('');
    expect(googleRedirectUriChecklist({ supabaseUrl: 'not-a-url', firebaseAuthDomain: '' })).toEqual([]);
  });

  it('wires the login-help link to the configured project with a generic dashboard fallback', () => {
    const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8');
    const login = read('src/components/auth/LoginPage.tsx');
    const oauth = read('src/lib/oauthErrors.ts');
    expect(login).toContain('supabaseDashboardAuthProvidersUrl(getSupabaseUrl())');
    expect(login).toContain("projectProvidersUrl || 'https://supabase.com/dashboard/projects'");
    expect(login + oauth).not.toContain('igntipwjfzrcyvzikjql');
  });
});
