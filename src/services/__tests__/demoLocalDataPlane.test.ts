/**
 * @vitest-environment jsdom
 *
 * "THE DEMO NEVER TOUCHES THE DATABASE" — asserted, not hoped.
 *
 * Every earlier version of the demo was, at bottom, a promise that Postgres
 * would accept ~5,000 rows: the ledger table existed, `institute_designation`
 * allowed its values, the request finished inside the serverless deadline, and
 * `profiles_school_connect_id_format` accepted its School-Connect codes. Each
 * promise was broken by a different rule, and each break surfaced to the visitor
 * as the same thing: pressing a name did nothing.
 *
 * So this test is deliberately hostile. The storage mode says 'supabase' (the
 * real production mode), and `getSupabase()` throws if anything calls it. The
 * demo must still read, write, delete, audit and search — entirely from memory.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseCalls = vi.hoisted(() => ({ count: 0 }));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'supabase',
  isDemoSessionActive: () => false,
  clearDemoArtifacts: () => {},
  isSupabaseConfigured: () => true,
  getSupabaseUrl: () => 'https://school-connect.test.supabase.co',
  getSupabaseAnonKey: () => 'anon-key',
  isFirebaseConfigured: () => false,
}));

vi.mock('../../lib/supabase', () => ({
  // Any real query would have to start here, so counting these calls proves the
  // demo got through its screens without a database — and returning `null`
  // (exactly what an unconfigured project gives) means a leaked call cannot
  // quietly reach the network either.
  getSupabase: () => {
    supabaseCalls.count += 1;
    return null;
  },
  subscribeToChatMessages: () => () => {},
  subscribeToNewChannels: () => () => {},
}));

import {
  deleteRowResult,
  fetchCollection,
  fetchMyChannels,
  findProfileDirectory,
  logAdminAction,
  upsertCollectionResult,
} from '../dataService';
import { clearDemoStore, ensureDemoStore, readDemoTable } from '../../lib/demoLocalStore';

const OWNER = 'real-owner-uid';

beforeEach(() => {
  clearDemoStore();
  localStorage.clear();
  supabaseCalls.count = 0;
});

describe('a loaded demo answers every call itself', () => {
  beforeEach(() => {
    ensureDemoStore(OWNER);
  });

  it('reads the roster without a database', async () => {
    // `currentUser` is the collection key that maps to the `profiles` table.
    const profiles = await fetchCollection<Record<string, unknown>>('currentUser');
    expect(profiles.length).toBeGreaterThan(300);
    expect(profiles.every((row) => String(row.id).startsWith('demo_'))).toBe(true);
    expect(supabaseCalls.count).toBe(0);
  });

  it('honours an equality filter exactly like the SQL it replaces', async () => {
    const teachers = await fetchCollection<Record<string, unknown>>('currentUser', { role: 'teacher' });
    expect(teachers.length).toBeGreaterThan(5);
    for (const teacher of teachers) expect(teacher.role).toBe('teacher');
  });

  it('accepts a write and keeps it for the rest of the session', async () => {
    const before = (readDemoTable('tests') || []).length;
    const result = await upsertCollectionResult('tests', [
      { id: 'demo_new_paper', title: 'Chapter test — self made', subject: 'Physics' },
    ]);
    expect(result.ok).toBe(true);
    expect((readDemoTable('tests') || []).length).toBe(before + 1);
    expect(supabaseCalls.count).toBe(0);
  });

  it('deletes a row locally, so it cannot reappear on the next render', async () => {
    const [first] = readDemoTable('chat_messages') || [];
    expect(first).toBeTruthy();
    const result = await deleteRowResult('chatMessages', String(first.id));
    expect(result.ok).toBe(true);
    expect((readDemoTable('chat_messages') || []).some((row) => row.id === first.id)).toBe(false);
    expect(supabaseCalls.count).toBe(0);
  });

  it('records an admin action in the demo audit trail', async () => {
    const before = (readDemoTable('audit_logs') || []).length;
    await logAdminAction('student.suspend', 'profiles', 'demo_x', null, { status: 'suspended' }, 'demo_admin');
    const rows = readDemoTable('audit_logs') || [];
    expect(rows.length).toBe(before + 1);
    expect(rows[rows.length - 1].action).toBe('student.suspend');
    expect(supabaseCalls.count).toBe(0);
  });

  it('shows the demo staff in the directory — never real people', async () => {
    const staff = await findProfileDirectory('teacher', '');
    expect(staff.length).toBeGreaterThan(5);
    for (const person of staff) {
      expect(person.id.startsWith('demo_')).toBe(true);
      expect(person.schoolConnectId).toMatch(/^SC-TCH-\d{8}$/);
    }
    const searched = await findProfileDirectory('teacher', staff[0].name.split(' ')[0]);
    expect(searched.some((person) => person.id === staff[0].id)).toBe(true);
    expect(supabaseCalls.count).toBe(0);
  });

  it('hands chat to the school in this browser', async () => {
    const channels = await fetchMyChannels();
    expect(channels.length).toBeGreaterThan(0);
    expect(supabaseCalls.count).toBe(0);
  });
});

describe('with no demo loaded, nothing is intercepted', () => {
  it('falls through to the real data layer', async () => {
    // `readDemoTable` answers `null` (not `[]`) when no demo is loaded, which is
    // what keeps a real account's screens from silently emptying out.
    expect(readDemoTable('profiles')).toBeNull();
    const rows = await fetchCollection<Record<string, unknown>>('currentUser');
    expect(rows).toEqual([]);
    // …and it really did fall through to the real layer (which found no client).
    expect(supabaseCalls.count).toBeGreaterThan(0);
  });
});
