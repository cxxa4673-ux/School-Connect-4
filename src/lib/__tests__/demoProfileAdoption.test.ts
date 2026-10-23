import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { planRealProfileAdoption, type DemoSession } from '../demoSession';

/**
 * A demo lens must survive every auth re-hydration.
 *
 * The observed bug: inside a demo, switching browser tabs woke Supabase, which
 * re-hydrated the OWNER's profile; the owner's own student dashboard painted
 * for a beat and then the stored lens restored itself. The visitor read that
 * flash as "mera account refresh ho gaya".
 *
 * `planRealProfileAdoption` is the single decision every hydration path now
 * goes through, so the rule is pinned here instead of inside one promise chain.
 */
const session = (ownerId: string, lens: DemoSession['lens'] = 'teacher'): DemoSession => ({
  lens,
  ownerId,
  institutionCode: 'DEMO-ABC123',
  schoolName: 'Sunrise Public School (Demo)',
  personaId: `demo_abc_teacher`,
});

describe('planRealProfileAdoption', () => {
  it('keeps the persona when the owner’s own profile arrives (token refresh)', () => {
    expect(
      planRealProfileAdoption({
        personaOnScreen: true,
        ownerId: 'user_owner',
        realId: 'user_owner',
        stored: session('user_owner'),
      }),
    ).toBe('keep-persona');
  });

  it('keeps the persona even when storage is unavailable and the owner is unknown', () => {
    expect(
      planRealProfileAdoption({
        personaOnScreen: true,
        ownerId: '',
        realId: 'user_owner',
        stored: null,
      }),
    ).toBe('keep-persona');
  });

  it('drops the persona when a DIFFERENT account signs in', () => {
    expect(
      planRealProfileAdoption({
        personaOnScreen: true,
        ownerId: 'user_owner',
        realId: 'user_someone_else',
        stored: session('user_owner'),
      }),
    ).toBe('take-real');
  });

  it('reseats the stored lens on a reload, before the real dashboard paints', () => {
    expect(
      planRealProfileAdoption({
        personaOnScreen: false,
        ownerId: '',
        realId: 'user_owner',
        stored: session('user_owner', 'admin'),
      }),
    ).toBe('restore-lens');
  });

  it('never restores another account’s lens', () => {
    expect(
      planRealProfileAdoption({
        personaOnScreen: false,
        ownerId: '',
        realId: 'user_other',
        stored: session('user_owner'),
      }),
    ).toBe('take-real');
  });

  it('takes the real profile when no lens was ever stored', () => {
    expect(
      planRealProfileAdoption({
        personaOnScreen: false,
        ownerId: '',
        realId: 'user_owner',
        stored: null,
      }),
    ).toBe('take-real');
  });
});

describe('every profile-hydration path routes through the gate', () => {
  const source = readFileSync(path.resolve(__dirname, '../../context/AppContext.tsx'), 'utf8');

  it('hydrateSupabaseSession never calls setCurrentUser directly', () => {
    const start = source.indexOf('const hydrateSupabaseSession');
    const end = source.indexOf('const recoverPersistedSupabaseSession');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = source.slice(start, end);
    expect(body).not.toMatch(/setCurrentUser\(/);
    expect(body).toContain('adoptRealProfile(profile)');
    expect(body).toContain('adoptRealProfile(fallback)');
  });

  it('the gate itself is what decides, and it is used on boot and on retry', () => {
    // Boot (local restore), the boot fallback, the retry and the watchdogs all
    // go through the same helper — count them so a future refactor cannot drop
    // one path back to a raw setter.
    const uses = source.match(/adoptRealProfile\(/g) || [];
    // boot (local + Supabase eager + fallback), hydrate ×2, retry, 4 watchdogs
    expect(uses.length).toBeGreaterThanOrEqual(10);
    expect(source).not.toMatch(/setCurrentUser\(restored\)/);
    expect(source).not.toMatch(/setCurrentUser\(fb2\)/);
    expect(source).not.toMatch(/setCurrentUser\(fallback\)/);
    expect(source).not.toMatch(/setCurrentUser\(\s*buildProfileHydrationFallback/);
  });

  it('the EAGER Supabase boot path also adopts instead of setting the owner directly', () => {
    // This path sits outside `hydrateSupabaseSession` (it answers the first
    // getSession() before the spinner clears), so the first version of the fix
    // missed it: reloading while wearing a demo lens painted the owner's
    // dashboard once, then the lens restored itself.
    const start = source.indexOf('SUPABASE MODE — restore the persisted session EAGERLY');
    expect(start).toBeGreaterThan(-1);
    const end = source.indexOf('No Supabase session — check for a local fallback', start);
    expect(end).toBeGreaterThan(start);
    const body = source.slice(start, end);
    expect(body).not.toMatch(/setCurrentUser\(/);
    expect(body).toContain('adoptRealProfile(profile)');
  });
});
