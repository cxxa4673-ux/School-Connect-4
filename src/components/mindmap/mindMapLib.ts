import type { MindChapter, MindNode, QBANKEntry, ResolvedMindItem } from './types';
import { TEACHER_NOTES } from './teacherNotes';

/** Expand a dataset teacher-note code ("TN2") to its full step-by-step text,
 *  mirroring the supplied design's runtime dictionary lookup. Plain text
 *  (non-code) values pass through unchanged. */
export function expandTeacherNote(raw?: string | null): string {
  if (!raw) return '';
  const m = /^TN(\d+)$/.exec(raw.trim());
  if (!m) return raw;
  return TEACHER_NOTES[parseInt(m[1], 10)] ?? '';
}

const DETAILED_HEADINGS = [
  '1. Formula First — Formula of This Node',
  '2. Concept Points — What It Means',
  '3. Example Points — How It Works',
  '4. Solving Points — Step by Step',
];

/** Heading for a node's detailed section, mirroring the design's runtime
 *  assignment when the dataset section carries no heading of its own. */
export function detailedSectionHeading(node: MindNode, index: number): string {
  const existing = node.detailedSections?.[index]?.heading;
  if (existing) return existing;
  if (index < 4) return DETAILED_HEADINGS[index];
  return node.children?.length ? '5. Sub-Topic Points — What Is Inside?' : '5. Trap + Revision Points';
}

/** Worked example for a node, falling back to the example points section
 *  (second bullet of the third detailed section) as in the supplied design. */
export function getWorkedExample(node: MindNode): string {
  if (node.workedExample) return node.workedExample;
  const body = node.detailedSections?.[2]?.body;
  if (!body) return '';
  const parts = body.split('•');
  return parts.length > 1 ? parts[1].trim() : '';
}

/**
 * Library taxonomy + pure helpers for the JEE Master Mind Maps dataset.
 * Mirrors the supplied design's subject/class mapping: parts 1-8 map to
 * class+subject, and the 9 mixed "Web Added" (part 8) chapters are
 * distributed to their real subject.
 */

export interface LibraryPartInfo {
  subject: string;
  cls: string;
}

export const LIBRARY_PARTS: Record<number, LibraryPartInfo> = {
  1: { subject: 'Chemistry', cls: 'Class XI' },
  2: { subject: 'Mathematics', cls: 'Class XI' },
  3: { subject: 'Physics', cls: 'Class XI' },
  4: { subject: 'Physics', cls: 'Class XII' },
  5: { subject: 'Chemistry', cls: 'Class XII' },
  6: { subject: 'Chemistry', cls: 'Class XII' },
  7: { subject: 'Mathematics', cls: 'Class XII' },
  8: { subject: 'Web Added / Extra', cls: 'Class XII' },
  9: { subject: 'Biology', cls: 'Class XI' },
  10: { subject: 'Biology', cls: 'Class XII' },
};

const WEB_SUBJECT: Record<string, string> = {
  xii_ext_1: 'Physics',
  xii_ext_2: 'Physics',
  xii_ext_3: 'Physics',
  xii_ext_4: 'Physics',
  xii_ext_5: 'Chemistry',
  xii_ext_6: 'Chemistry',
  xii_ext_7: 'Chemistry',
  xii_ext_8: 'Mathematics',
  xii_ext_9: 'Physics',
};

export const SUBJECT_FILTERS = ['All', 'Chemistry', 'Computer Science', 'Mathematics', 'Physics', 'Biology'] as const;
export type SubjectFilter = (typeof SUBJECT_FILTERS)[number];

export interface LibrarySection {
  subject: string;
  cls: string;
  parts: number[];
  key: string;
}

export const LIBRARY_SECTIONS: LibrarySection[] = [
  { subject: 'Chemistry', cls: 'Class XI', parts: [1], key: 'Class XI Chemistry' },
  { subject: 'Chemistry', cls: 'Class XII', parts: [5, 6, 8], key: 'Class XII Chemistry' },
  { subject: 'Physics', cls: 'Class XI', parts: [3], key: 'Class XI Physics' },
  { subject: 'Physics', cls: 'Class XII', parts: [4, 8], key: 'Class XII Physics' },
  { subject: 'Mathematics', cls: 'Class XI', parts: [2], key: 'Class XI Mathematics' },
  { subject: 'Mathematics', cls: 'Class XII', parts: [7, 8], key: 'Class XII Mathematics' },
  { subject: 'Biology', cls: 'Class XI', parts: [9], key: 'Class XI Biology' },
  { subject: 'Biology', cls: 'Class XII', parts: [10], key: 'Class XII Biology' },
];

