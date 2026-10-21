// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { ThemeProvider } from '../../context/ThemeContext';
import { PublicSeoLanding } from '../../components/seo/PublicSeoLanding';
import { landingForView } from '../../data/seoLandingContent';

const ROOT = path.resolve(__dirname, '../../..');

function walkSrc(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '__tests__') out.push(...walkSrc(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) {
      out.push(full);
    }
  }
  return out;
}

const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const;

const THEMES = ['dark', 'light'] as const;

describe('Phase 2 — responsive viewports, fluid type scale & table scroll guards', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('has zero arbitrary sub-12px font-size classes (text-[8px..11px]) remaining in src components', () => {
    const offenders: string[] = [];
    for (const file of walkSrc(path.join(ROOT, 'src'))) {
      const src = fs.readFileSync(file, 'utf8');
      const hit = src.match(/\btext-\[(?:8|9|10|11)px\]/);
      if (hit) offenders.push(`${path.relative(ROOT, file)}: ${hit[0]}`);
    }
    expect(offenders).toEqual([]);
  });

  it('wraps every <table> in src/ inside an overflow-x-auto container or pairs a desktop table-fixed with mobile cards', () => {
    const unwrapped: string[] = [];
    for (const file of walkSrc(path.join(ROOT, 'src'))) {
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        // Comments talk ABOUT `<table>` in prose ("…and a `<table>` of the same
        // numbers underneath…"), which is not markup and cannot overflow.
        const trimmed = line.trim();
        if (trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*')) return;
        if (line.includes('<table')) {
          const contextWindow = lines.slice(Math.max(0, idx - 6), idx + 1).join('\n');
          // Three scroll primitives count: the app's `overflow-x-auto`, the
          // campus console's `.table-scroll` (overflow:auto + sticky head) and
          // Bootstrap's `.table-responsive`.
          const hasScrollWrapper =
            contextWindow.includes('overflow-x-auto') ||
            contextWindow.includes('table-scroll') ||
            contextWindow.includes('table-responsive');
          const hasStackedCardSwap = contextWindow.includes('xl:block') && line.includes('table-fixed');
          if (!hasScrollWrapper && !hasStackedCardSwap) {
            unwrapped.push(`${path.relative(ROOT, file)}:${idx + 1}`);
          }
        }
      });
    }
    expect(unwrapped).toEqual([]);
  });

  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      it(`renders PublicSeoLanding at ${vp.width}x${vp.height} (${theme}) with scrollWidth <= innerWidth`, () => {
        Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: vp.width });
        Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: vp.height });
        localStorage.setItem('sc_theme_v2', theme);

        const { container } = render(
          <ThemeProvider>
            <PublicSeoLanding content={landingForView('pyq')} />
          </ThemeProvider>
        );

        expect(document.documentElement.classList.contains(theme)).toBe(true);
        expect(container.firstElementChild?.className).toContain('min-h-dvh');
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
      });
    }
  }
});
