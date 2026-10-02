/**
 * @vitest-environment jsdom
 * PROBE 4 — dump the actual <main> content of every teacher view with generous
 * waits for lazy chunks, so "blank screen" findings can be confirmed.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { writeFileSync } from 'node:fs';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { ThemeProvider } from '../../context/ThemeContext';
import { PASSWORD } from './sweepUtils';

const EMAIL = 'probe6.teacher@example.com';
const out: any = {};

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.history.replaceState({}, '', '/'); });

const VIEWS = ['teacher-portal', 'doubt-chat', 'syllabus', 'teacher-batches', 'teacher-doubts',
  'teacher-create-question', 'teacher-create-test', 'teacher-marketplace', 'study-groups', 'forum', 'ai-tools'];

describe('probe4', () => {
  it('main-content dump per teacher view', async () => {
    const auth = await import('../../services/authService');
    const r = await auth.signup({ email: EMAIL, password: PASSWORD, name: 'Probe Six', role: 'teacher', accountType: 'independent' });
    if (r.needsConfirmation && r.devOtp) await auth.verifyEmailOtp(EMAIL, r.devOtp);
    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: 'Probe Six' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '5 yrs' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview/i), { timeout: 40000 });
    await act(async () => { await new Promise((r2) => setTimeout(r2, 1000)); });

    out.views = {};
    for (const v of VIEWS) {
      // navigate by clicking the SIDEBAR entry (the real user path), not by URL
      const link = Array.from(document.querySelectorAll('button,a')).find((b) => {
        const t = (b.textContent || '').replace(/\s+/g, ' ').trim();
        // 2026-10-02: the six same-page entries were consolidated into ONE
        // "Faculty & Content Creator Portal" rail item — teacher-batches and
        // friends are tabs of that page now, so they have NO sidebar link and
        // the probe falls back to the URL (the only remaining path).
        const map: Record<string, RegExp> = {
          'teacher-portal': /^Faculty & Content Creator Portal/, 'doubt-chat': /^Chat$/, 'syllabus': /^Student Syllabus Mastery Matrix/,
          'study-groups': /^Study Groups/, 'forum': /^Discussion Forum/, 'ai-tools': /^AI Tools/,
        };
        return map[v]?.test(t);
      });
      out.views[v] = { sidebarLinkFound: !!link };
      if (link) { fireEvent.click(link); }
      else {
        await act(async () => { window.history.pushState({}, '', `/?view=${v}`); window.dispatchEvent(new PopStateEvent('popstate')); await new Promise((r2) => setTimeout(r2, 300)); });
      }
      // generous wait for the lazy chunk + any data fetch
      await act(async () => { await new Promise((r2) => setTimeout(r2, 4000)); });
      const main = document.querySelector('main');
      const text = (main?.textContent || '').replace(/\s+/g, ' ').trim();
      out.views[v].mainTextLength = text.length;
      out.views[v].mainText = text.slice(0, 1200);
      out.views[v].mainButtons = Array.from(main?.querySelectorAll('button') || []).map((b) => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 40);
      out.views[v].mainFields = Array.from(main?.querySelectorAll('input,select,textarea') || []).map((el) => ({
        tag: el.tagName, type: el.getAttribute('type'), ph: el.getAttribute('placeholder'),
        label: (document.querySelector(`label[for="${el.id}"]`)?.textContent?.trim()) || el.closest('label')?.textContent?.trim()?.slice(0, 30) || null,
        value: (el as HTMLInputElement).value, opts: el.tagName === 'SELECT' ? el.querySelectorAll('option').length : undefined,
      }));
      out.views[v].hasSpinner = !!main?.querySelector('.animate-spin');
      out.views[v].urlView = new URLSearchParams(window.location.search).get('view');
    }
    writeFileSync('/tmp/probe4.json', JSON.stringify(out, null, 2));
    expect(true).toBe(true);
  }, 400000);
});
