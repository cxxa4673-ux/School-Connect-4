/**
 * @vitest-environment jsdom
 *
 * Round 2 of the "exam change par content nahi badalta" report (2026-10-11).
 *
 * Round 1 fixed the Revision Studio. The same class of bug lived in the
 * LIBRARY surfaces, which no revision screen touches:
 *
 *   • `StudyHub` — every bundled chapter guide / notes / formula sheet / concept
 *     map was listed for every exam (all 39 chapters, JEE + NEET + Boards
 *     mixed), and its subject chips offered Biology to a JEE student.
 *   • `Library` (School Library) — the same bundled rows, same subject chips
 *     (the chips ignored the exam completely).
 *   • `MapsWithCards` — the "chapter deck add karo" picker offered every
 *     chapter of every exam.
 *   • `MindMapView` — subject chips came from the class only.
 *
 * These tests pin the rule: bundled editorial material follows the exam; a
 * teacher's own upload never disappears.
 */
import { PreparationProvider } from '../../context/PreparationContext';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import type { ExamType, UserProfile } from '../../types';

const study = vi.hoisted(() => ({
  cardsHydrated: true,
  flashcards: [] as any[],
  decks: [] as any[],
  dueCount: 0,
  allSessions: [] as any[],
  importLibraryCards: vi.fn(() => ({ added: 0, existing: 0, skipped: 0 })),
  importQuestionAsCard: vi.fn(() => true),
  updateFlashcard: vi.fn(),
  deleteFlashcard: vi.fn(),
  reviewFlashcard: vi.fn(),
  toggleMastered: vi.fn(),
  addFlashcard: vi.fn(),
  generateCardsWithAI: vi.fn(async () => ({ ok: false, message: 'no provider' })),
  mindMaps: [] as any[],
  createMindMap: vi.fn(),
  deleteMindMap: vi.fn(),
  renameMindMap: vi.fn(),
  addMindMapNode: vi.fn(),
  updateMindMapNode: vi.fn(),
  deleteMindMapNode: vi.fn(),
  generateMindMapWithAI: vi.fn(async () => ({ ok: false, message: 'no provider' })),
  refetchMindMaps: vi.fn(async () => {}),
  invalidateMindMapCache: vi.fn(),
}));

const upload: Record<string, unknown> = {
  id: 'upload_maths_dps',
  title: 'DPS Maths Worksheet (teacher upload)',
  description: 'School ka apna worksheet',
  contentType: 'Notes',
  subject: 'Mathematics',
  classLevel: 'Class 12',
  chapter: 'Integrals',
  authorName: 'Ms. Rao',
  price: 'Free',
  audience: 'global',
  isBundled: false,
  topics: ['integrals'],
};

const app = vi.hoisted(() => ({
  currentUser: null as unknown as UserProfile,
  currentExam: 'JEE Main',
  institution: null as any,
  syllabus: [] as any[],
  marketplaceItems: [] as any[],
  platformAdmin: false,
  setCurrentView: vi.fn(),
  triggerAIQuickPrompt: vi.fn(),
  launchAIFormulaSheet: vi.fn(),
  takeLibraryFocus: vi.fn(() => null),
}));

vi.mock('../../context/StudyContext', () => ({ useStudy: () => study }));
vi.mock('../../context/AppContext', () => ({
  useApp: () => ({ ...app }),
  useOptionalApp: () => ({ ...app }),
}));
vi.mock('../../lib/libraryFocus', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/libraryFocus')>()),
  takeLibraryFocus: () => null,
  takeLibraryManageIntent: () => null,
}));

import { StudyHub } from '../../components/study/StudyHub';
import { Library } from '../../components/study/Library';
import { MapsWithCards } from '../../components/study/MapsWithCards';
import { ncertSubjectsForClass } from '../../lib/ncertScope';

