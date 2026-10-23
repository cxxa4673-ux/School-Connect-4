/**
 * @vitest-environment jsdom
 */
/**
 * THE DEMO IS LOCAL — and these tests are the reason it can never regress into
 * "Load demo school kaam nahi kar raha" again.
 *
 * Four seeding-based versions failed, each on a different database rule:
 *   • the ledger table was missing,
 *   • `institute_designation` rejected `pgt`/`tgt`,
 *   • the seed outlived the serverless deadline,
 *   • `profiles_school_connect_id_format` rejected `SC-STU-…` with letters.
 *
 * None of those can touch this design: `demoLocalStore` builds the school with a
 * pure function and keeps it in memory. There is no request to time out, no
 * table to be missing and no constraint to violate. If a test below fails, the
 * demo has started depending on something external again.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearDemoStore,
  currentDemoSchool,
  demoPersonaFor,
  demoStoreLoaded,
  ensureDemoStore,
  isDemoId,
  readDemoTable,
  writeDemoTable,
} from '../demoLocalStore';
import { DEMO_LENSES } from '../demoSession';

const OWNER = 'real-owner-uid';

beforeEach(() => {
  clearDemoStore();
  localStorage.clear();
});

describe('the demo school is built, not fetched', () => {
  it('loads with no session, no network and no database', () => {
    expect(demoStoreLoaded()).toBe(false);
    const school = ensureDemoStore(OWNER);
    expect(school.profiles.length).toBeGreaterThan(300);
    expect(demoStoreLoaded()).toBe(true);
  });

  it('is deterministic: the same owner gets the same school', () => {
    const first = ensureDemoStore(OWNER);
    const ids = first.profiles.map((profile) => profile.id);
    clearDemoStore();
    const second = ensureDemoStore(OWNER);
    expect(second.profiles.map((profile) => profile.id)).toEqual(ids);
  });

  it('fills every table the screens read', () => {
    ensureDemoStore(OWNER);
    expect((readDemoTable('profiles') || []).length).toBeGreaterThan(300);
    expect((readDemoTable('institution_profile') || []).length).toBe(1);
    expect((readDemoTable('tests') || []).length).toBeGreaterThan(0);
    expect((readDemoTable('test_attempts') || []).length).toBeGreaterThan(0);
    expect((readDemoTable('chat_channels') || []).length).toBeGreaterThan(0);
    expect((readDemoTable('chat_messages') || []).length).toBeGreaterThan(0);
    expect((readDemoTable('teacher_attendance') || []).length).toBeGreaterThan(1000);
    expect((readDemoTable('teacher_assignments') || []).length).toBeGreaterThan(0);
    expect((readDemoTable('institution_timetable_slots') || []).length).toBeGreaterThan(0);
    expect((readDemoTable('audit_logs') || []).length).toBeGreaterThan(0);
  });

  it('answers a filter with the same `eq` semantics as the data layer', () => {
    ensureDemoStore(OWNER);
    const admins = readDemoTable('profiles', { role: 'institution_admin' }) || [];
    expect(admins.length).toBeGreaterThan(0);
    for (const row of admins) expect(row.role).toBe('institution_admin');
    expect(readDemoTable('profiles', { role: 'nobody' })).toEqual([]);
  });

  it('returns null for "no demo" so the real data layer still runs', () => {
    // The distinction matters: `[]` would make every real screen look empty.
    expect(readDemoTable('profiles')).toBeNull();
    expect(writeDemoTable('profiles', [{ id: 'x' }])).toBe(false);
  });

  it('every lens has a persona, so no button can answer "missing persona"', () => {
    ensureDemoStore(OWNER);
    for (const lens of DEMO_LENSES) {
      const persona = demoPersonaFor(lens);
      expect(persona, `${lens} has no persona`).toBeTruthy();
      expect(isDemoId(persona!.id)).toBe(true);
      expect(persona!.id.length).toBeGreaterThan(5);
    }
  });

  it('the school-connect codes pass the REAL format check', () => {
    const school = ensureDemoStore(OWNER);
    const accepted = /^SC-(STU|PAR|TCH|INS)-(?:\d{4}|\d{6}|\d{8})$/;
    for (const profile of school.profiles) {
      expect(accepted.test(profile.schoolConnectId), `${profile.schoolConnectId} is not a valid code`).toBe(true);
    }
    const codes = school.profiles.map((profile) => profile.schoolConnectId);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('the demo writes stay in the sandbox', () => {
    ensureDemoStore(OWNER);
    const before = (readDemoTable('tests') || []).length;
    expect(writeDemoTable('tests', [{ id: 'demo_extra', title: 'Mine' }])).toBe(true);
    expect((readDemoTable('tests') || []).length).toBe(before + 1);
    clearDemoStore();
    expect(readDemoTable('tests')).toBeNull();
  });

  it('a reload rebuilds from the stored session', () => {
    ensureDemoStore(OWNER);
    const count = currentDemoSchool()!.profiles.length;
    // Simulate a full page reload: memory is gone, the session survives.
    clearDemoStore();
    localStorage.setItem(
      'sc_demo_lens',
      JSON.stringify({
        lens: 'admin',
        ownerId: OWNER,
        institutionCode: 'DEMO-ABC123',
        schoolName: 'Sunrise Public School (Demo)',
        personaId: 'demo_x_staff_priya',
      })
    );
    expect(demoStoreLoaded()).toBe(true);
    expect(currentDemoSchool()!.profiles.length).toBe(count);
  });
});

describe('a demo left behind never follows the next login', () => {
  it('refuses to build a school for a different account', () => {
    // Someone used the demo, closed the tab, and a colleague signs in next.
    ensureDemoStore(OWNER);
    localStorage.setItem(
      'sc_demo_lens',
      JSON.stringify({
        lens: 'teacher',
        ownerId: OWNER,
        institutionCode: 'DEMO-ABC123',
        schoolName: 'Sunrise Public School (Demo)',
        personaId: 'demo_x_staff_arun',
      })
    );
    clearDemoStore();
    expect(demoStoreLoaded('another-account')).toBe(false);
    expect(currentDemoSchool('another-account')).toBeNull();
    // Nothing was built into memory, so the data layer (which reads memory only)
    // cannot serve that school to anyone.
    expect(readDemoTable('profiles')).toBeNull();
  });
});
