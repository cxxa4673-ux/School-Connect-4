/**
 * @vitest-environment jsdom
 * PROBE 5 — WHY do doubt-chat / syllabus / study-groups / forum / ai-tools sit
 * on the Suspense spinner? Import each lazy module directly and time it, and
 * listen for unhandled rejections, so a real app bug can be told apart from a
 * test-environment artifact.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { writeFileSync } from 'node:fs';

vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { ThemeProvider } from '../../context/ThemeContext';
import { PASSWORD } from './sweepUtils';

const out: any = { directImports: {}, viewNav: {}, rejections: [] };
const EMAIL = 'probe7.teacher@example.com';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.history.replaceState({}, '', '/'); });

const MODULES: Record<string, () => Promise<any>> = {
  'chat/DoubtChatSystem': () => import('../../components/chat/DoubtChatSystem'),
  'syllabus/SyllabusTracker': () => import('../../components/syllabus/SyllabusTracker'),
  'social/StudyGroupsView': () => import('../../components/social/StudyGroupsView'),
  'forum/ForumView': () => import('../../components/forum/ForumView'),
  'ai/AITools': () => import('../../components/ai/AITools'),
  // controls that are known to work, for comparison
  'dashboard/TeacherDashboard': () => import('../../components/dashboard/TeacherDashboard'),
  'study/StudyHub': () => import('../../components/study/StudyHub'),
};

describe('probe5', () => {
  it('diagnoses the spinner views', async () => {
    process.on('unhandledRejection', (r) => out.rejections.push(String(r).slice(0, 400)));
    window.addEventListener('unhandledrejection', (e: any) => out.rejections.push('win:' + String(e?.reason).slice(0, 400)));

    // 1) does the module itself load?
    for (const [name, load] of Object.entries(MODULES)) {
      const t0 = Date.now();
      try {
        const m = await Promise.race([
          load(),
          new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT 8s')), 8000)),
        ]);
        out.directImports[name] = { ok: true, ms: Date.now() - t0, exports: Object.keys(m as object) };
      } catch (e: any) {
        out.directImports[name] = { ok: false, ms: Date.now() - t0, error: String(e?.message || e).slice(0, 400) };
      }
    }

    // 2) now the real app: navigate by URL and watch main for 8s
    const auth = await import('../../services/authService');
    const r = await auth.signup({ email: EMAIL, password: PASSWORD, name: 'Probe Seven', role: 'teacher', accountType: 'independent' });
    if (r.needsConfirmation && r.devOtp) await auth.verifyEmailOtp(EMAIL, r.devOtp);
    const App = (await import('../../App')).default;
    await act(async () => { render(<ThemeProvider><App /></ThemeProvider>); });
    await waitFor(() => expect(screen.getByLabelText('Your Name')).toBeTruthy(), { timeout: 30000 });
    fireEvent.click(screen.getByRole('button', { name: /^Teacher/ }));
    fireEvent.change(screen.getByLabelText('Your Name'), { target: { value: 'Probe Seven' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(screen.getByLabelText('Qualifications')).toBeTruthy(), { timeout: 20000 });
    fireEvent.change(screen.getByLabelText('Qualifications'), { target: { value: 'M.Sc Physics' } });
    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '5 yrs' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Continue to/i }, { timeout: 20000 }));
    await waitFor(() => expect(document.body.textContent).toMatch(/Faculty Dashboard|Faculty Overview/i), { timeout: 40000 });
    await act(async () => { await new Promise((r2) => setTimeout(r2, 1000)); });

    for (const v of ['ai-tools', 'forum', 'doubt-chat', 'syllabus', 'study-groups', 'teacher-portal']) {
      await act(async () => {
        window.history.pushState({}, '', `/?view=${v}`);
        window.dispatchEvent(new PopStateEvent('popstate'));
        await new Promise((r2) => setTimeout(r2, 400));
      });
      const samples: any[] = [];
      for (const wait of [500, 1500, 4000, 8000]) {
        await act(async () => { await new Promise((r2) => setTimeout(r2, wait === 500 ? 100 : wait - (samples.length ? [500, 1500, 4000][samples.length - 1] : 0))); });
        const main = document.querySelector('main');
        samples.push({
          afterMs: wait,
          len: (main?.textContent || '').replace(/\s+/g, ' ').trim().length,
          spinner: !!main?.querySelector('.animate-spin'),
          head: (main?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120),
        });
      }
      out.viewNav[v] = samples;
    }
    writeFileSync('/tmp/probe5.json', JSON.stringify(out, null, 2));
    expect(true).toBe(true);
  }, 400000);
});
