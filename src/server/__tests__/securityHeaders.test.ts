import { describe, expect, it } from 'vitest';
import {
  buildContentSecurityPolicy,
  normaliseFrameAncestor,
  readConnectOriginListEnv,
  readOriginListEnv,
  resolveFramePolicy,
} from '../securityHeaders';

describe('resolveFramePolicy — the safe default must not move', () => {
  it('keeps SAMEORIGIN in production when nothing is configured', () => {
    const policy = resolveFramePolicy({ production: true });
    expect(policy.ancestors).toEqual(["'self'"]);
    expect(policy.xFrameOptions).toBe('SAMEORIGIN');
    expect(policy.reason).toBe('default');
  });

  it('ignores VERCEL_ENV=production (a production deploy is not a preview)', () => {
    const policy = resolveFramePolicy({ production: true, vercelEnv: 'production' });
    expect(policy.ancestors).toEqual(["'self'"]);
    expect(policy.xFrameOptions).toBe('SAMEORIGIN');
  });

  it('restricts nothing in development, like the old frameguard:false', () => {
    const policy = resolveFramePolicy({ production: false });
    expect(policy.ancestors).toEqual([]);
    expect(policy.xFrameOptions).toBeNull();
    expect(policy.reason).toBe('development');
  });
});

describe('resolveFramePolicy — an embed is opt-in', () => {
  it('allows an explicitly configured origin and drops X-Frame-Options', () => {
    const policy = resolveFramePolicy({
      production: true,
      allowedFrameAncestors: 'https://preview.example.com',
    });
    expect(policy.ancestors).toEqual(["'self'", 'https://preview.example.com']);
    // XFO cannot express a list — leaving it would keep the embed blocked.
    expect(policy.xFrameOptions).toBeNull();
    expect(policy.reason).toBe('configured');
  });

  it('accepts a comma-separated list and de-duplicates it', () => {
    const policy = resolveFramePolicy({
      production: true,
      allowedFrameAncestors:
        'https://a.example.com, https://b.example.com,https://a.example.com',
    });
    expect(policy.ancestors).toEqual([
      "'self'",
      'https://a.example.com',
      'https://b.example.com',
    ]);
  });

  it('allows Vercel preview and the Arena sandbox on a preview deployment', () => {
    const policy = resolveFramePolicy({ production: true, vercelEnv: 'preview' });
    expect(policy.ancestors).toContain('https://*.vercel.app');
    expect(policy.ancestors).toContain('https://*.e2b.app');
    expect(policy.xFrameOptions).toBeNull();
    expect(policy.reason).toBe('preview');
  });

  it('never leaks the preview hosts into production', () => {
    const policy = resolveFramePolicy({ production: true, vercelEnv: 'production' });
    expect(policy.ancestors.join(' ')).not.toMatch(/vercel\.app|e2b\.app/);
  });
});

describe('normaliseFrameAncestor — a bad value must never widen the policy', () => {
  it('keeps a plain origin', () => {
    expect(normaliseFrameAncestor('https://school.example.com')).toBe('https://school.example.com');
  });

  it('keeps a wildcard subdomain', () => {
    expect(normaliseFrameAncestor('https://*.vercel.app')).toBe('https://*.vercel.app');
  });

  it('drops a bare wildcard', () => {
    expect(normaliseFrameAncestor('*')).toBe('');
  });

  it('drops a URL with a path', () => {
    expect(normaliseFrameAncestor('https://evil.example.com/x')).toBe('');
  });

  it('drops a non-http scheme', () => {
    expect(normaliseFrameAncestor('javascript:alert(1)')).toBe('');
    expect(normaliseFrameAncestor('data:text/html,hi')).toBe('');
  });

  it('drops a value that tries to inject another directive', () => {
    expect(normaliseFrameAncestor("https://ok.example.com; script-src *")).toBe('');
  });

  it('maps both spellings of self onto the CSP keyword', () => {
    expect(normaliseFrameAncestor("'self'")).toBe("'self'");
    expect(normaliseFrameAncestor('self')).toBe("'self'");
  });
});

