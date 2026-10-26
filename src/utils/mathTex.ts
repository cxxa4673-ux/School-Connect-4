/**
 * Character hygiene for LaTeX before it reaches KaTeX.
 *
 * WHY
 * ---
 * The console filled up with
 *
 *   No character metrics for ' ' in style 'Main-Regular' and mode 'text'
 *
 * That is KaTeX's own warning (not ours) for a character it has no font metrics
 * for, and the character LOOKS like a space. It is one of the typographic
 * spaces — U+2009 THIN SPACE, U+202F NARROW NO-BREAK, U+200A HAIR, U+2003 EM,
 * U+200B ZERO WIDTH — which arrive whenever a question is copied from Word, a
 * PDF or a website. KaTeX supports U+00A0 (a plain non-breaking space) but has
 * no metrics for these, so each one logs a warning and is drawn with a
 * fallback box.
 *
 * The fix is deliberately narrow: map the space family onto U+0020 (LaTeX
 * ignores ordinary spaces in math mode, and inside `\text{}` a space is exactly
 * what the author meant), drop zero-width characters, and leave every other
 * character alone. Rewriting maths would be worse than a console warning.
 */

/** Typographic spaces → a plain space. */
const TYPOGRAPHIC_SPACES = /[\u2000-\u200A\u202F\u205F\u3000]/g;
/** Zero-width / joiners / BOM / soft hyphen → nothing at all. */
const INVISIBLES = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

/**
 * Normalise the characters KaTeX cannot draw. Idempotent, and a no-op for
 * ordinary ASCII maths, which is the important property: typed formulas must
 * come out byte-identical.
 */
export function normalizeTexCharacters(tex: string): string {
  if (!tex) return tex;
  return tex.replace(TYPOGRAPHIC_SPACES, ' ').replace(INVISIBLES, '');
}

/** True when normalising would change the string (useful for tests/diagnostics). */
export function hasTexUnsafeCharacters(tex: string): boolean {
  if (!tex) return false;
  return /[\u2000-\u200D\u202F\u205F\u3000\u2060\uFEFF\u00AD]/.test(tex);
}
