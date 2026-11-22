/**
 * NCERT PDF proxy ka dil — alag module me, taaki SSRF ke rules test ho sakein.
 *
 * Rule: sirf `https://*.ncert.nic.in/textbook/pdf/*.pdf` hi allowed hai, aur
 * redirects **khud** follow hote hain (max 3 hop) — har hop par wahi check.
 * `redirect: 'follow'` india ke kisi bhi server ko hamare server se kisi bhi
 * address (internal service, cloud metadata) par bhejne ki taqat deta tha.
 */

export const isAllowedNcertPdfUrl = (u: URL): boolean =>
  u.protocol === 'https:' &&
  (u.hostname === 'ncert.nic.in' || u.hostname.endsWith('.ncert.nic.in')) &&
  u.pathname.startsWith('/textbook/pdf/') &&
  u.pathname.endsWith('.pdf');

export type NcertPdfResult =
  | { ok: true; buffer: Buffer }
  | { ok: false; status: number; error: string };

type FetchLike = (input: string, init?: RequestInit) => Promise<globalThis.Response>;

export const fetchNcertPdf = async (
  src: string,
  opts: {
    fetchImpl?: FetchLike;
    upstreamTimeoutMs?: number;
    maxHops?: number;
    archive?: boolean;
  } = {},
): Promise<NcertPdfResult> => {
  const doFetch: FetchLike =
    opts.fetchImpl ?? ((input, init) => fetch(input, init));
  const timeout = opts.upstreamTimeoutMs ?? 8000;
  const maxHops = opts.maxHops ?? 3;

  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return { ok: false, status: 400, error: 'Missing or malformed src.' };
  }
  if (!isAllowedNcertPdfUrl(url)) {
    return { ok: false, status: 400, error: 'Only official NCERT textbook PDFs can be proxied.' };
  }

  // Archive URL is constructed server-side from an already validated NCERT URL.
  // Redirects are restricted to HTTPS archive.org hosts, never arbitrary hosts.
  const allowedArchive = (u: URL) => u.protocol === 'https:' && !u.port &&
    (u.hostname === 'web.archive.org' || u.hostname.endsWith('.archive.org'));
  let target = opts.archive
    ? new URL(`https://web.archive.org/web/2024id_/${url.href}`)
    : url;
  let upstream: globalThis.Response | null = null;

  for (let hop = 0; hop < maxHops; hop += 1) {
    let resp: globalThis.Response;
    try {
      resp = await doFetch(target.href, {
        redirect: 'manual',
        signal: AbortSignal.timeout(timeout),
      });
    } catch {
      return {
        ok: false,
        status: 502,
        error: 'Could not reach NCERT right now. Use the official catalog link.',
      };
    }

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location') || '';
      let next: URL;
      try {
        next = new URL(location, target);
      } catch {
        return { ok: false, status: 502, error: 'NCERT sent a malformed redirect.' };
      }
      if (!(opts.archive ? allowedArchive(next) : isAllowedNcertPdfUrl(next))) {
        return {
          ok: false,
          status: 502,
          error: 'NCERT redirects this file off its own site — use the official catalog link.',
        };
      }
      target = next;
      continue;
    }

    upstream = resp;
    break;
  }

  if (!upstream) {
    return { ok: false, status: 502, error: 'Too many redirects from NCERT.' };
  }

  const ctype = upstream.headers.get('content-type') || '';
  if (!upstream.ok || !ctype.includes('pdf')) {
    return {
      ok: false,
      status: 502,
      error: 'NCERT is not serving this file right now. Use the official catalog link.',
    };
  }

  try {
    return { ok: true, buffer: Buffer.from(await upstream.arrayBuffer()) };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Could not read the file from NCERT. Use the official catalog link.',
    };
  }
};
