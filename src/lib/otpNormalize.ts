/**
 * Normalise a one-time code entered or pasted by the user.
 *
 * Why this exists:
 *   • Copy-pasting from Gmail / SMS on Android & iOS frequently includes thin
 *     spaces, hyphens, or zero-width joiners (e.g. `123 456`, `\u200B123456`).
 *   • Students/parents on Hindi, Bengali, Arabic-Indic or fullwidth keyboards
 *     can type regional numerals (`१२३४५६`, `১২৩৪৫৬`, `١٢٣٤٥٦`, `１２３４５６`),
 *     which `replace(/\D/g, '')` previously stripped to an empty string or
 *     rejected as a wrong OTP on the server.
 *
 * Shared by both browser and server (zero runtime dependencies).
 */
export function normalizeOtpDigits(raw: unknown): string {
  const text = String(raw ?? '');
  if (!text) return '';
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i);
    // ASCII 0-9
    if (cp >= 0x30 && cp <= 0x39) {
      out += text[i];
    }
    // Devanagari ०-९ (U+0966..U+096F)
    else if (cp >= 0x0966 && cp <= 0x096f) {
      out += String.fromCharCode(0x30 + (cp - 0x0966));
    }
    // Bengali ০-৯ (U+09E6..U+09EF)
    else if (cp >= 0x09e6 && cp <= 0x09ef) {
      out += String.fromCharCode(0x30 + (cp - 0x09e6));
    }
    // Arabic-Indic ٠-٩ (U+0660..U+0669)
    else if (cp >= 0x0660 && cp <= 0x0669) {
      out += String.fromCharCode(0x30 + (cp - 0x0660));
    }
    // Extended Arabic-Indic ۰-۹ (U+06F0..U+06F9)
    else if (cp >= 0x06f0 && cp <= 0x06f9) {
      out += String.fromCharCode(0x30 + (cp - 0x06f0));
    }
    // Fullwidth ０-９ (U+FF10..U+FF19)
    else if (cp >= 0xff10 && cp <= 0xff19) {
      out += String.fromCharCode(0x30 + (cp - 0xff10));
    }
  }
  return out;
}
