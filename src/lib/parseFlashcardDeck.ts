/**
 * Pull a flashcard deck out of free-form AI mentor text.
 *
 * When a student asks the mentor for a "topic deck" / "10-card revision deck",
 * the model answers with a markdown table (or numbered Q/A pairs) inside the
 * chat bubble. That text used to stay trapped in the mentor panel — Revision
 * Hub never saw the cards. This parser turns those shapes into
 * `{ front, back, formula? }` rows the study store can persist.
 */

export interface ParsedFlashcard {
  front: string;
  back: string;
  formula?: string;
  difficulty?: 'High Yield' | 'Frequently Asked' | 'Tricky Concept';
}

export interface ParsedFlashcardDeck {
  title: string;
  cards: ParsedFlashcard[];
}

const DIFFICULTIES = ['High Yield', 'Frequently Asked', 'Tricky Concept'] as const;

function cleanCell(raw: string): string {
  return String(raw || '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/`/g, '')
    .replace(/^\s*#+\s*/, '')
    .trim();
}

function isSeparatorRow(cells: string[]): boolean {
  return cells.length > 0 && cells.every((c) => /^[\s|:\-]+$/.test(c) || c === '');
}

function looksLikeFrontHeader(h: string): boolean {
  const s = h.toLowerCase();
  return /front|question|prompt|q\.?|card|term|topic/.test(s);
}

function looksLikeBackHeader(h: string): boolean {
  const s = h.toLowerCase();
  return /back|answer|a\.?|definition|explanation|solution|response/.test(s);
}

/** Parse pipe-table rows from a block of markdown. */
function parseMarkdownTables(text: string): { head: string[]; rows: string[][] }[] {
  const lines = text.split(/\r?\n/);
  const tables: { head: string[]; rows: string[][] }[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!/\|/.test(line)) {
      i += 1;
      continue;
    }
    const cellsOf = (l: string) =>
      l
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => cleanCell(c));

    const head = cellsOf(line);
    if (head.length < 2) {
      i += 1;
      continue;
    }
    // Optional separator row
    let j = i + 1;
    if (j < lines.length && isSeparatorRow(cellsOf(lines[j]))) j += 1;

    const rows: string[][] = [];
    while (j < lines.length && /\|/.test(lines[j])) {
      const row = cellsOf(lines[j]);
      if (!isSeparatorRow(row) && row.some((c) => c.length > 0)) rows.push(row);
      j += 1;
    }
    if (rows.length > 0) tables.push({ head, rows });
    i = Math.max(j, i + 1);
  }
  return tables;
}

