#!/usr/bin/env node
/**
 * build-neet-pyq-admin-csv.mjs
 * ----------------------------
 * Converts community NEET/AIPMT PYQ datasets (AIPMT 2000 → NEET 2025,
 * ~6k questions) into Admin-panel-ready CSV files that import through
 * BulkContentUpload → Questions tab (parseQuestionUpload).
 *
 * SOURCES (union — prj3 is primary, jeeneetards fills its few gaps)
 *   [1] https://github.com/vaibhav25bcs10507-pixel/prj3 — chapter-wise
 *       ExamSIDE-format JSONs, 2000 → 2025 (more complete per paper).
 *         curl -L -o /tmp/prj3.tar.gz \
 *           "https://codeload.github.com/vaibhav25bcs10507-pixel/prj3/tar.gz/refs/heads/main"
 *         mkdir -p /tmp/prj3 && tar xzf /tmp/prj3.tar.gz -C /tmp/prj3 --strip-components=1
 *   [2] https://github.com/skndash96/jeeneetards — AIPMT 2000 → NEET 2023
 *       (paper-wise JSONs; only questions missing from [1] are taken).
 *         curl -L -o /tmp/jeeneetards.tar.gz \
 *           "https://codeload.github.com/skndash96/jeeneetards/tar.gz/refs/heads/main"
 *         mkdir -p /tmp/jeeneetards && tar xzf /tmp/jeeneetards.tar.gz \
 *           -C /tmp/jeeneetards --strip-components=1
 *       Answer keys cross-checked: prj3 vs jeeneetards agree on ~99.8% of
 *       overlapping questions; 2024/2025 keys additionally 100% match an
 *       independent ExamSIDE scrape (firnweh/prajna-slm).
 *
 * OUTPUT (committed, imported by staff, NOT bundled into the app)
 *   data/neet-pyq/import/neet-pyq-<years>.csv   one row per question, each file < 1.3 MB
 *   data/neet-pyq/import/import-manifest.json   per-file counts + coverage + skips
 *
 * CSV COLUMNS (admin template order first, then extras the parser understands)
 *   questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,
 *   chapter,topic,year,shiftOrSet,difficulty,explanation,type,tags
 *
 * CONVERSION RULES (same renderer dialect as scripts/build-jee-pyq-examgoal.mjs)
 *   - HTML → plain text + $…$/$$…$$ KaTeX + markdown-lite (see htmlToText).
 *     $$…$$ display math is KEPT (mathRenderer supports it).
 *   - Single correct option → single_correct (a/b/c/d). Two rescues:
 *       * 'mcqm' rows with exactly ONE correct option are imported (source
 *         mislabelled them) with a tag noting the single kept key.
 *       * Non-letter answer identifiers (e.g. correct '1' with options
 *         1–4) resolve positionally, else against actual identifiers.
 *   - Multi-key rows adjudicated in scripts/neet-pyq-multikey.json are
 *     imported with their hand-verified official key. Other genuinely
 *     multi-answer rows are SKIPPED — the app only supports
 *     single-correct, and guessing a key would corrupt the bank.
 *   - Dedupe key is NORMALISED (case/whitespace-insensitive) text + options,
 *     so the same question from both sources collapses to one row (prj3's
 *     copy wins). Same key but different answer keys are recorded in the
 *     manifest as answerConflicts (kept: prj3) instead of being guessed.
 *   - Duplicates across papers (NEET repeats questions) collapse to the
 *     earliest paper; later paper(s) are recorded in tags as "Repeated in: …".
 *   - subject: physics/chemistry/biology → Physics/Chemistry/Biology.
 *     Botany vs Zoology is preserved via chapterGroup in tags.
 *   - shiftOrSet uses the EXACT labels from data/neet-pyq/paper-catalog-2013-2026.csv
 *     for 2013–2025 sittings; pre-2013 papers use "YYYY | AIPMT | Main/Mains/Prelims".
 *   - examType is always "NEET UG" (the app's ExamType for the whole AIPMT/NEET lineage).
 *
 * Usage:
 *   node scripts/build-neet-pyq-admin-csv.mjs --source /tmp/prj3 --source2 /tmp/jeeneetards
 *
 * Zero dependencies (Node >= 18).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
/** Primary source: prj3 checkout root (reads public/examgroups/medical/neet). */
const SOURCE_DIR = arg('--source', '/tmp/prj3');
/** Gap-fill source: jeeneetards checkout root. */
const SOURCE2_DIR = arg('--source2', '/tmp/jeeneetards');
const OUT_DIR = path.resolve(REPO_ROOT, arg('--out', 'data/neet-pyq/import'));

/** Bulk upload rejects files over 4 MB — stay comfortably under (small files also upload faster). */
const MAX_FILE_BYTES = 1.2 * 1024 * 1024;
/** validateQuestion rejects longer question text. */
const MAX_QUESTION_CHARS = 4000;

const LICENCE =
  'Community datasets — vaibhav25bcs10507-pixel/prj3 (primary) + skndash96/jeeneetards (gap-fill): NEET/AIPMT PYQs via examsnet.com / questions.examside.com, shared for personal/educational use; figures load from cdn.examgoal.net. Verify against official NTA keys before publishing.';

// --------------------------------------------------------------------------- paper maps
// 2013–2025 labels are copied verbatim from data/neet-pyq/paper-catalog-2013-2026.csv.

