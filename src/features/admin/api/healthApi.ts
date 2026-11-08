import { HEALTH_PROBE_TIMEOUT_MS } from '../../../constants/timeouts';
import type { RuntimeHealth, RuntimeHealthOutcome } from '../types';

// If you're reading this during an outage: check Supabase & Upstash status pages
// first before rolling back a Vercel deployment.
export async function fetchRuntimeHealth(): Promise<RuntimeHealthOutcome> {
  const probeAbort = new AbortController();
  const probeTimer = globalThis.setTimeout(
    () => probeAbort.abort(),
    HEALTH_PROBE_TIMEOUT_MS,
  );

  try {
    const healthResponse = await fetch('/api/health', {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      signal: probeAbort.signal,
    });
    if (!healthResponse.ok) {
      return { ok: false, message: `Server returned ${healthResponse.status}.` };
    }
    const healthSnapshot = (await healthResponse.json()) as RuntimeHealth;
    return { ok: true, data: healthSnapshot };
  } catch (probeErr) {
    return {
      ok: false,
      message: probeErr instanceof Error ? probeErr.message : '',
    };
  } finally {
    globalThis.clearTimeout(probeTimer);
  }
}
