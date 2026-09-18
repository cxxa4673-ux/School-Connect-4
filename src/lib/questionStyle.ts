/**
 * Question-style routing for the AI tutor.
 *
 * The complaint this exists for is concrete and appears in two halves:
 *
 *   • A one-line general-knowledge question came back as a 300-word "exam
 *     strategy" sermon with "high-yield tips" bolted on — which ALSO burned the
 *     user's daily token budget, so the AI "ran out" before real doubts were asked.
 *   • A four-part maths question came back with two parts solved and the rest
 *     silently dropped, because the length rule in the system prompt ("under 300
 *     words") was written for the *average* question, not for either of these.
 *
 * One fixed length for every question is therefore the bug. This module reads the
 * *shape* of the question and hands the route three things: the output budget, the
 * sampling temperature, and the instruction that fits that kind of question —
 * "answer as long as the question asked for, no longer, no shorter".
 *
 * Pure and dependency-free so it can be unit-tested without the server.
 */

export type QuestionStyle =
  | 'math-solve'
  | 'numerical'
  | 'explain-topic'
  | 'definition-fact'
  | 'current-affairs'
  | 'exam-advice'
  | 'image-task'
  | 'general';

export interface StyleProfile {
  style: QuestionStyle;
  /** Output ceiling. Small for one-liners, large for multi-part derivations. */
  maxTokens: number;
  temperature: number;
  /** Appended to the system instruction for this turn only. */
  guidance: string;
  /** True when the honest answer is a sentence, so padding is the failure mode. */
  brief: boolean;
}

