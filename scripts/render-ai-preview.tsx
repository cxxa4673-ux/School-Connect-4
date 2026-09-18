/**
 * Generates `docs/ai-answer-formatting-preview.html` — a before/after of the AI
 * answer renderer, built from the REAL components, the REAL Tailwind CSS and the
 * REAL KaTeX CSS.
 *
 * Why a generated page: the complaint ("ajib se likha hai, samajh nahi aa raha,
 * koi highlight nahi") is about what the student SEES, and seeing it used to
 * require a signed-in account plus a live provider key. This script renders the
 * same reply through both the previous renderer and the new one, so the change
 * can be checked — and screenshotted — from a file.
 *
 *   npm run preview:ai-formatting     # writes docs/ai-answer-formatting-preview.html
 *
 * The "before" panel is a copy of the previous `CleanMessageContent`
 * (src/utils/cleanFormatter.tsx at b316542), kept here on purpose: a before/after
 * that renders the old shape with the new code would prove nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AiAnswerBody } from '../src/utils/richBlocks';
import { renderRichText } from '../src/utils/mathRenderer';

// ---------------------------------------------------------------------------
// The reply. Same shape as the one that came back for the functional-equations
// question: a model that writes LaTeX AND a plain-text copy of it, uses `\[ … \]`
// blocks, `### (x)` headings, `|` tables, `---` rules and `**Answer:**` lines.
// ---------------------------------------------------------------------------
const REPLY = String.raw`Let \( y=f(x) \)y=f(x). Then the equation becomes
\[
f(y) = -2y
\]
so every value in the range of \( f \) satisfies it. Since 3 is in the range of \( f \):
\[
f(3) = -2 \cdot 3 = \boxed{-6}
\]
**Answer: -6**

---

### (b) Given $f(x + f(x)) = 4 f(x)$ and $f(1) = 4$

1. Put $x = 1$: \( f(1 + f(1)) = f(5) = 4 f(1) = 16 \)
2. Put $x = 5$: \( f(5 + f(5)) = f(21) = 4 f(5) = 64 \)

**Answer: 64**

### (c) Value of $f(50)$ when $[f(xy)]^2 = x^2 f(y)$ and $f(2) = 6$

| Step | Working | Result |
| --- | --- | --- |
| 1 | $f(xy) = x f(y)$ | linear form |
| 2 | $f(x) = 3x$ | from $f(2) = 6$ |
| 3 | $f(50) = 3 \times 50$ | $150$ |

**Answer: 150**

> Part (e) was not received — paste it and I will solve it too.`;

// ---------------------------------------------------------------------------
// BEFORE — the previous line-by-line renderer (behaviour copied from b316542).
// ---------------------------------------------------------------------------

/** The old bold style: `text-slate-100`, i.e. invisible on a white bubble. */
const LegacyStrong: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <strong className="font-bold text-slate-100">{children}</strong>
);

function legacyInline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((part, i) => {
    if (!part) return null;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
      return <LegacyStrong key={i}>{part.slice(2, -2)}</LegacyStrong>;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2)
      return (
        <code key={i} className="font-mono text-[0.9em] bg-slate-800/70 text-emerald-300 px-1 py-0.5 rounded">
          {part.slice(1, -1)}
        </code>
      );
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2)
      return (
        <em key={i} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    // Old code called renderRichText per LINE: inline `$…$` worked, a display
    // block spread over lines could never match, and headings/tables/rules had
    // no handler at all.
    return <React.Fragment key={i}>{renderRichText(part)}</React.Fragment>;
  });
}