function cardsFromTable(head: string[], rows: string[][]): ParsedFlashcard[] {
  const lower = head.map((h) => h.toLowerCase());
  let frontIdx = lower.findIndex(looksLikeFrontHeader);
  let backIdx = lower.findIndex(looksLikeBackHeader);
  let formulaIdx = lower.findIndex((h) => /formula|eqn|equation|expression/.test(h));
  let diffIdx = lower.findIndex((h) => /diff|yield|level|tag/.test(h));

  // Fallback: first two non-index columns are front/back.
  if (frontIdx < 0 || backIdx < 0 || frontIdx === backIdx) {
    const contentIdx = head
      .map((_, i) => i)
      .filter((i) => !/^(#|no\.?|s\.?no\.?|n)$/i.test(head[i]) && !/^\d+$/.test(head[i]));
    frontIdx = contentIdx[0] ?? 0;
    backIdx = contentIdx[1] ?? 1;
  }

  const out: ParsedFlashcard[] = [];
  for (const row of rows) {
    const front = cleanCell(row[frontIdx] || '');
    const back = cleanCell(row[backIdx] || '');
    if (!front || !back) continue;
    // Skip header-looking rows that snuck into body
    if (looksLikeFrontHeader(front) && looksLikeBackHeader(back)) continue;
    const formula = formulaIdx >= 0 ? cleanCell(row[formulaIdx] || '') || undefined : undefined;
    const rawDiff = diffIdx >= 0 ? cleanCell(row[diffIdx] || '') : '';
    const difficulty = (DIFFICULTIES as readonly string[]).includes(rawDiff)
      ? (rawDiff as ParsedFlashcard['difficulty'])
      : undefined;
    out.push({ front: front.slice(0, 600), back: back.slice(0, 2000), formula: formula?.slice(0, 300), difficulty });
  }
  return out;
}

/** Numbered Q/A pairs: "1. Q: ... A: ..." or "Card 1 — Front / Back". */
function cardsFromNumberedPairs(text: string): ParsedFlashcard[] {
  const out: ParsedFlashcard[] = [];
  // Pattern: "1. **Front** ... " then "Answer:" / "A:" / "Back:" on same or next lines
  const blockRe =
    /(?:^|\n)\s*(?:\d+[\).:]|card\s*\d+|q\s*\d+)\s*[-–:]?\s*(?:\*\*)?(?:q(?:uestion)?|front)?\s*:?\s*(?:\*\*)?\s*([^\n]{3,400})([\s\S]*?)(?=(?:\n\s*(?:\d+[\).:]|card\s*\d+|q\s*\d+)\s)|$)/gi;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(text)) !== null) {
    const front = cleanCell(m[1] || '');
    const rest = m[2] || '';
    const ansMatch = rest.match(/(?:a(?:nswer)?|back|ans)\s*[:.\-–]\s*([^\n]{2,800})/i);
    if (!front || !ansMatch) continue;
    const back = cleanCell(ansMatch[1]);
    if (!back) continue;
    out.push({ front: front.slice(0, 600), back: back.slice(0, 2000) });
  }
  return out;
}

/** Extract a deck title from headings like "Definite Integrals – 10-Card Revision Deck". */
export function extractDeckTitle(text: string, fallback = 'AI Topic Deck'): string {
  const heading =
    text.match(/^#{1,3}\s+(.+)$/m)?.[1] ||
    text.match(/(?:^|\n)\s*(.{3,80}?(?:card|revision)\s*deck[^\n]*)/i)?.[1] ||
    text.match(/(?:^|\n)\s*(.{3,80}?flashcards?[^\n]*)/i)?.[1];
  const title = cleanCell(heading || fallback)
    .replace(/\s{2,}/g, ' ')
    .slice(0, 60);
  return title || fallback;
}

/**
 * True when the message is clearly a flashcard / revision-deck response worth
 * importing (table with Q/A columns, or several numbered Q/A pairs).
 */
export function looksLikeFlashcardDeck(text: string): boolean {
  if (!text || text.length < 40) return false;
  const lower = text.toLowerCase();
  const hints =
    /flash\s*card|revision\s*deck|card\s*deck|10[-\s]?card|study\s*cards|spaced\s*repetition/.test(lower) ||
    (/\|/.test(text) && /front|question|back|answer/i.test(text));
  if (!hints) return false;
  const parsed = parseFlashcardDeck(text);
  return parsed.cards.length >= 3;
}

/** Main entry: parse whatever deck shape the mentor produced. */
export function parseFlashcardDeck(text: string, fallbackTitle = 'AI Topic Deck'): ParsedFlashcardDeck {
  const title = extractDeckTitle(text, fallbackTitle);
  const tables = parseMarkdownTables(text);
  let cards: ParsedFlashcard[] = [];
  for (const t of tables) {
    const fromTable = cardsFromTable(t.head, t.rows);
    if (fromTable.length > cards.length) cards = fromTable;
  }
  if (cards.length < 3) {
    const pairs = cardsFromNumberedPairs(text);
    if (pairs.length > cards.length) cards = pairs;
  }
  // Cap so a runaway reply cannot flood the deck store.
  return { title, cards: cards.slice(0, 30) };
}