export function librarySubjectOf(ch: Pick<MindChapter, 'id' | 'part'>): string {
  if (WEB_SUBJECT[ch.id]) return WEB_SUBJECT[ch.id];
  return LIBRARY_PARTS[ch.part]?.subject ?? 'Chemistry';
}

export function libraryClassOf(ch: Pick<MindChapter, 'id' | 'part'>): string {
  return LIBRARY_PARTS[ch.part]?.cls ?? 'Class XII';
}

export function libraryClassLabel(ch: MindChapter): string {
  return libraryClassOf(ch) === 'Class XI' ? 'Class 11' : 'Class 12';
}

/**
 * Chapters for one library section, in chapter-number order. Web-added
 * chapters carry their real subject, so a part-8 chapter only appears in
 * its own subject's section.
 */
export function chaptersInSection(chapters: MindChapter[], sec: LibrarySection): MindChapter[] {
  return chapters
    .filter((c) => sec.parts.includes(c.part) && librarySubjectOf(c) === sec.subject)
    .slice()
    .sort((a, b) => String(a.num).localeCompare(String(b.num), undefined, { numeric: true }));
}

export function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Word-wrap helper ported from the supplied design's canvas text layout. */
export function wrapLines(text: string | undefined, maxChars: number, maxLines: number): string[] {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (test.length <= maxChars) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length > maxLines) lines.length = maxLines;
  if (lines.length === maxLines && lines.length > 0) {
    const last = lines[lines.length - 1];
    if (last.length > maxChars - 2) lines[lines.length - 1] = `${last.slice(0, maxChars - 2)}…`;
  }
  return lines;
}

const ROOT_PARENT_BY_PART: Record<number, string> = {
  1: 'Class XI JEE Chemistry · ',
  2: 'Class XI JEE Maths · ',
  3: 'Class XI JEE Physics · ',
  4: 'Class XII JEE Physics · ',
  5: 'Class XII JEE Chem Vol 1 · ',
  6: 'Class XII JEE Chem Vol 2 · ',
  7: 'Class XII JEE Maths · ',
  8: 'Class XII JEE Web Added · ',
};

/** Resolve a node id (`root` or any branch/node id) with drawer context. */
export function findMindItem(ch: MindChapter, id: string): ResolvedMindItem | null {
  if (id === 'root') {
    return {
      node: ch,
      level: 0,
      color: '#d97706',
      parent: `${ROOT_PARENT_BY_PART[ch.part] || 'JEE · '}${ch.num}`,
      trends: ch.trends,
      ai: ch.ai,
    };
  }
  for (const b of ch.branches) {
    if (b.id === id) {
      return { node: b, level: 1, color: b.color || '#0284c7', parent: `${ch.num} · ${ch.title}`, trends: b.trends, ai: b.ai || ch.ai };
    }
    for (const c of b.children || []) {
      if (c.id === id) {
        return { node: c, level: 2, color: b.color || '#0284c7', parent: b.title, trends: b.trends, ai: b.ai || ch.ai };
      }
      for (const l3 of c.children || []) {
        if (l3.id === id) {
          return { node: l3, level: 3, color: b.color || '#0284c7', parent: `${b.title} › ${c.title}`, trends: b.trends, ai: b.ai || ch.ai };
        }
        for (const l4 of l3.children || []) {
          if (l4.id === id) {
            return { node: l4, level: 4, color: b.color || '#0284c7', parent: `${b.title} › ${c.title} › ${l3.title}`, trends: b.trends, ai: b.ai || ch.ai };
          }
        }
      }
    }
  }
  return null;
}

export interface FlatNode {
  node: MindNode;
  level: number;
  branchColor: string;
}

/** Every branch node in the chapter (L1..L4), in reading order. */
export function flattenNodes(ch: MindChapter): FlatNode[] {
  const out: FlatNode[] = [];
  const walk = (node: MindNode, level: number, color: string) => {
    out.push({ node, level, branchColor: color });
    (node.children || []).forEach((k) => walk(k, level + 1, color));
  };
  ch.branches.forEach((b) => walk(b, 1, b.color || '#0284c7'));
  return out;
}