const LegacyMessageContent: React.FC<{ text: string }> = ({ text }) => (
  <div className="space-y-1">
    {String(text)
      .split('\n')
      .map((line, idx) => {
        const trimmed = line.trim();
        if (trimmed === '') return <div key={idx} className="h-1.5" />;
        const numbered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
        if (numbered) {
          return (
            <div key={idx} className="flex gap-2">
              <span className="shrink-0 text-slate-500 font-mono">{numbered[1]}.</span>
              <span className="min-w-0">{legacyInline(numbered[2])}</span>
            </div>
          );
        }
        const bullet = trimmed.match(/^[-•*]\s+(.*)$/);
        if (bullet) {
          return (
            <div key={idx} className="flex gap-2">
              <span className="shrink-0 text-slate-500">•</span>
              <span className="min-w-0">{legacyInline(bullet[1])}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-wrap break-words">
            {legacyInline(line)}
          </p>
        );
      })}
  </div>
);

// ---------------------------------------------------------------------------
// Page assembly
// ---------------------------------------------------------------------------

const Bubble: React.FC<{ tone?: 'light' | 'dark'; children: React.ReactNode; label: string }> = ({
  tone = 'light',
  children,
  label,
}) => (
  <div className={tone === 'dark' ? 'dark' : 'light'}>
    <div
      className={`rounded-2xl border p-4 ${
        tone === 'dark' ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
      }`}
    >
      <div className="mb-3 flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-600 to-blue-600 text-[11px] font-bold text-white">
          AI
        </div>
        <span className={`text-xs font-semibold ${tone === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>{label}</span>
      </div>
      <div
        className={`max-w-[92%] rounded-2xl rounded-tl-none border p-3.5 text-[13px] leading-relaxed shadow-sm sm:text-sm ${
          tone === 'dark'
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        {children}
      </div>
    </div>
  </div>
);

const SECTION = 'text-sm font-bold text-slate-900 mb-2 flex items-center gap-2';
const BAR = <span className="h-4 w-1 rounded-full bg-[#20a3ba]" aria-hidden="true" />;

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>AI answer formatting — before / after</title>
</head>
<body class="bg-slate-50 p-5 sm:p-8">
<div class="mx-auto max-w-3xl space-y-8">
  <header class="space-y-2">
    <h1 class="text-xl font-extrabold text-slate-900">AI answer formatting — before / after</h1>
    <p class="text-sm leading-relaxed text-slate-600">
      Same model reply (a functional-equations answer of the shape the chatbot produced), rendered by the
      previous bubble renderer and by the new one. Both panels use the real components and the real
      Tailwind/KaTeX CSS.
    </p>
  </header>

  <section>
    <div class="${SECTION}">${BAR}<span>Before — the old renderer</span></div>
    <p class="mb-3 text-xs leading-relaxed text-slate-600">
      Line-by-line, so <code class="rounded bg-slate-200 px-1">\\[ … \\]</code> blocks, <code class="rounded bg-slate-200 px-1">###</code>
      headings, <code class="rounded bg-slate-200 px-1">| tables |</code>, <code class="rounded bg-slate-200 px-1">---</code> rules and the
      model's plain-text copy of every formula all arrived as punctuation. Bold existed but was painted
      <code class="rounded bg-slate-200 px-1">text-slate-100</code> — near-white on a white bubble, i.e. the result was invisible.
    </p>
    <div class="rounded-2xl border border-slate-200 bg-slate-100 p-4">
      <div class="max-w-[92%] rounded-2xl rounded-tl-none border border-slate-200 bg-white p-3.5 text-[13px] leading-relaxed text-slate-800 shadow-sm sm:text-sm">
        ${renderToStaticMarkup(React.createElement(LegacyMessageContent, { text: REPLY }))}
      </div>
    </div>
  </section>

  <section>
    <div class="${SECTION}">${BAR}<span>After — the new renderer (light theme)</span></div>
    ${renderToStaticMarkup(React.createElement(Bubble, { label: 'Connect AI · light', children: <AiAnswerBody text={REPLY} /> }))}
  </section>

  <section>
    <div class="${SECTION}">${BAR}<span>After — dark theme</span></div>
    ${renderToStaticMarkup(React.createElement(Bubble, { tone: 'dark', label: 'Connect AI · dark', children: <AiAnswerBody text={REPLY} /> }))}
  </section>

  <section>
    <div class="${SECTION}">${BAR}<span>What changed</span></div>
    <ul class="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
      <li>Display maths is parsed on the whole message, so a <code class="rounded bg-slate-200 px-1">\\[ … \\]</code> block spread over three lines is one rendered equation instead of three lines of raw TeX.</li>
      <li>Headings (<code class="rounded bg-slate-200 px-1">### (b)</code>), tables, <code class="rounded bg-slate-200 px-1">---</code> rules, blockquotes, numbered steps and code blocks all have real styling.</li>
      <li>The committed result gets a highlighted card, and <code class="rounded bg-slate-200 px-1">\\boxed{{…}}</code> renders as a boxed value inside it.</li>
      <li>The plain-text copy a model prints next to its LaTeX (the <code class="rounded bg-slate-200 px-1">y=f(x)y=f(x)</code> artifact) is dropped.</li>
      <li>Bold is visible in light mode, and the prompt now asks the model for this structure in the first place.</li>
    </ul>
  </section>

  <footer class="pb-6 text-xs text-slate-500">
    Generated by <code>npm run preview:ai-formatting</code> · renderer: <code>src/utils/richBlocks.tsx</code> · parser: <code>src/utils/aiText.ts</code>
  </footer>
</div>
</body>
</html>`;

// Tailwind: compile only the classes this page uses, with the same `dark`
// variant the app defines (`@custom-variant dark (&:where(.dark, .dark *))`).
function candidatesFrom(html: string): string[] {
  const found = new Set<string>();
  for (const match of html.matchAll(/class="([^"]*)"/g)) {
    for (const token of match[1].split(/\s+/)) {
      if (token && /[a-z]/i.test(token) && /^[a-z0-9:_\-[\]/.%()#,$>~+*=!&|]+$/i.test(token)) found.add(token);
    }
  }
  return Array.from(found);
}

async function buildStyles(html: string): Promise<string> {
  // Loaded lazily so the script can be bundled to CommonJS: @tailwindcss/node is
  // ESM-only, and `import()` works from CJS while a static `require()` would not.
  const { compile } = await import('@tailwindcss/node');
  const compiler = await compile('@import "tailwindcss";\n@custom-variant dark (&:where(.dark, .dark *));', {
    base: process.cwd(),
    onDependency() {},
  });
  const tailwind = compiler.build(candidatesFrom(html));
  const katexCssPath = path.join(process.cwd(), 'node_modules/katex/dist/katex.min.css');
  const katexVersion = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'node_modules/katex/package.json'), 'utf8')
  ).version as string;
  // The fonts are rewritten to the CDN: a preview opened from `docs/` has no
  // node_modules next to it, and a 404 on @font-face just falls back to serif.
  const katex = fs
    .readFileSync(katexCssPath, 'utf8')
    .replace(/url\(fonts\//g, `url(https://cdn.jsdelivr.net/npm/katex@${katexVersion}/dist/fonts/`);
  return `${tailwind}\n/* katex ${katexVersion} */\n${katex}`;
}

async function main(): Promise<void> {
  const outPath = path.join(process.cwd(), 'docs/ai-answer-formatting-preview.html');
  const styles = await buildStyles(page);
  const withStyles = page.replace('</head>', `<style>\n${styles}\n</style>\n</head>`);
  fs.writeFileSync(outPath, withStyles, 'utf8');
  console.log(`[preview] wrote ${path.relative(process.cwd(), outPath)} (${(withStyles.length / 1024).toFixed(0)} KB)`);
}

main().catch((error) => {
  console.error('[preview] failed:', error);
  process.exit(1);
});
