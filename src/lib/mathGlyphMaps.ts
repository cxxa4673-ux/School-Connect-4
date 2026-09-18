/**
 * Codepoint tables shared by the notation translator and the PDF de-mangler.
 *
 * Kept in their own file because both `mathNotation` (translate every odd glyph) and
 * `mathSanitize` (repair a PDF's reordered maths) need the same truth, and a copy of a
 * table in each is how the two drift apart into contradictory rewrites.
 *
 * Only glyphs with ONE unambiguous ASCII reading belong here. `⌀`, `ℓ`, `‰`-style unit
 * marks and every math-alphabetic style are deliberately absent — those are reported as
 * unrecognised instead of being guessed at.
 */

/** Superscripts as typed by PDF math fonts, incl. `⁽ ⁾ ⁻ ⁿ` used by `f²⁽ˣ⁾`. */
export const SUPERSCRIPT_MAP: Record<string, string> = {
  '\u2070': '0', '\u00B9': '1', '\u00B2': '2', '\u00B3': '3', '\u2074': '4',
  '\u2075': '5', '\u2076': '6', '\u2077': '7', '\u2078': '8', '\u2079': '9',
  '\u207A': '+', '\u207B': '-', '\u207F': 'n',
  '\u2071': 'i', '\u02B0': 'h', '\u02B2': 'j', '\u1D47': 'b', '\u1D48': 'd',
  '\u1D49': 'e', '\u1DA0': 'f', '\u1D4B': 'g', '\u1D4D': 'k', '\u1D4E': 'm',
  '\u1D4F': 'p', '\u1D50': 't', '\u2C7C': 'z',
  '\u207D': '(', '\u207E': ')',
  '\u207C': '=',
};

/** Subscripts: `v₀`, `a₁₂`, `x_A`. Emitted as `_c`, which every model reads. */
export const SUBSCRIPT_MAP: Record<string, string> = {
  '\u2080': '0', '\u2081': '1', '\u2082': '2', '\u2083': '3', '\u2084': '4',
  '\u2085': '5', '\u2086': '6', '\u2087': '7', '\u2088': '8', '\u2089': '9',
  '\u208A': '+', '\u208B': '-', '\u208C': '=', '\u208D': '(', '\u208E': ')',
  '\u1D67': 'i', '\u1D68': 'r', '\u1D69': 'u', '\u1D6A': 'v', '\u2C7D': 's',
};

export const isSuperscript = (ch: string | undefined): boolean =>
  ch !== undefined && SUPERSCRIPT_MAP[ch] !== undefined;

export const isSubscript = (ch: string | undefined): boolean =>
  ch !== undefined && SUBSCRIPT_MAP[ch] !== undefined;
