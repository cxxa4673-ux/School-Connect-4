// @vitest-environment jsdom
/**
 * "Is page par login server nahi hai" — visitor-facing deployment verdict.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * The 2026-09-12 incident ("Gmail/number par OTP band") was not a provider
 * problem: the visitor was on an old project URL with NO backend, so every
 * code-sending path 404'd and the app silently booted into local mode. A normal
 * looking login card, a working-looking "Send code", and a code that could never
 * arrive. The boot probe already detects it (a 404 from the app's own config
 * endpoint is a verdict, not a hiccup) — these tests pin that the VISITOR is
 * told, and that a healthy deployment never sees the notice.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';

const notice = {
  backendMissing: false,
  origin: 'https://school-connect-4-bvtv.vercel.app',
};

vi.mock('../../lib/config', () => ({
  isBackendMissing: () => notice.backendMissing,
}));

import { DeploymentNotice } from '../../components/auth/DeploymentNotice';
import { getProductionAppUrl } from '../../lib/appUrl';

function setOrigin(origin: string) {
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { ...window.location, origin, href: `${origin}/` },
  });
}

beforeEach(() => {
  notice.backendMissing = false;
  setOrigin(notice.origin);
});

afterEach(() => {
  cleanup();
});

describe('DeploymentNotice', () => {
  it('renders nothing on a healthy deployment', () => {
    const { container } = render(<DeploymentNotice />);
    expect(container.textContent).toBe('');
  });

  it('explains the dead end instead of letting the visitor wait for a code', () => {
    notice.backendMissing = true;
    setOrigin('https://school-connect-4.vercel.app'); // the stale project URL
    render(<DeploymentNotice />);

    const text = document.body.textContent || '';
    expect(text).toMatch(/purane address/i);
    expect(text).toMatch(/code/i);
    // It must never blame the visitor or suggest a retry that cannot work.
    expect(text).not.toMatch(/try again|dobara koshish/i);
  });

  it('points at the real deployment when the visitor is not already on it', () => {
    notice.backendMissing = true;
    setOrigin('https://school-connect-4.vercel.app');
    render(<DeploymentNotice />);

    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe(getProductionAppUrl());
    expect(link.textContent).toBe(getProductionAppUrl().replace(/^https?:\/\//, ''));
  });

  it('does not link to itself when the app IS on the known-good address', () => {
    notice.backendMissing = true;
    setOrigin(getProductionAppUrl());
    render(<DeploymentNotice />);

    expect(screen.queryByRole('link')).toBeNull();
    expect(document.body.textContent).toMatch(/login server nahi/i);
  });

  it('keeps deployment internals out of the copy (no env vars, no endpoints)', () => {
    notice.backendMissing = true;
    setOrigin('https://school-connect-4.vercel.app');
    render(<DeploymentNotice />);

    const text = document.body.textContent || '';
    for (const leak of ['VITE_', '/api/', 'Supabase', 'Firebase', 'vercel.app/api']) {
      expect(text).not.toContain(leak);
    }
  });
});
