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
import { renderMarkdownInline, renderRichText } from '../mathRenderer';

const html = (text: string) =>
  renderToStaticMarkup(React.createElement(React.Fragment, null, renderMarkdownInline(text, 'k')));

describe('renderMarkdownInline question figures', () => {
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

  it('renders same-origin files from the repo public/question-assets directory', () => {
    const out = html('![WBJEE diagram](/question-assets/wbjee/2009/circuit.png)');
    expect(out).toContain('<img');
    expect(out).toContain('src="/question-assets/wbjee/2009/circuit.png"');
    expect(out).toContain('alt="WBJEE diagram"');
  });

  it('keeps other local paths, protocol-relative URLs, and traversal attempts as text', () => {
    for (const url of [
      '/profile/avatar.png',
      '//evil.example.com/pixel.png',
      '/question-assets/../private.png',
      '/question-assets/%2e%2e/private.png',
      '/question-assets/%2f%2e%2e%2fprivate.png',
    ]) {
      const out = html(`![fig](${url})`);
      expect(out).not.toContain('<img');
      expect(out).toContain('![fig](');
    }
  });

  it('keeps non-allowlisted hosts as plain text', () => {
    for (const url of [
      'https://evil.example.com/pixel.png',
      'https://cdnexamgoal.net/x.png', // missing dot boundary
      'https://examgoal.net.evil.com/x.png',
      'https://raw.githubusercontent.com/cxxa4673-ux/School-Connect-4/main/public/question-assets/x.png',
    ]) {
      const out = html(`![fig](${url})`);
      expect(out).not.toContain('<img');
      expect(out).toContain('![fig](');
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