const label = (year, rest) => `${year} | ${rest}`;
const SHIFT = {
  y2000: label(2000, 'AIPMT | Main'), y2001: label(2001, 'AIPMT | Main'),
  y2002: label(2002, 'AIPMT | Main'), y2003: label(2003, 'AIPMT | Main'),
  y2004: label(2004, 'AIPMT | Main'), y2005: label(2005, 'AIPMT | Main'),
  y2006: label(2006, 'AIPMT | Main'), y2007: label(2007, 'AIPMT | Main'),
  y2008: label(2008, 'AIPMT | Main'), y2009: label(2009, 'AIPMT | Main'),
  y2010pre: label(2010, 'AIPMT | Prelims'), y2010main: label(2010, 'AIPMT | Mains'),
  y2011pre: label(2011, 'AIPMT | Prelims'), y2011main: label(2011, 'AIPMT | Mains'),
  y2012pre: label(2012, 'AIPMT | Prelims'), y2012main: label(2012, 'AIPMT | Mains'),
  y2013: '2013-05-05 | NEET-UG | Main', y2013k: '2013-05-18 | NEET-UG | Karnataka sitting',
  y2014: '2014-05-04 | AIPMT | Main',
  y2015cancel: '2015-05-03 | AIPMT | Original sitting | CANCELLED',
  y2015: '2015-07-25 | AIPMT | Re-test',
  y2016p1: '2016-05-01 | NEET-UG | Phase I (AIPMT)', y2016p2: '2016-07-24 | NEET-UG | Phase II',
  y2017: '2017-05-07 | NEET-UG | Main', y2018: '2018-05-06 | NEET-UG | Main',
  y2019: '2019-05-05 | NEET-UG | Main', y2020: '2020-09-13 | NEET-UG | Main',
  y2021: '2021-09-12 | NEET-UG | Main',
  y2022: '2022-07-17 | NEET-UG | Main', y2022r: '2022-09-04 | NEET-UG | Re-test',
  y2023: '2023-05-07 | NEET-UG | Main', y2023m: '2023-06-06 | NEET-UG | Manipur sitting',
  y2024: '2024-05-05 | NEET-UG | Main', y2024r: '2024-06-23 | NEET-UG | Re-test',
  y2025: '2025-05-04 | NEET-UG | Main',
};

// prj3 yearKey → { year, shiftOrSet } (includes a few mis-tagged strays).
const YEARKEY_MAP = {
  'aipmt-2000': { year: 2000, shiftOrSet: SHIFT.y2000 },
  'aipmt-2001': { year: 2001, shiftOrSet: SHIFT.y2001 },
  'aipmt-2002': { year: 2002, shiftOrSet: SHIFT.y2002 },
  'aipmt-2003': { year: 2003, shiftOrSet: SHIFT.y2003 },
  'aipmt-2004': { year: 2004, shiftOrSet: SHIFT.y2004 },
  'aipmt-2005': { year: 2005, shiftOrSet: SHIFT.y2005 },
  'aipmt-2006': { year: 2006, shiftOrSet: SHIFT.y2006 },
  'aipmt-2007': { year: 2007, shiftOrSet: SHIFT.y2007 },
  'aipmt-2008': { year: 2008, shiftOrSet: SHIFT.y2008 },
  'aipmt-2009': { year: 2009, shiftOrSet: SHIFT.y2009 },
  'aipmt-2010-mains': { year: 2010, shiftOrSet: SHIFT.y2010main },
  'aipmt-2010-prelims': { year: 2010, shiftOrSet: SHIFT.y2010pre },
  'aipmt-2011-mains': { year: 2011, shiftOrSet: SHIFT.y2011main },
  'aipmt-2011-prelims': { year: 2011, shiftOrSet: SHIFT.y2011pre },
  'aipmt-2012-mains': { year: 2012, shiftOrSet: SHIFT.y2012main },
  'aipmt-2012-prelims': { year: 2012, shiftOrSet: SHIFT.y2012pre },
  'neet-2013': { year: 2013, shiftOrSet: SHIFT.y2013 },
  'neet-2013-karnataka': { year: 2013, shiftOrSet: SHIFT.y2013k },
  'aipmt-2014': { year: 2014, shiftOrSet: SHIFT.y2014 },
  'neet-2014': { year: 2014, shiftOrSet: SHIFT.y2014 },
  'aipmt-2015': { year: 2015, shiftOrSet: SHIFT.y2015 },
  'neet-2015': { year: 2015, shiftOrSet: SHIFT.y2015 },
  'aipmt-2015-cancelled-paper': { year: 2015, shiftOrSet: SHIFT.y2015cancel },
  'neet-2015-cancelled-paper': { year: 2015, shiftOrSet: SHIFT.y2015cancel },
  'neet-2016-phase-1': { year: 2016, shiftOrSet: SHIFT.y2016p1 },
  'neet-2016-phase-2': { year: 2016, shiftOrSet: SHIFT.y2016p2 },
  'neet-2017': { year: 2017, shiftOrSet: SHIFT.y2017 },
  'neet-2018': { year: 2018, shiftOrSet: SHIFT.y2018 },
  'neet-2019': { year: 2019, shiftOrSet: SHIFT.y2019 },
  'neet-2020-phase-1': { year: 2020, shiftOrSet: SHIFT.y2020 },
  'neet-2021': { year: 2021, shiftOrSet: SHIFT.y2021 },
  'neet-2022': { year: 2022, shiftOrSet: SHIFT.y2022 },
  'neet-2022-phase-2': { year: 2022, shiftOrSet: SHIFT.y2022r },
  'neet-2023': { year: 2023, shiftOrSet: SHIFT.y2023 },
  'neet-2023-manipur': { year: 2023, shiftOrSet: SHIFT.y2023m },
  'neet-2024': { year: 2024, shiftOrSet: SHIFT.y2024 },
  'neet-2024-re-examination': { year: 2024, shiftOrSet: SHIFT.y2024r },
  'neet-2025': { year: 2025, shiftOrSet: SHIFT.y2025 },
};

