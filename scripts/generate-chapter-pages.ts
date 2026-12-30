/**
 * Splits the master dataset (src/data/jee-chapters.json, 110 chapters) into
 * per-page chunks + a lightweight index so the Mind Map library can load
 * only the first page initially and fetch later pages on demand.
 *
 * Run: npx tsx scripts/generate-chapter-pages.ts
 * Outputs:
 *   src/data/jee-chapters-index.json        (id/num/part/title/subtitle,
 *                                            first branch title, node count,
 *                                            flashcard-deck node ids)
 *   src/data/jee-chapters-pages/page-NN.json (PAGE_SIZE full chapters each)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deckNodes, flattenNodes } from '../src/components/mindmap/mindMapLib';
import type { MindChapter } from '../src/components/mindmap/types';

const PAGE_SIZE = 10;
const root = resolve(process.cwd());
const chapters = JSON.parse(
  readFileSync(resolve(root, 'src/data/jee-chapters.json'), 'utf8'),
) as MindChapter[];

const index = chapters.map((ch) => ({
  id: ch.id,
  num: ch.num,
  part: ch.part,
  title: ch.title,
  ...(ch.subtitle ? { subtitle: ch.subtitle } : {}),
  firstBranchTitle: ch.branches[0]?.title || '',
  nodeCount: flattenNodes(ch).length,
  deckIds: deckNodes(ch).map((n) => n.id),
}));
writeFileSync(resolve(root, 'src/data/jee-chapters-index.json'), JSON.stringify(index));

const outDir = resolve(root, 'src/data/jee-chapters-pages');
mkdirSync(outDir, { recursive: true });
const pageCount = Math.ceil(chapters.length / PAGE_SIZE);
for (let p = 0; p < pageCount; p++) {
  const slice = chapters.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE);
  writeFileSync(resolve(outDir, `page-${String(p + 1).padStart(2, '0')}.json`), JSON.stringify(slice));
}
console.log(`index entries: ${index.length}; pages: ${pageCount} x ${PAGE_SIZE}`);
