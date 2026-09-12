import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `/api/auth/diagnostics` aur `/api/chat/health` production me sirf dev key par
 * jawab dein — ye us wiring ka guard hai.
 *
 * Kyun zaroori hai: ye report deployment ka email provider, VERIFIED SENDER
 * ADDRESS (owner ka personal gmail), OAuth client ids, service-role key ki
 * maujoodgi aur browser bundle ka storage mode lautata hai. Pehle ye anonymous
 * tha aur login page use har visitor ko render karke dikha raha tha — matlab
 * owner ka email address har visitor ke screen par tha.
 *
 * server.ts directly unit-test nahi hota (Express wiring), isliye ye test source
 * padh kar wiring pin karta hai — wahi tarika jo bugSweep.test.ts use karta hai.
 */

const read = (file: string): string =>
  fs.readFileSync(path.join(process.cwd(), file), 'utf8');

describe('developer-only diagnostics endpoints (production gate)', () => {
  const server = read('server.ts');

  it('key check defined hai aur IS_PROD + AUTH_DIAGNOSTICS_KEY dono dekhta hai', () => {
    // Ek hi jagah (devKeyMatches) — gate aur response `detail` dono isi ko use
    // karte hain, taaki do alag implementations drift na karein.
    expect(server).toContain('const devKeyMatches =');
    // Production me key zaroori; non-production khula (local debugging).
    expect(server).toMatch(/devKeyMatches[\s\S]{0,400}if \(!IS_PROD\) return true/);
    expect(server).toMatch(/devKeyMatches[\s\S]{0,700}envValue\('AUTH_DIAGNOSTICS_KEY'\)/);
    // Key missing ya blank ho to reject — "no key set = sab khula" na ban jaaye.
    expect(server).toMatch(/devKeyMatches[\s\S]{0,900}if \(!expected \|\| !provided\) return false/);
  });

  it('gate usi key check ko use karta hai (alag implementation nahi)', () => {
    expect(server).toContain('const devDiagnosticsGate =');
    expect(server).toMatch(/devDiagnosticsGate[\s\S]{0,200}if \(devKeyMatches\(req\)\) return next\(\)/);
  });

  it('key compare constant-time hai (byte-by-byte === nahi)', () => {
    expect(server).toMatch(/devKeyMatches[\s\S]{0,1200}crypto\.timingSafeEqual/);
    // Length check ke bina timingSafeEqual throw karta hai; dono saath chahiye.
    expect(server).toMatch(/a\.length === b\.length && crypto\.timingSafeEqual\(a, b\)/);
  });

  it('key na hone par 404 deta hai — route ke existence ko admit nahi karta', () => {
    const gateBody = server.slice(
      server.indexOf('const devDiagnosticsGate ='),
      server.indexOf('// 6a-ii. Login channel diagnostics')
    );
    expect(gateBody).toContain("res.status(404).json({ error: 'Not Found'");
    expect(gateBody).not.toContain('res.status(401)');
    expect(gateBody).not.toContain('res.status(403)');
  });

  it('dono diagnostic routes gate ke peeche hain', () => {
    expect(server).toContain("app.get('/api/auth/diagnostics', devDiagnosticsGate,");
    expect(server).toContain("app.get('/api/chat/health', devDiagnosticsGate,");
  });

  it('client dev key ko query me nahi, header me bhejta hai (logs me leak na ho)', () => {
    const client = read('src/lib/authDiagnostics.ts');
    expect(client).toContain("headers['x-dev-key'] = key");
    // refresh/clientMode params ke saath devkey query me nahi jaana chahiye.
    expect(client).not.toMatch(/params\.set\('devkey'/);
  });

  it('/api/auth/google-check jaan-boojh kar public hai (Google login routing ke liye)', () => {
    // signInWithGoogle() is report ke `prefer` se route chunta hai — ise gate
    // karna real logins todta. Ye assertion us decision ko accidental "fix" se
    // bachati hai: koi dev gate yahan laga to test fail hoga.
    expect(server).toContain("app.get('/api/auth/google-check', googleCheckLimiter,");
    expect(server).not.toContain("app.get('/api/auth/google-check', devDiagnosticsGate");
  });

  /**
   * Public route, but only HALF the report is public.
   *
   * Gating /api/auth/google-check outright would break Google login: every
   * visitor's `signInWithGoogle()` reads its `prefer` verdict to pick a route
   * Google will accept. So the route stays open and instead answers with the
   * routing half only. `detail` and `steps` name the env vars this deployment is
   * missing and walk through the Supabase/Firebase/Google Cloud consoles — a
   * reconnaissance map that any anonymous caller used to be able to curl.
   */
  it('google-check public hai par deployer half sirf dev key par deta hai', () => {
    // Both return paths (cache hit and fresh probe) must go through the trimmer.
    expect(server).toMatch(/maySeeDetail \? cached : \{ \.\.\.publicGoogleCheck\(cached\), cached: true \}/);
    expect(server).toMatch(/maySeeDetail \? report : publicGoogleCheck\(report\)/);
    expect(server).toContain('const maySeeDetail = devKeyMatches(req);');

    // The trimmer keeps exactly what the three routing consumers read…
    const trimmer = server.slice(
      server.indexOf('const publicGoogleCheck ='),
      server.indexOf("app.get('/api/auth/google-check'")
    );
    expect(trimmer.length).toBeGreaterThan(100);
    for (const kept of ['prefer', 'route:', 'configured', 'verdict']) {
      expect(trimmer, `publicGoogleCheck must keep ${kept}`).toContain(kept);
    }
    // …and blanks every deployer-facing field.
    for (const blanked of ["clientId: ''", "redirectUri: ''", "detail: ''", 'steps: []', 'addOrigins: []', 'addRedirectUris: []']) {
      expect(trimmer, `publicGoogleCheck must blank ${blanked}`).toContain(blanked);
    }
    // `steps`/`detail` must never be copied through from the source report.
    expect(trimmer).not.toMatch(/steps:\s*report\.steps/);
    expect(trimmer).not.toMatch(/detail:\s*r\.detail/);
  });

  it('client dev panel google-check par bhi key bhejta hai (warna panel ka data trim ho jaata)', () => {
    const client = read('src/lib/googleLoginCheck.ts');
    expect(client).toContain('const key = devPanelKey();');
    expect(client).toContain("if (key) headers['x-dev-key'] = key;");
    // Header, not a query param — query strings land in proxy/access logs.
    expect(client).not.toMatch(/google-check\?[^'`]*devkey/);
  });

  it('AUTH_DIAGNOSTICS_KEY .env.example me documented hai', () => {
    const example = read('.env.example');
    expect(example).toContain('AUTH_DIAGNOSTICS_KEY=');
    expect(example).toMatch(/\?dev=1&devkey=/);
  });
});
