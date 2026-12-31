/** @vitest-environment jsdom */
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { isViewAllowedForRole } from '../../../lib/viewRoute';

const mocks = vi.hoisted(() => ({
  toggleSidebar: vi.fn(),
  setTheme: vi.fn(),
  toggleTheme: vi.fn(),
  mobile: false,
}));

vi.mock('../../../context/AppContext', () => ({
  useOptionalApp: () => ({
    toggleSidebar: mocks.toggleSidebar,
    currentUser: { id: 'test-user-1', role: 'student' },
  }),
  useApp: () => ({
    currentUser: { id: 'test-user-1', role: 'student', name: 'Aarav Sharma', standardClass: 'Class 12' },
    currentExam: 'JEE Main',
    setIsProfileModalOpen: vi.fn(),
    setCurrentView: vi.fn(),
  }),
}));

vi.mock('../../mobile/useIsMobileViewport', () => ({
  useIsMobileViewport: () => mocks.mobile,
}));

vi.mock('../../../context/ThemeContext', () => ({
  useOptionalTheme: () => ({ theme: 'dark', setTheme: mocks.setTheme, toggleTheme: mocks.toggleTheme }),
}));

// Small fixture standing in for the paged dataset chunks (the real files
// are covered by the dataset-integrity test below). The component loads a
// lightweight index first, then full chapter chunks per page on demand.
const { FIXTURE_CHAPTERS, FIXTURE_INDEX } = vi.hoisted(() => ({
  FIXTURE_CHAPTERS: [
    {
      id: 'xi_chem_1',
      num: '1',
      part: 1,
      title: 'Some Basic Concepts of Chemistry',
      subtitle: 'Mole concept and stoichiometry',
      formula: 'n = m/M',
      overview: 'Physical quantities, mole concept, percentage composition.',
      ai: { hinglish: 'Concept samjho, formula rattna mat.', mnemonic: 'Mole = mass / molar mass', pyq: 'JEE 2023: mole fraction based PYQ.' },
      branches: [
        {
          id: 'b1',
          title: 'Mole Concept',
          side: 'left',
          color: '#0284c7',
          tag: 'Physical Quantities',
          formula: 'n = m/M',
          overview: 'One mole contains 6.022 x 10^23 particles.',
          detailedSections: [{ heading: 'Intro', body: 'Mole ek counting unit hai, jaise dozen.' }],
          children: [
            {
              id: 'b1c1',
              title: 'Number of Moles',
              formula: 'n = N/NA',
              overview: 'Particles ko Avogadro number se divide karo.',
              teacherNote: 'TN2',
              detailedSections: [{ heading: 'Formula', body: 'n = N / (6.022 x 10^23).' }],
              children: [
                { id: 'b1c1g1', title: 'Avogadro Number', formula: 'NA = 6.022 x 10^23', overview: 'Ek mole ke particles ki ginti.' },
              ],
            },
          ],
        },
        {
          id: 'b2',
          title: 'Stoichiometry',
          side: 'right',
          color: '#16a34a',
          formula: 'aA + bB -> cC + dD',
          overview: 'Balanced equation se mole ratios milte hain.',
          children: [
            { id: 'b2c1', title: 'Balancing Reactions', formula: 'aA + bB = cC + dD', overview: 'Atom balance karo pehle.' },
          ],
        },
      ],
    },
    {
      id: 'xii_phys_1',
      num: '1',
      part: 4,
      title: 'Electric Charges and Fields',
      subtitle: 'Electrostatics',
      formula: 'E = kQ/r^2',
      overview: 'Charge, field aur Gauss law ki basics.',
      branches: [
        {
          id: 'p1',
          title: 'Electric Charge',
          side: 'left',
          color: '#dc2626',
          formula: 'F = k q1 q2/r^2',
          overview: 'Charge quantised hota hai: q = ne.',
          children: [
            { id: 'p1c1', title: 'Coulomb Law', formula: 'F = k q1 q2/r^2', overview: 'Do charges ke beech bal.' },
          ],
        },
      ],
    },
  ],
  FIXTURE_INDEX: [
    { id: 'xi_chem_1', num: '1', part: 1, title: 'Some Basic Concepts of Chemistry', subtitle: 'Mole concept and stoichiometry', firstBranchTitle: 'Mole Concept', nodeCount: 5, deckIds: ['b1c1', 'b1c1g1', 'b2c1'] },
    { id: 'xii_phys_1', num: '1', part: 4, title: 'Electric Charges and Fields', subtitle: 'Electrostatics', firstBranchTitle: 'Electric Charge', nodeCount: 2, deckIds: ['p1c1'] },
  ],
}));

