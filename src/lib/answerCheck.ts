/**
 * Server-side answer checking for the doubts this app actually receives.
 *
 * "Never give a wrong answer" cannot be promised by prompting alone. `temperature:
 * 0.15` and a "verify your work" instruction reduce errors; they cannot detect one.
 * What CAN detect one, for a slice of questions, is arithmetic: a large share of the
 * doubts pasted into this app reduce to a single linear equation in one unknown, and a
 * linear equation is cheap to solve exactly on the server. So we solve it independently
 * of the model and compare with the number the model printed.
 *
 * Verdicts, deliberately three-valued:
 *   - `agree`    — the model's stated answer equals the independently computed one.
 *                  The student sees a green "checked" mark, which is worth more than
 *                  any amount of confident prose.
 *   - `mismatch` — they differ. One of them is wrong; the server's is exact
 *                  arithmetic, so the answer is flagged as needing a re-check. Never
 *                  silently overwritten: the model may have been given a *different*
 *                  question than the one the server parsed (multi-part paste!), in
 *                  which case the server's solve is the one to distrust.
 *   - `skip`     — out of scope: not linear, more than one unknown, no parseable
 *                  equation, no single number in the answer, part-wise answer.
 *                  `skip` is the honest majority case and costs nothing to state.
 *
 * It also handles the second failure mode in the bug report — a *silent* partial
 * answer: if the question asked (a)–(e) and the reply derives (a) and (b) only, the
 * student must be told, because "two correct parts followed by nothing" reads as done.
 *
 * Pure and dependency-free: no math library, no model, unit-tested on the exact
 * strings from the report.
 */

/** One linear equation `L = R`, both sides a sum of signed terms. */
export interface LinearSolve {
  ok: true;
  variable: string;
  /** Exact rational solution as a number (may be fractional). */
  value: number;
  /** The equation as understood, for the note text. */
  readAs: string;
  /** `a` and `c` of the collected form `a·v = c`. Only the value is needed to grade an
   *  answer, but the offline solver has to SHOW the steps, and a second parser for that
   *  is exactly how the two copies of the maths came to disagree before. */
  coefficient?: number;
  constant?: number;
}
export interface LinearFail {
  ok: false;
  why: string;
}

/**
 * Parse `expr = expr` where each side is a flat sum of terms like `3x`, `-x`, `4.5`,
 * `x/2`, `2(x+3)` (the last only when it can be expanded by distribution of a literal
 * number over a sum of the SAME variable). Anything else — `x^2`, `f(x)`, `sin x`,
 * `sqrt`, two different unknowns, `=` inside an exponent — returns `{ok:false}`.
 *
 * Returning "I cannot solve this" is the load-bearing part of this function. A checker
 * that guesses and then contradicts a correct model answer would be worse than no
 * checker at all: it would train the student to distrust the green tick.
 */
