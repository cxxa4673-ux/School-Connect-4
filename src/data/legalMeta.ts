/**
 * Legal-page METADATA only — the small, always-needed facts:
 * which documents exist, in what order, at which `?view=` each is served,
 * and the support address.
 *
 * WHY THIS FILE EXISTS SEPARATELY from `legalContent.ts`:
 * `legalContent.ts` also assembles the full English + Hindi text of all four
 * documents (~130 KB of source). The app shell (App.tsx) and the Sidebar only
 * need the metadata above, but importing it from `legalContent.ts` dragged the
 * entire bilingual corpus into the ENTRY bundle — every visitor downloaded the
 * Privacy Policy before they had even signed in. Keeping the metadata here
 * lets the shell import ~1 KB instead, while the full corpus ships only with
 * the lazy LegalPage chunk. `legalContent.ts` re-exports everything below so
 * existing imports keep working.
 */

import type { LegalDocId, LegalLang } from './legalContentTypes';

export type { LegalDocId, LegalLang };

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