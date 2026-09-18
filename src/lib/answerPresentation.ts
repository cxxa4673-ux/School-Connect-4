/**
 * How an AI answer must be shaped so it survives the trip to a student's screen.
 *
 * The complaint that produced this file: *"ajib se likha hai, samajh nahi aa
 * raha, koi highlight nahi"* — a five-part functional-equations answer arrived
 * as one undifferentiated block, with `**`, `###` and `\boxed{-6}` visible as
 * punctuation and the final value buried inside a paragraph.
 *
 * Two halves are needed and both are here-and-in-`aiText.ts`:
 *   1. the renderer must understand structure (see `src/utils/richBlocks.tsx`);
 *   2. the model must actually emit structure — which is only reliable if it is
 *      told, in one place, exactly which markers the renderer handles. A model
 *      guessing at markup produces the worst of both worlds: visible `**Answer**`
 *      AND no readable answer.
 *
 * Kept out of `server.ts` so it can be unit-tested and quoted in one place, and
 * so the rule that protects the student ("never print a formula twice") sits
 * next to the rule that protects the verification ("one `Answer:` line per
 * part" — `answerCheck.extractClaimedAnswer()` reads that exact shape).
 */
export const PRESENTATION_CONTRACT = `Formatting contract (this app renders Markdown and LaTeX — use them, and never type markup the renderer cannot read):
1. Structure: open with one short line that answers the question, then the working. Give each sub-part its own "### (a)" heading, in order, and solve only the parts that were actually sent.
2. Math: every formula in LaTeX — "$...$" inside a sentence, "$$...$$" alone on its own line for the equation being solved. Do not wrap maths in a code fence and do not build equations out of ASCII art.
3. Say it once: never follow a LaTeX formula with a plain-text copy of the same expression. The app renders the LaTeX; the copy shows up as garbage like "y=f(x)y=f(x)".
4. Steps: one step per line as a numbered item ("1.", "2."). Bold only the few words that matter ("**"), such as the result of a step — never a whole sentence and never a whole paragraph.
5. Result: end each part with its value on its own line as "**Answer: <value>**". If the final result is a single expression, wrap it as \\boxed{...} — it renders as a highlighted answer box. One answer line per part, so the app can verify each one.
6. Blocks: a blank line between two blocks. Use a "| a | b |" table when comparing three or more cases, "- " for bullets, and "---" only between worked parts. Headings stay short (a few words), and there is no "great question", no restating the question and no closing offer of more help.`;

export default PRESENTATION_CONTRACT;
