/**
 * The "dab ke" tail — what the AI adds BELOW an answer, derived from data the app
 * actually holds, and the thread memory that keeps a multi-turn chat coherent.
 *
 * Why this exists as its own module rather than a line in a prompt:
 *
 * A model told to "also mention the student's weak areas" will happily invent them —
 * it is the single most common way a helpful-sounding tutor lies. So every number,
 * chapter and "you got this wrong" claim in the tail is computed HERE, from the rows
 * the app recorded, and handed to the model as an instruction about facts it may use.
 * When nothing real matches the question being asked, `buildWeaknessTail()` returns
 * `null` and the model is told to say nothing about weaknesses at all. Silence is a
 * feature: a fabricated "you keep losing marks in rotational motion" is worse for a
 * teenager than no comment.
 *
 * The second half (`threadDigest`) is the cheap version of memory: instead of paying
 * for a summariser call every turn, it derives "what has happened in this chat" from
 * the same classifiers that size the answers, so the model can say "the same sign slip
 * as two messages ago" without a new round-trip or a new token bill.
 */

/** A wrong answer as the test engine records it. Deliberately permissive: the caller
 *  may hand back rows straight from `questionResponses` (jsonb, unknown shape). */
export interface WrongRow {
  subject?: string;
  chapter?: string;
  topic?: string;
  /** Short text of the question, so the tail can point at WHICH one. */
  snippet?: string;
  /** Where it came from — a mock, a PYQ drill, a homework set. */
  source?: string;
  /** When it was answered wrong (ISO string or ms). */
  at?: string | number;
}

export interface WeaknessMatch {
  /** e.g. `Physics — Rotational Motion · Torque` */
  label: string;
  howMany: number;
  /** The nearest actual wrong question, quoted short. */
  example?: string;
  from?: string;
}

/** Words that carry no topical signal. Kept small on purpose: stripping "the" is useful,
 *  stripping every 3-letter word would erase real topics (`P - V` diagram, `m c^2`). */
const STOP = new Set(
  ('a an the of in on at to for with and or is are was were be been being what which who whom whose how why ' +
    'when where who me my we our you your his her its they them this that these those it its do does did done ' +
    'can could should would will shall may might must not no yes please explain solve find find the x y z ' +
    'question questions answer answers help give tell need want really about from into out up down over under ' +
    'again also just like made make making use used using chapter topic class exam test mock pyq').split(/\s+/)
);

/** Normalise for matching: lowercase, drop LaTeX/ASCII decoration, keep words + digits. */
function keywordSet(text: string): Set<string> {
  const out = new Set<string>();
  const cleaned = String(text || '')
    .replace(/\$+/g, ' ')
    // `\frac{a}{b}` and `x^2` still carry the letters/digits, which is what we match on.
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}()^_]/g, ' ')
    .replace(/[^A-Za-z0-9\u0900-\u097F\s-]/g, ' ')
    .toLowerCase();
  for (const raw of cleaned.split(/[\s-]+/)) {
    const w = raw.trim();
    if (w.length < 3 || STOP.has(w) || /^\d+$/.test(w)) continue;
    out.add(w);
    // Singular stem, so "torques"/"torque" and "circuits"/"circuit" overlap.
    if (w.length > 4 && w.endsWith('s')) out.add(w.slice(0, -1));
  }
  return out;
}

function labelOf(row: WrongRow): string {
  const named = [row.chapter, row.topic].filter(Boolean).join(' · ');
  return [row.subject, named || 'Unlabelled questions'].filter(Boolean).join(' — ');
}

/**
 * Match the student's recorded wrong answers against the question being asked.
 *
 * Ranking is deliberately overlap-count-based (how many topic words collide), not a
 * similarity score: it is explainable in the tail ("same chapter as the one you lost
 * marks in"), and a fuzzy number that no one can audit is exactly how a wrong
 * "diagnosis" gets produced. Two labels with identical overlap both surface, so a
 * second, equally-relevant weakness is not silently dropped.
 */