// jeeneetards metaId → { year, shiftOrSet }.
const PAPER_MAP = {
  'd594604a-f9e6-5929-b3bf-b720a34fabe3': { year: 2000, shiftOrSet: SHIFT.y2000 },
  '762be6c6-de8f-548d-859d-3a2343237947': { year: 2001, shiftOrSet: SHIFT.y2001 },
  '3dbc2670-9688-5143-ae78-7fb777e3eaf6': { year: 2002, shiftOrSet: SHIFT.y2002 },
  '9f3fa1a4-1199-5b24-b381-d7df26102489': { year: 2003, shiftOrSet: SHIFT.y2003 },
  'e537df27-eaab-55a1-9a01-c84409f04935': { year: 2004, shiftOrSet: SHIFT.y2004 },
  '6c2de931-ef9f-52bc-af22-bebe0c0ff520': { year: 2005, shiftOrSet: SHIFT.y2005 },
  '084ad628-cb2a-5390-80d1-ccc658633f19': { year: 2006, shiftOrSet: SHIFT.y2006 },
  '4076c9ee-750f-5bd9-a821-c59bed8ab4fd': { year: 2007, shiftOrSet: SHIFT.y2007 },
  '4432d9cf-5356-5982-b930-2f9d9d752fef': { year: 2008, shiftOrSet: SHIFT.y2008 },
  'b0e9a6d4-f603-58b1-9723-66c27d5c959b': { year: 2009, shiftOrSet: SHIFT.y2009 },
  'b91bcb0a-a1ae-550b-a078-b25fcbd422ee': { year: 2010, shiftOrSet: SHIFT.y2010pre },
  'da3ac707-aeab-5c4d-807e-6a0705098929': { year: 2010, shiftOrSet: SHIFT.y2010main },
  'dfc116dc-cf26-5489-aa89-99266a7512a9': { year: 2011, shiftOrSet: SHIFT.y2011pre },
  'a3afa98f-582a-5a4c-ada4-d17ad73090be': { year: 2011, shiftOrSet: SHIFT.y2011main },
  '9bdb3f61-14cf-57d2-9324-5465da11de4d': { year: 2012, shiftOrSet: SHIFT.y2012pre },
  '068d67b3-bca5-5dc4-af63-9dbf0f7ce7be': { year: 2012, shiftOrSet: SHIFT.y2012main },
  '48007b77-2c75-5367-9ca7-98b53cceaca8': { year: 2013, shiftOrSet: SHIFT.y2013 },
  '1c4dc710-3261-5cd5-bb3e-ee281740f624': { year: 2013, shiftOrSet: SHIFT.y2013k },
  '8756d5f2-5c2a-506e-af0c-0198c9fc2187': { year: 2014, shiftOrSet: SHIFT.y2014 },
  '8713af28-1c8f-53cc-9230-bcc6ea3843c9': { year: 2015, shiftOrSet: SHIFT.y2015cancel },
  '47778809-6194-57b2-868a-e4fedb6e9f3a': { year: 2015, shiftOrSet: SHIFT.y2015 },
  '938f3847-eb62-525b-b1b0-02ee459e81f8': { year: 2016, shiftOrSet: SHIFT.y2016p1 },
  '80eef6f1-3522-515e-b73d-339d85018141': { year: 2016, shiftOrSet: SHIFT.y2016p2 },
  '57222784-be0a-5653-930c-8ac44c689e21': { year: 2017, shiftOrSet: SHIFT.y2017 },
  'ce68b80b-fff0-5db8-8d6a-668d729d487a': { year: 2018, shiftOrSet: SHIFT.y2018 },
  'c3ae87e9-4094-514a-b2a4-b6e98b1d7ec3': { year: 2019, shiftOrSet: SHIFT.y2019 },
  '27ba990b-5085-5196-87dd-9727f95fc228': { year: 2020, shiftOrSet: SHIFT.y2020 },
  '2ff56f11-0061-566e-aeca-9cc14246e8fb': { year: 2021, shiftOrSet: SHIFT.y2021 },
  'c7fb1fc7-cb24-58d1-99f5-4ced0111082d': { year: 2022, shiftOrSet: SHIFT.y2022 },
  '8dd253c6-09a8-5875-b127-a0c00a165a1b': { year: 2022, shiftOrSet: SHIFT.y2022r },
  'cbfbed57-d7d8-5a07-9957-478e4cb62f17': { year: 2023, shiftOrSet: SHIFT.y2023 },
  '3c48616f-298a-5f69-91d2-bcd59444c455': { year: 2023, shiftOrSet: SHIFT.y2023m },
};

const SUBJECTS = { physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology' };
const DIFFICULTY = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

// --------------------------------------------------------------------------- HTML → renderer text

const NAMED_ENTITIES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  deg: '°', times: '×', divide: '÷', minus: '−', plusmn: '±', middot: '·',
  hellip: '…', prime: '′', Prime: '″', micro: 'µ', ohm: 'Ω',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ',
  eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν',
  xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ',
  chi: 'χ', psi: 'ψ', omega: 'ω',
  Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ',
  Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  rarr: '→', larr: '←', harr: '↔', uarr: '↑', darr: '↓', rArr: '⇒', lArr: '⇐', hArr: '⇔',
  le: '≤', ge: '≥', ne: '≠', equiv: '≡', asymp: '≈', prop: '∝', infin: '∞',
  radic: '√', int: '∫', part: '∂', nabla: '∇', sum: '∑', prod: '∏',
  isin: '∈', notin: '∉', sub: '⊂', sup2: '²', sup3: '³', frac12: '½', frac14: '¼',
  sdot: '⋅', bull: '•', dagger: '†', sect: '§', para: '¶', copy: '©', reg: '®', trade: '™',
  lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201C', rdquo: '\u201D', ndash: '–', mdash: '—',
  Aring: 'Å', aring: 'å', ang: '∠', perp: '⊥', ensp: ' ', emsp: ' ', thinsp: ' ', shy: '',
  approx: '≈', cong: '≅', there4: '∴', because: '∵', not: '¬', oplus: '⊕', otimes: '⊗',
  cup: '∪', cap: '∩', empty: '∅', forall: '∀', exist: '∃', lowast: '∗', sim: '∼',
};

function safeFromCodePoint(cp) {
  try {
    return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
  } catch {
    return '';
  }
}

function decodeEntities(s) {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => safeFromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeFromCodePoint(parseInt(d, 10)))
    .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, name) =>
      Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name] : m
    );
}

function texScript(kind, innerRaw) {
  const inner = decodeEntities(innerRaw).trim();
  if (!inner) return '';
  if (/^[-+0-9.]+$/.test(inner) || /^[a-zA-Z]$/.test(inner)) return `$${kind}{${inner}}$`;
  const safe = inner.replace(/[\\{}]/g, '');
  return `$${kind}{\\text{${safe}}}$`;
}

