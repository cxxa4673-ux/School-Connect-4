/**
 * "Copy" must either copy or say so.
 *
 * Three copy paths reported success they could not know about:
 *   · chat "Copy text" only ran `if (navigator.clipboard?.writeText)` — in an
 *     insecure context (plain http, some WebViews) there is no such API, so the
 *     menu item did nothing at all, and a rejection was swallowed;
 *   · the OAuth redirect-URI copy in `AuthCard` ended in `catch {}`, so the
 *     developer pasted nothing into Google Cloud while the icon flipped;
 *   · the student dashboard's ID copy used the raw API with no fallback.
 * All three now go through `copyText()`, which has a legacy fallback and returns
 * the truth, and each failure is stated on screen.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (rel: string) => readFileSync(path.resolve(__dirname, rel), 'utf8');

const FILES = [
  '../../components/chat/DoubtChatSystem.tsx',
  '../../components/chat/DoubtChatSystemDesk.tsx',
  '../../components/auth/AuthCard.tsx',
  '../../components/auth/LoginPage.tsx',
];

describe('copy buttons tell the truth', () => {
  for (const file of FILES) {
    it(`${path.basename(file)} uses the shared clipboard helper`, () => {
      const source = read(file);
      expect(source).toContain("import { copyText } from '../../lib/clipboard';");
      expect(source).toMatch(/await copyText\(|copyText\(text\)\.then/);
      // No bare fire-and-forget write left behind.
      expect(source).not.toMatch(/navigator\.clipboard\.writeText\([^)]*\)\.then\([^)]*\)\.catch\(\(\) => \{/);
    });
  }

  it('the chat menus report a blocked clipboard instead of staying silent', () => {
    for (const file of ['../../components/chat/DoubtChatSystem.tsx', '../../components/chat/DoubtChatSystemDesk.tsx']) {
      const source = read(file);
      expect(source).toContain('Clipboard blocked — select the message text and copy it by hand.');
      expect(source).toMatch(/\{copyNotice && \(/);
    }
  });

  it('the login page checklist marks the refused URI', () => {
    const source = read('../../components/auth/LoginPage.tsx');
    expect(source).toContain('setCopyFailed(key)');
    expect(source).toMatch(/Browser ne clipboard block kiya/);
    expect(source).not.toMatch(/navigator\.clipboard\.writeText/);
  });

  it('the redirect-URI list shows a copy failure', () => {
    const source = read('../../components/auth/AuthCard.tsx');
    expect(source).toContain('setCopyFailed(true)');
    expect(source).toMatch(/The browser blocked the clipboard/);
  });
});
