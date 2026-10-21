/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import type { UserProfile } from '../../types';

/**
 * The School tools (Library, Book store, AI tools, institute directory) render
 * inside the campus console, but they wear the skin of the VIEWER:
 *
 *   • a designation that teaches (owner / teacher / director) is faculty too —
 *     these are the tools they live in, so the desk sheet stays;
 *   • principal / coordinator / administrator never open the faculty desk, so
 *     the same screens must read as console tabs.
 *
 * The class is the entire mechanism — `.inst-campus` carries the palette
 * remap — so this test asserts the host emits it for exactly the right
 * accounts, including the legacy admin row that carries no designation.
 */
const state = vi.hoisted(() => ({
  currentUser: null as unknown as UserProfile,
}));

vi.mock('../../context/AppContext', () => ({
  useApp: () => ({ ...state }),
}));

import InstitutionEmbeddedScreen from '../../components/institution/InstitutionEmbeddedScreen';

const admin = (instituteDesignation?: string): UserProfile =>
  ({
    id: 'u1',
    name: 'Ananya Roy',
    email: 'office@apex.in',
    role: 'institution_admin',
    accountType: 'institution',
    schoolConnectId: 'SC-INS-0001',
    avatar: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...(instituteDesignation ? { instituteDesignation } : {}),
  } as UserProfile);

const root = () => document.querySelector('[data-testid="institution-embedded"]')!;

describe('School tools follow the designation, not the screen', () => {
  beforeEach(() => cleanup());

  it.each(['principal', 'coordinator', 'administrator'])(
    'gives a %s the campus skin',
    (designation) => {
      state.currentUser = admin(designation);
      render(<InstitutionEmbeddedScreen view="ncert"><div /></InstitutionEmbeddedScreen>);
      expect(root().className).toContain('gb-portal');
      expect(root().className).toContain('inst-embedded');
      expect(root().className).toContain('inst-campus');
    },
  );

  it.each(['owner', 'teacher', 'director'])(
    'keeps the desk sheet for a %s, whose tools these are',
    (designation) => {
      state.currentUser = admin(designation);
      render(<InstitutionEmbeddedScreen view="ncert"><div /></InstitutionEmbeddedScreen>);
      expect(root().className).toContain('gb-portal');
      expect(root().className).not.toContain('inst-campus');
    },
  );

  it('treats an admin row with no designation as campus, like the matrix does', () => {
    state.currentUser = admin();
    render(<InstitutionEmbeddedScreen view="book-store"><div /></InstitutionEmbeddedScreen>);
    expect(root().className).toContain('inst-campus');
  });
});