const student = (exam: string): UserProfile =>
  ({
    id: 'u_exam_surfaces',
    name: 'Riya Verma',
    role: 'student',
    email: 'riya@example.com',
    avatar: 'https://example.com/a.png',
    targetExam: exam,
    standardClass: 'Class 12',
    accountType: 'independent',
  }) as unknown as UserProfile;

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  app.currentExam = 'JEE Main';
  app.currentUser = student('JEE Main');
  app.marketplaceItems = [];
});

/** Wait until the lazily-loaded chapter JSON has produced library rows. */
const waitForLibrary = async (marker: RegExp) => {
  await waitFor(() => expect(document.body.textContent || '').toMatch(marker), { timeout: 15000 });
};

describe('StudyHub follows the exam', () => {
  it('JEE Main sees JEE chapters; an admin-added exam stops re-serving them', async () => {
    render(<PreparationProvider><StudyHub /></PreparationProvider>);
    // The bundled JEE Main chapter library is listed…
    await waitForLibrary(/Units and Measurements/i);
    expect(document.body.textContent).toMatch(/Units and Measurements/);
    expect(screen.queryByTestId('exam-scope-notice')).toBeNull();

    cleanup();
    app.currentExam = 'IIT JAM';
    app.currentUser = student('IIT JAM');
    render(<PreparationProvider><StudyHub /></PreparationProvider>);
    const notice = await screen.findByTestId('exam-scope-notice', undefined, { timeout: 15000 });
    expect(notice.getAttribute('data-exam-source')).toBe('none');
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Units and Measurements/), { timeout: 8000 });
  }, 40000);

  it('NEET UG sees no Mathematics guides (exam subject set), JEE sees them', async () => {
    app.currentExam = 'JEE Main';
    render(<PreparationProvider><StudyHub /></PreparationProvider>);
    await waitForLibrary(/Integrals/);
    expect(document.body.textContent).toMatch(/Integrals/);

    cleanup();
    app.currentExam = 'NEET UG';
    app.currentUser = student('NEET UG');
    render(<PreparationProvider><StudyHub /></PreparationProvider>);
    await waitForLibrary(/Molecular Basis of Inheritance/);
    expect(document.body.textContent).not.toMatch(/Integrals/);
    expect(document.body.textContent).toMatch(/Molecular Basis of Inheritance/);
  }, 40000);

  it('kharida hua material exam switch ke baad bhi "Meri Study" me rehta hai', async () => {
    app.currentExam = 'IIT JAM';
    app.currentUser = { ...student('IIT JAM'), purchasedItems: ['repo_guide_ray_optics'] } as UserProfile;
    render(<PreparationProvider><StudyHub /></PreparationProvider>);
    // Explore me JEE guide nahi (exam scope)…
    const notice = await screen.findByTestId('exam-scope-notice', undefined, { timeout: 15000 });
    expect(notice).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Ray Optics: NCERT-to-JEE Study Guide/);
    // …par kharida hua material Meri Study me always milta hai.
    fireEvent.click(screen.getByRole('button', { name: /Meri Study/ }));
    await waitFor(
      () => expect(document.body.textContent).toMatch(/Ray Optics: NCERT-to-JEE Study Guide/),
      { timeout: 8000 },
    );
  }, 40000);

  it('a teacher upload is never hidden by the exam scope', async () => {
    app.currentExam = 'IIT JAM';
    app.currentUser = student('IIT JAM');
    app.marketplaceItems = [upload] as never[];
    render(<PreparationProvider><StudyHub /></PreparationProvider>);
    await waitForLibrary(/DPS Maths Worksheet/);
    expect(document.body.textContent).toMatch(/DPS Maths Worksheet/);
  }, 40000);
});

