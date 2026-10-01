/**
 * @vitest-environment jsdom
 */
/**
 * Admin Console — the two screens outside the question bank that could still
 * destroy or mis-tag data.
 *
 * 📊 Analytics shipped a button labelled "Purge Fake Data" that, behind a
 * single confirm(), deleted eight tables including every student's test
 * attempts, bookmarks, daily goals and every chat message. None of that is
 * fake and none of it is recoverable; the confirm() text also listed a
 * different set of tables than the call actually sent.
 *
 * 📖 Notes asked for the exam tag as free text, so "JEE Mian" published fine
 * and then never appeared under the JEE Main filter — the same spelling trap
 * the question filters were fixed for.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const purgePlatformTables = vi.fn();
const fetchPlatformAnalytics = vi.fn();
const fetchQuestionFacets = vi.fn();
const publishPlatformNotes = vi.fn();

vi.mock('../../../services/platformContentService', () => ({
  purgePlatformTables: (...a: unknown[]) => purgePlatformTables(...(a as [])),
  fetchPlatformAnalytics: (...a: unknown[]) => fetchPlatformAnalytics(...(a as [])),
  fetchQuestionFacets: (...a: unknown[]) => fetchQuestionFacets(...(a as [])),
  publishPlatformNotes: (...a: unknown[]) => publishPlatformNotes(...(a as [])),
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => ({ currentUser: { id: 'admin-1', email: 'owner@example.com', role: 'student' } }),
}));

import { AdminAnalyticsPanel } from '../AdminAnalyticsPanel';
import { AdminNotesPublisherPanel } from '../AdminNotesPublisherPanel';

beforeEach(() => {
  purgePlatformTables.mockReset().mockResolvedValue({ ok: true, data: { results: { questions: { deleted: 3 } } } });
  fetchPlatformAnalytics.mockReset().mockResolvedValue({
    ok: true,
    data: {
      analytics: {
        students: 5, independentStudents: 2, connectedStudents: 3, teachers: 1, institutes: 1,
        attempts: 7, attempts30: 4, questions: 3, officialItems: 1, teacherItems: 0, totalDownloads: 0,
        attemptsByExam: { 'JEE Main': 7 },
        userActivityBuckets: { zero: 1, light: 2, active: 1, heavy: 1 },
        topTests: [],
      },
    },
  });
  fetchQuestionFacets.mockReset().mockResolvedValue({
    ok: true,
    data: {
      combos: [
        { exam: 'WBJEE', subject: 'Physics', chapter: 'Optics', topic: 'Lenses', year: 2024, difficulty: 'Hard', n: 2 },
      ],
      scanned: 2,
      truncated: false,
    },
  });
  publishPlatformNotes.mockReset().mockResolvedValue({ ok: true, message: 'published' });
});

describe('Analytics purge', () => {
  const open = async () => {
    render(<AdminAnalyticsPanel />);
    await waitFor(() => expect(fetchPlatformAnalytics).toHaveBeenCalled());
    fireEvent.click(screen.getByText(/Platform data purge/));
  };

  it('no longer claims to delete "fake" data', async () => {
    render(<AdminAnalyticsPanel />);
    await waitFor(() => expect(fetchPlatformAnalytics).toHaveBeenCalled());
    expect(screen.queryByText(/Purge Fake Data/)).toBeNull();
  });

  it('never fires from one click', async () => {
    await open();
    expect(purgePlatformTables).not.toHaveBeenCalled();
    expect((screen.getByText(/table delete karein/) as HTMLButtonElement).disabled).toBe(true);
  });

  it('starts with content tables only — no student data pre-selected', async () => {
    await open();
    expect((screen.getByText('Questions') as HTMLButtonElement).getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByText('Students ke test attempts') as HTMLButtonElement).getAttribute('aria-pressed')).toBe('false');
    expect((screen.getByText('Chat messages') as HTMLButtonElement).getAttribute('aria-pressed')).toBe('false');
  });

  it('purges content on the short phrase, without the user-data flag', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Type PURGE to confirm'), { target: { value: 'PURGE' } });
    fireEvent.click(screen.getByText(/table delete karein/));
    await waitFor(() => expect(purgePlatformTables).toHaveBeenCalled());
    const [tables, opts] = purgePlatformTables.mock.calls[0];
    expect(tables).toEqual(['questions', 'tests', 'marketplace_items']);
    expect(opts).toMatchObject({ confirmUserData: false });
  });

  it('escalates the phrase the moment student data is included', async () => {
    await open();
    fireEvent.click(screen.getByText('Students ke test attempts'));
    expect(screen.getByText(/students ka apna kaam delete kar rahe hain/)).toBeTruthy();
    // The short phrase no longer arms the button.
    expect(screen.queryByLabelText('Type PURGE to confirm')).toBeNull();
    fireEvent.change(screen.getByLabelText('Type DELETE USER DATA to confirm'), { target: { value: 'PURGE' } });
    expect((screen.getByText(/table delete karein/) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Type DELETE USER DATA to confirm'), { target: { value: 'DELETE USER DATA' } });
    fireEvent.click(screen.getByText(/table delete karein/));
    await waitFor(() => expect(purgePlatformTables).toHaveBeenCalled());
    const [tables, opts] = purgePlatformTables.mock.calls[0];
    expect(tables).toContain('test_attempts');
    expect(opts).toMatchObject({ confirmUserData: true });
  });

  it('reports what was actually deleted instead of dumping JSON', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('Type PURGE to confirm'), { target: { value: 'PURGE' } });
    fireEvent.click(screen.getByText(/table delete karein/));
    await waitFor(() => expect(screen.getByText(/questions: 3 deleted/)).toBeTruthy());
  });
});

describe('Notes publisher tagging', () => {
  it('picks the exam from a list, not a text box', async () => {
    render(<AdminNotesPublisherPanel />);
    const examSelect = await screen.findByLabelText('Exam tag');
    expect(examSelect.tagName).toBe('SELECT');
    expect(screen.queryByPlaceholderText(/Exam tag/)).toBeNull();
  });

  it('includes exams that only exist in the bank', async () => {
    render(<AdminNotesPublisherPanel />);
    await waitFor(() => expect(fetchQuestionFacets).toHaveBeenCalled());
    const examSelect = await screen.findByLabelText('Exam tag');
    await waitFor(() =>
      expect(within(examSelect).getAllByRole('option').map((o) => o.textContent)).toContain('WBJEE')
    );
    expect(within(examSelect).getAllByRole('option').map((o) => o.textContent)).toContain('JEE Main');
  });

  it('suggests the bank\'s real subjects', async () => {
    const { container } = render(<AdminNotesPublisherPanel />);
    await waitFor(() => expect(fetchQuestionFacets).toHaveBeenCalled());
    await waitFor(() => {
      const list = container.querySelector('#notes-subjects');
      expect(list?.querySelectorAll('option').length).toBeGreaterThan(0);
    });
  });
});
