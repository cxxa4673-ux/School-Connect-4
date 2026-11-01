/**
 * "Hamara server Google tak pahunch sakta hai?" — a read-only reachability probe.
 *
 * Why this exists (bug report, 2026-10-30)
 * ---------------------------------------
 * A student pasted a Google AI Studio key that answered instantly in AI Studio,
 * and the site told them "Google tak nahi pahunch paye. Key galat nahi hai —
 * thodi der baad test karein." The key was not the problem; the deployment could
 * not open a connection to `generativelanguage.googleapis.com`, and there was no
 * way to see that from outside the function (`/api/ai/status` only said which
 * environment variables were set).
 *
 * What it answers, without a key and without touching the database:
 *   - DNS: how many A / AAAA records the hostname resolves to;
 *   - TCP: can this runtime open a socket on 443 over IPv4, and over IPv6;
 *   - HTTPS: does a real `GET /v1beta/models` come back (Google answers 403/400
 *     for a key-less call, which still proves TLS + HTTP work), timed.
 *
 * It is a fixed list of public hosts, so it cannot be used as an open relay, and
 * it never accepts a URL from the caller.
 */

import { nodeHttpsText, transportProfile } from './aiKeyCheck';

/** The host the app actually needs; the control proves "we are online at all". */
const GOOGLE_HOST = 'generativelanguage.googleapis.com';
const CONTROL_HOST = 'api.groq.com';

export interface HostProbe {
  /** `dns 2x4/2x6 tcp4 ok 41ms tcp6 no 3500ms` */
  profile: string;
  /** `HTTP 403 210ms` / `error ETIMEDOUT` — a key-less GET, so no secret is sent. */
  https: string;
}

export interface NetProbeResult {
  /** Runtime, useful when the answer differs between Node versions. */
  node: string;
  hosts: Record<string, HostProbe>;
  /** Which world the probe itself ran in (`ok` = the route executed). */
  ok: boolean;
}

export interface NetProbeDeps {
  profile?: (host: string) => Promise<string>;
  https?: typeof nodeHttpsText;
  nodeVersion?: string;
  timeoutMs?: number;
}

/** `HTTP 403 210ms` — status and latency, never a body (which could be large). */
async function httpsCheck(
  host: string,
  httpsImpl: typeof nodeHttpsText,
  timeoutMs: number,
): Promise<string> {
  const startedAt = Date.now();
  try {
    const res = await httpsImpl(`https://${host}/v1beta/models`, {
      method: 'GET',
      timeoutMs,
      family: 4,
    });
    return `HTTP ${res.status} ${Date.now() - startedAt}ms`;
  } catch (err) {
    const code =
      (err as NodeJS.ErrnoException)?.code ||
      (String((err as Error)?.message || '').includes('timeout') ? 'timeout' : 'error');
    return `error ${code} ${Date.now() - startedAt}ms`;
  }
}

export async function probeOutbound(deps: NetProbeDeps = {}): Promise<NetProbeResult> {
  const profile = deps.profile || ((host: string) => transportProfile(host));
  const httpsImpl = deps.https || nodeHttpsText;
  const timeoutMs = deps.timeoutMs ?? 5_000;

  const hosts: Record<string, HostProbe> = {};
  for (const host of [GOOGLE_HOST, CONTROL_HOST]) {
    // Both halves are bounded (the profile caps each family), so a blackholed
    // host costs seconds, not the whole function budget.
    const [hostProfile, https] = await Promise.all([
      profile(host).catch(() => 'probe failed'),
      httpsCheck(host, httpsImpl, timeoutMs),
    ]);
    hosts[host] = { profile: hostProfile, https };
  }

  return { ok: true, node: deps.nodeVersion || process.version, hosts };
}

export default probeOutbound;
