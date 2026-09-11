/**
 * @vitest-environment node
 */
import { describe, expect, it } from 'vitest';
import katex from 'katex';

/**
 * renderTex() puts KaTeX output into dangerouslySetInnerHTML, and the text
 * comes from a model. KaTeX only blocks \href / \url style escapes while
 * `trust` is false, so pin the option in the component — and prove here that
 * the pinned value actually blocks it.
 */
const render = (tex: string) =>
  katex.renderToString(tex, { throwOnError: false, displayMode: false, strict: false, trust: false, maxExpand: 1000 });

describe('KaTeX output is inert', () => {
  it('does not emit a javascript: link from \\href', () => {
    const html = render('\\href{javascript:alert(1)}{click here}');
    // The literal source is echoed inside <annotation> as text — harmless. What
    // matters is that no anchor (or any href attribute) is ever produced.
    expect(html).not.toMatch(/<a[\s>]/i);
    expect(html).not.toMatch(/href=/i);
  });

  it('does not emit raw HTML from \\htmlClass', () => {
    const html = render('\\htmlClass{evil}{x}');
    expect(html).not.toMatch(/class="[^"]*\bevil\b/);
  });

  it('still renders ordinary maths', () => {
    expect(render('\\frac{a}{b}')).toContain('katex');
  });
});
