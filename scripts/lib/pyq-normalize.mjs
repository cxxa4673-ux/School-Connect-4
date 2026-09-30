/**
 * Shared normalisers for previous-year-question (PYQ) source archives.
 *
 * Why this exists
 * ---------------
 * `scripts/build-question-banks.mjs` can only read ONE hand-wired source
 * layout (the ExamOven paper files listed in `JEE_PAPERS`). Loading the real
 * JEE Main archive — 2002 → 2026, ~1 000 shifts — means accepting whatever
 * shape the archive the school is licensed to use happens to have, and turning
 * it into rows the admin panel already knows how to ingest.
 *
 * Everything here is a pure function so it can be unit-tested without touching
 * the filesystem; `scripts/import-pyq-archive.mjs` is the CLI around it.
 *
 * The HTML primitives (`HTML_TAG_RE`, `stripTags`, `collapseWs`,
 * `decodeEntities`) are also imported by `build-question-banks.mjs` so the two
 * pipelines can never drift into cleaning text differently.
 */

/* ------------------------------------------------------------------ */
/* HTML / text primitives                                              */
/* ------------------------------------------------------------------ */

/**
 * Only strip things that really look like HTML tags (known tag name + optional
 * attributes). A bare `<` in maths such as `$x<1 \\ a^2$` must survive.
 */