/** Does the row's chapter/topic name occur as a phrase in the question being asked? */
function namedNameInQuestion(row: WrongRow, question: string): boolean {
  const haystack = ` ${keywordText(question)}`;
  for (const name of [row.chapter, row.topic]) {
    const needle = String(name || '').trim();
    if (needle.length < 4) continue;
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-z0-9])${escaped.toLowerCase()}([^a-z0-9]|$)|(^|[^a-z0-9])${escaped.toLowerCase().replace(/s$/, '')}([^a-z0-9]|$)`, 'i');
    if (re.test(haystack)) return true;
  }
  return false;
}

const keywordText = (text: string): string =>
  String(text || '')
    .replace(/\$+/g, ' ')
    .replace(/[^A-Za-z0-9\u0900-\u097F\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();

export function matchWeakness(
  question: string,
  wrongRows: WrongRow[] = [],
  limit = 3
): WeaknessMatch[] {
  const rows = (Array.isArray(wrongRows) ? wrongRows : []).filter((r) => r && typeof r === 'object');
  if (!rows.length) return [];
  const q = keywordSet(question);
  if (q.size === 0) return [];

  const byLabel = new Map<string, WeaknessMatch>();
  for (const row of rows) {
    const label = labelOf(row);
    // Overlap must be with the CHAPTER/TOPIC, not merely the subject. The first version
    // counted `Physics` as a hit, so "who won the 2024 Nobel prize in physics" came back
    // with "you keep losing marks in Physics — Rotational Motion": true data, absurd
    // conclusion. A subject word shared by every row is not a signal about THIS question.
    const named = keywordSet([row.chapter, row.topic].filter(Boolean).join(' '));
    if (!named.size) continue;
    let overlap = 0;
    for (const w of named) if (q.has(w)) overlap += 1;
    // Second signal, and it is the one that matters for maths: `solve 3x + 5 = 20` has
    // no topic WORDS at all — the equation is the topic. So also count a name that
    // literally appears in the question (`equation`, `rotational motion`), with word
    // boundaries and a 4-character floor so a short chapter name cannot match half the
    // English language.
    if (overlap < 1) overlap = namedNameInQuestion(row, question) ? 1 : 0;
    if (overlap < 1) continue;
    const cur = byLabel.get(label);
    if (cur) {
      cur.howMany += 1;
      if (!cur.example && row.snippet) cur.example = row.snippet;
    } else {
      byLabel.set(label, {
        label,
        howMany: 1,
        example: row.snippet ? row.snippet : undefined,
        from: row.source || undefined,
      });
    }
  }

  return Array.from(byLabel.values())
    .sort((a, b) => b.howMany - a.howMany || a.label.localeCompare(b.label))
    .slice(0, limit);
}

/**
 * The instruction handed to the model for THIS turn. `null` means: you have nothing
 * real to say about this student's weak spots on this topic, so say nothing.
 *
 * Note what it does NOT do: it never asks "would you like me to…". The ask is explicit —
 * give the thing, then one concrete next step. A model that ends with an offer wastes
 * the student's tokens on a question they were never going to answer.
 */
export function weaknessTailInstruction(matches: WeaknessMatch[]): string | null {
  if (!matches.length) return null;
  const lines = matches
    .map(
      (m) =>
        `- ${m.label} — got wrong ${m.howMany} time${m.howMany === 1 ? '' : 's'}` +
        `${m.from ? ` (${m.from})` : ''}${m.example ? `; e.g. "${String(m.example).slice(0, 120)}"` : ''}`
    )
    .join('\n');
  return `BEFORE you answer, these are the student's RECORDED wrong answers that overlap with the topic being asked about. They are real rows from their own attempt history, not guesses:
${lines}

