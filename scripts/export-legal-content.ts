/**
 * Exports the in-app legal pages to Markdown files under docs/legal/.
 *
 *   npx tsx scripts/export-legal-content.ts
 *
 * Why: the same four pages are (a) rendered inside the app from
 * `src/data/legalContent*.ts` and (b) useful as plain documents for records,
 * email, Notion, a future static site, or an advocate's review. Generating them
 * means the two can never disagree — edit the TS content and re-run this.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  LEGAL_CONTACT_EMAIL,
  LEGAL_DOCS,
  LEGAL_PAGE_ORDER,
  LEGAL_VIEW_FOR_DOC,
  type LegalDoc,
  type LegalDocId,
} from '../src/data/legalContent';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'docs', 'legal');

const FILE_NAME: Record<LegalDocId, string> = {
  privacy: 'privacy-policy.md',
  terms: 'terms-and-conditions.md',
  contact: 'contact-and-support.md',
  refund: 'refund-and-cancellation.md',
};

function renderDoc(doc: LegalDoc, lang: 'en' | 'hi', langLabel: string): string {
  const out: string[] = [];
  out.push(`## ${doc.title} (${langLabel})`);
  out.push('');
  out.push(`> ${doc.tagline}`);
  out.push('');
  out.push(`**Last updated:** ${doc.updatedLabel}  `);
  out.push(`**In the app:** \`/?view=${LEGAL_VIEW_FOR_DOC[doc.id]}\` · **Support:** ${LEGAL_CONTACT_EMAIL}`);
  out.push('');
  if (doc.intro) {
    out.push(doc.intro);
    out.push('');
  }

  for (const section of doc.sections) {
    out.push(`### ${section.h}`);
    out.push('');
    for (const para of section.p ?? []) {
      out.push(para);
      out.push('');
    }
    if (section.b?.length) {
      for (const item of section.b) out.push(`- ${item}`);
      out.push('');
    }
    if (section.note) {
      out.push(`> **Note:** ${section.note}`);
      out.push('');
    }
  }
  return out.join('\n');
}

function renderFile(id: LegalDocId): string {
  const docs = LEGAL_DOCS[id];
  const out: string[] = [];
  out.push('<!--');
  out.push('  GENERATED FILE — do not edit by hand.');
  out.push('  Source of truth : src/data/legalContentEn.ts + legalContentHi.ts');
  out.push('  Regenerate with : npx tsx scripts/export-legal-content.ts');
  out.push('-->');
  out.push('');
  out.push(`# ${docs.en.title}`);
  out.push('');
  out.push('School-Connect · public page: `/?view=' + LEGAL_VIEW_FOR_DOC[id] + '`');
  out.push('');
  out.push('---');
  out.push('');
  out.push(renderDoc(docs.en, 'en', 'English — reference version'));
  out.push('---');
  out.push('');
  out.push(renderDoc(docs.hi, 'hi', 'हिंदी — आसान भाषा'));
  out.push('---');
  out.push('');
  out.push(
    'In case of any difference between the two languages, the English version prevails.'
  );
  out.push('');
  return out.join('\n');
}

function main() {
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
  for (const id of LEGAL_PAGE_ORDER) {
    const file = path.join(OUT_DIR, FILE_NAME[id]);
    writeFileSync(file, renderFile(id), 'utf8');
    console.log(`wrote ${path.relative(ROOT, file)}`);
  }
}

main();
