import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Header { key: string; value: string }
interface HeaderRule { source: string; headers: Header[] }
const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  headers: HeaderRule[];
  rewrites: { source: string; destination: string }[];
};
const headers = Object.fromEntries(
  (config.headers.find((rule) => rule.source === '/(.*)')?.headers ?? [])
    .map(({ key, value }) => [key.toLowerCase(), value]),
);

describe('Vercel security headers', () => {
  it('sets baseline response headers for all routes', () => {
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-xss-protection']).toBe('1; mode=block');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['strict-transport-security']).toMatch(/max-age=\d+/);
  });

  it('preserves same-origin camera and microphone access for calls', () => {
    expect(headers['permissions-policy']).toContain('camera=(self)');
    expect(headers['permissions-policy']).toContain('microphone=(self)');
    expect(headers['permissions-policy']).toContain('geolocation=()');
  });

  it('keeps both the enforced baseline and the report-only CSP', () => {
    expect(headers['content-security-policy']).toContain("object-src 'none'");
    expect(headers['content-security-policy']).toContain("base-uri 'self'");
    expect(headers['content-security-policy-report-only']).toContain('report-uri /api/csp-report');
    expect(headers['content-security-policy-report-only']).toContain('wss://*.supabase.co');
  });

  it('does not drop existing API routing or immutable-asset caching', () => {
    expect(config.rewrites).toContainEqual({ source: '/api/(.*)', destination: '/api' });
    const assets = config.headers.find((rule) => rule.source === '/assets/(.*)');
    expect(assets?.headers).toContainEqual({ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' });
  });
});
