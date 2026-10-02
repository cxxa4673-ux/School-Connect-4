/**
 * Shared types for the legal pages.
 *
 * Both language files (legalContentEn.ts / legalContentHi.ts) are typed with
 * these, so the two tabs cannot drift apart structurally: a section added in
 * English without a Hindi counterpart (or vice versa) fails the build.
 */

export type LegalDocId = 'privacy' | 'terms' | 'contact' | 'refund';

export type LegalLang = 'en' | 'hi';

export interface LegalSection {
  /** Stable id used for the in-page contents links (#legal-<doc>-<id>). */
  id: string;
  /** Section heading. */
  h: string;
  /** 'disclaimer' sections render with the highlighted notice styling. */
  kind?: 'disclaimer';
  /** Paragraphs, in order. */
  p?: string[];
  /** Bullet points, in order. */
  b?: string[];
  /** A single highlighted note shown under the section. */
  note?: string;
}

export interface LegalDoc {
  id: LegalDocId;
  /** Page title, e.g. "Privacy Policy". */
  title: string;
  /** One-line description under the title. */
  tagline: string;
  /** Human-readable last-updated label, e.g. "2 October 2026". */
  updatedLabel: string;
  /** Machine-readable date for <time dateTime="…">. */
  updatedISO: string;
  /** Short introduction paragraph shown in the banner. */
  intro?: string;
  sections: LegalSection[];
}