vi.mock('../../../data/chapterPages', () => ({
  loadChapterIndex: async () => FIXTURE_INDEX,
  loadChapterChunk: async (page: number) => (page === 1 ? FIXTURE_CHAPTERS : []),
}));

// Drawer AI falls back to the grounded node-explanation answer when the
// platform AI is unavailable — exercise that path deterministically.
vi.mock('../../../services/freeaiStudyService', () => ({
  runStudyTool: async () => {
    throw new Error('AI_UNAVAILABLE');
  },
}));

import { MindMapFlashcards } from '../MindMapFlashcards';

const scopedKey = 'sc_phy12_mastery_v2_test-user-1';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  mocks.mobile = false;
  cleanup();
  vi.clearAllMocks();
});

async function renderLibrary() {
  render(<MindMapFlashcards />);
  // The title appears on both the Mind Maps card and the Flashcard Decks card.
  await screen.findAllByText('Some Basic Concepts of Chemistry');
}

describe('Mind Map & Flashcards — native library', () => {
  it('lands on the native library shell (no framed document)', async () => {
    await renderLibrary();
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Mind Map & Flashcards' })).toBeTruthy();
    expect(screen.getByText('Visual learning and spaced repetition')).toBeTruthy();
    expect(screen.getByPlaceholderText('Search mind maps, decks...')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Browse Mind Maps/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chemistry' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Computer Science' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mathematics' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Physics' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Mind Maps' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Flashcard Decks' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Spaced Repetition Schedule' })).toBeTruthy();
  });

  it('filters cards by subject pill and by search text', async () => {
    await renderLibrary();
    fireEvent.click(screen.getByRole('button', { name: 'Physics' }));
    await waitFor(() => expect(screen.getAllByText('Electric Charges and Fields').length).toBeGreaterThan(0));
    expect(screen.queryByText('Some Basic Concepts of Chemistry')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('Search mind maps, decks...'), { target: { value: 'quantum-no-match' } });
    await waitFor(() => expect(screen.getByText('No mind maps match your search.')).toBeTruthy());
  });

  it('shows the Open navigation button and toggles the app sidebar', async () => {
    await renderLibrary();
    const button = screen.getByRole('button', { name: 'Open navigation' });
    expect(button).toBeTruthy();
    fireEvent.click(button);
    expect(mocks.toggleSidebar).toHaveBeenCalledTimes(1);
  });

  it('opens a flashcard deck from the library and persists mastery per account', async () => {
    await renderLibrary();
    fireEvent.click(screen.getByRole('button', { name: 'Study deck Some Basic Concepts of Chemistry' }));
    await screen.findByRole('heading', { name: 'Flashcards' });
    expect(screen.getByText('Number of Moles')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /I know this/ }));
    await waitFor(() => {
      const raw = localStorage.getItem(scopedKey);
      expect(raw).toBeTruthy();
      expect(JSON.parse(raw as string).b1c1).toBe(true);
    });
  });
});

