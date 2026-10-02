/**
 * @vitest-environment jsdom
 * PROBE 3 — identify the exact component behind the forum number input, and
 * check what the teacher sees on doubt-chat / ai-tools with no data.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import { writeFileSync } from 'node:fs';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { ThemeProvider } from '../../context/ThemeContext';
import { PASSWORD } from './sweepUtils';
import { ownerChain, reactProps } from './auditInventory';

const EMAIL = 'probe5.teacher@example.com';
const out: any = {};

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.history.replaceState({}, '', '/'); });

async function goTo(view: string) {
  await act(async () => {
    window.history.pushState({}, '', `/?view=${view}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await new Promise((r) => setTimeout(r, 300));
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
}

function dumpNumbers(tag: string) {
  out[tag] = Array.from(document.querySelectorAll('input[type=number]')).map((el) => {
    const p = reactProps(el) || {};
    return {
      value: (el as HTMLInputElement).value,
      cls: el.className.slice(0, 90),
      outer: el.outerHTML.slice(0, 220),
      owner: ownerChain(el, 5),
      hasOnChange: typeof p.onChange === 'function',
      hasValueProp: p.value !== undefined,
      parentText: (el.closest('div')?.textContent || '').slice(0, 90),
    };
  });
}

describe('probe3', () => {
  it('forum + chat + ai-tools as a teacher', async () => {
    const auth = await import('../../services/authService');
    const r = await auth.signup({ email: EMAIL, password: PASSWORD, name: 'Probe Five', role: 'teacher', accountType: 'independent' });
    if (r.needsConfirmation && r.devOtp) await auth.verifyEmailOtp(EMAIL, r.devOtp);
    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: 'Probe Five' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '5 yrs' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview/i), { timeout: 40000 });
    await act(async () => { await new Promise((r2) => setTimeout(r2, 800)); });

    // FORUM
    await goTo('forum');
    out.forumButtons = Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 40);
    dumpNumbers('forumNumbers');
    const create = Array.from(document.querySelectorAll('button')).find((b) => /Create|New |\+ /i.test((b.textContent || '').trim()));
    out.forumCreateLabel = create ? (create.textContent || '').trim() : null;
    if (create) {
      fireEvent.click(create);
      await act(async () => { await new Promise((r2) => setTimeout(r2, 600)); });
      out.forumDialogOpen = !!document.querySelector('[role="dialog"]');
      out.forumFormFields = Array.from(document.querySelectorAll('input,textarea,select')).map((el) => ({
        tag: el.tagName, type: el.getAttribute('type'), ph: el.getAttribute('placeholder'), value: (el as HTMLInputElement).value,
        hasOnChange: typeof (reactProps(el) || {}).onChange === 'function', owner: ownerChain(el, 4), outer: el.outerHTML.slice(0, 180),
      }));
      dumpNumbers('forumAfterCreateNumbers');
      out.forumAfterCreateText = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 1200);
      fireEvent.keyDown(window, { key: 'Escape' });
      await act(async () => { await new Promise((r2) => setTimeout(r2, 400)); });
    }

    // STUDY GROUPS
    await goTo('study-groups');
    out.sgButtons = Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 40);
    const sgCreate = Array.from(document.querySelectorAll('button')).find((b) => /Create|New |\+ /i.test((b.textContent || '').trim()));
    if (sgCreate) {
      fireEvent.click(sgCreate);
      await act(async () => { await new Promise((r2) => setTimeout(r2, 600)); });
      out.sgFormFields = Array.from(document.querySelectorAll('input,textarea,select')).map((el) => ({
        tag: el.tagName, type: el.getAttribute('type'), ph: el.getAttribute('placeholder'), value: (el as HTMLInputElement).value,
        hasOnChange: typeof (reactProps(el) || {}).onChange === 'function', owner: ownerChain(el, 4),
      }));
      out.sgText = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 1000);
      fireEvent.keyDown(window, { key: 'Escape' });
      await act(async () => { await new Promise((r2) => setTimeout(r2, 400)); });
    }

    // CHAT
    await goTo('doubt-chat');
    out.chatText = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 1600);
    out.chatFields = Array.from(document.querySelectorAll('input,textarea')).map((el) => ({ tag: el.tagName, type: el.getAttribute('type'), ph: el.getAttribute('placeholder'), aria: el.getAttribute('aria-label'), hasOnChange: typeof (reactProps(el) || {}).onChange === 'function', cls: el.className.slice(0, 60) }));
    out.chatButtons = Array.from(document.querySelectorAll('button')).map((b) => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 40);

    // AI TOOLS
    await goTo('ai-tools');
    out.aiText = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 2000);
    out.aiFields = Array.from(document.querySelectorAll('input,textarea,select')).map((el) => ({ tag: el.tagName, type: el.getAttribute('type'), ph: el.getAttribute('placeholder'), aria: el.getAttribute('aria-label'), opts: el.tagName === 'SELECT' ? Array.from(el.querySelectorAll('option')).map((o) => o.textContent?.trim()) : undefined, hasOnChange: typeof (reactProps(el) || {}).onChange === 'function' }));
    out.aiButtons = Array.from(document.querySelectorAll('button')).map((b) => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 50);

    // MARKETPLACE with the DEFAULT price "Free"
    await goTo('teacher-marketplace');
    const addBtn = Array.from(document.querySelectorAll('button')).find((b) => /\+ Add New Resource/i.test(b.textContent || ''));
    if (addBtn) {
      fireEvent.click(addBtn);
      await act(async () => { await new Promise((r2) => setTimeout(r2, 500)); });
      const fields = Array.from(document.querySelectorAll('input,select')).map((el) => ({ ph: el.getAttribute('placeholder'), value: (el as HTMLInputElement).value }));
      out.marketplaceDefaults = fields;
      const titleEl = Array.from(document.querySelectorAll('input')).find((i) => /Resource Title|Formula Sheet/i.test((i.placeholder || '') + (i.closest('div')?.textContent || '')));
      if (titleEl) fireEvent.change(titleEl, { target: { value: 'Free Price Probe' } });
      await act(async () => { await new Promise((r2) => setTimeout(r2, 200)); });
      const pub = Array.from(document.querySelectorAll('button')).find((b) => /Publish Resource/i.test(b.textContent || ''));
      if (pub) { fireEvent.click(pub); await act(async () => { await new Promise((r2) => setTimeout(r2, 1200)); }); }
      out.marketplaceAfterDefaultPublish = (document.body.textContent || '').replace(/\s+/g, ' ').slice(0, 900);
      const uid = JSON.parse(localStorage.getItem('sc_currentUser') || '{}').id;
      out.marketplaceItems = JSON.parse(localStorage.getItem(`sc_marketplaceItems_${uid}`) || localStorage.getItem('sc_marketplaceItems') || '[]');
    }

    writeFileSync('/tmp/probe3.json', JSON.stringify(out, null, 2));
    expect(true).toBe(true);
  }, 300000);
});
