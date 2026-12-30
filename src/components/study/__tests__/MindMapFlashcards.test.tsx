/** @vitest-environment jsdom */
import React from 'react';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { isViewAllowedForRole } from '../../../lib/viewRoute';

const mocks = vi.hoisted(() => ({ toggleSidebar: vi.fn(), setTheme: vi.fn(), toggleTheme: vi.fn() }));
vi.mock('../../../context/AppContext', () => ({
  useOptionalApp: () => ({ toggleSidebar: mocks.toggleSidebar }),
}));
vi.mock('../../../context/ThemeContext', () => ({
  useOptionalTheme: () => ({ theme: 'dark', setTheme: mocks.setTheme, toggleTheme: mocks.toggleTheme }),
}));
import { MindMapFlashcards } from '../MindMapFlashcards';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('Mind Map & Flashcards — JEE Master Mind Maps (exact standalone design)', () => {
  it('frames the supplied standalone document full-size', () => {
    render(<MindMapFlashcards />);
    const frame = screen.getByTitle(/JEE Master Mind Maps/i);
    expect(frame.tagName).toBe('IFRAME');
    expect(frame.getAttribute('src')).toBe('/jee-mindmaps.html');
  });

  it('ignores the workspace prop: both mind-map routes show the same document', () => {
    render(<MindMapFlashcards startInWorkspace />);
    expect(screen.getByTitle(/JEE Master Mind Maps/i).getAttribute('src')).toBe('/jee-mindmaps.html');
  });

  it('opens the design library as soon as the framed document loads (library-first landing)', () => {
    render(<MindMapFlashcards />);
    const frame = screen.getByTitle(/JEE Master Mind Maps/i) as HTMLIFrameElement;
    const openLibrary = vi.fn();
    const setTheme = vi.fn();
    Object.defineProperty(frame, 'contentWindow', { value: { openLibrary, __mmSetTheme: setTheme }, configurable: true });
    fireEvent.load(frame);
    expect(openLibrary).toHaveBeenCalledTimes(1);
    // App theme (mocked dark) is pushed into the design on load.
    expect(setTheme).toHaveBeenCalledWith('dark');
  });

  it('shows the Open navigation button and toggles the app sidebar', () => {
    render(<MindMapFlashcards />);
    const button = screen.getByRole('button', { name: 'Open navigation' });
    expect(button).toBeTruthy();
    fireEvent.click(button);
    expect(mocks.toggleSidebar).toHaveBeenCalledTimes(1);
  });

  it('ships the design with only the deliberate in-file fixes (library-first, theme)', () => {
    const bytes = readFileSync(resolve(process.cwd(), 'public/jee-mindmaps.html'));
    const hash = createHash('sha256').update(bytes).digest('hex');
    // SHA-256 of the supplied design plus its deliberate fixes: library
    // visible on first paint + isolated init steps, Tailwind class-based
    // dark mode, sc_theme_v2 restore and the __mmSetTheme host hook.
    // Any further change to the document must update this pin deliberately.
    expect(hash).toBe('71d5cd917fa6d704f27fbd9649b197167d293f559246aaa0f26496e46aba60f4');
    const html = bytes.toString('utf8');
    expect(html).toContain('Class XI & XII JEE Master Mind Maps');
    expect(html).toContain("darkMode: 'class'");
    expect(html).toContain('window.__mmSetTheme');
    expect(html).not.toContain('id="library-modal" class="fixed inset-0 z-40 hidden');
  });

  it('has a production header exception so the app-wide framing/CSP baseline cannot block it', () => {
    const vercel = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8'));
    const rule = (vercel.headers ?? []).find((h: { source: string }) => h.source === '/jee-mindmaps.html');
    expect(rule, 'dedicated /jee-mindmaps.html header rule in vercel.json').toBeTruthy();
    const headers = Object.fromEntries((rule.headers ?? []).map(({ key, value }: { key: string; value: string }) => [key.toLowerCase(), value]));
    expect(headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(headers['content-security-policy']).toContain("'unsafe-inline'");
  });

  it('keeps the student route access rules', () => {
    expect(isViewAllowedForRole('mind-map-flashcards', 'student')).toBe(true);
    expect(isViewAllowedForRole('mind-maps', 'student')).toBe(true);
    expect(isViewAllowedForRole('mind-map-flashcards', 'teacher')).toBe(false);
  });
});
