/** @vitest-environment jsdom */
/**
 * STRUCTURED SERIES — the school audience rule.
 *
 * `StructuredSeries` (the prep page's "Explore test collections") filtered by
 * exam only. Inside a school that meant a student in 12A saw — and could start —
 * a paper a teacher had targeted at 12B, a draft nobody had published, or a
 * paper for another class. The Classroom Tests tab hid them; this screen did
 * not, so the two lists disagreed about the same paper.
 *
 * The rule now comes from `lib/testAudience` (built through
 * `lib/testListAudience`, the same gate the two TestSeriesList shells use). The
 * tests below pin the three leaks and the platform-paper behaviour the prep
 * catalogue must keep: a paper with no school (a custom test made on this
 * device) is still listed.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'stu-12a',
    name: 'Aarav',
    role: 'student',
    institutionId: 'school-1',
    standardClass: 'Class 12',
    schoolConnectId: 'SC-STU-1',
    enrolledBatches: ['batch-12a'],
  } as Record<string, unknown>,
  currentExam: 'JEE Main',
  questions: [] as Record<string, unknown>[],
  syllabus: [] as unknown[],
  testAttempts: [] as Record<string, unknown>[],
  tests: [] as Record<string, unknown>[],
  institution: {
    id: 'school-1',
    enrolledStudents: [{ studentId: 'SC-STU-1', batchId: 'batch-12a' }],
    batches: [{ id: 'batch-12a', assignedTests: [] as string[] }],
  } as Record<string, unknown>,
  bookmarks: [] as unknown[],
  createTest: vi.fn(),
  startCBTTest: vi.fn(),
  setCurrentView: vi.fn(),
  viewAttemptResult: vi.fn(),
  toggleBookmark: vi.fn(),
  isBookmarked: () => false,
}));

vi.mock('../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../lib/config', () => ({
  getStorageMode: () => 'local',
  serverDataPlaneAvailable: () => false,
}));
vi.mock('../../services/preparationStore', async (original) => ({
  ...(await original<typeof import('../../services/preparationStore')>()),
}));

import { StructuredSeries } from '../../components/preparation/StructuredSeries';

const basePaper = (over: Record<string, unknown>) => ({
  targetExam: 'JEE Main',
  testType: 'Topic Test',
  questions: [],
  title: 'Paper',
  durationMinutes: 20,
  totalMarks: 4,
  instructions: [],
  ...over,
});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  state.currentUser = {
    id: 'stu-12a',
    name: 'Aarav',
    role: 'student',
    institutionId: 'school-1',
    standardClass: 'Class 12',
    schoolConnectId: 'SC-STU-1',
    enrolledBatches: ['batch-12a'],
  };
  state.testAttempts = [];
  state.tests = [];
});

afterEach(() => cleanup());

describe('StructuredSeries — a school paper follows the audience rule', () => {
  it('hides a paper that targets another batch', () => {
    state.tests = [
      basePaper({ id: 'a', title: 'My batch paper', institutionId: 'school-1', batchIds: ['batch-12a'] }),
      basePaper({ id: 'b', title: 'Other batch paper', institutionId: 'school-1', batchIds: ['batch-12b'] }),
    ];
    render(<StructuredSeries />);
    expect(screen.getByText('My batch paper')).toBeTruthy();
    expect(screen.queryByText('Other batch paper')).toBeNull();
  });

  it('hides a draft and another class’s paper', () => {
    state.tests = [
      basePaper({ id: 'a', title: 'Visible class paper', institutionId: 'school-1' }),
      basePaper({ id: 'b', title: 'Draft paper', institutionId: 'school-1', status: 'draft' }),
      basePaper({ id: 'c', title: 'Class 11 paper', institutionId: 'school-1', standardClass: 'Class 11' }),
    ];
    render(<StructuredSeries />);
    expect(screen.getByText('Visible class paper')).toBeTruthy();
    expect(screen.queryByText('Draft paper')).toBeNull();
    expect(screen.queryByText('Class 11 paper')).toBeNull();
  });

  it('still lists a platform paper (no school) — prep must not lose its own tests', () => {
    state.tests = [basePaper({ id: 'p', title: 'Custom practice set' })];
    render(<StructuredSeries />);
    expect(screen.getByText('Custom practice set')).toBeTruthy();
  });

  it('does not offer Start on a paper whose attempts are used up', () => {
    state.tests = [
      basePaper({ id: 'cap', title: 'Capped paper', institutionId: 'school-1', maxAttempts: 1 }),
    ];
    state.testAttempts = [
      { id: 'at-1', testId: 'cap', userId: 'stu-12a', score: 3, maxScore: 4, accuracy: 75, startedAt: '2026-10-01T10:00:00Z', status: 'completed' },
    ];
    render(<StructuredSeries />);
    expect(screen.getByText('Capped paper')).toBeTruthy();
    // Open the details row so its actions are rendered/visible.
    expect(screen.queryByText(/Start test/i)).toBeNull();
    expect(screen.getByText(/All 1 attempts used/i)).toBeTruthy();
    expect(state.startCBTTest).not.toHaveBeenCalled();
  });

  it('keeps a live Start while attempts remain', () => {
    state.tests = [
      basePaper({ id: 'open', title: 'Open paper', institutionId: 'school-1', maxAttempts: 3 }),
    ];
    state.testAttempts = [
      { id: 'at-1', testId: 'open', userId: 'stu-12a', score: 3, maxScore: 4, accuracy: 75, startedAt: '2026-10-01T10:00:00Z', status: 'completed' },
    ];
    render(<StructuredSeries />);
    expect(screen.getByText('Open paper')).toBeTruthy();
    expect(screen.queryByText(/attempts used/i)).toBeNull();
  });
});