export const HTML_TAG_RE =
  /<\/?(?:p|div|span|b|i|u|s|strong|em|br|hr|sub|sup|img|ul|ol|li|table|thead|tbody|tfoot|tr|td|th|a|font|center|small|big|code|pre|h[1-6]|svg|g|path|line|circle|ellipse|rect|polygon|polyline|text|tspan|defs|marker|style)(?:\s+[a-zA-Z_:-]+(?:=(?:"[^"]*"|'[^']*'|[^\s"'<>]+))?)*\s*\/?>/gi;

export const stripTags = (s) => String(s ?? '').replace(HTML_TAG_RE, '');

export const collapseWs = (s) =>
  String(s ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

export const decodeEntities = (s) =>
  String(s ?? '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&minus;/g, '−')
    .replace(/&times;/g, '×')
    .replace(/&divide;/g, '÷')
    .replace(/&deg;/g, '°')
    .replace(/&rarr;/g, '→')
    .replace(/&hellip;/g, '…')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    });

/* ------------------------------------------------------------------ */
/* MathML                                                              */
/* ------------------------------------------------------------------ */

const SUP_DIGITS = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', n: 'ⁿ' };
const SUB_DIGITS = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', n: 'ₙ', x: 'ₓ' };

const toScript = (text, table, wrapper) => {
  const chars = [...text];
  if (chars.length && chars.every((c) => table[c] !== undefined)) return chars.map((c) => table[c]).join('');
  return wrapper(text);
};

/**
 * MathML → readable plain text.
 *
 * Deliberately NOT LaTeX: the app renders `$…$` through KaTeX, and a half
 * translated `\frac` with an unbalanced `$` breaks the whole question card.
 * Unicode super/subscripts and `(a)/(b)` fractions always render.
 */
export function mathmlToText(html) {
  let s = String(html ?? '');
  if (!/<math/i.test(s)) return s;

  const convert = (fragment) => {
    let f = fragment;
    let guard = 0;
    // Innermost-first so nested msub/msup collapse correctly.
    while (guard < 40) {
      const before = f;
      f = f.replace(/<mfrac[^>]*>\s*<m[a-z]+[^>]*>([^<]*)<\/m[a-z]+>\s*<m[a-z]+[^>]*>([^<]*)<\/m[a-z]+>\s*<\/mfrac>/gi,
        (_m, a, b) => `(${a.trim()})/(${b.trim()})`);
      f = f.replace(/<msup[^>]*>\s*<m[a-z]+[^>]*>([^<]*)<\/m[a-z]+>\s*<m[a-z]+[^>]*>([^<]*)<\/m[a-z]+>\s*<\/msup>/gi,
        (_m, base, exp) => `${base.trim()}${toScript(exp.trim(), SUP_DIGITS, (t) => `^(${t})`)}`);
      f = f.replace(/<msub[^>]*>\s*<m[a-z]+[^>]*>([^<]*)<\/m[a-z]+>\s*<m[a-z]+[^>]*>([^<]*)<\/m[a-z]+>\s*<\/msub>/gi,
        (_m, base, sub) => `${base.trim()}${toScript(sub.trim(), SUB_DIGITS, (t) => `_(${t})`)}`);
      f = f.replace(/<msqrt[^>]*>([\s\S]*?)<\/msqrt>/gi, (_m, inner) => `√(${stripTags(inner).trim()})`);
      if (f === before) break;
      guard += 1;
    }
    return collapseWs(decodeEntities(stripTags(f.replace(/<\/?m[a-z]+[^>]*>/gi, '')))).replace(/\s+/g, ' ');
  };

  s = s.replace(/<math[^>]*>([\s\S]*?)<\/math>/gi, (_m, inner) => ` ${convert(inner)} `);
  return s;
}

/* ------------------------------------------------------------------ */
/* Rich text                                                           */
/* ------------------------------------------------------------------ */

/**
 * Source HTML/Markdown → text the School-Connect RichText renderer can show.
 * Returns `{ text, figures }` where `figures` are the image URLs pulled out of
 * the markup (they become `[Figure: … — url]` references, never raw `<img>`).
 */
export function cleanRichText(raw, { assetBase = '' } = {}) {
  let s = String(raw ?? '');
  const figures = [];

  const absolutise = (url) => {
    const u = String(url || '').trim().replace(/\\/g, '/');
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    if (!assetBase) return '';
    return assetBase.replace(/\/$/, '') + '/' + u.replace(/^\.?\//, '');
  };

  // 1. inline SVG → placeholder (the vector itself cannot survive a CSV cell)
  s = s.replace(/<svg[\s\S]*?<\/svg>/gi, () => '\n[Figure: see original paper]\n');

  // 2. MathML → unicode text
  s = mathmlToText(s);

  // 3. HTML tables → "cell | cell" lines
  s = s.replace(/<table[\s\S]*?<\/table>/gi, (tbl) => {
    const rows = [...tbl.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) =>
      [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
        .map((c) => collapseWs(stripTags(c[1])).replace(/\n+/g, ' '))
        .join('  |  '),
    );
    return '\n' + rows.join('\n') + '\n';
  });

  // 4. <img> and Markdown images → "[Figure: alt — url]"
  s = s.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const alt = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const url = absolutise(src ? src[1] ?? src[2] ?? src[3] : '');
    const label = (alt && (alt[1] ?? alt[2]) || '').trim() || 'see image';
    if (!url) return `\n[Figure: ${label} — not exported]\n`;
    figures.push(url);
    return `\n[Figure: ${label} — ${url}]\n`;
  });
  s = s.replace(/!\[([^\]]*)\]\((\S+?)\)(?=\s|$)/g, (_m, alt, url) => {
    const abs = absolutise(url);
    const label = alt && !/placeholder/i.test(alt) ? alt.trim() : 'see image';
    if (!abs) return `[Figure: ${label} — not exported]`;
    figures.push(abs);
    return `[Figure: ${label} — ${abs}]`;
  });

  // 5. remaining simple HTML → text
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n');
  s = s.replace(/<sub>([\s\S]*?)<\/sub>/gi, '_$1').replace(/<sup>([\s\S]*?)<\/sup>/gi, '^$1');
  s = stripTags(s);
  s = decodeEntities(s);

  // 6. KaTeX hygiene: zero-width characters, `\cdot` inside `\text{…}`
  s = s.replace(/[\u200B\u200C\u200D\uFEFF]/g, '');
  s = s.replace(/\\text\{([^{}]*)\}/g, (_m, inner) => `\\text{${inner.replace(/\\cdot/g, '·')}}`);

  return { text: collapseWs(s), figures };
}

/* ------------------------------------------------------------------ */
/* Paper identity: year / date / shift                                 */
/* ------------------------------------------------------------------ */

const MONTHS = {
  jan: 'Jan', january: 'Jan', feb: 'Feb', february: 'Feb', mar: 'Mar', march: 'Mar',
  apr: 'Apr', april: 'Apr', may: 'May', jun: 'Jun', june: 'Jun', jul: 'Jul', july: 'Jul',
  aug: 'Aug', august: 'Aug', sep: 'Sep', sept: 'Sep', september: 'Sep', oct: 'Oct',
  october: 'Oct', nov: 'Nov', november: 'Nov', dec: 'Dec', december: 'Dec',
};

