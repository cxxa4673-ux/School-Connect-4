/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentDashboard } from '../StudentDashboard';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'independent-student',
    name: 'Riya',
    role: 'student',
    accountType: 'independent',
    schoolConnectId: 'SC-RIYA-01',
    incomingChildRequests: [],
    purchasedItems: [],
  },
  currentExam: 'JEE Main',
  setCurrentView: vi.fn(),
  startCBTTest: vi.fn(),
  tests: [],
  questions: [] as Array<{ subject: string; chapter: string; year: number; examType: string }>,

  institution: null,
  syllabus: [],
  dailyGoals: [],
  toggleGoal: vi.fn(),
  testAttempts: [],
  triggerAIQuickPrompt: vi.fn(),
  acceptChildLinkRequest: vi.fn(),
  rejectChildLinkRequest: vi.fn(),
  openParentChat: vi.fn(),
  openClassGroupChat: vi.fn(),
  openChatWithTeacher: vi.fn(),
  channels: [],
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../lib/seo', () => ({
  SITE_URL: 'https://school-connect.test',
  organizationNode: () => ({}),
  softwareApplicationNode: () => ({}),
  useJsonLd: () => undefined,
  useSEOMeta: () => undefined,
  useSuppressSiteSchema: () => undefined,
  webPageNode: () => ({}),
  websiteNode: () => ({}),
}));
vi.mock('../../../utils/whatsappShare', () => ({ shareToWhatsApp: vi.fn() }));
vi.mock('../../../lib/studyHandoff', () => ({ requestPyqOpen: vi.fn(), requestRevisionOpen: vi.fn() }));
vi.mock('../../../lib/subjectScope', () => ({ subjectScope: () => ({ subjects: ['Physics', 'Chemistry', 'Mathematics'] }) }));

vi.mock('../../ui/animations', () => ({
  buttonSpring: { type: 'spring', stiffness: 400, damping: 22, mass: 0.8 },
  PageLoadFade: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
  AnimatedCard: ({ children, className, onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) => <div className={className} onClick={onClick}>{children}</div>,
  StaggerList: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
  StaggerItem: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
  StreakCounter: ({ children, className }: { children?: React.ReactNode; className?: string }) => <span className={className}>{children}</span>,
  fireGoalConfetti: vi.fn(),
}));

vi.mock('../PerformanceTrendsAnalytics', () => ({ PerformanceTrendsAnalytics: () => <div /> }));
vi.mock('../../ui/HeatmapCalendar', () => ({ HeatmapCalendar: () => <div /> }));
vi.mock('../../ui/ExportButton', () => ({ ExportButton: () => <button type="button">Export</button> }));
vi.mock('../../study/StudyTimer', () => ({ StudyTimer: () => <div /> }));
vi.mock('../DailyChallenges', () => ({ DailyChallenges: () => <div /> }));
vi.mock('../../settings/NotificationSettings', () => ({ NotificationSettings: () => <div /> }));
vi.mock('../LibraryQuickCard', () => ({ LibraryQuickCard: () => <div /> }));
vi.mock('../RevisionSchedule', () => ({ RevisionSchedule: () => <div /> }));

beforeEach(() => {
  state.currentUser = {
    id: 'independent-student',
    name: 'Riya',
    role: 'student',
    accountType: 'independent',
    schoolConnectId: 'SC-RIYA-01',
    incomingChildRequests: [],
    purchasedItems: [],
  };
  state.currentExam = 'JEE Main';
  state.tests = [];
  state.questions = [];
  state.institution = null;
  state.syllabus = [];
  state.dailyGoals = [];
  state.testAttempts = [];
  state.channels = [];
  state.setCurrentView = vi.fn();
  state.startCBTTest = vi.fn();
});

afterEach(cleanup);

describe('Independent aspirant dashboard copy', () => {
  it('uses practice language and a useful zero-attempt state instead of CBT language', () => {
    render(<StudentDashboard />);

    expect(screen.getByText('Recent Practice Accuracy')).toBeTruthy();
    expect(screen.getByText('Try a practice set')).toBeTruthy();
    expect(screen.getByRole('button', { name: /explore practice tests/i })).toBeTruthy();
    expect(screen.queryByText('Recent CBT Accuracy')).toBeNull();
  });

  it('keeps metric, people, and PYQ launcher cards on their shared dimensions', () => {
    state.questions = [
      { subject: 'Physics', chapter: 'Electromagnetic Induction and Alternating Current', year: 2026, examType: 'JEE Main' },
      { subject: 'Physics', chapter: 'Electromagnetic Induction and Alternating Current', year: 2025, examType: 'JEE Main' },
    ];
    render(<StudentDashboard />);

    const metrics = [
      screen.getByText('Syllabus Completion'),
      screen.getByText('Recent Practice Accuracy'),
      screen.getByText('Daily Prep Streak'),
      screen.getByText('Solved PYQs Bank'),
    ];
    // The four metrics moved from four Tailwind tiles to the template's stat
    // strip. The invariant the old assertion protected — "these four numbers
    // are one aligned row of equal cells, not four different card designs" —
    // still holds, so it is asserted on the strip they now share. Same labels,
    // same click targets.
    for (const label of metrics) {
      expect(label.closest('.stat'), `${label.textContent} is not a stat cell`).toBeTruthy();
      expect(label.closest('.stat-row'), `${label.textContent} escaped the strip`).toBeTruthy();
    }
    expect(document.querySelectorAll('.stat-row .stat').length).toBe(4);

    expect(screen.getByText('No parent linked yet').closest('.min-h-24')).toBeTruthy();
    expect(screen.getByText('Class group').closest('.min-h-24')).toBeTruthy();
    expect(screen.getByText('My teacher').closest('.min-h-24')).toBeTruthy();

    expect(screen.getByText('High-Yield PYQs Explorer')).toBeTruthy();
    expect(screen.getByText('(2026 - 2025)')).toBeTruthy();
    expect(screen.getByText('Electromagnetic Induction and Alternating Current').closest('.min-h-28')).toBeTruthy();
  });
});
