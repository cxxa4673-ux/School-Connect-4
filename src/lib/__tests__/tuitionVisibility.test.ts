/**
 * @vitest-environment jsdom
 *
 * THE TUITION IS A REAL, VISIBLE ENTITY.
 *
 * WHAT THIS PINS
 * --------------
 * 1. THREE LISTING LEVELS. A tuition is never HIDDEN: at worst it is private
 *    (its own students see it, the SC code finds it), it can list itself, and
 *    the platform can verify it. The VERIFIED badge is the platform's
 *    endorsement — it is NOT the price of being visible.
 * 2. THE OWNER IS IN THE FACULTY LIST. A one-person tuition is one teacher.
 * 3. A SELF-LISTED TUITION IS VISIBLE WITHOUT THE BADGE — the directory does
 *    not hide it, it just does not endorse it.
 */
import { describe, expect, it } from 'vitest';
import type { UserProfile } from '../../types';
import {
  LISTING_STATUSES,
  isPubliclyListed,
  isUnderReview,
  isVerifiedListing,
} from '../listing';
import { facultyCountWithOwner, facultyRosterWithOwner } from '../faculty';

const owner: UserProfile = {
  id: 'u-owner',
  name: 'Ravi Verma',
  email: 'ravi@vermaclasses.in',
  role: 'institution_admin',
  accountType: 'institution',
  instituteDesignation: 'teacher',
  schoolConnectId: 'SC-INS-9001',
  institutionId: 'SC-INS-9001',
  institutionName: 'Verma Classes',
  avatar: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('the listing has three levels', () => {
  it('knows every level the platform supports', () => {
    expect([...LISTING_STATUSES]).toEqual(['off', 'listed', 'pending', 'approved', 'rejected']);
  });

  it('keeps a private tuition OUT of the public directory', () => {
    expect(isPubliclyListed('off')).toBe(false);
    expect(isVerifiedListing('off')).toBe(false);
  });

  it('puts a self-listed tuition IN the directory, without the badge', () => {
    expect(isPubliclyListed('listed')).toBe(true);
    expect(isVerifiedListing('listed')).toBe(false);
  });

  it('keeps an under-review tuition visible', () => {
    expect(isUnderReview('pending')).toBe(true);
    expect(isPubliclyListed('pending')).toBe(false);
  });

  it('gives only the platform-approved tuition the VERIFIED badge', () => {
    expect(isPubliclyListed('approved')).toBe(true);
    expect(isVerifiedListing('approved')).toBe(true);
  });

  it('never reads an unknown status as listed', () => {
    expect(isPubliclyListed(undefined)).toBe(false);
    expect(isPubliclyListed(null)).toBe(false);
    expect(isPubliclyListed('something-else')).toBe(false);
    expect(isVerifiedListing('rejected')).toBe(false);
  });
});

describe('the owner is on the faculty list of their own tuition', () => {
  it('appears with their name', () => {
    const roster = facultyRosterWithOwner({ enrolledTeachers: [] }, owner);
    expect(roster.map((r) => r.name)).toEqual(['Ravi Verma']);
    expect(roster[0].isOwner).toBe(true);
  });

  it('counts as a teacher', () => {
    expect(facultyCountWithOwner({ enrolledTeachers: [] }, owner)).toBe(1);
  });

  it('sits next to the teachers the owner hired', () => {
    const roster = facultyRosterWithOwner(
      {
        enrolledTeachers: [
          { teacherId: 'SC-TCH-4821', teacherName: 'Asha Menon', addedAt: '2026-02-01T00:00:00.000Z' },
        ],
      },
      owner
    );
    expect(roster).toHaveLength(2);
    expect(facultyCountWithOwner(
      {
        enrolledTeachers: [
          { teacherId: 'SC-TCH-4821', teacherName: 'Asha Menon', addedAt: '2026-02-01T00:00:00.000Z' },
        ],
      },
      owner
    )).toBe(2);
  });
});