/** Flashcard deck nodes for a chapter: L2 and L3 topics (design rule). */
export function deckNodes(ch: MindChapter): MindNode[] {
  const out: MindNode[] = [];
  const walk = (node: MindNode, level: number) => {
    if (level >= 2 && level <= 3) out.push(node);
    (node.children || []).forEach((k) => walk(k, level + 1));
  };
  ch.branches.forEach((b) => walk(b, 1));
  return out;
}

export interface QuizQuestion {
  prompt: string;
  correct: string;
  opts: string[];
  explain: string;
}

const QUIZ_TYPES = ['formula', 'reverse', 'situation', 'meaning', 'keyrule', 'structure'] as const;
type QuizType = (typeof QUIZ_TYPES)[number];

const QUIZ_META: Record<QuizType, { label: string; why: string }> = {
  formula: {
    label: 'Formula Revision',
    why: 'Isiliye sahi jawab yehi formula hai — ye isi node ka formula/relation hai.',
  },
  reverse: {
    label: 'Formula Pehchano',
    why: 'Ye formula isi node ka hai — formula dekh kar node pehchanna asal map revision hai.',
  },
  situation: { label: 'Situation Pehchano', why: '' },
  meaning: {
    label: 'Concept Samjho',
    why: 'Ye line isi node ki overview/detail hai — matlab samajh kar node ko pehchanna revision hai.',
  },
  keyrule: {
    label: 'Key Rule Revision',
    why: 'Ye isi node ke Solving Points ka Step-2 key rule hai.',
  },
  structure: { label: 'Map Structure', why: '' },
};

/** Strip the dataset's `@token` emphasis markers. The supplied design
 *  boldifies marked tokens at runtime; quiz text renders plain, so the
 *  markers are unwrapped (same token rule) instead of boldified. */
function unwrapMarks(s: string): string {
  if (!s || !s.includes('@')) return s || '';
  return s.replace(/@@([^@]+?)@@|@([0-9A-Za-z\u0370-\u03ff\u00b5]+)/g, (_m, g1, g2) =>
    g1 !== undefined ? g1 : g2,
  );
}

