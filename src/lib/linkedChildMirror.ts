/**
 * Linked-child mirror readers (LOCAL mode).
 *
 * Why this file exists: every study bucket in local mode is keyed per account
 * (`sc_syllabus_<uid>`, `sc_testAttempts_<uid>`, …), so a signed-in parent's
 * context state only ever holds the parent's OWN rows. Before this module the
 * parent dashboard rendered those own rows under the child's name (or zeros) —
 * the "mirror" was empty even with the child on the same device.
 *
 * These helpers resolve a linked child by School-Connect ID through the
 * on-device account registry and read that child's buckets straight from
 * localStorage. Same-device only, by construction: there is no server here to
 * ask. Supabase mode does not use this file at all (RLS + scoped queries
 * deliver the child's rows into context state instead).
 */
import type { SyllabusChapter, TestAttempt } from '../types';
import { findLocalProfileBySchoolConnectId } from '../services/authService';

export interface LinkedChildLocalSnapshot {
  /** Resolved child profile (id + name) — null when the code matches nothing. */
  child: { id: string; name: string; schoolConnectId: string } | null;
  /** The child's own syllabus tracker rows (`sc_syllabus_<childUid>`). */
  syllabus: SyllabusChapter[];
  /** The child's CBT attempts (`sc_testAttempts_<childUid>`). */
  testAttempts: TestAttempt[];
}

function readBucket<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`sc_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Resolve a child SC-ID (e.g. `SC-STU-4821`) to the on-device profile id, or
 * null when no account with that code registered on this device/browser.
 */
export function resolveLocalChildUid(childSchoolConnectId: string): string | null {
  const clean = (childSchoolConnectId || '').trim().toUpperCase();
  if (!clean) return null;
  try {
    return findLocalProfileBySchoolConnectId(clean)?.id || null;
  } catch {
    return null;
  }
}

/**
 * Read one linked child's local snapshot. Never throws; unknown codes and
 * unreadable buckets come back as empty arrays so the UI renders an honest
 * empty state instead of crashing.
 */
export function readLinkedChildLocalSnapshot(childSchoolConnectId: string): LinkedChildLocalSnapshot {
  const empty: LinkedChildLocalSnapshot = { child: null, syllabus: [], testAttempts: [] };
  const clean = (childSchoolConnectId || '').trim().toUpperCase();
  if (!clean) return empty;
  let profile: { id: string; name: string; schoolConnectId: string } | null = null;
  try {
    const hit = findLocalProfileBySchoolConnectId(clean);
    if (!hit) return empty;
    profile = { id: hit.id, name: hit.name, schoolConnectId: hit.schoolConnectId };
  } catch {
    return empty;
  }
  const syllabus = readBucket<SyllabusChapter[]>(`syllabus_${profile.id}`, []);
  const testAttempts = readBucket<TestAttempt[]>(`testAttempts_${profile.id}`, []);
  return {
    child: profile,
    syllabus: Array.isArray(syllabus) ? syllabus : [],
    testAttempts: Array.isArray(testAttempts) ? testAttempts : [],
  };
}