describe('Library subject chips follow the exam', () => {
  const chipLabels = () =>
    Array.from(document.querySelectorAll('button'))
      .map((b) => (b.textContent || '').trim())
      .filter((t) => ['Physics', 'Chemistry', 'Mathematics', 'Biology'].includes(t));

  it('JEE Main offers PCM, NEET UG offers PCB', async () => {
    render(<PreparationProvider><Library /></PreparationProvider>);
    fireEvent.click(await screen.findByText('School Library', undefined, { timeout: 15000 }));
    await waitFor(() => expect(chipLabels().length).toBeGreaterThan(0), { timeout: 15000 });
    expect(chipLabels()).toEqual(['Physics', 'Chemistry', 'Mathematics']);

    cleanup();
    app.currentExam = 'NEET UG';
    app.currentUser = student('NEET UG');
    render(<PreparationProvider><Library /></PreparationProvider>);
    fireEvent.click(await screen.findByText('School Library', undefined, { timeout: 15000 }));
    await waitFor(() => expect(chipLabels()).toContain('Biology'), { timeout: 15000 });
    expect(chipLabels()).toEqual(['Physics', 'Chemistry', 'Biology']);
  }, 60000);
});

describe('Mind Map & Flashcards deck picker has no bundled chapter decks', () => {
  it('lists only the student\u2019s own decks, whatever the exam', async () => {
    render(<PreparationProvider><MapsWithCards /></PreparationProvider>);
    fireEvent.click(await screen.findByTestId('cards-tab', undefined, { timeout: 15000 }));
    const picker = await screen.findByTestId('deck-picker', undefined, { timeout: 15000 });
    await new Promise((r) => setTimeout(r, 500));
    expect(picker.textContent || '').not.toMatch(/Units and Measurements/);
    expect(picker.textContent || '').toMatch(/Sab decks/);

    cleanup();
    app.currentExam = 'IIT JAM';
    app.currentUser = student('IIT JAM');
    render(<PreparationProvider><MapsWithCards /></PreparationProvider>);
    fireEvent.click(await screen.findByTestId('cards-tab', undefined, { timeout: 15000 }));
    const picker2 = await screen.findByTestId('deck-picker', undefined, { timeout: 15000 });
    await new Promise((r) => setTimeout(r, 500));
    expect(picker2.textContent || '').not.toMatch(/Units and Measurements/);
  }, 60000);
});

describe('ncertSubjectsForClass reads the exam, not just the class', () => {
  it('curated exams keep their subject set', () => {
    expect(ncertSubjectsForClass(12, { targetExam: 'JEE Main' })).toEqual(['Physics', 'Chemistry', 'Mathematics']);
    expect(ncertSubjectsForClass(12, { targetExam: 'NEET UG' })).toEqual(['Physics', 'Chemistry', 'Biology']);
    expect(ncertSubjectsForClass(12, { targetExam: 'NDA / CDS' })).toEqual(['Physics', 'Chemistry', 'Mathematics']);
  });
  it('an exam added by the admin goes through the same stream rules', () => {
    expect(ncertSubjectsForClass(12, { targetExam: 'WBJEE' })).toEqual(['Physics', 'Chemistry', 'Mathematics']);
    // Admin-added exams are plain strings in `sc_exams`, not the curated union.
    const custom = (exam: string) => ({ targetExam: exam } as unknown as { targetExam: ExamType });
    expect(ncertSubjectsForClass(12, custom('BITSAT'))).toEqual(['Physics', 'Chemistry', 'Mathematics']);
    expect(ncertSubjectsForClass(12, custom('AIIMS'))).toEqual(['Physics', 'Chemistry', 'Biology']);
    // A board exam keeps all four (it is nobody's stream).
    expect(ncertSubjectsForClass(12, { targetExam: 'Boards' })).toHaveLength(4);
  });
  it('junior classes and no-exam profiles are unchanged', () => {
    expect(ncertSubjectsForClass(8, { targetExam: 'JEE Main' })).toEqual(['Science', 'Mathematics']);
    expect(ncertSubjectsForClass(12, {})).toHaveLength(4);
  });
});
