/**
 * Upload guard — file ke **asli bytes** dekhta hai, sirf client ke bataye
 * MIME type par bharosa nahi karta.
 *
 * Kyun zaroori hai: browser ka `Content-Type` client ke haath me hai. Koi bhi
 * `image/png` bol kar HTML/SVG bhej sakta tha (aur SVG ke andar `<script>`
 * ho sakta hai) — wo file storage par chali jati aur wahan se kholne par
 * script chalti (stored XSS). Isliye yahan magic-bytes se file ki asli qism
 * pakdi jati hai aur "active content" (html, svg, xml, js) saaf mana kar
 * diya jata hai.
 *
 * Ye module pure hai (koi I/O nahi) taaki aasani se test ho sake.
 */

export type UploadVerdict =
  | { ok: true; kind: string }
  | { ok: false; kind: 'active_content' | 'mismatch' | 'unknown'; reason: string };

/** Ye MIME types hamesha reject — inse script chal sakti hai. */
const ACTIVE_MIME = [
  'image/svg+xml',
  'text/html',
  'text/xml',
  'application/xhtml+xml',
  'application/xml',
  'application/javascript',
  'text/javascript',
  'application/ecmascript',
  'application/x-httpd-php',
];

/** Bytes se pehchaan (magic numbers). */
const startsWith = (buf: Uint8Array, bytes: number[], offset = 0): boolean =>
  bytes.every((b, i) => buf[offset + i] === b);

const ascii = (buf: Uint8Array, offset: number, text: string): boolean =>
  [...text].every((ch, i) => buf[offset + i] === ch.charCodeAt(0));

type Sniffer = { kind: string; test: (b: Uint8Array) => boolean };

const SNIFFERS: Sniffer[] = [
  { kind: 'pdf', test: (b) => ascii(b, 0, '%PDF') },
  { kind: 'png', test: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47]) },
  { kind: 'jpeg', test: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  { kind: 'gif', test: (b) => ascii(b, 0, 'GIF8') },
  {
    kind: 'webp',
    test: (b) => ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP'),
  },
  { kind: 'wav', test: (b) => ascii(b, 0, 'RIFF') && ascii(b, 8, 'WAVE') },
  { kind: 'avi', test: (b) => ascii(b, 0, 'RIFF') && ascii(b, 8, 'AVI ') },
  // mp4 / m4a / mov / 3gp / heic — sab 'ftyp' box se shuru hote hain.
  { kind: 'ftyp', test: (b) => ascii(b, 4, 'ftyp') },
  { kind: 'webm', test: (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]) },
  { kind: 'mp3', test: (b) => ascii(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  { kind: 'ogg', test: (b) => ascii(b, 0, 'OggS') },
  { kind: 'flac', test: (b) => ascii(b, 0, 'fLaC') },
  { kind: 'aac', test: (b) => b[0] === 0xff && (b[1] === 0xf1 || b[1] === 0xf9) },
  { kind: 'amr', test: (b) => ascii(b, 0, '#!AMR') },
  { kind: 'midi', test: (b) => ascii(b, 0, 'MThd') },
  { kind: 'bmp', test: (b) => b[0] === 0x42 && b[1] === 0x4d },
  // HEIC/AVIF bina ftyp ke bhi aate hain (kuch encoders) — box size ke saath.
  { kind: 'heic', test: (b) => ascii(b, 4, 'ftypheic') || ascii(b, 4, 'ftypmif1') },
];

/** Bytes dekh kar file ki asli qism. */
export const sniffUploadKind = (bytes: Uint8Array): string | null =>
  SNIFFERS.find((s) => s.test(bytes))?.kind ?? null;

/** HTML/XML/SVG jaisa "active content" — text me script ka khatra. */
const looksLikeMarkup = (bytes: Uint8Array): boolean => {
  // Leading whitespace/BOM skip karo, phir tag dhoondo.
  let i = 0;
  while (i < Math.min(bytes.length, 8) && [0x20, 0x09, 0x0a, 0x0d, 0xef, 0xbb, 0xbf].includes(bytes[i])) i++;
  const head = String.fromCharCode(...bytes.slice(i, i + 200)).toLowerCase();
  return (
    head.startsWith('<!doctype html') ||
    head.startsWith('<html') ||
    head.startsWith('<?xml') ||
    head.startsWith('<svg') ||
    head.includes('<script')
  );
};

const declaredIsMedia = (mime: string): boolean =>
  /^(image|video|audio)\//.test(mime) || mime === 'application/pdf';

/**
 * Client ke bataye MIME + asli bytes ka faisla.
 *
 * Rules:
 *  - active content (html/svg/xml/js) → hamesha reject.
 *  - declared MIME aur bytes match karein (image/png bhej kar PDF dena) → reject.
 *  - media ki koi pehchaan na ho (aur markup bhi na ho) → allowed, kyunki
 *    naye/exotic codec ke liye naam se reject karna asli file ko rok deta hai.
 */
export const screenUpload = (
  bytes: Uint8Array,
  declaredMime: string,
): UploadVerdict => {
  const mime = String(declaredMime || '').toLowerCase().split(';')[0].trim();

  if (ACTIVE_MIME.includes(mime) || mime.startsWith('text/')) {
    return {
      ok: false,
      kind: 'active_content',
      reason: 'Ye file type (HTML/SVG/XML) allowed nahi — inme script chal sakti hai.',
    };
  }

  const kind = sniffUploadKind(bytes);

  if (looksLikeMarkup(bytes) && kind === null) {
    // MIME jhootha tha (image/png bol kar HTML) — aur markup bhi mila.
    return {
      ok: false,
      kind: 'active_content',
      reason: 'File ke andar web page/SVG mila — ise upload nahi kar sakte.',
    };
  }

  if (mime === 'application/pdf' && kind !== 'pdf') {
    return {
      ok: false,
      kind: 'mismatch',
      reason: 'Ye PDF file nahi hai (naam/type galat lag raha hai).',
    };
  }

  if (mime.startsWith('image/') && kind !== null) {
    const imageKinds = ['png', 'jpeg', 'gif', 'webp', 'bmp', 'ftyp', 'heic'];
    if (!imageKinds.includes(kind)) {
      return {
        ok: false,
        kind: 'mismatch',
        reason: 'File ka naam image hai par andar kuch aur hai.',
      };
    }
  }

  if (declaredIsMedia(mime) && kind === null && bytes.length > 0) {
    // Signature na mile to bhi allow — naye codec ke naam par asli file rokna
    // zyada nuksan deta hai. Active content upar already filter ho chuka hai.
    return { ok: true, kind: 'unverified-media' };
  }

  return { ok: true, kind: kind ?? 'binary' };
};
