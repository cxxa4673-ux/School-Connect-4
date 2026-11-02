/** @vitest-environment jsdom */
/**
 * THE FOUR-ROW CROP —
 * "Published papers me bas 4 hi kyu dikh rha hai... har tab ke anusar alg alg
 * limit rkho, or baki us limit se jyada ho use next page pr kr do".
 *
 * Two defects sat behind that report, and both are pinned here:
 *
 *   1. `.inst-portal .table-scroll` carried `max-height: 262px`, so EVERY
 *      console table was clipped to four rows with a nested scrollbar. The
 *      data was never missing — 195 students, 16 papers, 60 attempts were all
 *      in memory and simply not on screen.
 *   2. Even after the clamp, a 195-row roster would have been one endless
 *      page. Each tab now renders what actually fits it (avatar rows are
 *      taller than log lines, a half-width panel is narrower than a full one)
 *      and puts the rest behind real next/previous buttons.
 *
 * The tests below are the contract: no tab pages at four rows, every list
 * states its range, and "next" really moves the data.
 */
import React from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

const state = vi.hoisted(() => ({ app: {} as Record<string, unknown> }));

vi.mock('../../context/AppContext', () => ({
  useApp: () => state.app,
}));

import { PAGE_SIZE } from '../pageSizes';
import InstitutionFaculty from '../../components/institution/InstitutionFaculty';
import InstitutionTests from '../../components/institution/InstitutionTests';

const rowsIn = (caption: string | RegExp): HTMLElement[] => {
  const table = screen.getByRole('table', { name: caption });
  const body = table.querySelector('tbody') as HTMLElement;
  return Array.from(body.querySelectorAll('tr'));
};

const owner = {
  id: 'owner-1',
  name: 'Eleanor Hughes',
  email: 'eleanor@example.com',
  role: 'institution_admin',
  accountType: 'institution',
  schoolConnectId: 'SC-INS-9001',
  instituteDesignation: 'principal',
  subject: 'Mathematics',
  qualifications: 'M.Sc',
  experience: '12 years',
  avatar: '',
};

const teachers = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    teacherId: `SC-TCH-${1000 + i}`,
    teacherName: `Faculty ${i + 1}`,
    subject: 'Physics',
    addedAt: '2026-01-04T00:00:00.000Z',
  }));

const papers = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `test-${i + 1}`,
    title: `Paper ${i + 1}`,
    subject: 'Physics',
    targetExam: 'JEE Main',
    status: 'published',
    totalMarks: 50,
    authorName: 'Faculty 1',
    // Newest first: paper N sorts to the top, and it is the one selected.
    scheduledAt: `2026-02-${String(i + 1).padStart(2, '0')}T10:00:00.000Z`,
  }));

const attempts = (count: number, testId: string) =>
  Array.from({ length: count }, (_, i) => ({
    id: `attempt-${i + 1}`,
    testId,
    userName: `Student ${i + 1}`,
    userSchoolConnectId: `SC-STU-${2000 + i}`,
    score: 50 - i,
    maxScore: 50,
    accuracy: 100 - i,
    completedAt: `2026-03-01T10:${String(i).padStart(2, '0')}:00.000Z`,
  }));

beforeEach(() => {
  state.app = {};
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('per-tab page sizes — never the four-row crop', () => {
  it('gives every tab a page that fills its panel', () => {
    for (const [tab, size] of Object.entries(PAGE_SIZE)) {
      expect(size, `${tab} would show a cropped list`).toBeGreaterThan(4);
      // A page must fit one screen: anything past ~25 avatar rows needs an
      // inner scrollbar, which is the thing this change removed.
      expect(size, `${tab} would overflow the panel`).toBeLessThanOrEqual(25);
    }
  });

  it('sizes by row shape, not one number for everything', () => {
    // Tall rows page sooner than short ones; the catalogue must reflect that.
    expect(PAGE_SIZE.papers).toBeLessThan(PAGE_SIZE.audit);
    expect(PAGE_SIZE.assignments).toBeLessThan(PAGE_SIZE.roster);
    expect(PAGE_SIZE.results).toBeLessThanOrEqual(PAGE_SIZE.staff);
  });

  it('no console sheet clamps a table to a fixed pixel height', () => {
    const css = readFileSync(resolve(__dirname, '../../styles/institutionPortal.css'), 'utf8');
    const block = css.match(/\.inst-portal \.table-scroll\s*\{([^}]*)\}/);
    expect(block, '.table-scroll rule disappeared').toBeTruthy();
    const body = block![1];
    expect(body).not.toMatch(/max-height/);
    expect(body).not.toMatch(/overflow-y\s*:\s*(auto|scroll)/);
    expect(body).toMatch(/overflow-x\s*:\s*auto/);
  });

  it('lets the whole papers page render without an inner vertical scrollbar', () => {
    const css = readFileSync(resolve(__dirname, '../../styles/institutionPortalExtras.css'), 'utf8');
    const block = css.match(/\.inst-portal \.inst-paper-table-scroll\s*\{([^}]*)\}/);
    expect(block, 'paper table scroll rule disappeared').toBeTruthy();
    expect(block![1]).toMatch(/height\s*:\s*auto/);
    expect(block![1]).toMatch(/max-height\s*:\s*none/);
    expect(block![1]).toMatch(/overflow-y\s*:\s*hidden/);
  });
});

