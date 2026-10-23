/**
 * THE FACULTY LIST — who is on the staff of an institute.
 *
 * THE GAP THIS FIXES
 * ------------------
 * The roster (`institution.enrolledTeachers`) only ever held the teachers
 * the owner HIRED. The owner themselves was nowhere — so a tuition run by one
 * person showed "0 faculty members" on its own public page, its batch could
 * not be assigned to the person who actually teaches it, and the class-teacher
 * picker started empty.
 *
 * The owner is therefore derived INTO the roster (read time, never stored):
 * they cannot be removed from their own institute, and every surface — the
 * faculty tab, the picker, the public page, the count — agrees.
 */
import type { EnrolledTeacher, Institution, UserProfile } from '../types';
import { hasTeachCap } from './designations';

export interface FacultyRosterEntry {
  /** The roster key: the teacher's School-Connect ID. */
  id: string;
  name: string;
  subject: string;
  qualifications: string;
  experience: string;
  avatar: string;
  /** A one-line "how they are on the roster" note. */
  specialty: string;
  /** True for the owner (derived, not removable). */
  isOwner: boolean;
  /** True when the row came from a real onboarding (not a seeded showcase). */
  isReal: boolean;
}

/**
 * The key the owner's own entry is filed under.
 *
 * The owner's School-Connect ID IS their institute's code (an institute
 * account carries the SC-INS code), so it is the same key the roster uses for
 * everybody else. An account without one falls back to its uid.
 */
export function ownerFacultyKey(
  user: Pick<UserProfile, 'id' | 'schoolConnectId'> | null | undefined
): string {
  if (!user) return '';
  return String(user.schoolConnectId || user.id || '').trim();
}

/** True when the owner of this account teaches (so they are faculty too). */
export function ownerTeaches(
  user: Pick<UserProfile, 'role' | 'instituteDesignation'> | null | undefined
): boolean {
  return hasTeachCap(user, 'T1');
}

const dateLabel = (iso?: string): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * The faculty of an institute, with the owner folded in when they teach.
 *
 * The hired teachers keep their order (roster order); the owner is listed
 * first, because the owner is the person a student meets first.
 */
export function facultyRosterWithOwner(
  institution: Pick<Institution, 'enrolledTeachers'> | null | undefined,
  user: Pick<UserProfile, 'id' | 'name' | 'schoolConnectId' | 'role' | 'instituteDesignation' | 'subject' | 'qualifications' | 'experience' | 'avatar'> | null | undefined
): FacultyRosterEntry[] {
  const hired: FacultyRosterEntry[] = (institution?.enrolledTeachers || []).map((r: EnrolledTeacher) => ({
    id: r.teacherId,
    name: r.teacherName,
    subject: r.subject || 'Faculty',
    qualifications: r.qualifications || 'Details pending',
    experience: r.experience || '—',
    avatar: r.avatar || '',
    specialty: `Onboarded ${dateLabel(r.addedAt) || 'recently'}`,
    isOwner: false,
    isReal: true,
  }));

  if (!user || !ownerTeaches(user)) return hired;
  const key = ownerFacultyKey(user);
  if (!key) return hired;
  // The owner may already be on the roster (an institute that hired its own
  // owner — rare, but possible). Never list them twice.
  if (hired.some((h) => h.id === key)) return hired;
  return [
    {
      id: key,
      name: user.name || 'Owner',
      subject: user.subject || 'Faculty',
      qualifications: user.qualifications || 'Details pending',
      experience: user.experience || '—',
      avatar: user.avatar || '',
      specialty: 'Owner of this institute',
      isOwner: true,
      isReal: true,
    },
    ...hired,
  ];
}

/**
 * How many teachers this institute has.
 *
 * The owner counts when they teach — a one-person tuition is one teacher, not
 * zero.
 */
export function facultyCountWithOwner(
  institution: Pick<Institution, 'enrolledTeachers'> | null | undefined,
  user: Pick<UserProfile, 'id' | 'schoolConnectId' | 'role' | 'instituteDesignation'> | null | undefined
): number {
  const hired = (institution?.enrolledTeachers || []).length;
  if (!user || !ownerTeaches(user)) return hired;
  const key = ownerFacultyKey(user);
  if (!key) return hired;
  const already = (institution?.enrolledTeachers || []).some((r) => r.teacherId === key);
  return hired + (already ? 0 : 1);
}
