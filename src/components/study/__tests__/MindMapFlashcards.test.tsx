/** @vitest-environment jsdom */
import React from 'react';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { isViewAllowedForRole } from '../../../lib/viewRoute';
import { MindMapFlashcards } from '../MindMapFlashcards';

afterEach(() => { cleanup(); });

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
    Object.defineProperty(frame, 'contentWindow', { value: { openLibrary }, configurable: true });
    fireEvent.load(frame);
    expect(openLibrary).toHaveBeenCalledTimes(1);
  });

  it('ships the design byte-for-byte as provided', () => {
    const bytes = readFileSync(resolve(process.cwd(), 'public/jee-mindmaps.html'));
    const hash = createHash('sha256').update(bytes).digest('hex');
    // SHA-256 of the user-supplied single-file design. If the file changes,
    // this pin must be updated deliberately — the tab promises the exact
    // document, not a re-implementation of it.
    expect(hash).toBe('b3a878a1b2bb20def7c0ae08633beaa589f8efdee7b8d4e2dda75821a851333f');
    expect(bytes.toString('utf8')).toContain('Class XI & XII JEE Master Mind Maps');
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
