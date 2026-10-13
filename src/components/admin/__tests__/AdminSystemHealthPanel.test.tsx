/** @vitest-environment jsdom */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const diagnosticMocks = vi.hoisted(() => ({ fetchPlatformAdminDiagnostics: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'owner-1', email: 'owner@example.test', role: 'student' } }),
}));
vi.mock('../../../services/platformAdminDiagnosticsService', () => diagnosticMocks);

import { AdminSystemHealthPanel } from '../AdminSystemHealthPanel';

const makeResponse = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 503, json: async () => body });
const profile = { id: 'owner-1', email: 'owner@example.test', role: 'student' };

function makeDiagnostics() {
  return {
    checkedAt: '2026-10-09T08:01:00.000Z',
    checks: {
      database: { status: 'healthy', detail: 'A protected, metadata-only database query succeeded.', latencyMs: 21 },
      storage: { status: 'healthy', detail: 'Storage metadata responded; no object names or file contents were read.', latencyMs: 37 },
      authentication: {
        supabase: { status: 'configured', detail: 'Reports whether the server has Supabase URL and anon-key settings; no sign-in was attempted.' },
        firebase: { status: 'needs_configuration', detail: 'Reports Firebase browser-config presence only; no user sign-in was attempted.' },
      },
      payments: {
        razorpay: { status: 'not_configured', detail: 'Checks that both Razorpay server credentials are present; no payment or gateway request was made.' },
        upi: { status: 'configured', detail: 'Checks whether a direct UPI VPA is configured; this does not confirm a transfer.' },
        manual: { status: 'available', detail: 'Offline/manual settlement can be recorded after an external transfer; this app does not send bank transfers.' },
      },
      email: { status: 'not_configured', detail: 'No transactional email API key is configured; no message was sent.' },
    },
  };
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(makeResponse({
    status: 'healthy',
    environment: 'production',
    timestamp: '2026-10-09T08:00:00.000Z',
    ai: {
      configured: true,
      activeProvider: 'groq',
      lastSuccessProvider: 'gemini',
      lastSuccessAt: '2026-10-09T07:55:00.000Z',
      order: ['groq', 'nvidia', 'gemini', 'freeai'],
      chain: [
        { name: 'groq', configured: true, model: 'llama-safe', vision: true },
        { name: 'nvidia', configured: false, model: 'fallback-model', vision: false },
      ],
      keyStates: { groq: { value: 'NEVER-RENDER-THIS-SECRET' } },
    },
    queue: { enqueued: 12, completed: 10, failed: 1, pending: 1 },
  })));
  diagnosticMocks.fetchPlatformAdminDiagnostics.mockReset().mockResolvedValue({ ok: true, data: makeDiagnostics() });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('admin system health', () => {
  it('shows API/AI/queue status and protected checks without rendering key-shaped data', async () => {
    const { container } = render(<AdminSystemHealthPanel />);
    expect(await screen.findByText('Responding')).toBeTruthy();
    expect(screen.getAllByText('Configured').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText(/Fallback order: groq → nvidia → gemini → freeai/)).toBeTruthy();
    expect(await screen.findByTestId('diagnostic-database')).toBeTruthy();
    expect(screen.getByTestId('diagnostic-storage').textContent).toContain('Healthy');
    expect(screen.getByTestId('diagnostic-auth-firebase').textContent).toContain('Needs setup');
    expect(screen.getByTestId('diagnostic-payment-manual').textContent).toContain('Manual only');
    expect(screen.getByText(/no user sign-in, real charge, message delivery/)).toBeTruthy();
    expect(diagnosticMocks.fetchPlatformAdminDiagnostics).toHaveBeenCalledWith(profile);
    expect(container.textContent).not.toContain('NEVER-RENDER-THIS-SECRET');
  });

  it('shows core health as soon as it returns while protected diagnostics are still running', async () => {
    let resolveDiagnostics: ((value: unknown) => void) | undefined;
    diagnosticMocks.fetchPlatformAdminDiagnostics.mockReturnValueOnce(new Promise((resolve) => {
      resolveDiagnostics = resolve;
    }));
    render(<AdminSystemHealthPanel />);
    expect(await screen.findByText('Responding')).toBeTruthy();
    expect(screen.queryByTestId('admin-protected-diagnostics')).toBeNull();
    await act(async () => {
      resolveDiagnostics?.({ ok: true, data: makeDiagnostics() });
    });
    expect(await screen.findByTestId('admin-protected-diagnostics')).toBeTruthy();
  });

  it('keeps the core health failure separate while still showing successful protected diagnostics', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse({}, false) as Response);
    render(<AdminSystemHealthPanel />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Could not load health data/)).toBeTruthy();
    expect(screen.queryByText('Responding')).toBeNull();
    expect(await screen.findByTestId('admin-protected-diagnostics')).toBeTruthy();
  });

  it('reports protected-diagnostics authorization failures without hiding public health', async () => {
    diagnosticMocks.fetchPlatformAdminDiagnostics.mockResolvedValueOnce({
      ok: false,
      code: 'NOT_PLATFORM_ADMIN',
      message: 'Only an explicitly configured Platform Admin can run protected diagnostics.',
    });
    render(<AdminSystemHealthPanel />);
    expect(await screen.findByText('Responding')).toBeTruthy();
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Protected integration checks unavailable');
    expect(status.textContent).toContain('Only an explicitly configured Platform Admin');
    expect(screen.queryByTestId('admin-protected-diagnostics')).toBeNull();
  });

  it('offers an explicit recheck action for both health feeds', async () => {
    render(<AdminSystemHealthPanel />);
    await screen.findByText('Responding');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh system health' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(diagnosticMocks.fetchPlatformAdminDiagnostics).toHaveBeenCalledTimes(2);
  });
});
