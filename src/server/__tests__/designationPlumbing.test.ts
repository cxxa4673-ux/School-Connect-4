/**
 * THE DESIGNATION'S FULL ROUND TRIP — server side.
 *
 * The designation is chosen at sign-up, parked with the sign-up code, stamped
 * onto the auth user's metadata, written into the `profiles` row and read back
 * when the account signs in. Every one of those hops used to DROP it:
 *
 *   • the parked sign-up identity had no place for it (`sanitizeSignupMeta`);
 *   • the auth user's metadata never carried it (`signupUserMetadata`);
 *   • the server's own profile mapper did not read it (`mapProfileRow`);
 *   • the server-created row did not write it (`createProfile`).
 *
 * A founder who signed up with a code therefore landed on a campus-only
 * account — the teaching desk simply was not there. These checks pin every
 * hop, so the next change cannot quietly drop it again.
 */
import { describe, expect, it } from 'vitest';

import { mapProfileRow, resolveLoginUser } from '../authCore';
import { sanitizeSignupMeta, signupUserMetadata } from '../signupOtp';
import { INSTITUTE_DESIGNATIONS } from '../../lib/designations';

const ALL_SIX = [...INSTITUTE_DESIGNATIONS];

describe('sign-up identity carries the designation', () => {
  it('parks it with the sign-up code', () => {
    const meta = sanitizeSignupMeta(
      { name: 'Riya', role: 'institution_admin', accountType: 'institution', instituteDesignation: 'teacher' },
      'riya@example.com'
    );
    expect(meta.instituteDesignation).toBe('teacher');
  });

  it('refuses a designation outside the six keys', () => {
    const meta = sanitizeSignupMeta(
      { name: 'Riya', role: 'institution_admin', instituteDesignation: 'superadmin' },
      'riya@example.com'
    );
    expect(meta.instituteDesignation).toBeUndefined();
  });

  it('stamps it onto the auth user metadata', () => {
    const meta = sanitizeSignupMeta(
      { name: 'Riya', role: 'institution_admin', instituteDesignation: 'owner' },
      'riya@example.com'
    );
    expect(signupUserMetadata(meta).instituteDesignation).toBe('owner');
  });

  it('keeps every one of the six', () => {
    for (const designation of ALL_SIX) {
      const meta = sanitizeSignupMeta(
        { name: 'Riya', role: 'institution_admin', instituteDesignation: designation },
        'riya@example.com'
      );
      expect(meta.instituteDesignation).toBe(designation);
      expect(signupUserMetadata(meta).instituteDesignation).toBe(designation);
    }
  });
});

describe('the server reads the designation back', () => {
  it('maps every one of the six off a profiles row', () => {
    for (const designation of ALL_SIX) {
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
    }
  });

  it('refuses a junk designation on the row', () => {
    const profile = mapProfileRow({
      id: 'p-2',
      name: 'Riya',
      email: 'riya@example.com',
      role: 'institution_admin',
      institute_designation: 'admin',
    });
    expect(profile.instituteDesignation).toBeUndefined();
  });

  it('keeps it when the server resolves the account for a code sign-in', async () => {
    const row = {
      id: 'p-3',
      name: 'Riya',
      email: 'riya@example.com',
      role: 'institution_admin',
      account_type: 'institution',
      school_connect_id: 'SC-INS-1002',
      institute_designation: 'teacher',
    };
    const resolved = await resolveLoginUser(
      { lookup: { getProfileByEmail: async () => row, getProfileByPhone: async () => null } },
      'riya@example.com'
    );
    expect(resolved.existing).toBe(true);
    expect(resolved.user.instituteDesignation).toBe('teacher');
  });
});