function qTip(t: string | undefined, n: number): string {
  const s = String(t || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (s.length <= n) return s;
  let c = s.slice(0, n);
  const sp = c.lastIndexOf(' ');
  if (sp > n * 0.6) c = c.slice(0, sp);
  return c.trim() + '…';
}

function qBullets(node: MindNode, key: string, idx: number): string[] {
  const secs = node.detailedSections || [];
  const found = secs.findIndex((_x, i) => detailedSectionHeading(node, i).includes(key));
  const sec = (found >= 0 ? secs[found] : undefined) || secs[idx];
  if (!sec?.body) return [];
  return sec.body
    .split('•')
    .map((x) => unwrapMarks(x.trim()))
    .filter((x) => x.length > 20);
}

function qSituation(node: MindNode): string {
  const BAD = [
    'jee core',
    'sub-topic',
    'sub topic',
    'high-yield check',
    'l4 deep case',
    'pehchan',
    'method',
    'rules',
    'trend',
    'special cases',
    'routes',
    'core concept',
    'detail',
    'main idea',
  ];
  const good = (x: string | undefined): string => {
    const v = unwrapMarks(String(x || '').trim());
    if (v.length < 8) return '';
    const low = v.toLowerCase();
    if (BAD.includes(low)) return '';
    if (low === String(node.title || '').toLowerCase()) return '';
    if (!/[a-zA-Z]/.test(v)) return '';
    return v;
  };
  const fromMicro = good(node.micro);
  if (fromMicro) return fromMicro;
  for (const b of qBullets(node, 'Concept Points', 1)) {
    const mm = b.match(/shows\s*[‘']([^’']+)[’']/);
    if (mm && good(mm[1])) return good(mm[1]);
  }
  for (const b of qBullets(node, 'Formula First', 0)) {
    const mm = b.match(/gives the\s*[‘']([^’']+)[’']/);
    if (mm && good(mm[1])) return good(mm[1]);
  }
  return '';
}

function qStep2(node: MindNode): string {
  const bl = qBullets(node, 'Solving Points', 3);
  const hit = bl.find((b) => /\bStep\s*2\b/.test(b));
  return hit || bl[1] || '';
}

interface QuizPoolItem {
  id: string;
  title: string;
  formula: string;
  overview: string;
  note: string;
  ex: string;
  lvl: string;
  lvlN: number;
  path: string;
  branchId: string;
  branchTitle: string;
  groupId: string;
  situation: string;
  step2: string;
}

function quizPool(ch: MindChapter): QuizPoolItem[] {
  const pool: QuizPoolItem[] = [];
  const pushN = (
    n: MindNode,
    lvlN: number,
    lvl: string,
    path: string,
    branchId: string,
    branchTitle: string,
    groupId: string,
  ) => {
    pool.push({
      id: n.id,
      title: unwrapMarks(n.title || ''),
      formula: unwrapMarks(n.formula || ''),
      overview: unwrapMarks(n.overview || ''),
      note: unwrapMarks(expandTeacherNote(n.teacherNote) || n.overview || ''),
      ex: unwrapMarks(getWorkedExample(n)),
      situation: qSituation(n),
      step2: qStep2(n),
      lvl,
      lvlN,
      path,
      branchId,
      branchTitle,
      groupId,
    });
  };
  ch.branches.forEach((b) => {
    pushN(b, 1, 'Main Branch (L1)', ch.title, b.id, b.title, ch.id);
    (b.children || []).forEach((c) => {
      pushN(c, 2, 'Sub-Topic (L2)', `${ch.title} › ${b.title}`, b.id, b.title, b.id);
      (c.children || []).forEach((l3) => {
        pushN(l3, 3, 'Detail (L3)', `${ch.title} › ${b.title} › ${c.title}`, b.id, b.title, c.id);
        (l3.children || []).forEach((l4) => {
          pushN(
            l4,
            4,
            'Detail (L4)',
            `${ch.title} › ${b.title} › ${c.title} › ${l3.title}`,
            b.id,
            b.title,
            l3.id,
          );
        });
      });
    });
  });
  return pool;
}

function quizExplain(item: QuizPoolItem, label: string, why: string): string {
  const lines: string[] = [];
  if (label) lines.push(`📌 ${label}`);
  const ov = (item.overview || item.note || '').trim();
  lines.push(`Samjho: "${item.title}" ka matlab hai — ${ov}`);
  if (why) lines.push(why);
  lines.push(`Sahi formula: ${item.formula}`);
  if (item.ex) lines.push(`Example: ${item.ex.trim()}`);
  lines.push(
    `📍 Node jankari: Ye question mind map ke node "${item.title}" (${item.lvl}) se hai. Rasta: ${item.path}. Neeche wala button dabao ya map me is node par click karke iski poori detail (formula, traps, example) dekho.`,
  );
  lines.push(
    'Dhyaan do: baaki options isi chapter ke dusre nodes (aksar usi branch ke padosi nodes) se liye gaye hain — isiliye sirf formula nahi, node ka naam, branch aur rasta bhi yaad karo.',
  );
  return lines.join('\n');
}

function qDistract(
  pool: QuizPoolItem[],
  item: QuizPoolItem,
  valFn: (p: QuizPoolItem) => string,
  correctVal: string,
  need: number,
): string[] {
  const seen = new Set<string>(correctVal ? [correctVal] : []);
  const out: string[] = [];
  const tiers = [
    pool.filter((p) => p.groupId === item.groupId),
    pool.filter((p) => p.branchId === item.branchId),
    pool,
  ];
  for (const tier of tiers) {
    const cand = shuffle(tier.filter((p) => p.id !== item.id));
    for (const c of cand) {
      const v = valFn(c);
      if (v && !seen.has(v)) {
        seen.add(v);
        out.push(v);
        if (out.length >= need) return out;
      }
    }
  }
  return out;
}

function qMakeFormula(item: QuizPoolItem, pool: QuizPoolItem[]): QuizQuestion | null {
  const correct = item.formula;
  if (!correct) return null;
  const distr = qDistract(pool, item, (p) => p.formula, correct, 3);
  if (distr.length < 3) return null;
  return {
    prompt: `"${item.title}" node ka sahi formula / relation kaunsa hai?`,
    correct,
    opts: shuffle([correct, ...distr]),
    explain: quizExplain(
      item,
      `${QUIZ_META.formula.label} type question — map revision`,
      QUIZ_META.formula.why,
    ),
  };
}

function qMakeBank(
  typeIdx: number,
  item: QuizPoolItem,
  byId: Map<string, QuizPoolItem>,
  entry: QBANKEntry,
): QuizQuestion | null {
  const type = QUIZ_TYPES[typeIdx];
  if (!type) return null;
  const meta = { ...QUIZ_META[type] };
  const dItems = entry
    .slice(2, 5)
    .map((id) => byId.get(id))
    .filter((p): p is QuizPoolItem => Boolean(p));
  if (dItems.length !== 3) return null;
  let prompt = '';
  let correct = '';
  let distr: string[] = [];
  if (type === 'formula') {
    if (!item.formula) return null;
    correct = item.formula;
    distr = dItems.map((p) => p.formula);
    prompt = `"${item.title}" node ka sahi formula / relation kaunsa hai?`;
  } else if (type === 'reverse') {
    if (!item.formula) return null;
    correct = item.title;
    distr = dItems.map((p) => p.title);
    prompt = `Ye formula mind map ke kis node ka hai? Formula: ${item.formula}`;
  } else if (type === 'situation') {
    if (!item.situation) return null;
    correct = item.title;
    distr = dItems.map((p) => p.title);
    prompt = `Exam question me agar '${item.situation}' wali situation dikhe, to mind map ka kaunsa node use hoga?`;
    meta.why = `Map me "${item.situation}" situation ko isi node se joda gaya hai — is node ki Identification point dekho.`;
  } else if (type === 'meaning') {
    correct = item.overview.trim();
    distr = dItems.map((p) => p.overview.trim());
    prompt = `"${item.title}" node ka matlab kya hai? Sahi overview line chuno.`;
  } else if (type === 'keyrule') {
    correct = qTip(item.step2, 200);
    if (correct.length < 25) return null;
    distr = dItems.map((p) => qTip(p.step2, 200));
    prompt = `"${item.title}" ke Solving Points ka Step-2 key rule kya hai?`;
    meta.why = `Key rule yaad rakho: ${qTip(item.step2, 230)} — yehi is node ka Step-2 key rule hai, isiliye yahi jawab sahi hai.`;
  } else if (type === 'structure') {
    if (item.lvlN === 1) {
      const cItem = entry[5] ? byId.get(entry[5]) : undefined;
      if (!cItem) return null;
      correct = cItem.title;
      distr = dItems.map((p) => p.title);
      prompt = `Inme se kaunsa topic "${item.title}" branch ke andar aata hai?`;
      meta.why = `"${correct}" isi branch ke andar ka sub-topic hai — baaki options dusri branches ke topics hain.`;
    } else {
      correct = item.branchTitle;
      distr = dItems.map((p) => p.title);
      prompt = `"${item.title}" kis main branch ke andar aata hai?`;
      meta.why = `Iska rasta hai: ${item.path} — branch structure yaad karna map revision ka hissa hai.`;
    }
  }
  if (!correct || distr.length !== 3 || distr.some((v) => !v)) return null;
  if (new Set([correct, ...distr]).size !== 4) return null;
  return {
    prompt,
    correct,
    opts: shuffle([correct, ...distr]),
    explain: quizExplain(item, `${meta.label} type question — map revision`, meta.why),
  };
}

/** Rapid 5-question quiz (design behaviour): curated QBANK entries first —
 *  one node-unique question per type (formula / reverse / situation /
 *  meaning / keyrule / structure), formula questions fill any gaps. */
export function buildMindQuiz(ch: MindChapter): QuizQuestion[] {
  const pool = quizPool(ch);
  const byId = new Map(pool.map((p) => [p.id, p]));
  const used = new Set<string>();
  const raw: QuizQuestion[] = [];
  const bank = ch.qbank && ch.qbank.length ? ch.qbank : null;
  if (bank) {
    const order = shuffle([0, 1, 2, 3, 4, 5]);
    for (const tIdx of order) {
      if (raw.length >= 5) break;
      const entries = shuffle(bank.filter((e) => e[0] === tIdx));
      for (const e of entries) {
        const item = byId.get(e[1]);
        if (!item || used.has(item.id)) continue;
        const q = qMakeBank(tIdx, item, byId, e);
        if (q) {
          used.add(item.id);
          raw.push(q);
          break;
        }
      }
    }
  }
  if (raw.length < 5) {
    const cand = shuffle([...pool]);
    for (const item of cand) {
      if (raw.length >= 5) break;
      if (used.has(item.id)) continue;
      const q = qMakeFormula(item, pool);
      if (q) {
        used.add(item.id);
        raw.push(q);
      }
    }
  }
  return raw.map((q, idx) => ({ ...q, prompt: `Q${idx + 1}. ${q.prompt}` }));
}