describe('Mind Map & Flashcards — chapter view', () => {
  it('opens the sketch map, shows the notes drawer and marks a node revised', async () => {
    await renderLibrary();
    fireEvent.click(screen.getByRole('button', { name: 'Open map Some Basic Concepts of Chemistry' }));

    // Sketch canvas + chapter chrome.
    await waitFor(() => expect(document.querySelector('svg')).toBeTruthy());
    expect(document.querySelector('.mm-ch-badge')).toBeTruthy();
    expect(document.querySelector('.mm-ch-nav')).toBeTruthy();
    expect(document.querySelector('.mm-ch-browse')).toBeTruthy();
    expect(document.querySelector('.mm-ch-revised-pill')).toBeTruthy();
    expect(document.querySelector('.mm-ch-all-notes')).toBeTruthy();
    expect(document.querySelector('.mm-ch-quiz')).toBeTruthy();
    expect(document.querySelector('.mm-canvas-toolbar')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All Notes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quiz' })).toBeTruthy();

    // Clicking a node opens its detailed-notes drawer.
    fireEvent.click(screen.getAllByText('Number of Moles')[0]);
    const markButton = await screen.findByRole('button', { name: /Mark Revised/ });
    expect(document.querySelector('.mm-dr-mark')).toBeTruthy();
    expect(document.querySelector('.mm-dr-close')).toBeTruthy();
    expect(await screen.findByText(/Teacher Explanation \(Simple Hinglish/)).toBeTruthy();
    expect(await screen.findByText(/Ask AI Tutor \(Instant\)/)).toBeTruthy();
    const askInput = screen.getByPlaceholderText(/Ask any doubt/i);
    fireEvent.change(askInput, { target: { value: 'formula kya hai' } });
    fireEvent.submit(askInput.closest('form') as HTMLFormElement);
    expect(await screen.findByText(/Core Formula:/)).toBeTruthy();
    fireEvent.change(askInput, { target: { value: 'yeh kaise kaam karta hai' } });
    fireEvent.submit(askInput.closest('form') as HTMLFormElement);
    expect(await screen.findByText(/Number of Moles — Formula:/)).toBeTruthy();
    fireEvent.click(markButton);
    await waitFor(() => {
      const raw = localStorage.getItem(scopedKey);
      expect(raw).toBeTruthy();
      expect(JSON.parse(raw as string).b1c1).toBe(true);
    });

    // Back returns to the library.
    fireEvent.click(screen.getByRole('button', { name: /Back/ }));
    await screen.findAllByText('Electric Charges and Fields');
    expect(screen.queryByRole('button', { name: 'All Notes' })).toBeNull();
  }, 20000);

  it('opens the rapid quiz with formula options', async () => {
    await renderLibrary();
    fireEvent.click(screen.getByRole('button', { name: 'Open map Some Basic Concepts of Chemistry' }));
    await waitFor(() => expect(document.querySelector('svg')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Quiz' }));
    await screen.findByText(/Score: 0\/\d+ loaded|Score: 0\//);
    expect(screen.getAllByText(/ka sahi formula \/ relation kaunsa hai/).length).toBeGreaterThan(0);
  });
});

describe('Mind Map & Flashcards — mobile design', () => {
  it('renders the mobile shell library (search, pills, chapter cards) on small viewports', async () => {
    mocks.mobile = true;
    render(<MindMapFlashcards />);
    await screen.findAllByText('Some Basic Concepts of Chemistry');
    expect(screen.getByPlaceholderText('Search chapters, topics, mind maps...')).toBeTruthy();
    expect(screen.getByText('Mind Maps by Chapter & Topic')).toBeTruthy();
    expect(screen.getByText('Flashcard Decks by Chapter')).toBeTruthy();
    expect(screen.getByText('Spaced Repetition Today')).toBeTruthy();
    expect(document.querySelector('iframe')).toBeNull();
    expect(screen.getAllByRole('button', { name: /Open map/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Study deck Some Basic Concepts of Chemistry/ })).toBeTruthy();
  });

  it('opens the chapter map on mobile with the slim chapter header', async () => {
    mocks.mobile = true;
    render(<MindMapFlashcards />);
    await screen.findAllByText('Some Basic Concepts of Chemistry');
    fireEvent.click(screen.getAllByRole('button', { name: /Open map Some Basic Concepts of Chemistry/ })[0]);
    await waitFor(() => expect(screen.getByRole('button', { name: 'All Notes' })).toBeTruthy());
    expect(document.querySelector('.mm-ch-nav')).toBeNull();
  });
});

describe('Mind Map & Flashcards — dataset & routing', () => {
  it('ships the extracted 142-chapter dataset', () => {
    const raw = readFileSync(resolve(process.cwd(), 'src/data/jee-chapters.json'), 'utf8');
    const chapters = JSON.parse(raw) as Array<{ id: string; part: number; branches: unknown[] }>;
    expect(chapters).toHaveLength(142);
    expect(new Set(chapters.map((c) => c.id)).size).toBe(142);
    expect([...new Set(chapters.map((c) => c.part))].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(chapters.every((c) => Array.isArray(c.branches) && c.branches.length > 0)).toBe(true);
  });

  it('keeps the student route access rules', () => {
    expect(isViewAllowedForRole('mind-map-flashcards', 'student')).toBe(true);
    expect(isViewAllowedForRole('mind-maps', 'student')).toBe(true);
    expect(isViewAllowedForRole('mind-map-flashcards', 'teacher')).toBe(false);
  });
});
