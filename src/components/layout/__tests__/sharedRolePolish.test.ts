import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/styles/sharedRolePolish.css'), 'utf8');

describe('shared role skins', () => {
  it('keeps the teacher letterhead on shared page headings without targeting student pages', () => {
    for (const heading of ['sf-heading', 'sg-header', 'ei-header', 'bs-header', 'sl-title', 'th-heading', 'sy-heading', 'ai-tools-header', 'test-catalogue-banner']) {
      expect(css).toContain(heading);
    }
    expect(css).toContain('repeating-linear-gradient(to bottom, transparent 0 31px, var(--rule) 31px 32px)');
    expect(css).toContain('var(--accent)');
    expect(css).not.toContain('.sf-role-student');
  });

  it('contains shared-only fixes for search alignment and readable syllabus controls', () => {
    for (const search of ['sf-search', 'sg-search', 'ei-search', 'bs-search', 'th-search']) expect(css).toContain(search);
    expect(css).toContain('display: flex !important; align-items: center');
    expect(css).toContain('.sy-table th');
    expect(css).toContain('var(--sy-on-action)');
    expect(css).toContain('.sf-metric:nth-of-type(3) { grid-column: 2; }');
    expect(css).toContain('.sf-metric:nth-of-type(4) { grid-column: 3; }');
    expect(css).toContain('.sf-metric:nth-of-type(5) { grid-column: 4; }');
  });
});
