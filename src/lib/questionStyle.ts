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
const NUMERICAL = /\b(calculate|how much|magnitude|value of|force|velocity|acceleration|current|voltage|resistance|frequency|wavelength|half-?life|molarity|ph of|entropy|enthalpy|kinetic energy|moment of inertia)\b/i;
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
    if (MATH.test(q)) return 'math-solve';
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
      'This is a problem to be SOLVED. Answer every part that was actually sent, in order, each under its own "(x)" heading. ' +
      'For each part: restate the given relation in one line, derive, then end with the final answer on its own line as ' +
      '`**Answer: <value>**`. Before writing that final line, substitute your result back into the original relation (or check ' +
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
      'This is a request to explain a concept. Structure it exactly like this and nothing more: (1) the idea in 2-3 plain sentences; ' +
      '(2) the formula or rule, in LaTeX; (3) **two** worked micro-examples, one trivial and one exam-shaped; (4) how to remember it ' +
      '(a mnemonic, a picture-in-words, or the one relation from which everything else follows); (5) the 1-3 mistakes students make ' +
      'on it, each stated as "do not …". Keep it under 250 words unless the student asked for a deep dive.',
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
      'This is a current-affairs question. Give the direct answer first in one line. Then at most 3-6 bullet points of the genuinely ' +
      'important facts about it (who/what, when, why it matters) — no exam framing, no "how this helps your preparation". ' +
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

/** Extra note for a short question whose answer was clipped by its own budget. */
export const TRUNCATION_HINT =
  '\n\n↩︎ The answer hit its length limit for a question this size — ask for "full derivation" if you needed more.';

export default styleForQuestion;