After the answer, add ONE short block of at most 2 lines, headed exactly \`**From your own mistakes:**\` — name which of the rows above this question touches, state the specific thing to fix about it (the misconception or the slip, not "revise more"), and give one concrete correction step (a 5-question drill on that label, or re-derive this exact step). Do not repeat the full question text.

Rules for that block: only use the rows listed above; if none of them genuinely relates to the question asked, omit the block entirely rather than forcing a connection; never invent a mistake, a score, a date or a percentage; never end the reply by asking whether the student wants this.`;
}

/** When the student's history shows the SAME label wrong repeatedly on unrelated
 *  questions, that is worth one line even if the topic words do not overlap. */
export interface RecurringSlip {
  label: string;
  howMany: number;
}

export function recurringSlips(wrongRows: WrongRow[] = []): RecurringSlip[] {
  const tally = new Map<string, number>();
  for (const row of Array.isArray(wrongRows) ? wrongRows : []) {
    if (!row || typeof row !== 'object') continue;
    const label = labelOf(row);
    tally.set(label, (tally.get(label) || 0) + 1);
  }
  return Array.from(tally.entries())
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([label, howMany]) => ({ label, howMany }));
}

/** ---- thread memory ------------------------------------------------------ */

export interface ThreadTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ThreadDigest {
  /** Topics the student asked about in this thread, in order, de-duplicated. */
  asked: string[];
  /** Equations this thread already solved — so "same again with 7" is understood. */
  solved: string[];
  /** Turns where the model had to caveat itself (unreadable symbol / wrong number). */
  caveats: number;
  /** The last thing the assistant promised or asked, as a short quote. */
  openThread?: string;
}

