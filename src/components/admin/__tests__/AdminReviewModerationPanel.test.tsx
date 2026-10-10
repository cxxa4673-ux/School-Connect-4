/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ currentUser: { id: 'owner-1', email: 'owner@example.test', role: 'student' } }));
const fetchReviews = vi.hoisted(() => vi.fn());
const moderateReview = vi.hoisted(() => vi.fn());

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/platformSafetyService', () => ({
  fetchPlatformSafetyReviews: fetchReviews,
  moderatePlatformReview: moderateReview,
}));

import { AdminReviewModerationPanel } from '../AdminReviewModerationPanel';

const review = {
  id: 'review-1',
  institutionId: 'inst-1',
  institutionName: 'North Star Academy',
  institutionSchoolConnectId: 'SC-INS-42',
  authorId: 'student-4',
  authorName: 'Riya',
  authorRole: 'student' as const,
  authorClass: '10',
  rating: 2,
  text: 'The advertised class timing did not match.',
  createdAt: '2026-10-10T09:00:00.000Z',
  moderationStatus: 'visible' as const,
  moderationReason: '',
  moderatedAt: '',
  moderatedBy: '',
};

const auditEntry = {
  id: 'saf-1',
  actorId: 'owner-1',
  actorEmail: 'owner@example.test',
  action: 'hide_review',
  entityId: 'review-1',
  reason: 'Contains a personal phone number.',
  previousStatus: 'visible',
  newStatus: 'hidden',
  outcome: 'succeeded',
  createdAt: '2026-10-10T09:05:00.000Z',
};

beforeEach(() => {
  fetchReviews.mockReset().mockResolvedValue({ ok: true, data: { rows: [review], audit: [], offset: 0, limit: 50, hasMore: false } });
  moderateReview.mockReset().mockResolvedValue({ ok: true, data: { moderationStatus: 'hidden', auditRecorded: true, message: 'Review hidden from the public profile.' } });
});
afterEach(cleanup);

describe('Platform Admin public review moderation', () => {
  it('loads actual institute reviews, requires a reason, and records a hide action', async () => {
    fetchReviews
      .mockResolvedValueOnce({ ok: true, data: { rows: [review], audit: [], offset: 0, limit: 50, hasMore: false } })
      .mockResolvedValueOnce({ ok: true, data: { rows: [], audit: [auditEntry], offset: 0, limit: 50, hasMore: false } });
    render(<AdminReviewModerationPanel />);

    expect(await screen.findByText('The advertised class timing did not match.')).toBeTruthy();
    expect(screen.getByText(/Scope note: this is a moderation queue for public institute reviews—not a user-submitted report inbox/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide review' }));
    fireEvent.change(screen.getByLabelText('Why should this review be hidden?'), { target: { value: 'Contains a personal phone number.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm hide' }));

    await waitFor(() => expect(moderateReview).toHaveBeenCalledWith({
      reviewId: 'review-1',
      action: 'hide',
      reason: 'Contains a personal phone number.',
    }, expect.objectContaining({ id: 'owner-1' })));
    expect(await screen.findByText('Review hidden from the public profile. Decision recorded in Safety audit.')).toBeTruthy();
    expect(screen.getByText('Review hidden', { exact: true })).toBeTruthy();
  });

  it('loads consecutive review pages without skipping older rows', async () => {
    fetchReviews.mockImplementation(async (_status: string, offset = 0) => ({
      ok: true,
      data: {
        rows: Array.from({ length: 50 }, (_, index) => ({ ...review, id: `review-${offset + index}` })),
        audit: [],
        offset,
        limit: 50,
        hasMore: offset < 100,
        truncated: false,
      },
    }));
    render(<AdminReviewModerationPanel />);

    expect(await screen.findByText(/50 reviews loaded/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText(/100 reviews loaded/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText(/150 reviews loaded/)).toBeTruthy();
    expect(fetchReviews).toHaveBeenNthCalledWith(3, 'visible', 100, expect.objectContaining({ id: 'owner-1' }));
  });

  it('filters the live data by moderation status and does not claim report intake is connected', async () => {
    render(<AdminReviewModerationPanel />);
    expect(await screen.findByText('The advertised class timing did not match.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hidden reviews' }));
    await waitFor(() => expect(fetchReviews).toHaveBeenLastCalledWith('hidden', 0, expect.objectContaining({ id: 'owner-1' })));
    expect(screen.getByText(/General account, chat, and safety-report intake is not connected/)).toBeTruthy();
  });

  it('discloses when older moderation records exist beyond the 5,000-row cap', async () => {
    fetchReviews.mockResolvedValueOnce({
      ok: true,
      data: { rows: [review], audit: [], offset: 4950, limit: 50, hasMore: false, truncated: true },
    });
    render(<AdminReviewModerationPanel />);

    expect(await screen.findByText('The advertised class timing did not match.')).toBeTruthy();
    expect(screen.getByText(/5,000-row cap reached; older matching reviews may exist/)).toBeTruthy();
  });

  it('shows a backend error without rendering fabricated review rows', async () => {
    fetchReviews.mockResolvedValueOnce({ ok: false, code: 'MIGRATION_MISSING', message: 'Apply review moderation migration.' });
    render(<AdminReviewModerationPanel />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('The advertised class timing did not match.')).toBeNull();
    expect(screen.queryByText('No matching public reviews')).toBeNull();
  });
});
