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

  it('gate defined hai aur IS_PROD + AUTH_DIAGNOSTICS_KEY dono check karta hai', () => {
    expect(server).toContain('const devDiagnosticsGate =');
    // Production me key zaroori; non-production khula (local debugging).
    expect(server).toMatch(/devDiagnosticsGate[\s\S]{0,600}if \(!IS_PROD\) return next\(\)/);
    expect(server).toMatch(/devDiagnosticsGate[\s\S]{0,900}envValue\('AUTH_DIAGNOSTICS_KEY'\)/);
  });

  it('key compare constant-time hai (byte-by-byte === nahi)', () => {
    expect(server).toMatch(/devDiagnosticsGate[\s\S]{0,1200}crypto\.timingSafeEqual/);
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
    expect(server).toMatch(/google-check[\s\S]{0,400}nothing secret|Nothing secret is returned/i);
  });

  it('AUTH_DIAGNOSTICS_KEY .env.example me documented hai', () => {
    const example = read('.env.example');
    expect(example).toContain('AUTH_DIAGNOSTICS_KEY=');
    expect(example).toMatch(/\?dev=1&devkey=/);
  });
});
