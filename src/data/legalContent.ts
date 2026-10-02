/**
 * Legal pages — content index.
 *
 * One source of truth for the four legal/informational pages the sidebar and
 * the login screen link to:
 *
 *   privacy  → ?view=privacy   Privacy Policy / गोपनीयता नीति
 *   terms    → ?view=tos       Terms and Conditions / नियम और शर्तें
 *   contact  → ?view=contact   Contact Us and Support / संपर्क और सहायता
 *   refund   → ?view=refund    Refund and Cancellation Policy / रिफंड और कैंसिलेशन
 *
 * Each page exists in English and Hindi. The English file is the reference
 * version (stated on every page); the Hindi file is the "aasan bhasha" reading
 * for users who prefer Devanagari.
 *
 * TO EDIT THE TEXT: change `legalContentEn.ts` / `legalContentHi.ts` only —
 * both are typed against `legalContentTypes.ts`, so a section that exists in
 * one language but not the other fails `tsc` instead of shipping a half-empty
 * page. Remember to update `updatedLabel` / `updatedISO` on the pages you edit.
 */

import { LEGAL_DOCS_EN } from './legalContentEn';
import { LEGAL_DOCS_HI } from './legalContentHi';
import type { LegalDoc, LegalDocId, LegalLang } from './legalContentTypes';

export type { LegalDoc, LegalDocId, LegalLang, LegalSection } from './legalContentTypes';

/** Official support address used across all four pages. */
export const LEGAL_CONTACT_EMAIL = 'support@school-connect.app';

/** Order the pages are listed in the sidebar and the page contents. */
export const LEGAL_PAGE_ORDER: readonly LegalDocId[] = ['privacy', 'terms', 'contact', 'refund'];

/** The `?view=` value each document is served at (terms lives at `tos`). */
export const LEGAL_VIEW_FOR_DOC: Record<LegalDocId, string> = {
  privacy: 'privacy',
  terms: 'tos',
  contact: 'contact',
  refund: 'refund',
};

/** Reverse lookup: a `?view=` value → the document it renders. */
export const LEGAL_DOC_FOR_VIEW: Record<string, LegalDocId> = {
  privacy: 'privacy',
  tos: 'terms',
  contact: 'contact',
  refund: 'refund',
};

/** Bilingual content, assembled from the two language files. */
export const LEGAL_DOCS: Record<LegalDocId, Record<LegalLang, LegalDoc>> = {
  privacy: { en: LEGAL_DOCS_EN.privacy, hi: LEGAL_DOCS_HI.privacy },
  terms: { en: LEGAL_DOCS_EN.terms, hi: LEGAL_DOCS_HI.terms },
  contact: { en: LEGAL_DOCS_EN.contact, hi: LEGAL_DOCS_HI.contact },
  refund: { en: LEGAL_DOCS_EN.refund, hi: LEGAL_DOCS_HI.refund },
};

/** One document in one language. */
export function getLegalDoc(id: LegalDocId, lang: LegalLang): LegalDoc {
  return LEGAL_DOCS[id][lang];
}

/** True when the string names one of the four legal documents. */
export function isLegalDocId(value: string | null | undefined): value is LegalDocId {
  return value === 'privacy' || value === 'terms' || value === 'contact' || value === 'refund';
}

/** Language tabs, in display order. */
export const LEGAL_LANGS: readonly { id: LegalLang; label: string; aria: string }[] = [
  { id: 'en', label: 'English', aria: 'Read this page in English' },
  { id: 'hi', label: 'हिंदी', aria: 'यह page हिंदी में पढ़ें' },
];

/**
 * Where the language preference is remembered. Account-scoped by the caller
 * (see LegalPages.tsx), device-wide for guests.
 */
export const LEGAL_LANG_STORAGE_KEY = 'sc_legal_lang';