describe('campus console — the staff roster pages instead of cropping', () => {
  it('shows a full page of 10 and keeps the rest behind Next', () => {
    const institution = { enrolledTeachers: teachers(21), batches: [] };
    state.app = {
      institution,
      currentUser: owner,
      addTeacherToInstitution: vi.fn(),
      removeTeacherFromInstitution: vi.fn(),
      openDirectChat: vi.fn(),
    };
    render(<InstitutionFaculty onOpenBatches={vi.fn()} />);

    const staff = rowsIn('Faculty roster');
    // 21 hired + the owner (a principal does not teach, so not folded in).
    expect(staff).toHaveLength(PAGE_SIZE.staff);
    expect(screen.getByText(`1–${PAGE_SIZE.staff} of 21 staff`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    // 21 staff = 10 + 10 + 1: the second page is full, the third is the tail.
    expect(screen.getByText('11–20 of 21 staff')).toBeTruthy();
    expect(rowsIn('Faculty roster')).toHaveLength(10);

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('21–21 of 21 staff')).toBeTruthy();
    expect(rowsIn('Faculty roster')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeTruthy();
  });

  it('hides the arrows when one page holds everything', () => {
    state.app = {
      institution: { enrolledTeachers: teachers(3), batches: [] },
      currentUser: owner,
      addTeacherToInstitution: vi.fn(),
      removeTeacherFromInstitution: vi.fn(),
      openDirectChat: vi.fn(),
    };
    render(<InstitutionFaculty onOpenBatches={vi.fn()} />);

    expect(rowsIn('Faculty roster')).toHaveLength(3);
    expect(screen.getByText('1–3 of 3 staff')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });
});

describe('campus console — papers and results page independently', () => {
  beforeEach(() => {
    const list = papers(16);
    state.app = {
      tests: list,
      // 20 attempts on the newest paper (the one the screen selects).
      testAttempts: attempts(20, 'test-16'),
      institution: { batches: [], enrolledStudents: [] },
      currentUser: owner,
      updateInstitution: vi.fn(),
      deleteTest: vi.fn(),
      logInstitutionEvent: vi.fn(),
      setCurrentView: vi.fn(),
    };
  });

  it('shows ten papers per page and keeps the remainder behind numbered pages', () => {
    render(<InstitutionTests />);

    expect(rowsIn('Campus papers')).toHaveLength(PAGE_SIZE.papers);
    expect(screen.getByText(`1–${PAGE_SIZE.papers} of 16 papers`)).toBeTruthy();
    // The header count and footer count agree: all 16 exist, 10 are on page one.
    expect(screen.getByText(/16 papers available/i)).toBeTruthy();

    const papersFoot = within(
      screen.getByRole('table', { name: 'Campus papers' }).closest('.panel') as HTMLElement,
    );
    expect(papersFoot.getByRole('button', { name: 'Page 1' })).toBeTruthy();
    expect(papersFoot.getByRole('button', { name: 'Page 2' })).toBeTruthy();
    fireEvent.click(papersFoot.getByRole('button', { name: 'Page 2' }));

    expect(screen.getByText(`${PAGE_SIZE.papers + 1}–16 of 16 papers`)).toBeTruthy();
    expect(rowsIn('Campus papers')).toHaveLength(16 - PAGE_SIZE.papers);
    const titles = rowsIn('Campus papers').map((row) => row.textContent || '');
    expect(titles[0]).toContain('Paper 6');
    expect(titles[0]).not.toContain('Paper 16');
  });

  it('never lets the header count disagree with the list it describes', () => {
    render(<InstitutionTests />);

    // The header states the campus total; the search box narrows the panel.
    // Both numbers are derived from the same array, so "8 papers available"
    // can no longer sit above four rows of a different list.
    expect(screen.getByText(/16 papers available/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search papers'), { target: { value: 'Paper 3' } });

    expect(rowsIn('Campus papers')).toHaveLength(1);
    expect(screen.getByText('1–1 of 1 papers')).toBeTruthy();
    expect(screen.getByText(/16 papers available/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });

  it('pages the attempt list without touching the paper page', () => {
    render(<InstitutionTests />);

    const rankTable = screen.getByRole('table', { name: /Attempts for Paper 16/i });
    expect(Array.from(rankTable.querySelectorAll('tbody tr'))).toHaveLength(PAGE_SIZE.results);
    const resultsFoot = within(rankTable.closest('.panel') as HTMLElement);
    expect(resultsFoot.getByText(`1–${PAGE_SIZE.results} of 20 attempts`)).toBeTruthy();

    // The results panel owns its own Next; the papers footer must not move.
    const resultNext = within(rankTable.closest('.panel') as HTMLElement).getByRole('button', {
      name: 'Next page',
    });
    fireEvent.click(resultNext);

    expect(resultsFoot.getByText(`9–16 of 20 attempts`)).toBeTruthy();
    expect(screen.getByText(`1–${PAGE_SIZE.papers} of 16 papers`)).toBeTruthy();
  });
});