function inlineHtmlToText(html) {
  let s = String(html || '');
  s = s.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  s = s.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<picture[^>]*>([\s\S]*?)<\/picture>/gi, (_, inner) => {
    const img = inner.match(/<img[^>]*>/i);
    return img ? img[0] : '';
  });
  s = s.replace(/<source[^>]*>/gi, '');
  const imgToFig = (_, src) =>
    /^https?:\/\//i.test(src) ? `\n![fig](${src.replace(/[()\s]/g, encodeURIComponent)})\n` : '';
  s = s.replace(/<img[^>]*src\s*=\s*"([^"]+)"[^>]*>/gi, imgToFig);
  s = s.replace(/<img[^>]*src\s*=\s*'([^']+)'[^>]*>/gi, imgToFig);
  s = s.replace(/<(?:b|strong)[^>]*>([\s\S]*?)<\/(?:b|strong)>/gi, (_, inner) => {
    const t = inner.trim();
    return t && !/[\n*<]|\$\$/.test(t) ? `**${t}**` : inner;
  });
  s = s.replace(/<(?:i|em)[^>]*>([\s\S]*?)<\/(?:i|em)>/gi, (_, inner) => {
    const t = inner.trim();
    return t && !/[\n*<]|\$\$/.test(t) ? `*${t}*` : inner;
  });
  for (let pass = 0; pass < 3; pass++) {
    const before = s;
    s = s.replace(/<sub[^>]*>([^<>$]{1,40})<\/sub>/gi, (_, inner) => texScript('_', inner));
    s = s.replace(/<sup[^>]*>([^<>$]{1,40})<\/sup>/gi, (_, inner) => texScript('^', inner));
    if (s === before) break;
  }
  s = s.replace(/<\/?su[bp][^>]*>/gi, '');
  return s;
}

function tableToText(tableHtml) {
  const rows = [];
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let tr;
  while ((tr = trRe.exec(tableHtml)) !== null) {
    const cells = [];
    const cellRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
    let cell;
    while ((cell = cellRe.exec(tr[1])) !== null) {
      cells.push(inlineHtmlToText(cell[1]).replace(/\n+/g, ' ').trim());
    }
    if (cells.length) rows.push(cells.join('  |  '));
  }
  return rows.length ? `\n${rows.join('\n')}\n` : '';
}

function htmlToText(html) {
  let s = String(html || '');
  if (!s.trim() || s.trim() === 'None') return '';
  s = s.replace(/<table[^>]*>[\s\S]*?<\/table>/gi, (tbl) => tableToText(tbl));
  s = inlineHtmlToText(s);
  s = s.replace(/<li[^>]*>/gi, '\n• ').replace(/<\/li>/gi, '');
  s = s.replace(/<\/?(?:ul|ol)[^>]*>/gi, '\n');
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(?:p|div|h[1-6]|center|blockquote|pre|figure)>/gi, '\n\n');
  s = s.replace(/<(?:p|div|h[1-6]|center|blockquote|pre|figure|hr)[^>]*\/?>/gi, '');
  s = s.replace(/<\/?[a-zA-Z][^>]*>/g, '');
  s = decodeEntities(s);
  s = s.replace(/\r/g, '');
  s = s.replace(/[ \t]+\n/g, '\n');
  s = s.replace(/\n{3,}/g, '\n\n');
  s = s.replace(/[ \t]{2,}/g, ' ');
  return s.trim();
}

// --------------------------------------------------------------------------- taxonomy helpers

function titleCaseSlug(slug) {
  if (!slug || slug === 'None') return '';
  const SMALL = new Set(['and', 'of', 'in', 'on', 'the', 'to', 'for', 'with', 'a', 'an']);
  return String(slug)
    .split('-')
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/** Normalised dedupe basis: the two sources scrape the same pages with tiny formatting diffs. */
function normKey(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** prj3 files sometimes store lists as Python-literal strings; parse defensively. */
function asList(v) {
  if (Array.isArray(v)) return v;
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s.startsWith('[')) return null;
  try {
    if (/^(\[\s*\])$/.test(s)) return [];
    const jsonish = s
      .replace(/\bNone\b/g, 'null')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/'/g, '"');
    const parsed = JSON.parse(jsonish);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// --------------------------------------------------------------------------- conversion

const stats = {
  papers: 0,
  total: 0,
  converted: 0,
  bySource: {},
  skipped: { mcqm: 0, noAnswer: 0, badAnswer: 0, emptyText: 0, tooLong: 0, badSubject: 0, noChapter: 0 },
  rescuedSingleKey: 0,
  rescuedPositional: 0,
  rescuedMulti: 0,
  duplicates: 0,
  noExplanation: 0,
};
const seen = new Set();
const keyToRow = new Map();
const dupPapers = new Map(); // dedupe key → extra paper labels
const answerConflicts = []; // same normalised key, different keys (kept: first source)

// Hand-adjudicated multi-key rescues (see scripts/neet-pyq-multikey.json).
// Both sources flag these rows with 2 keys; the file records the single
// official/chapter-wise key after verifying against keys and solutions.
let MULTIKEY = null;
function multiKeyRescue(shiftOrSet, rawText) {
  if (!MULTIKEY) {
    try {
      MULTIKEY = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'scripts/neet-pyq-multikey.json'), 'utf8'));
    } catch {
      MULTIKEY = [];
    }
  }
  const nk = normKey(rawText || '');
  return MULTIKEY.find((m) => m.paper === shiftOrSet && nk.startsWith(normKey(m.stemStartsWith)));
}

/**
 * Convert one source question. `tax` carries paper + taxonomy:
 * { paper:{year,shiftOrSet}, subject, chapter, unit, topicRaw, difficultyRaw, typeRaw,
 *   isOutOfSyllabus, isBonus }
 */
