/**
 * @vitest-environment jsdom
 *
 * PROBE 9 — Phase 5b reported "the Connect AI panel has no Send control at all"
 * for a teacher. Source review says the Send button exists but is icon-only with
 * `title="Send"` and NO aria-label/text, so a finder reading aria-label||textContent
 * cannot see it. This probe settles it: does a teacher actually get an answer?
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { writeFileSync } from 'node:fs';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { boot, signupConfirmed, cleanPdfArtifacts } from './sweepUtils';

const EMAIL = 'probe9.teacher@example.com';
const NAME = 'Probe Nine';
const out: Record<string, unknown> = {};

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.history.replaceState({}, '', '/'); cleanPdfArtifacts(); });
afterEach(() => { cleanup(); vi.clearAllMocks(); cleanPdfArtifacts(); });

describe('Probe 9 — teacher Connect AI composer', () => {
  it('opens the assistant, types, sends, and reports exactly what is reachable', async () => {
    await signupConfirmed('teacher', EMAIL, NAME);
    await boot();
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: NAME } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '5 yrs' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview|My Batches/i), { timeout: 60000 });
    await act(async () => { await new Promise((r) => setTimeout(r, 800)); });

    const aiBtn = Array.from(document.querySelectorAll('button')).find((b) => /^Connect AI$/.test((b.textContent || '').trim()));
    out.connectAiButtonFound = !!aiBtn;
    if (!aiBtn) { writeFileSync('/tmp/probe9.json', JSON.stringify(out, null, 2)); return; }
    fireEvent.click(aiBtn);
    await act(async () => { await new Promise((r) => setTimeout(r, 3000)); });

    const composer = Array.from(document.querySelectorAll('input[type=text],textarea'))
      .find((t) => /Ask for quiz generation|Ask anything|batch analytics/i.test((t as HTMLInputElement).placeholder || '')) as HTMLInputElement | undefined;
    out.composerFound = !!composer;
    out.composerPlaceholder = composer?.placeholder || null;

    // every button in the assistant, named by text OR aria-label OR title
    const name = (b: Element) => ((b.textContent || '').trim() || b.getAttribute('aria-label') || b.getAttribute('title') || '(unnamed)');
    out.assistantButtons = Array.from(document.querySelectorAll('button')).map((b) => ({
      label: name(b), disabled: (b as HTMLButtonElement).disabled, hasTitle: !!b.getAttribute('title'), hasAriaLabel: !!b.getAttribute('aria-label'),
    })).filter((b) => /send|↑|mic|voice|start|new chat|close/i.test(b.label));

    const sendBtn = Array.from(document.querySelectorAll('button')).find((b) => (b.getAttribute('title') || '') === 'Send');
    out.sendButtonFoundByTitle = !!sendBtn;
    out.sendButtonHasAccessibleName = sendBtn ? !!(sendBtn.getAttribute('aria-label') || (sendBtn.textContent || '').trim()) : null;
    out.sendDisabledBeforeTyping = sendBtn ? (sendBtn as HTMLButtonElement).disabled : null;

    if (composer && sendBtn) {
      fireEvent.change(composer, { target: { value: 'Make a 10-question DPP on Rotational Motion for JEE Main.' } });
      await act(async () => { await new Promise((r) => setTimeout(r, 400)); });
      out.sendDisabledAfterTyping = (sendBtn as HTMLButtonElement).disabled;
      fireEvent.click(sendBtn);
      await act(async () => { await new Promise((r) => setTimeout(r, 6000)); });
      const t = (document.body.textContent || '').replace(/\s+/g, ' ');
      out.messageAppearedInThread = /Rotational Motion/.test(t);
      out.assistantResponseSnippet = t.match(/(Generating|Thinking|error|failed|sorry|unavailable|AI|answer)[^.]{0,140}/i)?.[0] || t.slice(-260);
      out.inputClearedAfterSend = composer.value === '';
    }
    writeFileSync('/tmp/probe9.json', JSON.stringify(out, null, 2));
    expect(true).toBe(true);
  }, 400000);
});
