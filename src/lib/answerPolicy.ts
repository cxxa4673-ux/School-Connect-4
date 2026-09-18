/**
 * The one rule every AI answer in this app shares, kept out of the prompt strings
 * so it can be tested and quoted.
 *
 * It exists because a current-affairs doubt ("Bhojpur ka MP kaun hai") came back
 * with a confidently wrong name. A wrong fact delivered in a clean, formatted,
 * "Answer:" block is trusted by a student far more than the same fact in prose —
 * the format itself is the credibility. So the format is only allowed when the
 * content is certain.
 */

export interface AnswerPolicyInput {
  /** The cleaned student message. */
  text: string;
  /** Whether the answer depends on anything time-sensitive. */
  timeSensitive?: boolean;
  /** Whether the student asked for an opinion/strategy rather than a fact. */
  openEnded?: boolean;
}

/** Questions about the outside world, where "I don't know" is the correct answer. */
const FACTUAL = /\b(who|whose|which|when|where|how many|what is the (name|capital|president|pm|cm|ceo|winner|price|population)|invented|discovered|born|died|current|latest|today|news|election|record)\b/i;

export const isFactLookup = (text: string): boolean => FACTUAL.test(String(text || ''));

/**
 * Note appended to the per-turn instructions. Deliberately short: everything here
 * is already implied by good prompting, which is exactly why it still needs to be
 * said out loud — a model that has decided to be helpful will happily fill a gap.
 */
export function answerHonestyNote({ text, timeSensitive, openEnded }: AnswerPolicyInput): string {
  const asksForFact = isFactLookup(text);
  const lines = [
    'Before you answer, check that you actually know it. If you would not write it on a board-exam answer sheet with confidence,',
    'do not write it here either: say plainly what you cannot confirm and what the student should check instead.',
    'Never replace a missing fact with a plausible one — a wrong value inside an "Answer:" block is trusted by a student as',
    'though it had been marked correct. An approximate or reasoned result must be labelled "estimated", with the reason.',
  ];
  if (asksForFact || timeSensitive) {
    lines.push(
      'This asks about something in the world that can change (a person, a result, a date, a current position). You have no live',
      'data: give what you know only with an explicit "as of my training data — please verify" tag, or say that a news source or',
      'the official site is the right place for it. Do not guess names, numbers or titles to complete the answer.'
    );
  }
  if (openEnded) {
    lines.push('This is an opinion/planning question: it has no single right answer, so recommend rather than assert, and use only the recorded numbers you were given.');
  }
  return `\n\n${lines.join(' ')}`;
}

/** Shown next to an answer when the model itself flagged uncertainty. */
export const UNCERTAIN_STUDENT_NOTE =
  'The tutor was not fully sure about part of this — check it against your textbook or teacher before you rely on it in an exam.';

export default answerHonestyNote;