function convertQuestion(q, tax) {
  stats.total += 1;
  const typeRaw = String(q.type ?? tax.typeRaw ?? 'mcq');
  const options = asList(q.options);
  let correct = asList(q.correct_options);
  if (!options || options.length < 2 || !Array.isArray(correct) || correct.length === 0) {
    stats.skipped.noAnswer += 1;
    return null;
  }
  let rescuedNote = '';
  if (typeRaw !== 'mcq' || correct.length !== 1) {
    // Rescue: mislabelled single-key rows are safe to import.
    if (correct.length === 1) {
      stats.rescuedSingleKey += 1;
      rescuedNote = 'Single key kept (source flagged multi-correct)';
    } else {
      const rescue = multiKeyRescue(tax.paper.shiftOrSet, q.content);
      if (rescue && /^[A-Da-d]$/.test(rescue.correctOption || '')) {
        correct = [String(rescue.correctOption).toUpperCase()];
        stats.rescuedMulti += 1;
        rescuedNote = 'Multi-key resolved (hand-verified)';
      } else {
        stats.skipped.mcqm += 1;
        return null;
      }
    }
  }
  const subject = tax.subject;
  if (!subject) {
    stats.skipped.badSubject += 1;
    return null;
  }
  const chapter = tax.chapter;
  if (!chapter) {
    stats.skipped.noChapter += 1;
    return null;
  }
  const questionText = htmlToText(q.content);
  if (!questionText || questionText.length < 4) {
    stats.skipped.emptyText += 1;
    return null;
  }
  if (questionText.length > MAX_QUESTION_CHARS) {
    stats.skipped.tooLong += 1;
    return null;
  }
  // Answer: identifier match first, positional (1-based) fallback.
  const identifiers = options.map((o) => String(o && o.identifier));
  let idx = identifiers.indexOf(String(correct[0]));
  if (idx < 0) {
    const pos = Number(String(correct[0]).trim());
    if (Number.isInteger(pos) && pos >= 1 && pos <= options.length) {
      idx = pos - 1;
      stats.rescuedPositional += 1;
      rescuedNote = rescuedNote || 'Answer key matched positionally';
    }
  }
  if (idx < 0 || idx >= options.length) {
    stats.skipped.badAnswer += 1;
    return null;
  }
  const optionTexts = options.map((o) => htmlToText(o && o.content));
  if (optionTexts.some((t) => !t)) {
    stats.skipped.emptyText += 1;
    return null;
  }

  const topic = String(q.topicName || '').trim() || titleCaseSlug(tax.topicRaw || q.topic) || tax.unit || chapter;
  let explanation = htmlToText(q.explanation);
  if (!explanation) {
    stats.noExplanation += 1;
    explanation = 'Refer to the standard solution for this PYQ.';
  }

  const tags = ['PYQ', 'AIPMT/NEET Previous Year'];
  if (tax.unit) tags.push(`Unit: ${tax.unit}`);
  if (rescuedNote) tags.push(rescuedNote);
  if (q.isOutOfSyllabus) tags.push('Out of syllabus (current)');
  if (q.isBonus) tags.push('Bonus question (marks to all)');

  const row = {
    questionText,
    optionA: optionTexts[0] || '',
    optionB: optionTexts[1] || '',
    optionC: optionTexts[2] || '',
    optionD: optionTexts[3] || '',
    correctOption: 'abcd'[idx],
    examType: 'NEET UG',
    subject,
    chapter,
    topic,
    year: tax.paper.year,
    shiftOrSet: tax.paper.shiftOrSet,
    difficulty: DIFFICULTY[String(q.difficulty ?? tax.difficultyRaw ?? '').toLowerCase()] || 'Medium',
    explanation,
    type: 'mcq',
    tags: tags.join(' | '),
  };

  const key = `${row.examType}|${normKey(row.questionText)}|${optionTexts.map(normKey).join('|')}`;
  if (seen.has(key)) {
    stats.duplicates += 1;
    const kept = keyToRow.get(key);
    if (kept && kept.correctOption !== row.correctOption) {
      answerConflicts.push({
        keptPaper: kept.shiftOrSet,
        droppedPaper: row.shiftOrSet,
        keptAnswer: kept.correctOption,
        droppedAnswer: row.correctOption,
        question: row.questionText.slice(0, 120),
      });
    }
    if (!dupPapers.has(key)) dupPapers.set(key, []);
    if (!dupPapers.get(key).includes(row.shiftOrSet)) dupPapers.get(key).push(row.shiftOrSet);
    return null;
  }
  seen.add(key);
  keyToRow.set(key, row);
  stats.converted += 1;
  return row;
}

// --------------------------------------------------------------------------- loaders

function walkJsonFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile() && e.name.endsWith('.json')) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
}

/** Source 1 (primary): prj3 chapter JSONs, all years. */
function loadSource1(rows, byPaper) {
  const neetDir = path.join(SOURCE_DIR, 'public/examgroups/medical/neet');
  if (!fs.existsSync(neetDir)) {
    console.error(`Source 1 checkout not found at ${SOURCE_DIR}.`);
    console.error('Fetch it first (see header): codeload tarball → --source <dir>.');
    process.exit(1);
  }
  const before = stats.converted;
  const files = walkJsonFiles(neetDir);
  const seenPapers = new Set();
  const perPaper = {};
  for (const file of files) {
    const rel = path.relative(neetDir, file).split(path.sep);
    const subject = SUBJECTS[rel[0]] || null;
    const group = rel.length > 2 ? rel[1] : '';
    const unit = titleCaseSlug(group);
    const chapter = titleCaseSlug(path.basename(file, '.json'));
    let items;
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      items = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      console.error(`Skipping unparseable: ${file}`);
      continue;
    }
    for (const q of items) {
      if (!q || typeof q !== 'object') continue;
      const paper = YEARKEY_MAP[String(q.yearKey || '')];
      if (!paper) continue;
      const row = convertQuestion(q, {
        paper,
        subject,
        chapter,
        unit,
        topicRaw: q.topic,
        difficultyRaw: q.difficulty,
        typeRaw: 'mcq',
      });
      if (row) {
        rows.push(row);
        perPaper[paper.shiftOrSet] = (perPaper[paper.shiftOrSet] || 0) + 1;
        seenPapers.add(paper.shiftOrSet);
      }
    }
  }
  stats.papers += seenPapers.size;
  for (const [k, v] of Object.entries(perPaper)) byPaper[k] = (byPaper[k] || 0) + v;
  stats.bySource.prj3_primary = { papers: seenPapers.size, converted: stats.converted - before };
}

