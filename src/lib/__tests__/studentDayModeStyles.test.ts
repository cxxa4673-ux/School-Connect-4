import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import postcss from 'postcss';

describe('student day palette', () => {
  it('only overrides colours, scopes every rule to light mode, and covers each redesigned screen', () => {
    const css = readFileSync('src/components/layout/studentLightGenerated.css', 'utf8');
    const root = postcss.parse(css);
    root.walkRules(rule => {
      for (const selector of rule.selectors) expect(selector).toMatch(/^html\.light \.student-navigation-content /);
      rule.walkDecls(decl => expect(decl.prop).toMatch(/^(color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?)$/));
    });
    for (const screen of ['th-page', 'mm-page', 'an-page', 'bm-page', 'ei-header', 'sf-page', 'dg-page', 'fr-page', 'sg-header', 'bs-shell', 'sl-page', 'rv-page', 'sy-heading']) {
      expect(css).toContain(`.${screen}`);
    }
  });
});