const monthName = (raw) => MONTHS[String(raw ?? '').toLowerCase().replace(/[^a-z]/g, '')] || null;

/**
 * Canonical shift label, matching the five papers already in the bank:
 * `"2025 Jan 22 Shift 1"`. Undated papers degrade gracefully
 * (`"2012 Offline"`, `"2004 Paper 1"`), never to an invented date.
 */
export function canonicalShift({ year, month, day, shift, label }) {
  const bits = [];
  if (year) bits.push(String(year));
  const mon = monthName(month);
  if (mon) bits.push(mon);
  if (day) bits.push(String(day).padStart(2, '0'));
  const tail = shift ? `Shift ${shift}` : (label || '').trim();
  if (tail) bits.push(tail);
  return bits.join(' ').trim();
}

const shiftNumber = (raw) => {
  const v = String(raw ?? '').toLowerCase();
  if (/shift\s*-?\s*1|morning|forenoon|\bfn\b|slot\s*-?\s*1|first/.test(v)) return 1;
  if (/shift\s*-?\s*2|evening|afternoon|\ban\b|slot\s*-?\s*2|second/.test(v)) return 2;
  if (/shift\s*-?\s*3|third/.test(v)) return 3;
  return null;
};

/**
 * Pull `{ examType, year, month, day, shift }` out of the free-text paper
 * labels archives use — `"JEE Main 2023 (31 Jan Shift 1)"`,
 * `"JEE Main 2019 (9 April Morning Slot)"`, `"AIEEE 2004 (Offline)"` — or out
 * of a filename such as `JEE_Main_2023_01_Feb_Shift_1.json` /
 * `jeeMain_2025_22Jan_shift1.json`.
 *
 * Returns `null` for the fields it cannot read rather than guessing: a wrong
 * date silently files a paper under the wrong shift, which is worse than an
 * obviously incomplete one the operator can fix.
 */