/** Source 2 (gap-fill): jeeneetards paper JSONs — only questions missing from source 1 survive. */
function loadSource2(rows, byPaper) {
  const examsPath = path.join(SOURCE2_DIR, 'src/lib/exams.json');
  const pyqDir = path.join(SOURCE2_DIR, 'static/pyqs');
  if (!fs.existsSync(examsPath) || !fs.existsSync(pyqDir)) {
    console.warn(`Source 2 not found at ${SOURCE2_DIR} — building source 1 only.`);
    return;
  }
  const before = stats.converted;
  const exams = JSON.parse(fs.readFileSync(examsPath, 'utf8'));
  const neetGroup = exams.find((g) => g.title === 'neet');
  if (!neetGroup) {
    console.error('No "neet" group in source-2 exams.json.');
    process.exit(1);
  }
  const papers = neetGroup.papers
    .map((p) => ({ metaId: p.metaId, title: p.title, ...(PAPER_MAP[p.metaId] || { year: p.year, shiftOrSet: `${p.year} | ${p.title}` }) }))
    .sort((a, b) => a.shiftOrSet.localeCompare(b.shiftOrSet));
  const newPapers = new Set();
  for (const paper of papers) {
    const file = path.join(pyqDir, `${paper.metaId}.json`);
    if (!fs.existsSync(file)) {
      console.error(`Missing paper JSON: ${paper.metaId} (${paper.title})`);
      continue;
    }
    const sections = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const sec of sections) {
      for (const q of sec.questions || []) {
        const unit = titleCaseSlug(q.chapterGroup);
        const row = convertQuestion(q, {
          paper,
          subject: SUBJECTS[String(q.subject || '').toLowerCase()] || null,
          chapter: titleCaseSlug(q.chapter),
          unit,
          topicRaw: q.topic,
          difficultyRaw: q.difficulty,
          typeRaw: q.type,
        });
        if (row) {
          rows.push(row);
          byPaper[paper.shiftOrSet] = (byPaper[paper.shiftOrSet] || 0) + 1;
          newPapers.add(paper.shiftOrSet);
        }
      }
    }
  }
  stats.papers = new Set([...Object.keys(byPaper)]).size;
  stats.bySource.jeeneetards_gapfill = { converted: stats.converted - before };
}

/**
 * Source 3 (manual): hand-sourced Qs missing from both scrapes.
 * Each entry in scripts/neet-pyq-manual.json is a full verified row
 * (official-paper stem + options + key + explanation). Fail-loud on
 * malformed entries; normalised-dedupe still applies so a Q that later
 * appears in a scrape collapses instead of doubling.
 */
function loadManual(rows, byPaper) {
  stats.manualAdded = 0;
  const manualPath = path.join(REPO_ROOT, 'scripts/neet-pyq-manual.json');
  if (!fs.existsSync(manualPath)) return;
  const items = JSON.parse(fs.readFileSync(manualPath, 'utf8'));
  const need = ['paper', 'subject', 'chapter', 'questionText', 'optionA', 'optionB', 'optionC', 'optionD', 'correctOption'];
  for (const m of items) {
    const missing = need.filter((k) => !String(m[k] ?? '').trim());
    if (missing.length || !/^[a-d]$/.test(String(m.correctOption || ''))) {
      console.error(`Bad manual entry (missing ${missing.join(',') || 'nothing'} / key must be a-d): ${String(m.questionText || '').slice(0, 80)}`);
      process.exit(1);
    }
    if (m.questionText.length > MAX_QUESTION_CHARS) {
      console.error(`Manual entry too long: ${m.questionText.slice(0, 80)}`);
      process.exit(1);
    }
    if (!['Physics', 'Chemistry', 'Biology'].includes(m.subject)) {
      console.error(`Manual entry bad subject: ${m.subject}`);
      process.exit(1);
    }
    const tags = ['PYQ', 'AIPMT/NEET Previous Year'];
    if (m.unit) tags.push(`Unit: ${m.unit}`);
    tags.push('Sourced manually (official paper)');
    const row = {
      questionText: m.questionText,
      optionA: m.optionA,
      optionB: m.optionB,
      optionC: m.optionC,
      optionD: m.optionD,
      correctOption: m.correctOption,
      examType: 'NEET UG',
      subject: m.subject,
      chapter: m.chapter,
      topic: m.topic || m.chapter,
      year: Number(String(m.paper).slice(0, 4)),
      shiftOrSet: m.paper,
      difficulty: m.difficulty || 'Medium',
      explanation: m.explanation || 'Refer to the standard solution for this PYQ.',
      type: 'mcq',
      tags: tags.join(' | '),
    };
    const key = `${row.examType}|${normKey(row.questionText)}|${[row.optionA, row.optionB, row.optionC, row.optionD].map(normKey).join('|')}`;
    if (seen.has(key)) {
      stats.duplicates += 1;
      const kept = keyToRow.get(key);
      if (kept && kept.correctOption !== row.correctOption) {
        answerConflicts.push({
          keptPaper: kept.shiftOrSet,
          droppedPaper: `${row.shiftOrSet} (manual)`,
          keptAnswer: kept.correctOption,
          droppedAnswer: row.correctOption,
          question: row.questionText.slice(0, 120),
        });
      }
      continue;
    }
    seen.add(key);
    keyToRow.set(key, row);
    rows.push(row);
    byPaper[m.paper] = (byPaper[m.paper] || 0) + 1;
    stats.manualAdded += 1;
  }
}

// --------------------------------------------------------------------------- main

