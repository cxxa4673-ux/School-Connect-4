// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  user: {
    id: 'auth-real-student-42',
    email: 'riya.student@example.com',
    user_metadata: {
      name: 'Riya Student',
      role: 'student',
      targetExam: 'NEET',
      standardClass: 'Class 12',
    },
  },
}));

vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'supabase',
  isSupabaseConfigured: () => true,
  isFirebaseConfigured: () => false,
  isServerEmailAvailable: () => false,
  getSupabaseUrl: () => 'https://school-connect.test.supabase.co',
}));

vi.mock('../../lib/supabase', () => ({
  getSupabase: () => ({
    auth: {
      signInWithPassword: vi.fn(async () => ({
        data: { user: state.user, session: { user: state.user } },
        error: null,
      })),
    },
    rpc: vi.fn(async () => {
      throw new Error('profile RPC temporarily unavailable');
    }),
    from: vi.fn(() => {
      throw new Error('profile table temporarily unavailable');
    }),
  }),
  createEphemeralAuthClient: vi.fn(),
}));

vi.mock('../../services/dataService', () => ({
  upsertCollection: vi.fn(async () => {}),
}));

import { buildProfileHydrationFallback, signin } from '../../services/authService';

describe('authenticated identity fallback', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('returns a usable real-uid profile after valid sign-in even when profile hydration fails', async () => {
    const result = await signin('riya.student@example.com', 'ValidPassword123!');

    expect(result.ok).toBe(true);
    expect(result.user).toMatchObject({
      id: state.user.id,
      email: state.user.email,
      name: 'Riya Student',
      role: 'student',
      targetExam: 'NEET',
      standardClass: 'Class 12',
      profileHydrationPending: true,
    });
    expect(result.user?.schoolConnectId).toMatch(/^SC-STU-\d{4}$/);
  });

  it('is deterministic and never borrows a cached profile from another account', () => {
    localStorage.setItem(
      'sc_currentUser',
      JSON.stringify({
        id: 'somebody-else',
        email: 'other@example.com',
        name: 'Other Person',
        role: 'teacher',
        schoolConnectId: 'SC-TCH-9999',
      })
    );

    const first = buildProfileHydrationFallback(state.user.id, state.user.email, state.user.user_metadata);
    const second = buildProfileHydrationFallback(state.user.id, state.user.email, state.user.user_metadata);

    expect(first.id).toBe(state.user.id);
    expect(first.name).toBe('Riya Student');
    expect(first.role).toBe('student');
    expect(second.schoolConnectId).toBe(first.schoolConnectId);
  });
});
