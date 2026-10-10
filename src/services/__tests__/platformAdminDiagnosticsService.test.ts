/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const authMocks = vi.hoisted(() => ({
  authorizedFetch: vi.fn(),
  explainAuthFailure: vi.fn(() => 'Sign in again.'),
}));
vi.mock('../serverAuth', () => authMocks);

import { fetchPlatformAdminDiagnostics } from '../platformAdminDiagnosticsService';

const profile = { id: 'owner-1', email: 'owner@example.test', role: 'student' };
const safeDetail = 'A protected, metadata-only database query succeeded.';

beforeEach(() => {
  authMocks.authorizedFetch.mockReset();
  authMocks.explainAuthFailure.mockClear();
});

afterEach(() => vi.useRealTimers());

describe('Platform Admin diagnostics service', () => {
  it('uses the authenticated endpoint and returns only validated statuses and allow-listed details', async () => {
    authMocks.authorizedFetch.mockResolvedValue(new Response(JSON.stringify({
      ok: true,
      checkedAt: '2026-10-10T12:00:00.000Z',
      checks: {
        database: { status: 'healthy', detail: safeDetail, latencyMs: 18 },
        storage: { status: 'healthy', detail: 'Storage metadata responded; no object names or file contents were read.', latencyMs: 999999 },
        authentication: {
          supabase: { status: 'configured', detail: 'SUPABASE_ANON_KEY=SUPABASE_SECRET user@example.test' },
          firebase: { status: 'unexpected-status', detail: 'Firebase API key: firebase_secret' },
        },
        payments: {
          razorpay: { status: 'configured', detail: 'Razorpay key secret=private_key_value' },
          upi: { status: 'configured', detail: 'Checks whether a direct UPI VPA is configured; this does not confirm a transfer.' },
          manual: { status: 'available', detail: 'Offline/manual settlement can be recorded after an external transfer; this app does not send bank transfers.' },
        },
        email: { status: 'not_configured', detail: 'No transactional email API key is configured; no message was sent.' },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const result = await fetchPlatformAdminDiagnostics(profile);

    const [path, requestInit, requestOptions] = authMocks.authorizedFetch.mock.calls[0];
    expect(path).toBe('/api/platform-admin/diagnostics');
    expect(requestInit).toMatchObject({ method: 'GET', headers: { accept: 'application/json' }, cache: 'no-store' });
    expect(requestInit.signal).toBeInstanceOf(AbortSignal);
    expect(requestInit.signal.aborted).toBe(false);
    expect(requestOptions).toEqual({ profile });
    expect(result).toMatchObject({
      ok: true,
      data: {
        checks: {
          database: { status: 'healthy', detail: safeDetail, latencyMs: 18 },
          storage: { status: 'healthy' },
          authentication: {
            supabase: { status: 'configured', detail: 'Diagnostic detail omitted for safety.' },
            firebase: { status: 'error', detail: 'Diagnostic detail omitted for safety.' },
          },
          payments: {
            razorpay: { detail: 'Diagnostic detail omitted for safety.' },
            upi: { status: 'configured' },
          },
        },
      },
    });
    expect(JSON.stringify(result)).not.toContain('SUPABASE_SECRET');
    expect(JSON.stringify(result)).not.toContain('firebase_secret');
    expect(JSON.stringify(result)).not.toContain('private_key_value');
    expect(JSON.stringify(result)).not.toContain('user@example.test');
  });

  it('keeps authorization failures separate and never trusts error response details as credentials', async () => {
    authMocks.authorizedFetch.mockResolvedValue(new Response(JSON.stringify({
      code: 'NOT_PLATFORM_ADMIN',
      message: 'API key: must-not-render',
    }), { status: 403, headers: { 'Content-Type': 'application/json' } }));
    const result = await fetchPlatformAdminDiagnostics(profile);
    expect(result).toMatchObject({ ok: false, code: 'NOT_PLATFORM_ADMIN', message: 'Sign in again.' });
    expect(authMocks.explainAuthFailure).toHaveBeenCalledWith(403, expect.objectContaining({ code: 'NOT_PLATFORM_ADMIN' }));
    expect(JSON.stringify(result)).not.toContain('must-not-render');
  });

  it('aborts a stalled protected diagnostics request after twelve seconds', async () => {
    vi.useFakeTimers();
    let requestSignal: AbortSignal | undefined;
    authMocks.authorizedFetch.mockImplementation((_path: string, init: RequestInit) => new Promise((_resolve, reject) => {
      requestSignal = init.signal as AbortSignal;
      requestSignal.addEventListener('abort', () => reject(new Error('AbortError')), { once: true });
    }));

    const pending = fetchPlatformAdminDiagnostics(profile);
    await vi.advanceTimersByTimeAsync(12_000);

    expect(requestSignal?.aborted).toBe(true);
    expect(await pending).toEqual({
      ok: false,
      code: 'NETWORK_ERROR',
      message: 'Protected diagnostics service could not be reached.',
    });
  });

  it('returns a generic network failure', async () => {
    authMocks.authorizedFetch.mockRejectedValue(new Error('PRIVATE_ENDPOINT_TOKEN'));
    const result = await fetchPlatformAdminDiagnostics(profile);
    expect(result).toEqual({
      ok: false,
      code: 'NETWORK_ERROR',
      message: 'Protected diagnostics service could not be reached.',
    });
    expect(JSON.stringify(result)).not.toContain('PRIVATE_ENDPOINT_TOKEN');
  });
});