function main() {
  const rows = [];
  const byPaper = {}; // rebuilt after merges/moves; see below
  loadSource1(rows, byPaper);
  loadSource2(rows, byPaper);
  loadManual(rows, byPaper);

  // Chronological row order (source files are chapter-wise, so re-sort).
  rows.sort((a, b) => a.shiftOrSet.localeCompare(b.shiftOrSet));

  // Stamp "Repeated in" tags on kept rows.
  for (const [key, papers] of dupPapers) {
    const row = keyToRow.get(key);
    if (!row || !papers.length) continue;
    const extra = papers.filter((p) => p !== row.shiftOrSet);
    if (extra.length) row.tags += ` | Repeated in: ${extra.join('; ')}`;
  }

  // Hand-verified duplicate merges + paper moves (see scripts/neet-pyq-merges.json).
  // Same-paper scrape variants (typos, reordered/corrupted options) that normalised
  // dedupe cannot catch, each adjudicated by hand against the printed papers.
  const mergesApplied = [];
  const movesApplied = [];
  try {
    const mergesPath = path.join(REPO_ROOT, 'scripts/neet-pyq-merges.json');
    if (fs.existsSync(mergesPath)) {
      const merges = JSON.parse(fs.readFileSync(mergesPath, 'utf8'));
      const drop = new Set();
      for (const m of merges) {
        const paper = m.paper || m.fromPaper;
        const frag = m.stemContains.toLowerCase();
        const hits = rows.filter((r) => r.shiftOrSet === paper
          && (!m.chapter || r.chapter === m.chapter)
          && r.questionText.toLowerCase().includes(frag)
          && !drop.has(r));
        if (m.move) {
          if (hits.length !== 1) {
            console.error(`MOVE FAILED (hits=${hits.length}): ${m.stemContains}`);
            process.exitCode = 1;
            continue;
          }
          hits[0].shiftOrSet = m.move.toPaper;
          hits[0].year = m.move.toYear;
          hits[0].tags += ' | Paper attribution corrected (hand-verified)';
          movesApplied.push({ stem: m.stemContains.slice(0, 80), from: paper, to: m.move.toPaper, reason: m.reason });
          continue;
        }
        if (m.drop) {
          if (hits.length !== 1) {
            console.error(`DROP FAILED (hits=${hits.length}): ${m.stemContains}`);
            process.exitCode = 1;
            continue;
          }
          drop.add(hits[0]);
          movesApplied.push({ stem: m.stemContains.slice(0, 80), from: paper, to: '(dropped: not in printed paper)', reason: m.reason });
          continue;
        }
        if (hits.length < 2) {
          console.error(`MERGE FAILED (hits=${hits.length}): ${m.stemContains}`);
          process.exitCode = 1;
          continue;
        }
        const keeper = hits.find((r) => (!m.keepCorrectOption || r.correctOption === m.keepCorrectOption)
          && (!m.keepStemContains || r.questionText.toLowerCase().includes(m.keepStemContains.toLowerCase()))
          && (!m.keepOptionContains || [r.optionA, r.optionB, r.optionC, r.optionD]
            .some((o) => o.toLowerCase().includes(m.keepOptionContains.toLowerCase()))));
        if (!keeper) {
          console.error(`MERGE KEEPER NOT FOUND: ${m.stemContains}`);
          process.exitCode = 1;
          continue;
        }
        for (const [a, b] of (m.fixText || [])) {
          for (const f of ['questionText', 'optionA', 'optionB', 'optionC', 'optionD']) {
            if (typeof keeper[f] === 'string') keeper[f] = keeper[f].split(a).join(b);
          }
        }
        if (m.fixCorrectOption && /^[abcd]$/.test(m.fixCorrectOption)) {
          keeper.correctOption = m.fixCorrectOption;
          keeper.tags += ' | Answer key hand-verified';
        }
        for (const d of hits) {
          if (d === keeper) continue;
          const rep = (d.tags.match(/Repeated in: [^|]*/) || [])[0];
          if (rep && !keeper.tags.includes(rep)) keeper.tags += ` | ${rep}`;
          drop.add(d);
        }
        keeper.tags += ' | Merged duplicate scrape variants';
        mergesApplied.push({ paper, stem: m.stemContains.slice(0, 80), dropped: hits.length - 1, reason: m.reason });
      }
      for (let i = rows.length - 1; i >= 0; i--) if (drop.has(rows[i])) rows.splice(i, 1);
      rows.sort((a, b) => a.shiftOrSet.localeCompare(b.shiftOrSet));
      // Recompute paper counts after merges/moves.
      for (const k of Object.keys(byPaper)) delete byPaper[k];
      for (const r of rows) byPaper[r.shiftOrSet] = (byPaper[r.shiftOrSet] || 0) + 1;
      stats.converted = rows.length;
    }
  } catch (e) {
    console.error(`Merge load failed: ${e.message}`);
  }

  // Hand-verified cross-paper clones (see scripts/neet-pyq-clones.json).
  // Genuine repeats: the same Q asked in two papers, confirmed by an
  // independent scrape. Global dedupe keeps one copy; each paper still
  // needs its own row for paper-completeness, so clone the kept row.
  const clonesApplied = [];
  try {
    const clonesPath = path.join(REPO_ROOT, 'scripts/neet-pyq-clones.json');
    if (fs.existsSync(clonesPath)) {
      const clones = JSON.parse(fs.readFileSync(clonesPath, 'utf8'));
      for (const c of clones) {
        const frag = c.keepStemContains.toLowerCase();
        const hits = rows.filter((r) => r.shiftOrSet === c.keepPaper
          && (!c.chapter || r.chapter === c.chapter)
          && r.questionText.toLowerCase().includes(frag));
        if (hits.length !== 1) {
          console.error(`CLONE FAILED (hits=${hits.length}): ${c.keepStemContains}`);
          process.exitCode = 1;
          continue;
        }
        const src = hits[0];
        const clone = { ...src };
        clone.shiftOrSet = c.toPaper;
        clone.year = Number(String(c.toPaper).slice(0, 4));
        clone.tags = `${src.tags.replace(/ \| Repeated in: [^|]*/, '')} | Repeated question — also asked in ${c.keepPaper}`;
        rows.push(clone);
        clonesApplied.push({ stem: c.keepStemContains.slice(0, 80), from: c.keepPaper, to: c.toPaper, reason: c.reason });
      }
      rows.sort((a, b) => a.shiftOrSet.localeCompare(b.shiftOrSet));
      for (const k of Object.keys(byPaper)) delete byPaper[k];
      for (const r of rows) byPaper[r.shiftOrSet] = (byPaper[r.shiftOrSet] || 0) + 1;
      stats.converted = rows.length;
    }
  } catch (e) {
    console.error(`Clone load failed: ${e.message}`);
  }

  // Hand-verified answer-key overrides (see scripts/neet-pyq-overrides.json).
  // Applied when two sources disagree and physics/facts settle it.
  const overridesApplied = [];
  try {
    const overridesPath = path.join(REPO_ROOT, 'scripts/neet-pyq-overrides.json');
    if (fs.existsSync(overridesPath)) {
      const overrides = JSON.parse(fs.readFileSync(overridesPath, 'utf8'));
      for (const o of overrides) {
        const hit = rows.find((r) => r.shiftOrSet === o.paper && normKey(r.questionText).startsWith(normKey(o.stemStartsWith)));
        if (hit && /^[abcd]$/.test(o.correctOption)) {
          hit.correctOption = o.correctOption;
          hit.tags += ' | Answer key hand-verified';
          overridesApplied.push({ paper: o.paper, correctOption: o.correctOption, reason: o.reason });
        } else {
          console.error(`Override NOT applied (no match): ${o.paper} :: ${o.stemStartsWith}`);
        }
      }
    }
  } catch (e) {
    console.error(`Override load failed: ${e.message}`);
  }

  // Final guard: every row must pass the admin parser's own rules.
  const problems = [];
  rows.forEach((r, i) => {
    if (!r.questionText) problems.push(`row ${i + 1}: empty text`);
    if (!['Physics', 'Chemistry', 'Biology'].includes(r.subject)) problems.push(`row ${i + 1}: bad subject ${r.subject}`);
    if (!r.chapter) problems.push(`row ${i + 1}: empty chapter`);
    if (!/^[abcd]$/.test(r.correctOption)) problems.push(`row ${i + 1}: bad answer ${r.correctOption}`);
    if (!(r.year >= 1990 && r.year <= new Date().getFullYear() + 1)) problems.push(`row ${i + 1}: bad year ${r.year}`);
    if (r.questionText.length > MAX_QUESTION_CHARS) problems.push(`row ${i + 1}: text too long`);
  });
  if (problems.length) {
    console.error(`VALIDATION FAILED (${problems.length}):`);
    problems.slice(0, 20).forEach((p) => console.error(`  ${p}`));
    process.exit(1);
  }

  // Split into small CSV files, never cutting a year across two files.
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const f of fs.readdirSync(OUT_DIR)) {
    if (/^neet-pyq-.*\.csv$/.test(f)) fs.unlinkSync(path.join(OUT_DIR, f));
  }
  const header = 'questionText,optionA,optionB,optionC,optionD,correctOption,examType,subject,chapter,topic,year,shiftOrSet,difficulty,explanation,type,tags';
  const rowLine = (r) => [
    r.questionText, r.optionA, r.optionB, r.optionC, r.optionD, r.correctOption,
    r.examType, r.subject, r.chapter, r.topic, r.year, r.shiftOrSet,
    r.difficulty, r.explanation, r.type, r.tags,
  ].map(csvCell).join(',');
  const yearsSorted = [...new Set(rows.map((r) => r.year))].sort((a, b) => a - b);
  const byYearRows = new Map(yearsSorted.map((y) => [y, []]));
  for (const r of rows) byYearRows.get(r.year).push(r);
  const files = [];
  let chunk = [];
  let chunkBytes = Buffer.byteLength(`${header}\n`, 'utf8');
  const flush = () => {
    if (!chunk.length) return;
    const years = chunk.map((r) => r.year);
    const lo = Math.min(...years);
    const hi = Math.max(...years);
    const name = lo === hi ? `neet-pyq-${lo}.csv` : `neet-pyq-${lo}-${hi}.csv`;
    const body = `${header}\n${chunk.map(rowLine).join('\n')}\n`;
    fs.writeFileSync(path.join(OUT_DIR, name), body);
    files.push({
      file: name,
      bytes: Buffer.byteLength(body, 'utf8'),
      questions: chunk.length,
      years: [lo, hi],
      papers: [...new Set(chunk.map((r) => r.shiftOrSet))],
    });
    chunk = [];
    chunkBytes = Buffer.byteLength(`${header}\n`, 'utf8');
  };
  for (const y of yearsSorted) {
    const group = byYearRows.get(y);
    const groupBytes = group.reduce((n, r) => n + Buffer.byteLength(`${rowLine(r)}\n`, 'utf8'), 0);
    if (chunk.length && chunkBytes + groupBytes > MAX_FILE_BYTES) flush();
    chunk.push(...group);
    chunkBytes += groupBytes;
  }
  flush();

  const bySubject = {};
  const byDifficulty = {};
  const byYear = {};
  for (const r of rows) {
    bySubject[r.subject] = (bySubject[r.subject] || 0) + 1;
    byDifficulty[r.difficulty] = (byDifficulty[r.difficulty] || 0) + 1;
    byYear[r.year] = (byYear[r.year] || 0) + 1;
  }
  const manifest = {
    generatedAt: new Date().toISOString(),
    generator: 'scripts/build-neet-pyq-admin-csv.mjs',
    sources: [
      {
        repo: 'vaibhav25bcs10507-pixel/prj3 (public/examgroups/medical/neet)',
        role: 'primary, all years 2000–2025',
        converted: (stats.bySource.prj3_primary || {}).converted || 0,
      },
      {
        repo: 'skndash96/jeeneetards',
        role: 'gap-fill (only questions missing from prj3)',
        converted: (stats.bySource.jeeneetards_gapfill || {}).converted || 0,
      },
      {
        repo: 'firnweh/prajna-slm',
        role: 'verification only — 2024/2025 answer keys 100% match',
      },
    ],
    licence: LICENCE,
    format: 'Admin BulkContentUpload Questions CSV (see data/neet-pyq/question-import-template.csv + type,tags extras)',
    totals: { papers: stats.papers, sourceQuestions: stats.total, exported: stats.converted },
    skipped: stats.skipped,
    rescuedSingleKey: stats.rescuedSingleKey,
    rescuedPositional: stats.rescuedPositional,
    rescuedMulti: stats.rescuedMulti,
    manualAdded: stats.manualAdded || 0,
    duplicatesDropped: stats.duplicates,
    answerConflicts,
    overridesApplied,
    mergesApplied,
    movesApplied,
    missingExplanationsFilled: stats.noExplanation,
    bySubject,
    byDifficulty,
    byYear,
    byPaper,
    files,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'import-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

  console.log(`Papers: ${stats.papers} · source Qs: ${stats.total} · exported: ${stats.converted}`);
  console.log(`Skipped: ${JSON.stringify(stats.skipped)} · rescued(single/positional/multi): ${stats.rescuedSingleKey}/${stats.rescuedPositional}/${stats.rescuedMulti} · dups: ${stats.duplicates} · conflicts: ${answerConflicts.length} · merges: ${mergesApplied.length} · moves: ${movesApplied.length} · clones: ${clonesApplied.length} · expl filled: ${stats.noExplanation} · manual: ${stats.manualAdded || 0}`);
  console.log(`By source: ${JSON.stringify(stats.bySource)}`);
  console.log(`Files (${files.length}):`);
  for (const f of files) console.log(`  ${f.file} — ${f.questions} Qs, ${(f.bytes / 1024 / 1024).toFixed(2)} MB`);
}

main();
