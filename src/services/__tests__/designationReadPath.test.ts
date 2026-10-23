// @vitest-environment jsdom
/**
 * THE DESIGNATION READ PATH.
 *
 * A designation only works if it survives the trip BACK from the database.
 * The write path was locked down (the server route + the DB trigger), but the
 * read path had a stale two-key allow-list ('teacher' | 'admin') — so a
 * 'director', 'coordinator', 'administrator', 'principal' or 'owner' row came
 * back as "no designation" and the account was silently treated as a legacy
 * principal: full campus, no teaching desk, the change gone after a reload.
 *
 * These tests pin the read path against the canonical six keys.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'supabase',
  isSupabaseConfigured: () => true,
  isFirebaseConfigured: () => false,
  isServerEmailAvailable: () => false,
  getSupabaseUrl: () => 'https://school-connect.test.supabase.co',
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => null,
  createEphemeralAuthClient: vi.fn(),
}));

vi.mock('../../firebaseClient', () => ({
  loadFirebaseAuth: vi.fn(async () => null),
  getPersistedFirebaseUser: vi.fn(async () => null),
  signOutOfFirebase: vi.fn(async () => undefined),
}));

vi.mock('../dataService', () => ({
  upsertCollection: vi.fn(async () => {}),
  insertNewProfileWithIdRetry: vi.fn(async (p: unknown) => p),
}));

import { mapProfileRow, metadataProfileExtras } from '../authService';
import { INSTITUTE_DESIGNATIONS } from '../../lib/designations';

const ALL_SIX = [...INSTITUTE_DESIGNATIONS];

describe('designation read path', () => {
  it('has exactly the six canonical designations', () => {
    expect(ALL_SIX).toEqual([
      'owner',
      'teacher',
      'director',
      'principal',
      'coordinator',
      'administrator',
    ]);
  });

  it.each(ALL_SIX)('keeps a %s designation on the profile row', (designation) => {
    const profile = mapProfileRow({
      id: 'p-1',
      name: 'Riya',
      email: 'riya@example.com',
      role: 'institution_admin',
      account_type: 'institution',
      school_connect_id: 'SC-INS-1001',
      institute_designation: designation,
    });
    expect(profile.instituteDesignation).toBe(designation);
  });

  it('keeps a legacy row without a designation empty (it means "principal")', () => {
    const profile = mapProfileRow({
      id: 'p-2',
      name: 'Legacy',
      email: 'legacy@example.com',
      role: 'institution_admin',
      account_type: 'institution',
      school_connect_id: 'SC-INS-1002',
    });
    expect(profile.instituteDesignation).toBeUndefined();
  });

  it('refuses a junk designation (a hand-edited row cannot invent one)', () => {
    for (const junk of ['superadmin', 'admin', 'TEACHER', '', 'owner; drop table']) {
      const profile = mapProfileRow({
        id: 'p-3',
        name: 'Junk',
        email: 'junk@example.com',
        role: 'institution_admin',
        account_type: 'institution',
        school_connect_id: 'SC-INS-1003',
        institute_designation: junk,
      });
      expect(profile.instituteDesignation).toBeUndefined();
    }
  });

  it('keeps a designation that came from the sign-up metadata', () => {
    for (const designation of ALL_SIX) {
      const extras = metadataProfileExtras({ instituteDesignation: designation });
      expect(extras.instituteDesignation).toBe(designation);
    }
  });

  it('refuses a junk designation in the sign-up metadata', () => {
    expect(metadataProfileExtras({ instituteDesignation: 'admin' }).instituteDesignation).toBeUndefined();
    expect(metadataProfileExtras({ institute_designation: 'root' }).instituteDesignation).toBeUndefined();
    expect(metadataProfileExtras({}).instituteDesignation).toBeUndefined();
  });
});
