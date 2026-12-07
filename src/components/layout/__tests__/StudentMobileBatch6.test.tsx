/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Batch-6 phone screens (supplied Drive designs applied to real routes):
 *   ClassroomTests  → test-series     (StudentBookmarksMobile pattern reused)
 *   NcertLibrary    → ncert
 *   SavedQuestions  → bookmarks
 *   StudyMaterials  → study
 *
 * Each of these screens renders inside `StudentNavigationPortal`, so these tests
 * pin two things per screen: (1) the design's structure is really there, and
 * (2) every control still calls the SAME app handler the desktop branch calls —
 * the whole risk of a second layout is that a button quietly stops working.
 */

const state = vi.hoisted(() => ({
  currentUser: { id: 'student', name: 'Aarav Sharma', role: 'student', standardClass: 'Class 12', targetExam: 'JEE Main' },
  setCurrentView: vi.fn(),
  startCBTTest: vi.fn(),
  removeBookmark: vi.fn(),
  testPaperNotice: null as string | null,
  clearTestPaperNotice: vi.fn(),
  setIsProfileModalOpen: vi.fn(),
  toggleSidebar: vi.fn(),
  isSidebarOpen: false,
  currentExam: 'JEE Main',
  setCurrentExam: vi.fn(),
  enrollExam: vi.fn(),
  availableExams: ['JEE Main', 'JEE Advanced', 'NEET'],
  theme: 'dark',
  toggleTheme: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../context/ThemeContext', () => ({ useOptionalTheme: () => ({ theme: 'dark', toggleTheme: vi.fn() }) }));
vi.mock('../../layout/Sidebar', () => ({ Sidebar: () => null }));
vi.mock('../../layout/StudentNavigationFrame', () => ({ StudentNavigationFrame: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../../../lib/avatar', () => ({ avatarSrc: () => null }));

import { ClassroomTestsMobile } from '../../test-engine/ClassroomTestsMobile';
import { StudentBookmarksMobile } from '../../bookmarks/StudentBookmarksMobile';
import { StudyMaterialsMobile } from '../../study/StudyMaterialsMobile';
import { NcertLibraryMobile } from '../../study/NcertLibraryMobile';
import type { Test, BookmarkItem } from '../../../types';

const test = (over: Partial<Test> = {}) => ({
  id: 't1', title: 'DPS Unit Test #3', targetExam: 'JEE Main', testType: 'Chapter Test',
  durationMinutes: 60, totalMarks: 120, maxAttempts: 1, questionCount: 30, questions: [],
  instructions: ['Read carefully'], ...over,
}) as unknown as Test;

const noMotion = () => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: query === '(max-width: 767px)', media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    }),
  });
};

beforeEach(() => {
  noMotion();
  state.startCBTTest.mockClear();
  state.setCurrentView.mockClear();
  state.removeBookmark.mockClear();
});

afterEach(cleanup);

describe('Classroom Tests phone screen', () => {
  const props = () => ({
    tests: [test(), test({ id: 't2', title: 'Boards Full Mock', closesAt: '2020-01-01T00:00:00.000Z' })],
    affiliated: false,
    feed: 'prep' as const,
    searchQuery: '',
    setSearchQuery: vi.fn(),
    page: 1,
    totalPages: 1,
    setPage: vi.fn(),
    pageSize: 24,
    totalTests: 2,
    audience: { canSee: () => true, attemptsUsed: () => 0, attemptsLeftFor: () => 1 },
    startable: [],
  });

  it('draws the design card and the SAME start action as the desktop', () => {
    render(<ClassroomTestsMobile {...props()} />);
    expect(screen.getByRole('heading', { name: 'DPS Unit Test #3' })).toBeTruthy();
    expect(screen.getAllByText(/30 Qs · 60 mins · 120 marks/).length).toBeGreaterThan(0);
    expect(screen.getByText('Live window open')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Enter Proctored CBT Exam/i }));
    expect(state.startCBTTest).toHaveBeenCalledTimes(1);
  });

  it('never offers Start on a closed paper (the card stays for history)', () => {
    render(<ClassroomTestsMobile {...props()} />);
    expect(screen.getByRole('heading', { name: 'Boards Full Mock' })).toBeTruthy();
    expect(screen.getAllByText('Closed').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /Enter Proctored CBT Exam/i })).toHaveLength(1);
    expect(screen.queryByText('Live window open')).toBeTruthy();
  });

  it('filters to live papers only and reports the empty window', () => {
    render(<ClassroomTestsMobile {...props()} />);
    fireEvent.click(screen.getByRole('button', { name: /Live window open \(1\)/i }));
    expect(screen.queryByRole('heading', { name: 'Boards Full Mock' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'DPS Unit Test #3' })).toBeTruthy();
  });

  /**
   * The desktop catalogue groups papers into series ("Explore test
   * collections"). The phone list has no room for that browser, so it was flat:
   * a student could not pick a series at all. These chips are the same real
   * grouping (`seriesTitle`, else `testType`) rendered as a filter — no invented
   * collection, and a paper with no series still appears under Every series.
   */
  it('filters by the same real series the desktop catalogue groups by', () => {
    const papers = [
      test({ id: 's1', title: 'DPS Unit Test #1', seriesTitle: 'DPS Unit Tests', testType: 'Part Test' }),
      test({ id: 's2', title: 'DPS Unit Test #2', seriesTitle: 'DPS Unit Tests', testType: 'Part Test' }),
      test({ id: 's3', title: 'Boards Full Mock', testType: 'Full Mock' }),
    ];
    render(<ClassroomTestsMobile {...props()} tests={papers} totalTests={3} />);

    const every = screen.getByRole('button', { name: 'Every series (3)' });
    const dps = screen.getByRole('button', { name: 'DPS Unit Tests (2)' });
    expect(screen.getByRole('button', { name: 'Full Mock (1)' })).toBeTruthy();
    expect(every.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(dps);
    expect(dps.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('heading', { name: 'DPS Unit Test #1' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Boards Full Mock' })).toBeNull();

    fireEvent.click(every);
    expect(screen.getByRole('heading', { name: 'Boards Full Mock' })).toBeTruthy();
  });

  it('closes a scheduled paper behind its embargo clock', () => {
    const scheduledAt = new Date(Date.now() + 3600_000).toISOString();
    render(<ClassroomTestsMobile {...props()} tests={[test({ id: 't3', title: 'Scheduled Paper', scheduledAt })]} />);
    expect(screen.getAllByText(/Opens/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Enter Proctored CBT Exam/i })).toBeNull();
  });
});

describe('Saved Questions phone screen', () => {
  const bookmarks = [
    { id: 'b1', userId: 'student', savedAt: new Date().toISOString(), question: { id: 'q1', subject: 'Physics', topic: 'Rotational Motion', chapter: 'Rotational Motion', year: 2025, questionText: 'A thin circular ring of mass M…', difficulty: 'Medium' } },
  ] as unknown as BookmarkItem[];

  const props = () => ({
    subjectOptions: ['All', 'Physics'], subject: 'All', setFilter: vi.fn(),
    query: '', setQuery: vi.fn(), sort: 'newest' as const, setSort: vi.fn(),
    topics: [{ key: 'k', name: 'Rotational Motion', subject: 'Physics', count: 1 }],
    selectedTopic: '', onToggleTopic: vi.fn(), onClearTopic: vi.fn(),
    shown: bookmarks, filteredCount: 1, totalPages: 1, currentPage: 1, setPage: vi.fn(),
    usableCount: 1, ownCount: 1, selected: undefined, onOpen: vi.fn(), onClose: vi.fn(),
    onRemove: vi.fn(), onClearAll: vi.fn(), onFindQuestions: vi.fn(),
    tools: false, onOpenTools: vi.fn(), onCloseTools: vi.fn(), toolsPanel: null,
  });

  it('renders the design chip (subject · topic · year) over the real question', () => {
    render(<StudentBookmarksMobile {...props()} />);
    expect(screen.getByText('Physics · Rotational Motion · JEE 2025')).toBeTruthy();
    expect(screen.getByText(/A thin circular ring of mass M/)).toBeTruthy();
  });

  it('opens and removes through the desktop handlers', () => {
    const p = props();
    render(<StudentBookmarksMobile {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /View question/i }));
    expect(p.onOpen).toHaveBeenCalledWith('b1');
    fireEvent.click(screen.getByRole('button', { name: /Remove bookmark/i }));
    expect(p.onRemove).toHaveBeenCalledWith('b1');
  });

  it('sends an empty library to Find questions, not to a dead end', () => {
    const p = props();
    render(<StudentBookmarksMobile {...p} shown={[]} usableCount={0} ownCount={0} filteredCount={0} />);
    expect(screen.getByText('No bookmarks yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Find questions/i }));
    expect(p.onFindQuestions).toHaveBeenCalled();
  });
});

describe('Study Materials phone screen', () => {
  const props = () => ({
    resume: { title: 'Electrostatics — Gauss Law', subtitle: 'Focus session · 42 min' },
    onResume: vi.fn(),
    cards: [
      { name: 'Revision Notes', description: 'Crisp derivations & formula sheets', icon: (() => null) as never, amount: 38, loading: false, kind: 'shelf' as const, badge: '38 Chapters' },
      { name: 'Video Lectures', description: 'Concept + PYQ walkthroughs', icon: (() => null) as never, amount: 120, loading: false, kind: 'videos' as const, badge: '120 Lectures' },
    ],
    onOpenCard: vi.fn(),
    subjects: ['Physics'] as never[], subject: 'All' as const, setSubject: vi.fn(),
    query: '', setQuery: vi.fn(), sessions: [] as never[], quickLinks: [] as never[],
    onNavigate: vi.fn(), scopeNotice: null, onBrowseAll: vi.fn(),
  });

  it('draws the "pick up where you left off" card with a working Continue', () => {
    const p = props();
    render(<StudyMaterialsMobile {...p} />);
    expect(screen.getByText('Pick up where you left off', { exact: false })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Electrostatics — Gauss Law' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(p.onResume).toHaveBeenCalled();
  });

  it('shows the design badge and opens the same shelf', () => {
    const p = props();
    render(<StudyMaterialsMobile {...p} />);
    expect(screen.getByText('38 Chapters')).toBeTruthy();
    expect(screen.getByText('120 Lectures')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open Revision Notes' }));
    expect(p.onOpenCard).toHaveBeenCalledWith('Revision Notes');
  });
});

describe('NCERT Library phone screen', () => {
  const book = { id: 'ncert_phy1', name: 'NCERT Physics Part I', classLevel: 12, subject: 'Physics', chapters: 8, done: 6 };
  const props = () => ({
    classes: [11, 12], selectedClass: 12, changeClass: vi.fn(),
    subjects: ['Physics', 'Chemistry'], selectedSubject: 'Physics', setSelectedSubject: vi.fn(),
    searchQuery: '', setSearchQuery: vi.fn(), books: [book], open: null,
    onOpenBook: vi.fn(), onOpenChapter: vi.fn(), onCloseBook: vi.fn(), onToggleRead: vi.fn(),
    lastRead: null, onResumeLastRead: vi.fn(), onShowSchoolLibrary: vi.fn(),
    reader: null, pdfLoading: false, pdfSrc: '', pdfFallback: false, onRetryPdf: vi.fn(),
  });

  it('draws the OFFICIAL NCERT card with real chapters-read progress', () => {
    const p = props();
    render(<NcertLibraryMobile {...p} />);
    expect(screen.getAllByText('Official NCERT').length).toBe(1);
    expect(screen.getByText('6/8 read')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /NCERT Physics Part I/i }));
    expect(p.onOpenBook).toHaveBeenCalledWith('ncert_phy1');
  });

  it('opens the ChapterDetail checklist and toggles a real reading row', () => {
    const p = props();
    render(<NcertLibraryMobile {...p} open={{
      book,
      chapters: [
        { no: 1, title: 'Electric Charges & Fields', read: true },
        { no: 2, title: 'Electrostatic Potential', read: false },
        { no: 3, title: 'Current Electricity', read: false },
      ],
      activeChapter: 2,
    }} />);
    expect(screen.getByText(/Ch 2 · NCERT Physics Part I/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Electric Charges & Fields/ })).toBeTruthy();
    // A row that is not open yet navigates to it…
    fireEvent.click(screen.getByRole('button', { name: /Mark chapter 3 read/i }));
    expect(p.onOpenChapter).toHaveBeenCalledWith(3);
    // …while the OPEN chapter's tick marks the reading row itself.
    fireEvent.click(screen.getByRole('button', { name: /Mark chapter 2 read/i }));
    expect(p.onToggleRead).toHaveBeenCalledWith(true);
  });
});