const EQUATION = /([A-Za-z0-9()./*+\-^ ]{3,}?)\s*=\s*([A-Za-z0-9()./*+\-^ ]{2,}?)/;

/**
 * A zero-cost digest of the conversation: no model call, just the same cheap pattern
 * matching the rest of the pipeline uses. It exists because the provider only sees the
 * last few turns (a token decision), and without this a 12-message chat becomes amnesia
 * at message 9 — "woh wala example do" would refer to nothing.
 */
export function digestThread(turns: ThreadTurn[]): ThreadDigest {
  const asked: string[] = [];
  const solved: string[] = [];
  let caveats = 0;
  let openThread: string | undefined;
  for (const turn of Array.isArray(turns) ? turns : []) {
    if (!turn || typeof turn.text !== 'string' || !turn.text.trim()) continue;
    if (turn.role === 'user') {
      const first = turn.text.replace(/\s+/g, ' ').trim();
      const topic = first.length > 70 ? `${first.slice(0, 67)}…` : first;
      if (topic && !asked.includes(topic)) asked.push(topic);
      const eq = first.match(EQUATION);
      if (eq) {
        // `solve 3x + 5 = 20` is the equation `3x + 5 = 20`: the verb is what the student
        // told US to do, and echoing it back as a "solved item" reads like a different
        // question than the one they will ask about next.
        const flat = eq[0].replace(/^\s*(?:solve|find|calculate|compute|what is)\b/i, '').replace(/\s+/g, ' ').trim();
        if (flat && !solved.includes(flat)) solved.push(flat);
      }
    } else {
      if (/could not be read|does not satisfy|re-solved|not answered/i.test(turn.text)) caveats += 1;
      // The last assistant line that ends in "?" is what the model left open.
      const lines = turn.text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      const lastLine = lines[lines.length - 1];
      if (lastLine && lastLine.endsWith('?')) openThread = lastLine.slice(0, 160);
    }
  }
  return { asked: asked.slice(-8), solved: solved.slice(-6), caveats, openThread };
}

/** The system-prompt block. Short by design — memory costs tokens too, and the whole
 *  point of this feature is not to make the answer expensive. */
export function threadDigestNote(digest: ThreadDigest): string {
  const parts: string[] = [];
  if (digest.asked.length) parts.push(`Earlier in this conversation they asked about: ${digest.asked.join(' | ')}.`);
  if (digest.solved.length) parts.push(`Already solved here: ${digest.solved.join(' | ')}.`);
  if (digest.caveats) parts.push(`${digest.caveats} earlier reply in this thread carried a caveat (unreadable symbol or a value that did not verify) — if the student is now re-asking, assume that is why and answer the correction directly.`);
  if (digest.openThread) parts.push(`Your last message left this open: "${digest.openThread}"`);
  if (!parts.length) return '';
  return (
    '\n\n[THREAD MEMORY — the turns above may be clipped for length; this is the whole shape of the conversation. ' +
    `Use it to resolve "that example", "same again but with 7", "back to the earlier one". ${parts.join(' ')} ` +
    'Never re-explain something already answered here unless asked — extend it. Do not recite this list back.]'
  );
}

/**
 * Used when the CURRENT question does not match a recorded mistake, but the history shows
 * a cluster anyway. Weaker claim, so weaker wording: one optional line, clearly labelled
 * as a pattern from past tests rather than an diagnosis of this question.
 */
export function recurringTailInstruction(slips: RecurringSlip[]): string | null {
  const rows = (Array.isArray(slips) ? slips : []).filter((s) => s && s.howMany >= 2);
  if (!rows.length) return null;
  const list = rows.map((s) => `- ${s.label} (${s.howMany} wrong)`).join('\n');
  return `This question does not match a recorded mistake directly, but their attempt history shows a cluster:
${list}

At the very END of the reply, add at most ONE line starting exactly \`**Pattern from your tests:**\` naming the single most repeated label and one 5-line action (re-derive the formula behind it, or 5 PYQs on that label). If the question is clearly unrelated to every label above, add nothing — a pattern that does not fit the question is noise, and noise costs the student tokens.`;
}

/** The offline path has no model to phrase the tail, so the app states it plainly. */
export function weaknessTailSentence(matches: WeaknessMatch[]): string {
  if (!matches.length) return '';
  const list = matches
    .slice(0, 2)
    .map((m) => `${m.label} — ${m.howMany} wrong${m.howMany === 1 ? '' : ' times'}`)
    .join('; ');
  const which = matches.length === 1 ? 'that question' : `those ${matches.length} questions`;
  return `**From your own mistakes:** ${list}. Re-derive that chapter's governing formula and redo ${which} before the next set.`;
}

/** Same fact, phrased for a reply nobody is generating: see `weaknessTailSentence`. */
export function weaknessPatternSentence(slips: RecurringSlip[]): string {
  const rows = (Array.isArray(slips) ? slips : []).filter((s) => s && s.howMany >= 2);
  if (!rows.length) return '';
  const worst = rows[0];
  return (
    `**Pattern from your tests:** ${worst.label} — ${worst.howMany} wrong. ` +
    'Not linked to this particular question, just the chapter where marks keep going missing.'
  );
}

export default buildWeaknessTail;

/** One call site in `server.ts`, so the two halves cannot be wired inconsistently. */
export function buildWeaknessTail(
  question: string,
  wrongRows: WrongRow[],
  turns: ThreadTurn[]
): {
  tailInstruction: string | null;
  recurringInstruction: string | null;
  digestNote: string;
  matches: WeaknessMatch[];
  offlineTail: string;
  offlinePattern: string;
} {
  const matches = matchWeakness(question, wrongRows);
  return {
    tailInstruction: weaknessTailInstruction(matches),
    // Only when nothing matched THIS question — a direct hit is the stronger claim, and
    // stacking both would turn one honest sentence into a lecture.
    recurringInstruction: matches.length ? null : recurringTailInstruction(recurringSlips(wrongRows)),
    digestNote: threadDigestNote(digestThread(turns)),
    matches,
    offlineTail: weaknessTailSentence(matches),
    offlinePattern: matches.length ? '' : weaknessPatternSentence(recurringSlips(wrongRows)),
  };
}
