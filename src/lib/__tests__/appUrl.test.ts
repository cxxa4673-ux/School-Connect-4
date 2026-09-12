/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Share/PDF me jo URL jaata hai wo app ke ASLI origin se banna chahiye.
 *
 * Pehle `whatsappShare.ts` me `const APP_URL = 'https://school-connect-4.vercel.app'`
 * hardcoded tha aur wahi domain `pdfExport.ts` ke footer me bhi tha. Dono USER ko
 * dikhte hain — APP_URL 10 alag WhatsApp templates ke end me jaata hai, footer har
 * exported PDF me print hota hai. Custom domain par deploy karte hi saare invite
 * link purane address par jaate.
 */

// The REAL production deploy of this repository (the Vercel project the GitHub
// repo is connected to). The old `school-connect-4.vercel.app` URL belongs to a
// stale, backend-less Vercel project — share/PDF links pointing there would
// 404, which is exactly the 2026-09-12 "OTP band" incident.
const FALLBACK = 'https://school-connect-4-bvtv.vercel.app';

function setOrigin(url: string) {
  // jsdom `history.replaceState` ko cross-origin URL par SecurityError deta hai,
  // isliye location ko directly stub karte hain (repo me googleFallback.test.ts
  // bhi yahi karta hai).
  const origin = url.replace(/\/+$/, '');
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { ...window.location, origin, href: origin + '/' },
  });
}

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('getAppUrl()', () => {
  it('us origin ko use karta hai jis par app chal rahi hai', async () => {
    setOrigin('https://schoolconnect.example.in');
    const { getAppUrl, getAppHost } = await import('../appUrl');
    expect(getAppUrl()).toBe('https://schoolconnect.example.in');
    expect(getAppHost()).toBe('schoolconnect.example.in');
  });

  it('localhost / 127.0.0.1 par fallback deta hai (dost ke WhatsApp me loopback bekaar)', async () => {
    for (const origin of ['http://localhost:3000', 'http://127.0.0.1:5173']) {
      setOrigin(origin);
      const { getAppUrl } = await import('../appUrl');
      expect(getAppUrl(), origin).toBe(FALLBACK);
    }
  });

  it('VITE_APP_URL set ho to wahi jeetta hai (custom domain ka ek-line fix)', async () => {
    setOrigin('http://localhost:3000');
    vi.stubEnv('VITE_APP_URL', 'https://www.mera-school.in');
    const { getAppUrl } = await import('../appUrl');
    expect(getAppUrl()).toBe('https://www.mera-school.in');
  });

  it('placeholder VITE_APP_URL ko real value nahi maanta', async () => {
    setOrigin('https://real.example.com');
    vi.stubEnv('VITE_APP_URL', '<paste your url>');
    const { getAppUrl } = await import('../appUrl');
    expect(getAppUrl()).toBe('https://real.example.com');
  });
});

describe('WhatsApp share messages — link runtime origin se banta hai', () => {
  it('har template me hardcoded vercel.app ki jagah current origin jaata hai', async () => {
    setOrigin('https://schoolconnect.example.in');
    const mod = await import('../../utils/whatsappShare');
    const build =
      (mod as unknown as { generateShareMessage?: unknown }).generateShareMessage ??
      (mod as unknown as { buildShareMessage?: unknown }).buildShareMessage;

    // generateShareMessage export na ho to public share-entry se check karo.
    const types = [
      'achievement',
      'test_result',
      'streak',
      'leaderboard',
      'goal',
      'challenge',
      'invite',
      'level',
      'study_time',
      'progress',
    ] as const;

    if (typeof build === 'function') {
      const fn = build as (d: { type: string; studentName: string; data?: Record<string, unknown> }) => string;
      for (const t of types) {
        const msg = fn({ type: t, studentName: 'Aarav', data: { title: 'X', days: 3, rank: 1 } });
        expect(msg, t).not.toContain('vercel.app');
        expect(msg, t).toContain('schoolconnect.example.in');
      }
    } else {
      // Fallback: source-level guarantee (export shape badle to bhi pakda jaaye).
      const fs = await import('node:fs');
      const path = await import('node:path');
      const src = fs.readFileSync(
        path.join(process.cwd(), 'src/utils/whatsappShare.ts'),
        'utf8'
      );
      expect(src).not.toMatch(/const APP_URL = 'https:\/\//);
      expect(src).toContain('getAppUrl');
      expect(src.match(/\$\{appUrl\(\)\}/g)?.length).toBe(10);
    }
  });

  it('source me hardcoded APP_URL constant wapas nahi aaya', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const src = fs.readFileSync(
      path.join(process.cwd(), 'src/utils/whatsappShare.ts'),
      'utf8'
    );
    expect(src).not.toContain("https://school-connect-4.vercel.app");
  });
});

describe('PDF footer — domain runtime par banta hai', () => {
  it('footer string me hardcoded domain nahi, getAppHost() hai', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const src = fs.readFileSync(path.join(process.cwd(), 'src/utils/pdfExport.ts'), 'utf8');
    expect(src).not.toContain('· school-connect-4.vercel.app');
    expect(src).toContain('${getAppHost()}');
  });
});