describe('buildContentSecurityPolicy', () => {
  it('keeps scripts locked to self', () => {
    const csp = buildContentSecurityPolicy({ ancestors: ["'self'"] });
    expect(csp['script-src']).toEqual(["'self'"]);
    expect(csp['object-src']).toEqual(["'none'"]);
  });

  it('allows the three origins the browser actually calls', () => {
    const csp = buildContentSecurityPolicy({ ancestors: ["'self'"] });
    const connect = (csp['connect-src'] || []).join(' ');
    expect(connect).toContain('https://*.supabase.co');
    expect(connect).toContain('wss://*.supabase.co');
    expect(connect).toContain('https://identitytoolkit.googleapis.com');
    expect(connect.startsWith("'self'")).toBe(true);
  });

  it('allows avatar/PDF images from storage instead of only data: URLs', () => {
    const csp = buildContentSecurityPolicy({ ancestors: ["'self'"] });
    expect(csp['img-src']).toEqual(["'self'", 'data:', 'blob:', 'https:']);
    expect(csp['media-src']).toEqual(["'self'", 'blob:', 'https:']);
  });

  it('adds a configured connect origin and ignores junk', () => {
    const csp = buildContentSecurityPolicy({
      ancestors: ["'self'"],
      connectOrigins: ['https://db.example.com', '*', 'not a url'],
    });
    expect(csp['connect-src']).toContain('https://db.example.com');
    expect(csp['connect-src']).not.toContain('*');
  });

  it('renders a configured connect origin as given', () => {
    const csp = buildContentSecurityPolicy({
      ancestors: ["'self'"],
      connectOrigins: ['https://db.school.edu'],
    });
    expect(csp['connect-src']).toContain('https://db.school.edu');
    // The websocket twin is added by the env reader, not by the renderer.
    expect(csp['connect-src']).not.toContain('wss://db.school.edu');
  });

  it('lets the PDF reader frame its own proxy, the archive fallback and blob PDFs', () => {
    const csp = buildContentSecurityPolicy({ ancestors: ["'self'"] });
    // `frame-src` used to be missing, so it fell back to default-src 'self' and
    // the NCERT chapter reader / mind-map viewer rendered an empty box.
    expect(csp['frame-src']).toEqual(["'self'", 'blob:', 'https:']);
  });

  it('only widens script-src to the SDK origins it is given, never to * or inline', () => {
    const plain = buildContentSecurityPolicy({ ancestors: ["'self'"] });
    expect(plain['script-src']).toEqual(["'self'"]);

    const withSdk = buildContentSecurityPolicy({
      ancestors: ["'self'"],
      scriptOrigins: ['https://checkout.razorpay.com', '*', "'unsafe-inline'", 'javascript:alert(1)'],
    });
    expect(withSdk['script-src']).toEqual(["'self'", 'https://checkout.razorpay.com']);
  });

  it('carries the frame-ancestors list through', () => {
    const csp = buildContentSecurityPolicy({
      ancestors: ["'self'", 'https://*.vercel.app'],
    });
    expect(csp['frame-ancestors']).toEqual(["'self'", 'https://*.vercel.app']);
  });

  it('removes the directive (null) when framing is unrestricted', () => {
    const csp = buildContentSecurityPolicy({ ancestors: [] });
    expect(csp['frame-ancestors']).toBeNull();
  });
});

describe('readOriginListEnv — the transport, not just the parser', () => {
  // Regression: server.ts read these env vars through `envValue()`, which
  // returns '' for any value containing whitespace. `"https://a, https://b"`
  // is how everyone writes a list, so the setting was silently ignored,
  // `describeFramePolicy` reported the safe default, and the preview stayed
  // blocked with no error anywhere. Read raw, validate per entry.
  it('keeps both origins of the space-separated spelling', () => {
    expect(readOriginListEnv('https://a.example.com, https://b.example.com')).toEqual([
      'https://a.example.com',
      'https://b.example.com',
    ]);
  });

  it('keeps a newline-separated paste (deploy panels wrap long values)', () => {
    expect(readOriginListEnv('https://a.example.com,\nhttps://b.example.com\n')).toEqual([
      'https://a.example.com',
      'https://b.example.com',
    ]);
  });

  it('drops one bad entry without discarding its neighbours', () => {
    expect(
      readOriginListEnv('https://a.example.com, *, javascript:alert(1), https://b.example.com'),
    ).toEqual(['https://a.example.com', 'https://b.example.com']);
  });

  it('returns an empty list for unset/blank values', () => {
    expect(readOriginListEnv(undefined)).toEqual([]);
    expect(readOriginListEnv('')).toEqual([]);
    expect(readOriginListEnv('  ,  ')).toEqual([]);
  });
});

describe('readConnectOriginListEnv — websockets are legal here, and only here', () => {
  it('keeps wss:// entries that a frame list would reject', () => {
    expect(readConnectOriginListEnv('wss://db.school.edu')).toEqual(['wss://db.school.edu']);
    expect(readOriginListEnv('wss://db.school.edu')).toEqual([]);
  });

  it('gives every http(s) entry its websocket twin, de-duplicated', () => {
    expect(readConnectOriginListEnv('https://db.school.edu, wss://db.school.edu')).toEqual([
      'https://db.school.edu',
      'wss://db.school.edu',
    ]);
  });

  it('still rejects a non-network scheme', () => {
    expect(readConnectOriginListEnv('javascript:alert(1), ws://ok.example')).toEqual([
      'ws://ok.example',
    ]);
  });
});
