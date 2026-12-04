/**
 * @vitest-environment jsdom
 *
 * The design preview is a .tsx page, not a component the app imports, so
 * nothing else would catch it failing to compile, mount, or read the palette.
 * That matters: a blank preview page reads as "the mobile theme is broken".
 */
import React from 'react';
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';

import RoleMobilePreview from '../../../design/role-mobile-preview';

describe('role mobile design preview', () => {
  it('chaar roles ke phone mockups render karta hai (blank page nahi)', () => {
    const { container } = render(<RoleMobilePreview />);
    const text = container.textContent || '';
    for (const heading of ['Student', 'Parent', 'Teacher', 'Institution']) {
      expect(text, heading).toContain(heading);
    }
    // Each phone is a figure with its own caption; four roles → four phones.
    expect(container.querySelectorAll('figure').length).toBe(4);
    // The palette swatches use the real published colours (dark mode default).
    expect(text.toLowerCase()).toContain('#62cfff'); // student brand
    expect(text.toLowerCase()).toContain('#f4c576'); // parent brand
    expect(text.toLowerCase()).toContain('#83c9a2'); // teacher brand
    expect(text.toLowerCase()).toContain('#6fc9c3'); // institution brand
  });

  it('preview page ka HTML entry usi component ko mount karta hai', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const html = fs.readFileSync('design/role-mobile-preview.html', 'utf8');
    expect(html).toContain('/design/role-mobile-preview.tsx');
    expect(html).toContain('id="role-mobile-preview-root"');
  });
});