export function solveLinearEquation(text: string): LinearSolve | LinearFail {
  const src = String(text || '')
    // No `$` scrub: `\$` in a JS string is just `$`, so the class matched every
    // letter `s` and `3xs+5=20` tripped the "not a linear equation" guard below.
    .replace(/\s+/g, '')
    .replace(/-/g, '+-')
    .replace(/^\+-/, '-');
  // Kept for `readAs` only: the student-facing note must quote the equation the way it
  // was written (`3x + 5 = 20`), never the squashed internal form (`3x+5`).
  const display = String(text || '').trim();
  const parts = src.split('=');
  if (parts.length !== 2) return { ok: false, why: 'not exactly one "=" sign' };
  // Guard runs on the SIDES, not on `src`: `=` is of course present there, and a
  // class that forgot it rejected every single equation (found by test, not by eye).
  if (/[^\w+\-()./*^]/.test(parts.join(''))) return { ok: false, why: 'contains symbols outside a linear equation' };
  if (/\^/.test(parts.join(''))) return { ok: false, why: 'contains an exponent (not linear)' };

  // Refuse, never throw: this runs on untrusted student text inside a chat reply,
  // and an exception here would take the answer down with it.
  let variable = '';
  let sides: { coeff: number; constant: number; variable: string }[];
  try {
    sides = parts.map((side) => {
      const parsed = linearTerms(side);
      if (typeof parsed === 'string') return { __err: parsed } as never;
      if (parsed.variable) {
        if (variable && variable !== parsed.variable) return { __err: 'more than one unknown' } as never;
        variable = parsed.variable;
      }
      return parsed;
    });
  } catch {
    return { ok: false, why: 'could not be read as a linear equation' };
  }
  for (const side of sides) {
    const err = (side as unknown as { __err?: string }).__err;
    if (err) return { ok: false, why: err };
  }
  const [left, right] = sides;
  const coeff = left.coeff - right.coeff;
  const constant = right.constant - left.constant;
  if (coeff === 0) {
    return { ok: false, why: constant === 0 ? 'identity (true for every value)' : 'contradiction (no solution)' };
  }
  const value = constant / coeff;
  if (!Number.isFinite(value)) return { ok: false, why: 'non-finite solution' };
  return {
    ok: true,
    variable,
    value,
    coefficient: coeff,
    constant,
    readAs: display || `${parts[0]} = ${parts[1]}`,
  };
}

type Parsed = { coeff: number; constant: number; variable: string } | string;

/**
 * Split one side into `coeff * variable + constant`, or return an error string.
 *
 * Terms are split on `+` only AFTER parenthesised groups are masked out — `2(x+3)`
 * is one term, and splitting it first would produce the nonsense pair `2(x`, `3)`.
 * That masking is also why a `-` is turned into `+-` by the caller rather than being
 * split on: `-` is both a binary operator and a sign, and a single flat pass keeps
 * those two roles from being confused (an earlier version did not and rejected
 * every equation containing a subtraction).
 */
function linearTerms(side: string, depth = 0): Parsed {
  let coeff = 0;
  let constant = 0;
  let variable = '';

  const masked: string[] = [];
  const body = side.replace(/\([^()]*\)/g, (group) => {
    masked.push(group);
    return `\u0001${masked.length - 1}\u0001`;
  });
  if (/[()]/.test(body)) return 'nested parentheses';

  const terms = body.split('+');
  for (let raw of terms) {
    if (raw === '') continue;
    let sign = 1;
    if (raw.startsWith('-')) {
      sign = -1;
      raw = raw.slice(1);
    }
    // A whole term may be `3*2` or `2*(x+3)`: a product of a literal with a number or
    // with exactly one parenthesised linear group. Anything else with `*` (`x*y`,
    // `2^x*3`) is refused rather than approximated.
    if (raw.includes('*')) {
      const pieces = raw.split('*');
      if (pieces.length !== 2) return 'a product of more than two factors is not linear';
      // Each side of `*` must be a literal number, a bare variable, or a masked group:
      // that is the exact subset of products that stays linear. `x*x` and `2*3*x` fail
      // it and are refused, not approximated.
      const shape = (piece: string) => {
        const num = piece.match(/^(\d*\.?\d*)([A-Za-z]?)$/);
        if (!num) return null;
        return { value: num[1] === '' ? 1 : Number(num[1]), letter: num[2] || '' };
      };
      const masks = pieces.map((piece) => piece.match(/^\u0001(\d+)\u0001$/));
      const shapes = pieces.map(shape);
      if (shapes[0] && shapes[1]) {
        // number × number (constant), or number × variable / variable × number
        const [a, b] = shapes;
        if (a.letter && b.letter && a.letter !== b.letter) return 'a product of two unknowns is not linear';
        if (a.letter && b.letter) return 'a squared unknown is not linear';
        const number = a.letter ? b : a;
        const letter = a.letter || b.letter;
        if (!Number.isFinite(number.value)) return 'malformed numeric product';
        if (letter) {
          coeff += sign * number.value;
          if (variable && variable !== letter) return 'more than one unknown';
          variable = letter;
        } else {
          constant += sign * a.value * b.value;
        }
        continue;
      }
      const numericIdx = shapes.findIndex((sh) => sh && sh.letter === '');
      const otherIdx = numericIdx === 0 ? 1 : 0;
      if (numericIdx === -1 || !masks[otherIdx]) return 'a product needs a literal number and one group';
      const factor = shapes[numericIdx]!.value;
      const innerText = resolveMasked(Number(masks[otherIdx]![1]), masked);
      if (innerText === null) return 'unresolvable group';
      const inner = linearTerms(innerText, depth + 1);
      if (typeof inner === 'string') return inner;
      coeff += sign * factor * inner.coeff;
      constant += sign * factor * inner.constant;
      if (inner.variable) variable = inner.variable;
      continue;
    }

    // A bare masked group `(x+3)`, or one with a literal factor `2(x+3)` — the form
    // a textbook uses more than any other, and the reason masking happens before the
    // `+` split at all.
    const group = raw.match(/^(\d*\.?\d*)\u0001(\d+)\u0001$/);
    if (group) {
      const factor = group[1] === '' ? 1 : Number(group[1]);
      if (!Number.isFinite(factor)) return 'malformed factor before a bracket';
      const innerText = resolveMasked(Number(group[2]), masked);
      if (innerText === null) return 'unresolvable group';
      const inner = linearTerms(innerText, depth + 1);
      if (typeof inner === 'string') return inner;
      coeff += sign * factor * inner.coeff;
      constant += sign * factor * inner.constant;
      if (inner.variable) variable = inner.variable;
      continue;
    }

    // `x/2` and `3x/6` are linear in x; `xy` is not one unknown.
    const division = raw.split('/');
    if (division.length > 2) return 'more than one division in a term';
    const numerator = division[0]!;
    const divisor = division.length === 2 ? Number(division[1]) : 1;
    if (!Number.isFinite(divisor) || divisor === 0) return 'division by a non-number';
    const m = numerator.match(/^(\d*\.?\d*)([A-Za-z])?$/);
    if (!m) return 'term is not a number or a coefficient times one letter';
    const numericPart = m[1] === '' ? 1 : Number(m[1]);
    if (!Number.isFinite(numericPart)) return 'malformed numeric coefficient';
    const letter = m[2] || '';
    if (letter) {
      coeff += (sign * numericPart) / divisor;
      if (variable && variable !== letter) return 'more than one unknown';
      variable = letter;
    } else {
      constant += (sign * numericPart) / divisor;
    }
  }
  return { coeff, constant, variable };
}

/** Put a masked `( … )` group back, or fail if the mask is out of range. */
function resolveMasked(index: number, masked: string[]): string | null {
  const group = masked[index];
  if (group === undefined) return null;
  return group.replace(/^\(|\)$/g, '');
}

/**
 * The number the model actually committed to. Searches, in order of trustworthiness:
 * an explicit `Answer:` line, `x = 20`, `= 20` on the last non-empty line, then a
 * bare final number. Returns null when several candidates compete — a model that wrote
 * "either 18 or 20" has not committed, and flagging that as checked would be a lie.
 */
export function extractClaimedAnswer(answer: string, variable?: string): number | null {
  const text = String(answer || '')
    // `**Answer:** $20$` must read as `Answer: 20`, so markup and math delimiters go
    // first. The chat bubble renders them; the checker must not trip over them.
    .replace(/[*_`$]+/g, '')
    .replace(/\\\(|\\\)/g, '');
  const candidates: number[] = [];
  const push = (v: string | undefined) => {
    if (v === undefined) return;
    const n = Number(v.replace(/[,\u20B9\s]/g, ''));
    if (Number.isFinite(n)) candidates.push(n);
  };

  // Priority, and we STOP at the first hit: a line that says `Answer: 5 - 3` has
  // committed to `5`, and collecting the `3` as a rival candidate would (wrongly) make
  // the whole answer "ambiguous" and lose the verification.
  const labelled = text.match(/Answer:?\s*(?:is|=)?\s*\$?([-+]?\d*\.?\d+)/i);
  if (labelled && labelled[1] !== undefined) {
    const n = Number(labelled[1].replace(/[,\u20B9\s]/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  if (variable) {
    // `f(21) = 18` / `x = 18`. The character before the name must not be a letter or a
    // digit, so a `y=` inside prose ("…so try y=5 later") cannot impersonate the answer.
    const fnForm = text.match(
      new RegExp(`(?:^|[^\\w])${variable}(?:\\s*\\([^)]*\\))?\\s*=\\s*\\$?([-+]?\\d*\\.?\\d+)`, 'i')
    );
    if (fnForm) candidates.push(Number(fnForm[1]));
  }
  if (!candidates.length) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    const last = lines[lines.length - 1] || '';
    const eq = last.match(/=\s*([-+]?\d*\.?\d+)\s*\.?$/);
    if (eq) candidates.push(Number(eq[1]));
  }
  candidates.forEach((c, idx) => {
    if (!Number.isFinite(c)) candidates.splice(idx, 1);
  });

  const unique = Array.from(new Set(candidates));
  if (!unique.length) return null;
  if (unique.length > 1) return null; // ambiguous: treat as unverified, never as verified
  return unique[0];
}

export interface AnswerCheck {
  verdict: 'agree' | 'mismatch' | 'skip';
  /** What the server computed, when it could. */
  serverValue?: number;
  /** What the model printed, when it could be read off. */
  modelValue?: number;
  /** `skip` reason, or the equation that was checked. */
  detail?: string;
}

/**
 * Check a model answer against an independent server solve of the first solvable
 * equation in the question. `expectedParts` (e.g. ['a','b','c','d','e']) additionally
 * makes a dropped sub-part visible as a `mismatch` with its own reason.
 */
export function checkAnswerAgainstQuestion(
  question: string,
  answer: string,
  expectedParts: string[] = []
): AnswerCheck {
  const missingParts = expectedParts.filter(
    (p) => !new RegExp(`\\(\\s*${p}\\s*\\)|\\b${p}\\)|\\b${p}\\.`, 'i').test(answer)
  );
  if (expectedParts.length > 1 && missingParts.length) {
    return {
      verdict: 'mismatch',
      detail: `the question asked ${expectedParts.join(', ')} but the answer only covers ${expectedParts
        .filter((p) => !missingParts.includes(p))
        .join(', ')} — ${missingParts.map((p) => `(${p})`).join(' ')} ${missingParts.length > 1 ? 'are' : 'is'} not answered`,
    };
  }

  // Prefer an equation the student actually wrote on its own line; the first one that
  // parses wins, so a `Given: 3x + 5 = 20` line is checked rather than a stray `a = b`.
  const lines = String(question || '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.includes('='))
    .map(extractEquationCandidate);
  let solved: LinearSolve | null = null;
  let attempts = 0;
  for (const line of lines.slice(0, 12)) {
    const stripped = line.replace(/^[^:]{0,14}:[\s]*/, '');
    attempts += 1;
    const result = solveLinearEquation(stripped);
    if (result.ok) {
      solved = result;
      break;
    }
  }
  if (!solved) {
    return {
      verdict: 'skip',
      detail: attempts
        ? 'the question does not reduce to one linear equation, so there is nothing to verify by arithmetic'
        : 'no equation in the message to verify',
    };
  }
  const modelValue = extractClaimedAnswer(answer, solved.variable);
  if (modelValue === null) {
    return { verdict: 'skip', detail: `the answer does not commit to a single value for ${solved.variable}` };
  }
  const agrees = Math.abs(modelValue - solved.value) < Math.max(1e-6, Math.abs(solved.value) * 1e-6);
  return {
    verdict: agrees ? 'agree' : 'mismatch',
    serverValue: solved.value,
    modelValue,
    detail: agrees
      ? `solved ${solved.readAs} on the server: ${solved.variable} = ${round(solved.value)}`
      : `the equation in your message (${solved.readAs}) gives ${solved.variable} = ${round(solved.value)}, but the answer printed ${round(
          modelValue
        )}`,
  };
}

/**
 * Isolate the equation inside a sentence: `Given: 3x + 5 = 20. Solve for x.` has to
 * reach the parser as `3x + 5 = 20`, so leading labels, trailing full stops and the
 * instruction that follows the equation are all dropped. Deliberately conservative —
 * if the slice does not look like `expr = expr` any more, the original line is passed
 * through and the parser's own refusal is what decides.
 */
export function extractEquationCandidate(line: string): string {
  const trimmed = String(line || '').trim().replace(/[.]+$/, '');
  // `find`/`calculate`/`compute` belong here too: without `find`, `find 5x = 2x + 21`
  // extracted as the whole sentence, the parser met a term called `find` and refused an
  // equation it can otherwise solve. The separator is optional because students write
  // `find x=5` as often as `find: x = 5`.
  const labelled = trimmed.match(/(?:equation|given|if|where|solve|find|calculate|compute|that)\s*[:.]?\s*(.*)$/i);
  const body = labelled ? labelled[1] : trimmed;
  // The right-hand side must NOT be lazy: `5x = 2x + 21` truncated to `5x = 2x` is a
  // different, perfectly solvable equation, and the checker happily reported x = 0 for
  // x = 7. But greedy-over-everything is equally wrong, because `\s` is in the class and
  // it then swallows the prose after the equation. So: operands joined by real operators,
  // and an operator-less space (`20. Solve`, `14 then x`) ends it.
  const operand = String.raw`[-+\w()./*^]{2,}|\w`;
  const slice = body.match(new RegExp(String.raw`[-+\w()./*^\s]{2,}\s*=\s*(?:` + operand + String.raw`)(?:\s*[-+*/]\s*(?:` + operand + String.raw`))*`));
  if (!slice) return body;
  return slice[0].replace(/[.,;:]+\s*$/, '').trim();
}

const round = (n: number): string =>
  Number.isInteger(n) ? String(n) : String(Number(n.toFixed(6)));

/** Student-facing line for the banner. Only ever shown for a real mismatch. */
export function answerCheckStudentNote(check: AnswerCheck): string {
  if (check.verdict !== 'mismatch') return '';
  return (
    `The app re-solved the arithmetic in your question and got a different value (${check.detail}). ` +
    'Do not copy this answer as-is — compare it with the working line by line, and if the equation was typed ' +
    'with something missing, send a photo of the question.'
  );
}

export default checkAnswerAgainstQuestion;
