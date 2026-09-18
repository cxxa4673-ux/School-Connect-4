# AI answers: how they are formatted now

*2026-09-18 · branch `arena/01a0b427-school-connect-4`*

## The complaint

A student asked the chatbot to solve a five-part functional-equation question and
pasted the answer back:

> "yrr esme usne ajib se likha hai samjh nhi aa rha koi higlits nhi or n koi acha
> way me likha hai" — *it is written strangely, I can't understand it, no
> highlights, not written nicely.*

What they were looking at was the model's Markdown, printed as text:

```
Let \( y=f(x) \)y=f(x). Then the equation becomes
\[
f(y) = -2y
\]
...
f(3) = -2\cdot 3 = \boxed{-6}
```

No headings, no highlighted answer, `\[`, `\boxed`, `**Answer: -6**` and a
duplicated copy of every formula, all visible as punctuation.

## Why it happened (two causes, fixed separately)

| # | Cause | Where |
| --- | --- | --- |
| 1 | The bubble renderer worked **line by line**. A display block spread over `\[ … \]` on three lines could never match, `###` had no handler, `\| a \| b \|` tables printed pipes, and `**bold**` was hard-coded `text-slate-100` — near-white on a white bubble, so the one emphasis in the answer was invisible. | `src/utils/cleanFormatter.tsx` (old) |
| 2 | The prompt asked for LaTeX but never said **which structure** to write, and nothing told the model that the app renders the maths itself — so it also printed a plain-text copy of each formula (`y=f(x)y=f(x)`). | `server.ts` chat system instruction |

## What was built

**One text pipeline** — `src/utils/aiText.ts` (pure, node-testable, no React, no
KaTeX):

* `normalizeMathDelimiters()` — `\(…\)` / `\[…\]` (single- and multi-line, single-
  and double-escaped) → `$…$` / `$$…$$`. Also re-exported from
  `utils/mathRenderer.tsx`, where callers have always imported it from.
* `dedupeMathEchoes()` — removes the plain-text copy a model prints next to its
  LaTeX. Deliberately conservative: the copy must be glued to the maths (at most
  one space), at least 3 significant characters long, and must end on a word
  boundary; otherwise `$x$ x-axis` would be truncated.
* `parseAiBlocks()` — turns a reply into typed blocks: `heading`, `paragraph`,
  `list`, `table`, `code`, `rule`, `quote`, `math`, `answer`.
* `plainMath()` — the one-line preview used by the chat widget (`\boxed{64}` → `64`).

**One renderer** — `src/utils/richBlocks.tsx` (`AiAnswerBody`):

* headings with the app's cyan accent bar, numbered steps, bullets, GFM tables,
  `---` rules, blockquotes, fenced code;
* display maths via KaTeX in its own scrollable strip;
* the committed result in a highlighted card (`data-ai-block="answer"`), with
  `\boxed{…}` rendered as a boxed value inside it;
* a `tone` prop: `auto` follows light/dark (chat bubbles), `dark` for the panels
  that are dark in both themes (AI Tools).
* Adjacent answer blocks merge, so `\boxed{-6}` followed by `**Answer: -6**` is
  one card — two highlights in a row is how highlighting stops meaning anything.

Wired into every surface that shows model text: the chat bubble
(`cleanFormatter.tsx` is now a thin name over `AiAnswerBody`), AI Study Tools
(`StudyMarkdown` used to be a second, slightly different parser — deleted), and
the PYQ solution panel.

**One prompt contract** — `src/lib/answerPresentation.ts`
(`PRESENTATION_CONTRACT`), appended to the system instruction for every role in
`POST /api/ai/chat`. It names exactly the markers the renderer implements:
`### (a)` per part, `$…$` inline and `$$…$$` on its own line, "never print a
formula twice", numbered steps, bold only the few words that matter,
`**Answer: <value>**` per part, `\boxed{…}` for a single expression, blank lines
between blocks, no code fences around maths.

`src/lib/__tests__/answerPresentation.test.ts` reads both sources and fails if
the contract ever promises a marker the renderer cannot paint, or if the
`**Answer: <value>**` shape the verifier depends on
(`answerCheck.extractClaimedAnswer`) is dropped.

## Verify it without a login or an API key

```bash
npm run preview:ai-formatting
# → docs/ai-answer-formatting-preview.html  (open in a browser)
```

Same reply, rendered by the previous renderer and by the new one (light + dark),
built from the real components, the real Tailwind CSS (compiled through
`@tailwindcss/node` with the app's `dark` variant) and the real KaTeX CSS.

```bash
npx vitest run src/utils/__tests__/aiText.test.ts \
                src/utils/__tests__/richBlocks.test.tsx \
                src/lib/__tests__/answerPresentation.test.ts
npm run lint     # tsc --noEmit
npm test         # full suite
```

## Tests that lock it

| Test | What it pins |
| --- | --- |
| `src/utils/__tests__/aiText.test.ts` (25) | Multi-line display blocks stay whole; `### (b)` is a heading; `**Answer: 64**` becomes a card holding `64`; tables parse; wrapped lines merge into one paragraph; the echo pass removes `y=f(x)y=f(x)` but never eats `$x$ x-axis` or two-space repeats; `prepareAiMarkdown` is idempotent. |
| `src/utils/__tests__/richBlocks.test.tsx` (9) | Rendered HTML has no `**`, `###`, `---` or TeX commands in the visible output, has `data-ai-block` markers for every structure, two answer cards for the two solved parts, and bold that is visible in light mode (`text-slate-900`, never `text-slate-100`). |
| `src/lib/__tests__/answerPresentation.test.ts` (2) | Contract ↔ renderer ↔ server stay in sync. |

## Deliberately not done

* **No HTML from the model.** Markdown and LaTeX only; KaTeX output goes through
  `dangerouslySetInnerHTML` with `trust: false` (pinned by
  `src/utils/__tests__/mathRenderer.test.tsx`), and the block parser only ever
  produces the element types listed above.
* **No "answer card" for long paragraphs.** A paragraph is promoted to a result
  only when it is short (≤ 220 chars) or when a labelled `Answer:` tail is
  split out of it — otherwise every step of a derivation would look like the
  conclusion.
* **No claim of correctness.** The green "verified" band is still driven only by
  the server-side re-solve (`answerCheck`); the cyan answer card is presentation.

## Related: what made a *big* question fail outright (2026-09-18, second half)

Rendering was only half of the student's complaint. A long, multi-part question
also failed for three unrelated reasons — an output cap that cut the answer off,
a 1200-character topic clip, and no overall time budget on a serverless function.
Those are documented in [AI_STUDY_TOOLS.md](AI_STUDY_TOOLS.md#bade-question-2026-09-18--teen-asli-bugs);
the numbers live in `src/lib/aiTimeBudget.ts`.