export function parsePaperLabel(raw) {
  const src = String(raw ?? '').replace(/[_]+/g, ' ').replace(/\.(json|csv|pdf|txt)$/i, '');
  const out = { examType: null, year: null, month: null, day: null, shift: null, label: null };

  const exam = src.match(/\b(JEE\s*Main|JEE\s*Advanced|AIEEE|NEET(?:\s*UG)?|BITSAT|WBJEE|MHT\s*CET)\b/i);
  if (exam) {
    // `jeeMain_2025_…` has no space, `JEE Main 2025 …` does — compare without.
    const e = exam[1].toLowerCase().replace(/\s+/g, '');
    out.examType = e.startsWith('jeemain') ? 'JEE Main'
      : e.startsWith('jeeadvanced') ? 'JEE Advanced'
      : e.startsWith('aieee') ? 'AIEEE'
      : e.startsWith('neet') ? 'NEET'
      : exam[1].replace(/\s+/g, ' ').trim().toUpperCase();
  } else if (/jeemain/i.test(String(raw ?? '').replace(/[^a-z]/gi, ''))) {
    out.examType = 'JEE Main';
  }

  const year = src.match(/\b(19[89]\d|20[0-4]\d)\b/);
  if (year) out.year = Number(year[1]);

  // "31 Jan" / "Jan 31" / "31st January"
  const dm = src.match(/\b(\d{1,2})\s*(?:st|nd|rd|th)?\s*[-\s]?\s*([A-Za-z]{3,9})\b/);
  const md = src.match(/\b([A-Za-z]{3,9})\s*[-\s]?\s*(\d{1,2})\s*(?:st|nd|rd|th)?\b/);
  if (dm && monthName(dm[2])) {
    out.day = Number(dm[1]);
    out.month = monthName(dm[2]);
  } else if (md && monthName(md[1]) && Number(md[2]) <= 31) {
    out.month = monthName(md[1]);
    out.day = Number(md[2]);
  }
  if (out.day && (out.day < 1 || out.day > 31)) { out.day = null; out.month = null; }

  out.shift = shiftNumber(src);
  if (!out.shift) {
    if (/offline|pen\s*and\s*paper/i.test(src)) out.label = 'Offline';
    else if (/online/i.test(src)) out.label = 'Online';
    else {
      const paper = src.match(/\bpaper\s*-?\s*([12])\b/i);
      if (paper) out.label = `Paper ${paper[1]}`;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Field normalisers                                                   */
/* ------------------------------------------------------------------ */

const SUBJECTS = {
  physics: 'Physics', phy: 'Physics',
  chemistry: 'Chemistry', chem: 'Chemistry',
  mathematics: 'Mathematics', maths: 'Mathematics', math: 'Mathematics',
  biology: 'Biology', bio: 'Biology', botany: 'Biology', zoology: 'Biology',
};

export const normalizeSubject = (v) => SUBJECTS[String(v ?? '').toLowerCase().replace(/[^a-z]/g, '')] || null;

export function normalizeDifficulty(v) {
  if (typeof v === 'number') return v <= 1 ? 'Easy' : v >= 3 ? 'Hard' : 'Medium';
  const s = String(v ?? '').trim().toLowerCase();
  if (!s) return 'Medium';
  if (/^\d+$/.test(s)) return normalizeDifficulty(Number(s));
  if (s.startsWith('e')) return 'Easy';
  if (s.startsWith('h') || s.startsWith('d')) return 'Hard';
  return 'Medium';
}

export function normalizeQuestionType(v, { options = [], numericalAnswer } = {}) {
  const key = String(v ?? '').toLowerCase().replace(/[^a-z]/g, '');
  if (key.startsWith('num') || key === 'integer' || key === 'nat' || key === 'numeric') return 'numerical';
  if (key.startsWith('assertion') || key === 'ar') return 'assertion_reason';
  if (key.startsWith('mcq') || key.startsWith('single')) return 'single_correct';
  if (!options.length && numericalAnswer !== undefined && numericalAnswer !== null) return 'numerical';
  return 'single_correct';
}

/** `"$1.6$"`, `"12"`, `"−3"`, `"2,500"` → `{ value, tolerance }`; else null. */
export function parseNumericAnswer(raw) {
  const s = String(raw ?? '').replace(/\$/g, '').replace(/[,\s]/g, '').replace(/[−–—]/g, '-').trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  const dec = (s.split('.')[1] || '').length;
  return { value: n, tolerance: dec ? Number((10 ** -dec / 2).toFixed(dec + 1)) : 0 };
}

/**
 * Resolve the answer key against the UNCOMPACTED option list.
 *
 * Returns `null` when the key cannot be read — callers must reject the row.
 * Defaulting to 0 marks option A correct on every unreadable row, which on a
 * 15 000-question import is a bank full of wrong keys nobody can see.
 */
export function resolveOptionIndex(raw, options) {
  if (raw === undefined || raw === null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const letter = s.toUpperCase().match(/^\(?([A-E])\)?[.)]?$/);
  if (letter) {
    const i = letter[1].charCodeAt(0) - 65;
    return i < options.length && String(options[i] ?? '').trim() ? i : null;
  }
  const norm = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (/^\d+$/.test(s)) {
    const n = Number(s);
    // Archives are inconsistent: 1-based when they print "Option 3", 0-based
    // when they dump an array index. 1..len wins because it is the common one;
    // 0 can only be an index.
    const i = n >= 1 && n <= options.length ? n - 1 : n === 0 ? 0 : -1;
    if (i >= 0 && String(options[i] ?? '').trim()) return i;
    // Not a position — but "34" against options 30/32/34/36 is the ANSWER
    // VALUE, which numerical papers key that way. Fall through to text match.
  }
  const byText = options.findIndex((o) => norm(o) === norm(s));
  return byText >= 0 ? byText : null;
}

/**
 * A field that is documented as a 0-based index. No 1-based guessing, no text
 * matching — if it does not point at a filled option it is broken input.
 */
export function zeroBasedIndex(raw, options) {
  const n = typeof raw === 'number' ? raw : /^-?\d+$/.test(String(raw ?? '').trim()) ? Number(raw) : NaN;
  if (!Number.isInteger(n) || n < 0 || n >= options.length) return null;
  return String(options[n] ?? '').trim() ? n : null;
}

/* ------------------------------------------------------------------ */
/* Stable ids                                                          */
/* ------------------------------------------------------------------ */

/**
 * Mirrors `stableQuestionId` in `src/server/platformContent.ts` so an archive
 * re-imported next month UPDATES the same rows instead of duplicating the
 * paper. Keep the two in sync — the test asserts the shape.
 */
export function stableQuestionId(createHash, { examType, year, shift, text, options }) {
  const seed = [
    String(examType ?? '').toLowerCase().trim(),
    year ?? '',
    String(shift ?? '').toLowerCase().trim(),
    String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase(),
    (options || []).map((o) => String(o ?? '').replace(/\s+/g, ' ').trim().toLowerCase()).join('|'),
  ].join('~');
  return `q_pf_${createHash('sha1').update(seed).digest('hex').slice(0, 24)}`;
}

/* ------------------------------------------------------------------ */
/* Paper patterns                                                      */
/* ------------------------------------------------------------------ */

/**
 * Opt-in knowledge about a known paper layout, for archives that dump 75 bare
 * questions with no subject column and no question-type column — which is how
 * most JEE Main exports look.
 *
 * `jee-main-75` is the pattern NTA has used since 2021: 25 questions per
 * subject (Maths → Physics → Chemistry) and the last 5 of each block are
 * Section B numerical-answer questions. Applying it is a CHOICE the operator
 * makes per archive, never a guess: a paper from 2014 has 90 questions and no
 * Section B at all, and mislabelling those would be worse than leaving them
 * unclassified.
 */
export const PAPER_PATTERNS = {
  'jee-main-75': {
    size: 75,
    subjectFor: (n) => (n <= 25 ? 'Mathematics' : n <= 50 ? 'Physics' : 'Chemistry'),
    numericalRanges: [[21, 25], [46, 50], [71, 75]],
  },
  'jee-main-90': {
    // 2020–2021 style: 90 questions, 20 MCQ + 10 numerical per subject,
    // Maths → Physics → Chemistry, students attempt 5 of the 10 numericals.
    size: 90,
    subjectFor: (n) => (n <= 30 ? 'Mathematics' : n <= 60 ? 'Physics' : 'Chemistry'),
    numericalRanges: [[21, 30], [51, 60], [81, 90]],
  },
};

export const patternSubject = (pattern, n) => {
  const p = PAPER_PATTERNS[pattern];
  return p && Number.isFinite(n) && n >= 1 && n <= p.size ? p.subjectFor(n) : null;
};

export const patternIsNumerical = (pattern, n) => {
  const p = PAPER_PATTERNS[pattern];
  return !!p && Number.isFinite(n) && p.numericalRanges.some(([a, b]) => n >= a && n <= b);
};

/* ------------------------------------------------------------------ */
/* Source shapes                                                       */
/* ------------------------------------------------------------------ */

/**
 * Identify which archive layout a parsed JSON payload uses.
 *
 * - `examoven`  – array of `{ question_number, options:{a..d}, correct_answer }`
 * - `examside`  – one object per question with `pyq_info` / `tags` / `solution`
 * - `flat`      – any array of question-ish objects (loose field names)
 */
export function detectShape(payload) {
  if (payload && !Array.isArray(payload) && typeof payload === 'object') {
    if (payload.pyq_info || (payload.tags && payload.question)) return 'examside';
    if (Array.isArray(payload.questions)) return detectShape(payload.questions);
    return 'unknown';
  }
  if (!Array.isArray(payload) || !payload.length) return 'unknown';
  const first = payload.find((p) => p && typeof p === 'object');
  if (!first) return 'unknown';
  if (first.pyq_info || (first.tags && first.question)) return 'examside';
  if (first.options && !Array.isArray(first.options) && typeof first.options === 'object') return 'examoven';
  if (first.question_text || first.questionText || first.question) return 'flat';
  return 'unknown';
}

/**
 * Some archives wrap a field as `{ text: "…" }` (ExamSIDE-style exports do it
 * for both the stem and the solution). Unwrap before anything stringifies it
 * into a literal `"[object Object]"`.
 */
const textOf = (v) => {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v.text ?? v.value ?? v.html ?? '';
  return v;
};

const firstDefined = (obj, keys) => {
  for (const k of keys) {
    const v = textOf(obj[k]);
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return undefined;
};

/**
 * One source question → the draft shape the admin bulk importer accepts
 * (`parseBulkImport` in `src/services/platformContentService.ts`).
 *
 * Returns `{ draft }` or `{ error }`. Never a half-built row: a question with
 * an unreadable key or no options is an operator problem, not a silent zero.
 */
export function toDraft(rawQuestion, ctx = {}) {
  const q = rawQuestion && typeof rawQuestion === 'object' ? rawQuestion : {};
  const {
    assetBase = '', defaults = {}, requireSolution = false, pattern = null, index,
    stripOptionLetters = false,
  } = ctx;
  const questionNumber = Number(
    firstDefined(q, ['question_number', 'questionNumber', 'number', 'q_no', 'qno', 'index']) ?? index ?? NaN,
  );

  // --- paper identity -------------------------------------------------
  const tags = (q.tags && typeof q.tags === 'object' && !Array.isArray(q.tags)) ? q.tags : {};
  const fromInfo = q.pyq_info ? parsePaperLabel(q.pyq_info) : {};
  const year = Number(firstDefined(q, ['year']) ?? tags.year ?? fromInfo.year ?? defaults.year ?? NaN);
  const examType = String(
    firstDefined(q, ['examType', 'exam_type', 'exam']) ?? tags.exam_name ?? fromInfo.examType ?? defaults.examType ?? '',
  ).trim();

  let shiftOrSet = String(firstDefined(q, ['shiftOrSet', 'shift_or_set', 'session', 'paper', 'set']) ?? '').trim();
  if (!shiftOrSet) {
    const rawShift = firstDefined(q, ['shift']) ?? tags.shift ?? '';
    const parsedShift = parsePaperLabel(String(rawShift));
    shiftOrSet = canonicalShift({
      year: Number.isFinite(year) ? year : null,
      month: fromInfo.month ?? defaults.month ?? null,
      day: fromInfo.day ?? defaults.day ?? null,
      shift: parsedShift.shift ?? fromInfo.shift ?? defaults.shift ?? null,
      label: fromInfo.label ?? defaults.label ?? null,
    });
  }
  if (!shiftOrSet) shiftOrSet = String(defaults.shiftOrSet ?? '').trim();
  // Only a year and nothing else is NOT a paper. Parking these in a shift of
  // their own keeps them usable for chapter/topic practice without inventing a
  // sitting that never happened — and makes them easy to find and place later.
  const yearOnly = Number.isFinite(year) && shiftOrSet === String(year);
  if (yearOnly) shiftOrSet = `${year} Shift unknown`;

  // --- text -----------------------------------------------------------
  const rawText = firstDefined(q, ['questionText', 'question_text', 'statement', 'text', 'question']);
  const cleanedQ = cleanRichText(rawText, { assetBase });
  if (!cleanedQ.text || cleanedQ.text.replace(/\[Figure:[^\]]*\]/g, '').trim().length < 8) {
    return { error: 'question text missing or too short' };
  }

  // --- options --------------------------------------------------------
  const rawOptions = Array.isArray(q.options)
    ? q.options
    : q.options && typeof q.options === 'object'
      ? ['a', 'b', 'c', 'd', 'e'].map((k) => q.options[k] ?? q.options[k.toUpperCase()]).filter((v) => v !== undefined)
      : ['optionA', 'optionB', 'optionC', 'optionD'].map((k) => q[k]).filter((v) => v !== undefined);
  let options = rawOptions
    .map((o) => cleanRichText(typeof o === 'object' && o ? (o.text ?? o.value ?? '') : o, { assetBase }).text);
  // Some archives print the option letter inside the option text
  // (`"(a) Bulk modulus"`). Stripping it is OPT-IN and only happens when every
  // option carries its own positional letter, because JEE is full of options
  // that legitimately begin with one — `"(A) and (B) only"` must survive.
  if (stripOptionLetters) {
    const prefix = /^\(?([A-Ea-e])\)[.)\s]\s*/;
    const positional = options.every((o, i) => {
      if (!o.trim()) return true;
      const m = o.match(prefix);
      return !!m && m[1].toLowerCase().charCodeAt(0) - 97 === i;
    });
    if (positional) options = options.map((o) => o.replace(prefix, '').trim());
  }

  // --- key ------------------------------------------------------------
  // `correctOptionIndex` is OUR field and is unambiguously 0-based; a source's
  // `answer` / `correct_answer` is ambiguous and usually 1-based ("Option 3").
  // Reading one as the other shifts the key by a whole option on every row.
  const zeroBasedKey = firstDefined(q, ['correctOptionIndex', 'correct_option_index']);
  const rawKey = zeroBasedKey ?? firstDefined(q, ['correct_answer', 'correctAnswer', 'answer', 'key', 'correct']);
  const rawNumeric = firstDefined(q, ['numericalAnswer', 'numerical_answer', 'numeric']);
  const numericParsed = rawNumeric !== undefined ? parseNumericAnswer(rawNumeric) : null;
  const rawType = firstDefined(q, ['questionType', 'question_type', 'type']);
  const questionType = (!rawType && patternIsNumerical(pattern, questionNumber))
    ? 'numerical'
    : normalizeQuestionType(rawType, {
      options: options.filter(Boolean),
      numericalAnswer: numericParsed ? numericParsed.value : undefined,
    });

  const subject = normalizeSubject(firstDefined(q, ['subject']) ?? tags.subject_name ?? defaults.subject)
    || patternSubject(pattern, questionNumber);
  if (!subject) {
    return { error: 'subject missing — add a subject column, or pass --paper-pattern jee-main-75 if the file is a full NTA paper in order' };
  }

  const draft = {
    questionText: cleanedQ.text,
    examType,
    subject,
    chapter: String(firstDefined(q, ['chapter', 'unit']) ?? tags.chapter_name ?? defaults.chapter ?? '').trim(),
    topic: String(firstDefined(q, ['topic', 'subtopic']) ?? tags.topic_name ?? '').trim() || undefined,
    year: Number.isFinite(year) ? year : undefined,
    shiftOrSet: shiftOrSet || undefined,
    questionType,
    difficulty: normalizeDifficulty(firstDefined(q, ['difficulty', 'level'])),
    options: [],
  };

  if (questionType === 'numerical') {
    // Archives store a Section-B numerical either as a bare value, or — the
    // common case — as a 4-option MCQ whose keyed option IS the answer.
    const keyedIndex = zeroBasedKey !== undefined
      ? zeroBasedIndex(zeroBasedKey, options)
      : resolveOptionIndex(rawKey, options);
    const numeric = numericParsed
      ?? (rawKey !== undefined ? parseNumericAnswer(rawKey) : null)
      ?? (keyedIndex !== null ? parseNumericAnswer(options[keyedIndex]) : null);
    if (!numeric) return { error: 'numerical question without a readable numeric answer' };
    draft.numericalAnswer = numeric.value;
    const tol = firstDefined(q, ['numericalTolerance', 'numerical_tolerance', 'tolerance']);
    const parsedTol = tol !== undefined ? Number(tol) : NaN;
    draft.numericalTolerance = Number.isFinite(parsedTol) ? parsedTol : numeric.tolerance;
    draft.options = options.filter(Boolean);
  } else {
    const filled = options.filter(Boolean);
    if (filled.length < 2) return { error: 'fewer than 2 options' };
    const slot = zeroBasedKey !== undefined
      ? zeroBasedIndex(zeroBasedKey, options)
      : resolveOptionIndex(rawKey, options);
    if (slot === null) return { error: `answer key unreadable (${JSON.stringify(rawKey ?? null)})` };
    // Resolve against the original column positions first, THEN drop blanks —
    // a blank option B still means "answer C" = the third column.
    draft.correctOptionIndex = options.slice(0, slot).filter(Boolean).length;
    draft.options = filled;
  }

  // --- solution -------------------------------------------------------
  const rawSolution = firstDefined(q, ['explanation', 'solution', 'answer_explanation']);
  const solution = cleanRichText(rawSolution, { assetBase }).text;
  if (solution) draft.explanation = solution;
  else if (requireSolution) return { error: 'no solution text' };

  const formula = firstDefined(q, ['formulaUsed', 'formula_used', 'formula']);
  if (formula) draft.formulaUsed = cleanRichText(formula, { assetBase }).text;
  const concept = firstDefined(q, ['keyConcept', 'key_concept', 'concept']);
  if (concept) draft.keyConcept = cleanRichText(concept, { assetBase }).text;

  const extraTags = [];
  if (Array.isArray(q.tagList)) extraTags.push(...q.tagList.map(String));
  if (Array.isArray(q.tags)) extraTags.push(...q.tags.map(String));
  if (typeof q.tags === 'string') extraTags.push(...q.tags.split(/\s*[|;,]\s*/));
  if (cleanedQ.figures.length) extraTags.push('Figure-based');
  if (yearOnly) extraTags.push('Shift unknown');
  const cleanTags = [...new Set(extraTags.map((t) => t.trim()).filter(Boolean))].slice(0, 12);
  if (cleanTags.length) draft.tags = cleanTags;

  return { draft, figures: cleanedQ.figures };
}