const MATH = /\b(prove|solve|find the value|compute|evaluate|integral|differentiat|derivative|maxima|minima|sum of|roots?|equation|inequality|matrix|determinant|probability|permutation|combination|binomial|lim(it)?|area of|volume of|f\()/i;
const MATH_HINT_HINGLISH = /\b(hal karo|solve karo|value nikalo|uttar do|prove karo|sidh karo)\b/i;
const NUMERICAL = /\b(calculate|calculate karo|kitna|haisa|how much|magnitude|value of|force|velocity|acceleration|current|voltage|resistance|frequency|wavelength|half-?life|molarity|ph of|entropy|enthalpy|kinetic energy|moment of inertia)\b/i;
const EXPLAIN = /\b(explain|what is|what are|define|meaning of|difference between|distinguish|why does|why is|how does|concept|intuition|understand|summarise|summarize|notes on|revise|tell me about)\b/i;
// Titles are matched case-sensitively on purpose: `\bmp\b/i` would fire inside
// "value of mp" / "cmp", and a mis-route here silently applies the wrong budget.
// "current" is also the name of a physical quantity, so it only counts next to a
// person/place/date — otherwise every circuit problem becomes current affairs.
const CURRENT =
  /\b(latest|today|recent(ly)?|winner|won|elected|election|poll|prime minister|president|governor|chief minister|captain|news|score|rank(ed)?|list of.*20\d\d)\b|\bcurrent\b[^.\n]{0,30}\b(affairs?|price|rate of|version|situation|status|opening|record)\b|\bcurrent (pm|cm|president|chief minister|governor|mla|mp|minister|captain|chairman|ceo)\b|\bwho (is|was) the\b|\b(PM|CM|MLA|MP|CEO|chairman)\b/i;
const ADVICE = /\b(strategy|plan|routine|schedule|timetable|how many hours|how should i prepare|which book|syllabus|revision|boost my|improve my score|motivat|stress|anxiety|sleep)\b/i;

/**
 * Do not pass this straight to `Array.prototype.map`: the index it receives would
 * land in `hasImage` and every question after the first would look like a photo.
 *
 * Order is deliberate: a "solve this, it is current affairs" question is treated
 * as maths (the expensive, verifiable kind) rather than as chit-chat.
 */
export function classifyQuestion(text: string, hasImage = false): QuestionStyle {
  const q = String(text || '');
  if (!q.trim()) return hasImage ? 'image-task' : 'general';
  // A photo changes what the model must produce (transcribe first) no matter how
  // the typed words look, so it short-circuits rather than merging with the text.
  if (hasImage) return 'image-task';
  if (/\[[a-z]\][\s\S]*\([b-e]\)/i.test(q) || /\(\s*[c-e]\s*\)/.test(q)) {
    if (MATH.test(q) || MATH_HINT_HINGLISH.test(q)) return 'math-solve';
  }
  if (MATH.test(q)) return 'math-solve';
  // A world fact first: "calculate the current" is numerical, "who is the current
  // MP" is not, and only the second one needs "as far as my training data goes".
  if (CURRENT.test(q)) return 'current-affairs';
  if (NUMERICAL.test(q)) return 'numerical';
  // A "explain why X" question still needs examples even when it says "find".
  if (ADVICE.test(q)) return 'exam-advice';
  if (/^(hi|hello|hey|namaste|good (morning|evening))\b/i.test(q.trim())) return 'general';
  if (EXPLAIN.test(q)) return q.length > 90 || /\b(explain|concept|chapter|derive|intuition)\b/i.test(q) ? 'explain-topic' : 'definition-fact';
  if (/^\s*\S{0,40}\??\s*$/.test(q) && !/\s\w+\s\w+\s/.test(q)) return 'definition-fact';
  if (/\b(explain|concept|topic|chapter)\b/i.test(q)) return 'explain-topic';
  return 'general';
}

/** Anti-padding rule shared by every short style. */
const NO_PADDING =
  'Do not pad: no "let me restate your question", no generic study-method lecture, no invented "next steps", ' +
  'no offer of a practice test unless the student asked for one, and no re-asking the question back to them. ' +
  'A short answer to a short question is the correct answer, not a lazy one.';

const PROFILES: Record<QuestionStyle, StyleProfile> = {
  'math-solve': {
    style: 'math-solve',
    maxTokens: 4096,
    temperature: 0.15,
    brief: false,
    guidance:
      'This is a problem to be SOLVED. Answer every part that was actually sent, in order, each under its own `### (x)` heading. ' +
      'For each part: restate the given relation in one line, derive it as numbered steps, then end with the final answer on its own line as ' +
      '`**Answer: <value>**` (add `\\boxed{...}` around the value when it is a single expression — it renders as a highlighted answer box). ' +
      'Before writing that final line, substitute your result back into the original relation (or check ' +
      'the sign, units, range and a boundary case) and if the check fails, say so and give the closest defensible answer with ' +
      'the reason — never print a number that failed your own check. If a value, option or part of the statement is missing or ' +
      'unreadable, write "cannot solve: <what is missing>" for that part instead of choosing a plausible question to solve.',
  },
  numerical: {
    style: 'numerical',
    maxTokens: 2048,
    temperature: 0.15,
    brief: false,
    guidance:
      'This is a numerical question. List the given data with units in 3-5 lines, apply the governing formula, carry units ' +
      'through the arithmetic, and end with `**Answer: <value> <unit>**`. Then one sanity line: whether the magnitude and sign ' +
      'are physically reasonable. No filler about how the topic is "high-yield".',
  },
  'explain-topic': {
    style: 'explain-topic',
    maxTokens: 1200,
    temperature: 0.4,
    brief: false,
    guidance:
      'This is a request to explain a topic. Answer it in exactly these five parts, in this order, each with a bold mini-heading, and ' +
      'nothing else: (1) **In plain words** — the idea in 2-3 sentences a student could repeat out loud; (2) **The rule** — the ' +
      'formula or definition in LaTeX on one line, with what each symbol means; (3) **Two examples** — one trivial (one step) and one ' +
      'exam-shaped (3-4 steps with real numbers), each ending in its answer; (4) **How to remember it** — one mnemonic, a picture in ' +
      'words, or the single relation everything else follows from; (5) **Do not make these mistakes** — 1-3 concrete errors, each ' +
      'written as "do not …". Under 250 words unless a deep dive was asked for. No "great question", no extra topics, no offer to ' +
      'make a test.',
  },
  'definition-fact': {
    style: 'definition-fact',
    maxTokens: 512,
    temperature: 0.2,
    brief: true,
    guidance:
      `This is a short factual/definition question: answer it in 1-4 sentences, then one line for the single most useful extra fact ` +
      `(a typical value, the unit, or the common confusion to avoid). ${NO_PADDING}`,
  },
  'current-affairs': {
    style: 'current-affairs',
    maxTokens: 512,
    temperature: 0.1,
    brief: true,
    guidance:
      'This is a current-affairs question. First line: the direct answer, in plain words, no preamble. Then 3-6 bullets of only the ' +
      'important things worth knowing about it — what exactly happened, when, who is involved, why it matters, and what a question on ' +
      'it would usually ask alongside. No exam framing, no "how this helps your preparation", no headings, no follow-up offer. ' +
      'If you have no live data, say in that first line that you cannot confirm what is current, and give only what you know with an ' +
      'explicit "as of my training data — verify with a news source" tag. Naming a person or result you are not sure of is the one ' +
      'unacceptable outcome here.',
  },
  'exam-advice': {
    style: 'exam-advice',
    maxTokens: 900,
    temperature: 0.5,
    brief: false,
    guidance:
      'This is a request about preparation, not a question with one right answer. Use only the recorded numbers in the context block; ' +
      'if a number is absent, say it is not on file instead of estimating. Give a concrete plan in 5 lines or fewer, then stop. ' +
      +NO_PADDING,
  },
  'image-task': {
    style: 'image-task',
    maxTokens: 4096,
    temperature: 0.2,
    brief: false,
    guidance:
      'The question arrives as an image. First transcribe what the image actually says, exactly, including the given values and every ' +
      'option. If any symbol, digit or option is not legible, name it and ask — do not fill the gap with a guess, because the student ' +
      'cannot tell your guess from your reading. Then solve the transcribed question step by step.',
  },
  general: {
    style: 'general',
    maxTokens: 768,
    temperature: 0.4,
    brief: true,
    guidance: `Answer what was asked, sized to the question: a yes/no in a sentence, a how-to in a few steps. ${NO_PADDING}`,
  },
};

/**
 * Match the answer to the question. `hasImage` upgrades the budget because
 * transcribing a photo costs tokens the student did not type.
 */
export function styleForQuestion(text: string, hasImage = false): StyleProfile {
  const style = classifyQuestion(text, hasImage);
  const profile = PROFILES[style];
  if (hasImage && style !== 'image-task') {
    // Replace, do not merge: an image has to be TRANSCRIBED before it can be
    // solved, and that instruction (plus the bigger budget) is the whole point.
    return { ...PROFILES['image-task'], maxTokens: Math.max(profile.maxTokens, PROFILES['image-task'].maxTokens) };
  }
  return profile;
}

/**
 * One line for one fact: the reply stopped because of OUR budget, not because the model
 * had nothing more to say. Both routes used to word this differently (and the constant
 * here said nothing at all — it was exported and never imported), which is how a student
 * ends up with two different instructions for getting the rest of an answer.
 */
export const TRUNCATION_HINT =
  '↩︎ The answer hit its length limit for a question this size — it may stop mid-step. ' +
  'Ask "continue from there" (or "full derivation") for the rest.';

export default styleForQuestion;
