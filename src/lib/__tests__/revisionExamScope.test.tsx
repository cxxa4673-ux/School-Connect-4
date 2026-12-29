/**
 * @vitest-environment jsdom
 *
 * The bug this file locks down (user report, 2026-10-11):
 *
 *   "When I change the exam, nothing in the Revision section changes — the other
 *    tabs don't change either."
 *
 * Root cause: the bundled editorial chapter set is authored for JEE Main and
 * NEET UG, so `knowledgeExamFilter` switched itself OFF for every other exam
 * ("an empty page helps nobody"). Moving to a WBJEE bank — or to an exam the
 * admin added, like IIT JAM — therefore re-rendered the exact same 29 chapter
 * decks, formula sheets, short notes and trap lists under a new heading.
 *
 * The rule now: a chapter belongs to an exam when the bundle tags it for that
 * exam, or when the exam's OWN question bank / published syllabus names it. When
 * neither does, the studio says so and stops pretending (with an explicit,
 * labelled opt-in for the general JEE/NEET material).
 */
import { PreparationProvider } from '../../context/PreparationContext';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import type { UserProfile } from '../../types';

const study = vi.hoisted(() => ({
  cardsHydrated: true,
  flashcards: [] as any[],
  decks: [] as any[],
  dueCount: 0,
  importLibraryCards: vi.fn(() => ({ added: 0, existing: 0, skipped: 0 })),
  importQuestionAsCard: vi.fn(() => true),
  reviewFlashcard: vi.fn(),
  toggleMastered: vi.fn(),
  deleteFlashcard: vi.fn(),
  generateCardsWithAI: vi.fn(async () => ({ ok: false, message: 'no provider' })),
}));

const app = vi.hoisted(() => ({
  currentUser: {
    id: 'u_exam_scope',
    name: 'Riya Verma',
    role: 'student',
    email: 'riya@example.com',
    avatar: 'https://example.com/a.png',
    targetExam: 'JEE Main',
    standardClass: 'Class 12',
    accountType: 'independent',
  } as unknown as UserProfile,
  currentExam: 'JEE Main',
  bookmarks: [] as any[],
  questions: [] as any[],
  syllabus: [] as any[],
  institution: null as any,
  triggerAIQuickPrompt: vi.fn(),
  setCurrentView: vi.fn(),
  testAttempts: [] as any[],
}));

vi.mock('../../context/StudyContext', () => ({ useStudy: () => study }));
vi.mock('../../context/AppContext', () => ({
  useApp: () => ({ ...app }),
  useOptionalApp: () => ({ ...app }),
}));

import { RevisionHub } from '../../components/study/RevisionHub';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  app.currentExam = 'JEE Main';
  app.questions = [];
  app.syllabus = [];
});

const renderHub = () => render(<PreparationProvider><RevisionHub /></PreparationProvider>);

const tabCount = (label: RegExp) => screen.getByText(label);

describe('Revision Studio follows the exam (not another exam chapter list)', () => {
  it('a bundle-covered exam renders its chapters with no exam notice', async () => {
    app.currentExam = 'JEE Main';
    renderHub();
    await waitFor(() => expect(tabCount(/Formula Sheets \(\d+\)/)).toBeTruthy(), { timeout: 15000 });
    expect(screen.queryByTestId('exam-scope-notice')).toBeNull();
    const hero = document.querySelector('p.text-xs.sm\\:text-sm')?.textContent || '';
    expect(hero).toMatch(/chapters and \d+ formulas/);
    expect(hero).toContain('JEE Main');
  }, 30000);

  it('an admin-added exam stops re-serving the JEE/NEET chapters and says so', async () => {
    app.currentExam = 'IIT JAM';
    app.currentUser = { ...app.currentUser, targetExam: 'IIT JAM' } as unknown as UserProfile;
    renderHub();
    const notice = await screen.findByTestId('exam-scope-notice', undefined, { timeout: 15000 });
    expect(notice.getAttribute('data-exam-source')).toBe('none');
    expect(screen.getByText(/No IIT JAM revision content yet/)).toBeTruthy();
    // No chapter of this exam exists → the studio shows zero, not JEE Main's 29.
    expect(screen.getByText(/Formula Sheets \(0\)/)).toBeTruthy();
    expect(screen.getByText(/Short Notes \(0\)/)).toBeTruthy();
    expect(document.querySelector('p.text-xs.sm\\:text-sm')?.textContent).toMatch(/Nothing bundled for IIT JAM/);
    fireEvent.click(screen.getByRole('button', { name: /Formula Sheets/ }));
    expect(await screen.findByTestId('formula-browser-empty')).toBeTruthy();
  }, 30000);

  it('the general (JEE/NEET) material is an explicit opt-in, clearly labelled', async () => {
    app.currentExam = 'IIT JAM';
    renderHub();
    fireEvent.click(await screen.findByTestId('exam-scope-general', undefined, { timeout: 15000 }));
    fireEvent.click(screen.getByRole('button', { name: /Formula Sheets/ }));
    await waitFor(() => expect(screen.queryByTestId('formula-browser-empty')).toBeNull(), { timeout: 8000 });
    expect(screen.getAllByText(/not IIT JAM-specific/).length).toBeGreaterThan(0);
    expect(document.querySelector('p.text-xs.sm\\:text-sm')?.textContent).toMatch(/general \(JEE Main \/ NEET UG syllabus\) material/);
  }, 30000);

  it('an exam with its own question bank shows only that bank chapter list', async () => {
    app.currentExam = 'WBJEE';
    app.currentUser = { ...app.currentUser, targetExam: 'WBJEE' } as unknown as UserProfile;
    app.questions = [
      { id: 'w1', examType: 'WBJEE', subject: 'Physics', chapter: 'Ray Optics' },
      { id: 'w2', examType: 'WBJEE', subject: 'Physics', chapter: 'Semiconductors' },
      { id: 'j1', examType: 'JEE Main', subject: 'Mathematics', chapter: 'Quadratic Equations' },
    ] as never[];
    renderHub();
    const notice = await screen.findByTestId('exam-scope-notice', undefined, { timeout: 15000 });
    expect(notice.getAttribute('data-exam-source')).toBe('bank');
    expect(notice.textContent).toContain('WBJEE question bank');
    fireEvent.click(screen.getByRole('button', { name: /Formula Sheets/ }));
    // The bundled record for Ray Optics is on screen…
    expect(await screen.findByText('Ray Optics and Optical Instruments')).toBeTruthy();
    // …and a JEE-only chapter is not (the whole point of the fix).
    expect(screen.queryByText('Quadratic Equations')).toBeNull();
    // The tab counts the relations it can open — far fewer than JEE Main's 254.
    const tab = screen.getByText(/Formula Sheets \((\d+)\)/);
    const relations = Number(String(tab.textContent).match(/\((\d+)\)/)![1]);
    expect(relations).toBeGreaterThan(0);
    expect(relations).toBeLessThan(254);
  }, 30000);

  it('the AI action asks for THIS exam, not the previous one', async () => {
    app.currentExam = 'IIT JAM';
    renderHub();
    fireEvent.click(await screen.findByTestId('exam-scope-ai', undefined, { timeout: 15000 }));
    expect(app.triggerAIQuickPrompt).toHaveBeenCalledTimes(1);
    const prompt = String(app.triggerAIQuickPrompt.mock.calls[0][0]);
    expect(prompt).toContain('IIT JAM');
    expect(prompt).not.toContain('JEE Main');
  }, 30000);
});
