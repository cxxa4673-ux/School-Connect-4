/**
 * NCERT proxy ka SSRF guard.
 *
 * Ye route user ka diya URL fetch karta hai — isliye iske rules sabse nazuk
 * hain. Yahan wo teen case pin kiye hain jo asli khatra the:
 *
 *   1. NCERT ke naam par doosra host (http://169.254.169.254, localhost …)
 *   2. redirect ke zariye doosre host par bhej dena (redirect: 'follow' ka bug)
 *   3. NCERT par koi non-PDF path
 */
import { describe, expect, it, vi } from 'vitest';
import { fetchNcertPdf, isAllowedNcertPdfUrl } from '../ncertProxy';

const ok = (over: Partial<{ status: number; contentType: string; body: Uint8Array; location: string }> = {}) => {
  const { status = 200, contentType = 'application/pdf', body = new Uint8Array([0x25, 0x50, 0x44, 0x46]), location } = over;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'content-type'
          ? contentType
          : name.toLowerCase() === 'location'
            ? (location ?? null)
            : null,
    },
    arrayBuffer: async () => body.buffer,
  } as unknown as globalThis.Response;
};

describe('isAllowedNcertPdfUrl', () => {
  it('official NCERT textbook PDF allowed hai', () => {
    expect(isAllowedNcertPdfUrl(new URL('https://ncert.nic.in/textbook/pdf/leph101.pdf'))).toBe(true);
    expect(isAllowedNcertPdfUrl(new URL('https://www.ncert.nic.in/textbook/pdf/keph201.pdf'))).toBe(true);
  });

  it('doosre host, http, ya non-pdf path reject', () => {
    expect(isAllowedNcertPdfUrl(new URL('https://evil.example/textbook/pdf/leph101.pdf'))).toBe(false);
    expect(isAllowedNcertPdfUrl(new URL('http://ncert.nic.in/textbook/pdf/leph101.pdf'))).toBe(false);
    expect(isAllowedNcertPdfUrl(new URL('https://ncert.nic.in/textbook/leph101.pdf'))).toBe(false);
    expect(isAllowedNcertPdfUrl(new URL('https://ncert.nic.in/textbook/pdf/leph101.exe'))).toBe(false);
  });

  it('ncert.nic.in jaisa dikhne wala host (suffix trick) pakda jata hai', () => {
    expect(isAllowedNcertPdfUrl(new URL('https://ncert.nic.in.evil.example/textbook/pdf/x.pdf'))).toBe(false);
    // Domain ke aage chipka hua naam subdomain nahi hai — reject hi sahi hai.
    expect(isAllowedNcertPdfUrl(new URL('https://notncert.nic.in/textbook/pdf/x.pdf'))).toBe(false);
    // Asli subdomain chalta hai.
    expect(isAllowedNcertPdfUrl(new URL('https://www.ncert.nic.in/textbook/pdf/x.pdf'))).toBe(true);
  });

  it('internal addresses kahin nahi chalte', () => {
    for (const bad of [
      'http://169.254.169.254/latest/meta-data/textbook/pdf/x.pdf',
      'https://127.0.0.1/textbook/pdf/x.pdf',
      'https://localhost/textbook/pdf/x.pdf',
    ]) {
      expect(isAllowedNcertPdfUrl(new URL(bad))).toBe(false);
    }
  });
});

describe('fetchNcertPdf', () => {
  it('PDF milne par buffer deta hai', async () => {
    const impl = vi.fn(async () => ok());
    const result = await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/leph101.pdf', {
      fetchImpl: impl as never,
    });
    expect(result.ok).toBe(true);
    expect(impl).toHaveBeenCalledTimes(1);
    const [, init] = impl.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.redirect).toBe('manual');
  });

  it('wahi host par redirect follow hota hai', async () => {
    const impl = vi
      .fn()
      .mockResolvedValueOnce(ok({ status: 302, location: 'https://ncert.nic.in/textbook/pdf/leph101.pdf?v=2' }))
      .mockResolvedValueOnce(ok());
    const result = await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/leph101.pdf', {
      fetchImpl: impl as never,
    });
    expect(result.ok).toBe(true);
    expect(impl).toHaveBeenCalledTimes(2);
  });

  it('doosre host par redirect block hota hai (SSRF)', async () => {
    const impl = vi
      .fn()
      .mockResolvedValueOnce(ok({ status: 302, location: 'http://169.254.169.254/latest/meta-data/' }));
    const result = await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/leph101.pdf', {
      fetchImpl: impl as never,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/off its own site/);
    expect(impl).toHaveBeenCalledTimes(1);
  });

  it('bahut zyada redirect par chhod deta hai', async () => {
    const impl = vi.fn(async () =>
      ok({ status: 302, location: 'https://ncert.nic.in/textbook/pdf/leph101.pdf' }),
    );
    const result = await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/leph101.pdf', {
      fetchImpl: impl as never,
      maxHops: 3,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Too many redirects/);
    expect(impl).toHaveBeenCalledTimes(3);
  });

  it('non-pdf content-type par 502', async () => {
    const impl = vi.fn(async () => ok({ contentType: 'text/html' }));
    const result = await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/leph101.pdf', {
      fetchImpl: impl as never,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(502);
  });

  it('upstream fail hone par 502 (crash nahi)', async () => {
    const impl = vi.fn(async () => {
      throw new Error('network down');
    });
    const result = await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/leph101.pdf', {
      fetchImpl: impl as never,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(502);
  });

  it('malformed src par 400', async () => {
    const result = await fetchNcertPdf('not-a-url');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.status).toBe(400);
  });
});

describe('archive proxy', () => {
  it('constructs the archive URL only from an official NCERT PDF', async () => {
    const impl = vi.fn(async (_src: string) => ok());
    expect((await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/leph101.pdf', { archive: true, fetchImpl: impl as never })).ok).toBe(true);
    expect(impl.mock.calls[0][0]).toBe('https://web.archive.org/web/2024id_/https://ncert.nic.in/textbook/pdf/leph101.pdf');
    expect((await fetchNcertPdf('https://evil.example/file.pdf', { archive: true, fetchImpl: impl as never })).ok).toBe(false);
  });
  it('blocks archive redirects to internal hosts', async () => {
    const impl = vi.fn(async () => ok({ status: 302, location: 'http://169.254.169.254/latest/meta-data/' }));
    expect((await fetchNcertPdf('https://ncert.nic.in/textbook/pdf/leph101.pdf', { archive: true, fetchImpl: impl as never })).ok).toBe(false);
    expect(impl).toHaveBeenCalledTimes(1);
  });
});
