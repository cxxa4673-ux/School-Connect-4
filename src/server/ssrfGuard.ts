import dns from 'node:dns';
import net from 'node:net';

export interface OutboundUrlPolicy {
  allowHttpInDev?: boolean;
  allowedHosts?: ReadonlySet<string>;
  allowedPorts?: ReadonlySet<number>;
  resolveDns?: boolean;
  lookupImpl?: (hostname: string) => Promise<Array<{ address: string; family: number }>>;
}

export type OutboundUrlVerdict =
  | { ok: true; url: URL }
  | { ok: false; code: 'INVALID_URL' | 'UNSAFE_SCHEME' | 'CREDENTIALS_FORBIDDEN' | 'UNSAFE_PORT' | 'HOST_NOT_ALLOWED' | 'PRIVATE_IP_BLOCKED'; reason: string };

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata',
  'instance-data',
  'kube-dns',
]);

function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let acc = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    acc = ((acc << 8) | n) >>> 0;
  }
  return acc >>> 0;
}

function inCidr4(ipUint: number, baseIp: string, prefixBits: number): boolean {
  const base = ipv4ToUint32(baseIp);
  if (base === null) return false;
  const mask = prefixBits === 0 ? 0 : (~0 << (32 - prefixBits)) >>> 0;
  return (ipUint & mask) >>> 0 === (base & mask) >>> 0;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const trimmed = rawIp.trim().replace(/^\[|\]$/g, '').split('%')[0] ?? '';
  if (!trimmed) return true;

  // Unwrap IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('::ffff:')) {
    const tail = lower.slice(7);
    if (net.isIPv4(tail)) return isPrivateOrReservedIp(tail);
    const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(tail);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1]!, 16);
      const lo = parseInt(hexMatch[2]!, 16);
      const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIp(v4);
    }
  }

  const version = net.isIP(trimmed);
  if (version === 4) {
    const u = ipv4ToUint32(trimmed);
    if (u === null) return true;
    return (
      inCidr4(u, '0.0.0.0', 8) ||
      inCidr4(u, '10.0.0.0', 8) ||
      inCidr4(u, '100.64.0.0', 10) ||
      inCidr4(u, '127.0.0.0', 8) ||
      inCidr4(u, '169.254.0.0', 16) ||
      inCidr4(u, '172.16.0.0', 12) ||
      inCidr4(u, '192.0.0.0', 24) ||
      inCidr4(u, '192.0.2.0', 24) ||
      inCidr4(u, '192.168.0.0', 16) ||
      inCidr4(u, '198.18.0.0', 15) ||
      inCidr4(u, '198.51.100.0', 24) ||
      inCidr4(u, '203.0.113.0', 24) ||
      inCidr4(u, '224.0.0.0', 4) ||
      inCidr4(u, '240.0.0.0', 4)
    );
  }

  if (version === 6) {
    if (lower === '::' || lower === '::1') return true;
    // Unique local (fc00::/7), link-local (fe80::/10), multicast (ff00::/8), documentation (2001:db8::/32)
    if (/^(fc|fd)[0-9a-f]{2}:/i.test(lower) || /^(fc|fd)/i.test(lower.split(':')[0] ?? '')) return true;
    if (/^fe[89ab][0-9a-f]?:/i.test(lower)) return true;
    if (lower.startsWith('ff')) return true;
    if (lower.startsWith('2001:db8:') || lower.startsWith('2001:0db8:')) return true;
    return false;
  }

  return false;
}

export async function validateOutboundUrl(
  rawUrl: string,
  policy: OutboundUrlPolicy = {},
): Promise<OutboundUrlVerdict> {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, code: 'INVALID_URL', reason: 'Malformed outbound target URL.' };
  }

  const allowedProtocols = policy.allowHttpInDev ? new Set(['https:', 'http:']) : new Set(['https:']);
  if (!allowedProtocols.has(parsed.protocol)) {
    return { ok: false, code: 'UNSAFE_SCHEME', reason: 'Outbound requests must use HTTPS.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, code: 'CREDENTIALS_FORBIDDEN', reason: 'Embedded URL credentials are prohibited.' };
  }

  const defaultPort = parsed.protocol === 'https:' ? 443 : 80;
  const port = parsed.port ? Number(parsed.port) : defaultPort;
  const allowedPorts = policy.allowedPorts ?? (policy.allowHttpInDev ? new Set([80, 443]) : new Set([443]));
  if (!Number.isInteger(port) || !allowedPorts.has(port)) {
    return { ok: false, code: 'UNSAFE_PORT', reason: 'Outbound port is not permitted.' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return { ok: false, code: 'PRIVATE_IP_BLOCKED', reason: 'Internal or loopback hostnames are blocked.' };
  }

  if (policy.allowedHosts && !policy.allowedHosts.has(hostname)) {
    return { ok: false, code: 'HOST_NOT_ALLOWED', reason: 'Target host is not in the outbound allowlist.' };
  }

  const literalIpCheck = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(literalIpCheck) !== 0 && isPrivateOrReservedIp(literalIpCheck)) {
    return { ok: false, code: 'PRIVATE_IP_BLOCKED', reason: 'Private or reserved IP targets are blocked.' };
  }

  if (policy.resolveDns) {
    const lookup =
      policy.lookupImpl ??
      ((host: string) => dns.promises.lookup(host, { all: true, verbatim: true }));
    try {
      const records = await lookup(hostname);
      if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
        return {
          ok: false,
          code: 'PRIVATE_IP_BLOCKED',
          reason: 'Hostname resolved to a private or reserved network address.',
        };
      }
    } catch {
      return { ok: false, code: 'INVALID_URL', reason: 'Unable to resolve outbound hostname safely.' };
    }
  }

  return { ok: true, url: parsed };
}
