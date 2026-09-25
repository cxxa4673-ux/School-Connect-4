/**
 * Upload guard ke tests — file ke asli bytes dekh kar faisla hota hai.
 *
 * Asli khatra ye tha: koi bhi `Content-Type: image/png` bol kar HTML/SVG bhej
 * sakta tha aur wahi file storage par ja kar script chala sakti thi (stored
 * XSS). Yahan wo case, MIME mismatch aur asli files — teeno pin kiye hain.
 */
import { describe, expect, it } from 'vitest';
import { screenUpload, sniffUploadKind } from '../uploadGuard';

const bytes = (...parts: (number[] | string)[]): Uint8Array => {
  const out: number[] = [];
  for (const p of parts) {
    if (typeof p === 'string') out.push(...[...p].map((c) => c.charCodeAt(0)));
    else out.push(...p);
  }
  return new Uint8Array(out);
};

const PDF = bytes('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n', [0x0a]);
const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0, 0, 0, 0]);
const JPEG = bytes([0xff, 0xd8, 0xff, 0xe0], 'JFIF', [0]);
const HTML = bytes('<!DOCTYPE html><html><body><script>alert(1)</script>');
const SVG = bytes('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const MP4 = bytes([0, 0, 0, 0x18], 'ftypmp42', [0, 0, 0, 0]);

describe('sniffUploadKind — bytes se asli qism', () => {
  it('asli files pehchanta hai', () => {
    expect(sniffUploadKind(PDF)).toBe('pdf');
    expect(sniffUploadKind(PNG)).toBe('png');
    expect(sniffUploadKind(JPEG)).toBe('jpeg');
    expect(sniffUploadKind(MP4)).toBe('ftyp');
    expect(sniffUploadKind(bytes('ID3', [3, 0]))).toBe('mp3');
    expect(sniffUploadKind(bytes('OggS', [0]))).toBe('ogg');
  });

  it('anjaan bytes par null', () => {
    expect(sniffUploadKind(bytes([0x00, 0x01, 0x02, 0x03]))).toBeNull();
  });
});

describe('screenUpload — active content kabhi nahi', () => {
  it('HTML ko SVG/HTML MIME ke saath reject karta hai', () => {
    for (const mime of ['text/html', 'image/svg+xml', 'application/xhtml+xml', 'text/plain']) {
      const verdict = screenUpload(HTML, mime);
      expect(verdict.ok).toBe(false);
    }
  });

  it('SVG bytes ko image/png bol kar bhejne par bhi pakadta hai', () => {
    const verdict = screenUpload(SVG, 'image/png');
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.kind).toBe('active_content');
  });

  it('HTML ko image/jpeg bol kar bhejne par pakadta hai', () => {
    const verdict = screenUpload(HTML, 'image/jpeg');
    expect(verdict.ok).toBe(false);
  });

  it('BOM/space ke baad chhupa markup bhi pakda jata hai', () => {
    const sneaky = bytes([0xef, 0xbb, 0xbf, 0x20, 0x0a], '<svg><script>x</script></svg>');
    expect(screenUpload(sneaky, 'image/png').ok).toBe(false);
  });
});

describe('screenUpload — asli files chalti rahni chahiye', () => {
  it('PDF, PNG, JPEG, MP4 sab allowed', () => {
    expect(screenUpload(PDF, 'application/pdf').ok).toBe(true);
    expect(screenUpload(PNG, 'image/png').ok).toBe(true);
    expect(screenUpload(JPEG, 'image/jpeg').ok).toBe(true);
    expect(screenUpload(MP4, 'video/mp4').ok).toBe(true);
  });

  it('naye codec (signature anjaan) par asli media reject nahi hoti', () => {
    const verdict = screenUpload(bytes([0x11, 0x22, 0x33, 0x44]), 'audio/amr-wb');
    expect(verdict.ok).toBe(true);
  });

  it('PDF bol kar PNG bhejna mismatch hai', () => {
    const verdict = screenUpload(PNG, 'application/pdf');
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.kind).toBe('mismatch');
  });

  it('image bol kar audio bhejna mismatch hai', () => {
    const verdict = screenUpload(bytes('OggS', [0, 1]), 'image/png');
    expect(verdict.ok).toBe(false);
  });
});
