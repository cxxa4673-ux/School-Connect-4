/**
 * @vitest-environment jsdom
 *
 * Question figures: trusted ExamGOAL CDN images and same-origin files under
 * `public/question-assets/` may render as <img>. Every other URL stays plain
 * text (no arbitrary tracking pixels / hotlinks from AI output or imported data).
 */
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderMarkdownInline, renderRichText, renderTex } from '../mathRenderer';

const html = (text: string) =>
  renderToStaticMarkup(React.createElement(React.Fragment, null, renderMarkdownInline(text, 'k')));

describe('renderMarkdownInline question figures', () => {
  it('never prints the URL of a `[Figure: label — url]` marker', () => {
    const blocked = html('See [Figure: Pulley system — https://cracku.in/media/a_b.png] now');
    expect(blocked).toContain('Figure “Pulley system” unavailable');
    expect(blocked).not.toContain('https://');
    expect(html('[Figure: Lens — https://imagex.cdn.examgoal.net/a.png]')).toContain('<img');
  });

  it('renders an allowlisted ExamGOAL CDN image as <img>', () => {
    for (const host of [
      'imagex.cdn.examgoal.net',
      'app-content.cdn.examgoal.net',
      'gateclass.static.cdn.examgoal.net',
    ]) {
      const out = html(`See figure: ![fig](https://${host}/abc/file.png)`);
      expect(out).toContain('<img');
      expect(out).toContain(`src="https://${host}/abc/file.png"`);
      expect(out).toContain('alt="fig"');
      expect(out.toLowerCase()).toContain('referrerpolicy="no-referrer"');
    }
  });

  /**
   * Six figures in the shipped NEET PYQ bank live on these two hosts. Refusing
   * them printed raw `![fig](https://…)` markdown into the question — and one
   * question whose four OPTIONS are images became unanswerable. The list is
   * deliberately explicit (checked by scripts/check-question-assets.mjs too);
   * re-hosting into public/question-assets/ is still the end state.
   */
  it('renders the two bank-asset hosts the NEET PYQ figures actually use', () => {
    for (const url of [
      'https://d1rhszi3q7ul2h.cloudfront.net/s3buckets/neetprep-static-assets/question-assets/key__2025-01-23%2005%3A43%3A32%20%2B0000image.png',
      'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgbTPFSwKWem0Im03YaqUrLZ/s1600-h/Digital+circuit2-pp31-7-08.jpg',
    ]) {
      const out = html(`![fig](${url})`);
      expect(out).toContain('<img');
      expect(out).toContain(`src="${url}"`);
      expect(out).not.toContain('data-figure-blocked');
    }
  });

  it('renders same-origin files from the repo public/question-assets directory', () => {
    const out = html('![WBJEE diagram](/question-assets/wbjee/2009/circuit.png)');
    expect(out).toContain('<img');
    expect(out).toContain('src="/question-assets/wbjee/2009/circuit.png"');
    expect(out).toContain('alt="WBJEE diagram"');
  });

  it('refuses other local paths, protocol-relative URLs, and traversal attempts', () => {
    for (const url of [
      '/profile/avatar.png',
      '//evil.example.com/pixel.png',
      '/question-assets/../private.png',
      '/question-assets/%2e%2e/private.png',
      '/question-assets/%2f%2e%2e%2fprivate.png',
    ]) {
      const out = html(`![fig](${url})`);
      expect(out).not.toContain('<img');
      // The literal `![fig](…)` markdown used to be printed into the question
      // (options included) whenever a URL was refused. A refused figure now
      // renders an honest "Figure unavailable" note instead of leaking a URL.
      expect(out).not.toContain('![fig](');
      expect(out).toContain('data-figure-blocked');
      expect(out).toContain('Figure');
    }
  });

  it('replaces a non-allowlisted host with a "figure unavailable" note', () => {
    for (const url of [
      'https://evil.example.com/pixel.png',
      'https://cdnexamgoal.net/x.png', // missing dot boundary
      'https://examgoal.net.evil.com/x.png',
      'https://raw.githubusercontent.com/cxxa4673-ux/School-Connect-4/main/public/question-assets/x.png',
    ]) {
      const out = html(`![fig](${url})`);
      expect(out).not.toContain('<img');
      // No raw markdown in the paper, and the refused URL is never rendered.
      expect(out).not.toContain('![fig](');
      expect(out).not.toContain(url);
      expect(out).toContain('data-figure-blocked');
    }
  });

  it('rejects non-https schemes outright', () => {
    expect(html('![fig](http://imagex.cdn.examgoal.net/x.png)')).not.toContain('<img');
    expect(html('![x](javascript:alert(1))')).not.toContain('<img');
  });

  it('still renders markdown-lite and math around a figure', () => {
    const out = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        renderRichText('**Bold** before ![fig](https://imagex.cdn.examgoal.net/a.png) and $x^2$ after')
      )
    );
    expect(out).toContain('<strong');
    expect(out).toContain('<img');
    expect(out).toContain('katex');
  });
});

describe('renderTex KaTeX trust:false XSS guard', () => {
  it('blocks \\href{javascript:...} and \\url{javascript:...} from producing executable links', () => {
    const hrefJs = renderToStaticMarkup(
      React.createElement(React.Fragment, null, renderTex('\\href{javascript:alert(1)}{Click me}', false, 't1'))
    );
    expect(hrefJs.toLowerCase()).not.toContain('href="javascript:');
    expect(hrefJs).not.toContain('<a ');

    const urlJs = renderToStaticMarkup(
      React.createElement(React.Fragment, null, renderTex('\\url{javascript:alert(1)}', false, 't2'))
    );
    expect(urlJs.toLowerCase()).not.toContain('href="javascript:');
    expect(urlJs).not.toContain('<a ');

    const httpsUrl = renderToStaticMarkup(
      React.createElement(React.Fragment, null, renderTex('\\url{https://example.com}', true, 't3'))
    );
    expect(httpsUrl).not.toContain('<a ');
  });
});

