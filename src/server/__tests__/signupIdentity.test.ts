/**
 * The identity a visitor TYPED must survive the email-code signup.
 *
 * The live symptom: "teacher ka account banaya, student ban gaya". The confirm
 * route's non-privileged branch created the profile through the shared login
 * resolver, which hardcoded `role: 'student'`, a name guessed from the email
 * local part and a student ID (`SC-STU-…`) — while the identity the visitor had
 * typed sat parked next to the code, unused.
 *
 * Two rules are pinned here:
 *   1. CREATING a profile uses the typed identity (role, name, exam, extras) and
 *      the ID prefix follows the role — the app's validators and every
 *      role-gated screen key off that prefix.
 *   2. An EXISTING account is never renamed or re-roled by a later signup attempt
 *      with the same address (one email = one account).
 */
import { describe, expect, it } from 'vitest';
import { resolveLoginUser, type ProfileLookup } from '../authCore';

const identity = {
  name: 'Meera Iyer',
  role: 'teacher',
  accountType: 'institution',
  targetExam: 'NEET UG',
  standardClass: 'Class 11',
  subject: 'Physics',
  qualifications: 'M.Sc, B.Ed',
  experience: '6 years',
  designation: 'Principal',
  city: 'Kolkata',
  institutionName: 'Sunrise Academy',
};

describe('signup identity survives the code confirm', () => {
  it('makes distinct crypto-suffixed profile IDs for signups in the same millisecond', async () => {
    const now = 1_781_000_000_000;
    const created = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        resolveLoginUser({ lookup: null }, `student${i}@example.com`, now)
      )
    );
    const ids = created.map(({ user }) => user.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^user_otp_1781000000000_[a-f0-9]{24}$/.test(id))).toBe(true);
    expect(created.every(({ user }) => user.createdAt === new Date(now).toISOString())).toBe(true);
  });

  it('a teacher signup creates a TEACHER profile with a teacher ID', async () => {
    const { user, existing } = await resolveLoginUser({ lookup: null }, 'meera@example.com', 1, identity);
    expect(existing).toBe(false);
    expect(user.role).toBe('teacher');
    expect(user.name).toBe('Meera Iyer');
    expect(user.schoolConnectId).toMatch(/^SC-TCH-\d{8}$/);
    expect(user.targetExam).toBe('NEET UG');
  });

  it('every role gets its own ID prefix (the app keys off it)', async () => {
    const prefixes: Array<[string, string]> = [
      ['parent', 'SC-PAR-'],
      ['teacher', 'SC-TCH-'],
      ['institution_admin', 'SC-INS-'],
      ['student', 'SC-STU-'],
    ];
    for (const [role, prefix] of prefixes) {
      const { user } = await resolveLoginUser({ lookup: null }, `${role}@example.com`, 1, {
        role,
        name: 'Someone',
      });
      expect(user.schoolConnectId.startsWith(prefix)).toBe(true);
    }
  });

  it('carries the optional extras the form collected, and nothing it did not', async () => {
    const { user } = await resolveLoginUser({ lookup: null }, 'meera@example.com', 1, identity);
    expect(user.subject).toBe('Physics');
    expect(user.qualifications).toBe('M.Sc, B.Ed');
    expect(user.experience).toBe('6 years');
    expect(user.designation).toBe('Principal');
    expect(user.city).toBe('Kolkata');
    expect(user.institutionName).toBe('Sunrise Academy');
    expect(user.standardClass).toBe('Class 11');
    expect(user.accountType).toBe('institution');

    const bare = await resolveLoginUser({ lookup: null }, 'x@example.com', 1, { role: 'student' });
    expect(bare.user.subject).toBeUndefined();
    expect(bare.user.name).toBe('x'); // no typed name → the old local-part guess
  });

  it('an EXISTING account is never renamed or re-roled', async () => {
    const lookup: ProfileLookup = {
      getProfileByEmail: async () => ({
        id: 'u1',
        name: 'Original Parent',
        email: 'parent@example.com',
        role: 'parent',
        account_type: 'independent',
        school_connect_id: 'SC-PAR-1111',
      }),
    };
    const { user, existing } = await resolveLoginUser(
      { lookup },
      'parent@example.com',
      1,
      { name: 'Imposter Student', role: 'student' }
    );
    expect(existing).toBe(true);
    expect(user.name).toBe('Original Parent');
    expect(user.role).toBe('parent');
    expect(user.schoolConnectId).toBe('SC-PAR-1111');
  });

  it('returns the ID that actually persisted after a collision', async () => {
    const lookup: ProfileLookup = {
      getProfileByEmail: async () => null,
      createProfile: async (profile) => ({ ...profile, schoolConnectId: 'SC-TCH-12345678' }),
    };
    const result = await resolveLoginUser({ lookup }, 'meera@example.com', 1, identity);
    expect(result.user.schoolConnectId).toBe('SC-TCH-12345678');
  });

  it('does not issue a new account when its profile cannot be saved', async () => {
    const lookup: ProfileLookup = {
      getProfileByEmail: async () => null,
      createProfile: async () => { throw new Error('Profile could not be saved.'); },
    };
    await expect(resolveLoginUser({ lookup }, 'meera@example.com', 1, identity))
      .rejects.toThrow('Profile could not be saved.');
  });

  it('a login without an identity patch behaves exactly as before', async () => {
    const { user } = await resolveLoginUser({ lookup: null }, 'someone@example.com', 1);
    expect(user.role).toBe('student');
    expect(user.schoolConnectId).toMatch(/^SC-STU-\d{8}$/);
  });
});

/**
 * Source pins: the confirm route must actually PASS the parked identity, and the
 * ID prefix helper must stay in step with the role union. A refactor that drops
 * either silently reintroduces "teacher bana student".
 */
describe('confirm route wiring (source pins)', () => {
  const read = (file: string) => {
    const fs = require('node:fs') as typeof import('node:fs');
    const path = require('node:path') as typeof import('node:path');
    return fs.readFileSync(path.join(process.cwd(), file), 'utf8') as string;
  };

  it('passes the parked meta into resolveLoginUser in the non-privileged branch', () => {
    const server = read('server.ts');
    const route = server.slice(
      server.indexOf("app.post('/api/auth/confirm-signup-otp'"),
      server.indexOf("app.post('/api/auth/resend-verification'")
    );
    expect(route).toContain('name: recoveredMeta.name');
    expect(route).toContain('role: recoveredMeta.role');
    // Both halves (local create + Supabase metadata) read the SAME recovered meta.
    expect(route).toContain('signupUserMetadata(recoveredMeta)');
    expect(route.match(/const recoveredMeta = entry\?\.meta \?\? sanitizeSignupMeta\(metaSource, cleanEmail\);/g)).toHaveLength(1);
  });
});
