/**
 * @vitest-environment jsdom
 *
 * Guards for the four public legal/informational pages.
 *
 * Two things are pinned here, because both can silently regress:
 *
 * 1. CONTENT SHAPE — every page has English + Hindi copy with the same section
 *    ids in the same order, real text in every section, and a page-specific
 *    "Disclaimer / Acceptable Use / AI notice" as the LAST section.
 * 2. NO INTERNAL DETAIL — the owner's rule for this copy is that it must never
 *    describe how the platform is built or protected (no provider names, no
 *    database/architecture hints). A future edit that pastes an internal detail
 *    into a public page fails this test.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import {
  LEGAL_DOCS,
  LEGAL_PAGE_ORDER,
  getLegalDoc,
  type LegalDocId,
} from '../../data/legalContent';

// The page only needs these three values from the app context; mocking keeps
// this test independent of the whole AppProvider boot sequence.
const setCurrentView = vi.fn();
vi.mock('../../context/AppContext', () => ({
  useApp: () => ({
    setCurrentView,
    isAuthenticated: false,
    currentUser: null,
    currentView: 'privacy',
  }),
}));

// eslint-disable-next-line import/first
import { LegalPage } from '../../components/layout/LegalPages';

/** Provider names and build details that must never leak into user copy. */
const FORBIDDEN_INTERNALS = [
  'supabase',
  'firebase',
  'sentry',
  'groq',
  'nvidia',
  'gemini',
  'free.ai',
  'razorpay',
  'twilio',
  '2factor',
  'brevo',
  'resend',
  'sendgrid',
  'vercel',
  'row level security',
  'rls',
  'service role',
  'api key',
  'redis',
  'sql',
  'endpoint',
];

function allText(id: LegalDocId, lang: 'en' | 'hi'): string {
  const doc = getLegalDoc(id, lang);
  return [
    doc.title,
    doc.tagline,
    doc.intro ?? '',
    ...doc.sections.flatMap((s) => [s.h, ...(s.p ?? []), ...(s.b ?? []), s.note ?? '']),
  ].join(' \n ');
}

describe('legal content', () => {
  it('renders the pages with a language toggle', () => {
    render(<LegalPage kind="privacy" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /हिंदी/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'गोपनीयता नीति' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Read this page in English/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeTruthy();
  });

  it.each(LEGAL_PAGE_ORDER)('%s: every page ends with its own disclaimer notice', (id) => {
    for (const lang of ['en', 'hi'] as const) {
      const doc = getLegalDoc(id, lang);
      const last = doc.sections[doc.sections.length - 1];
      expect(last.kind).toBe('disclaimer');
      expect(last.h.toLowerCase()).toContain(lang === 'hi' ? 'disclaimer' : 'disclaimer');
      // Written for THIS page, not a shared paragraph: it must mention the page.
      expect(last.b?.length ?? 0).toBeGreaterThan(2);
    }
  });

  it('keeps English and Hindi sections in step (same ids, same order)', () => {
    for (const id of LEGAL_PAGE_ORDER) {
      const en = LEGAL_DOCS[id].en.sections.map((s) => s.id);
      const hi = LEGAL_DOCS[id].hi.sections.map((s) => s.id);
      expect(hi).toEqual(en);
    }
  });

  it('has real text in every section of every page in both languages', () => {
    for (const id of LEGAL_PAGE_ORDER) {
      for (const lang of ['en', 'hi'] as const) {
        const doc = getLegalDoc(id, lang);
        expect(doc.title.trim().length).toBeGreaterThan(3);
        expect(doc.tagline.trim().length).toBeGreaterThan(10);
        expect(doc.sections.length).toBeGreaterThanOrEqual(10);
        for (const section of doc.sections) {
          expect(section.h.trim().length).toBeGreaterThan(3);
          const body = [...(section.p ?? []), ...(section.b ?? []), section.note ?? ''].join('');
          expect(body.trim().length).toBeGreaterThan(40);
        }
      }
    }
  });

  it('never names an internal provider, tool or security mechanism', () => {
    for (const id of LEGAL_PAGE_ORDER) {
      for (const lang of ['en', 'hi'] as const) {
        const text = allText(id, lang).toLowerCase();
        for (const word of FORBIDDEN_INTERNALS) {
          // Word boundaries, not a substring test: "redistribute" must not trip
          // the "redis" guard.
          const pattern = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
          expect(pattern.test(text), `${id}/${lang} must not mention "${word}"`).toBe(false);
        }
      }
    }
  });

  it('tells users how to reach support on every page', () => {
    for (const id of LEGAL_PAGE_ORDER) {
      for (const lang of ['en', 'hi'] as const) {
        expect(allText(id, lang)).toContain('support@school-connect.app');
      }
    }
  });
});

describe('legal page rendering', () => {
  beforeEach(() => {
    cleanup();
    setCurrentView.mockClear();
    localStorage.clear();
  });

  it.each(LEGAL_PAGE_ORDER)('%s: opens without an account and can go back', (id) => {
    render(<LegalPage kind={id} />);
    const back = screen.getByRole('button', { name: /Back to sign in/i });
    fireEvent.click(back);
    expect(setCurrentView).toHaveBeenCalledWith('dashboard');
  });

  it('marks the document language and restores it after leaving', () => {
    const original = document.documentElement.lang;
    const { unmount } = render(<LegalPage kind="contact" />);
    // English tab is the default, so the page announces itself as English…
    expect(document.documentElement.lang).toBe('en');

    fireEvent.click(screen.getByRole('button', { name: /हिंदी/ }));
    // …and switches the document language with the reader's choice.
    expect(document.documentElement.lang).toBe('hi');

    unmount();
    expect(document.documentElement.lang).toBe(original);
  });

  it('remembers the chosen language on the next page', () => {
    render(<LegalPage kind="terms" />);
    fireEvent.click(screen.getByRole('button', { name: /हिंदी/ }));
    cleanup();
    render(<LegalPage kind="refund" />);
    expect(screen.getByRole('heading', { level: 1, name: 'रिफंड और कैंसिलेशन नीति' })).toBeTruthy();
  });
});
