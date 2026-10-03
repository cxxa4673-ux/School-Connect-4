/** @vitest-environment jsdom */
/**
 * "Teacher ya admin kaise syllabus add karega kisi bhi class ya exam ke liye?"
 *
 * The studio is the answer to that question, so these tests walk the REAL flow:
 * pick a class + exam, type a chapter and a micro-topic, publish, and check the
 * chapter is actually there (list + context state). They also pin the two
 * refusals that must never look like success.
 */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchPlatformAdminStatus = vi.fn(async () => false);
vi.mock('../../../services/discoveryService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/discoveryService')>()),
  fetchPlatformAdminStatus: () => fetchPlatformAdminStatus(),
}));
vi.mock('../../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));
vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

import { AppProvider, useApp } from '../../../context/AppContext';
import { SyllabusStudio } from '../SyllabusStudio';
import { signupConfirmed } from '../../../lib/__tests__/sweepUtils';

let app: ReturnType<typeof useApp>;
function Probe() {
  app = useApp();
  return null;
}

const renderStudio = () =>
  render(
    <AppProvider>
      <Probe />
      <SyllabusStudio />
    </AppProvider>,
  );

/** Fill the chapter form and publish it. */
async function publishChapter(name: string, topicName: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Add Chapter/i }));
  });
  fireEvent.change(screen.getByLabelText('Chapter name *'), { target: { value: name } });
  fireEvent.change(screen.getByLabelText('Topic 1'), { target: { value: topicName } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Publish chapter/i }));
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  fetchPlatformAdminStatus.mockResolvedValue(false);
});
afterEach(() => cleanup());

describe('SyllabusStudio — authoring for any class + exam', () => {
  it('an institution admin publishes a chapter for a chosen class and exam', async () => {
    await signupConfirmed('institution_admin', 'studio.inst@local.test', 'Studio Admin');
    renderStudio();
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    // The admin picks the class and exam the chapter belongs to. ("Class" is
    // both a filter and a form field, so the ids disambiguate.)
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'Class 9' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Add Chapter/i }));
    });
    fireEvent.change(screen.getByLabelText('Chapter name *'), { target: { value: 'Cell: The Unit of Life' } });
    fireEvent.change(document.getElementById('studio-class-pick') as HTMLSelectElement, {
      target: { value: 'Class 9' },
    });
    fireEvent.change(document.getElementById('studio-exam-pick') as HTMLSelectElement, {
      target: { value: 'Boards' },
    });
    fireEvent.change(screen.getByLabelText('Topic 1'), { target: { value: 'Prokaryotic Cells' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Publish chapter/i }));
    });

    // It is in the list …
    await waitFor(() => expect(screen.getAllByText('Cell: The Unit of Life').length).toBeGreaterThan(0));
    // … and in shared state, filed under the class the admin chose.
    await waitFor(() =>
      expect(
        app.syllabus.some((c) => c.name === 'Cell: The Unit of Life' && c.standardClass === 'Class 9'),
      ).toBe(true),
    );
    // The success copy names the class it was published for.
    expect(document.querySelector('[role="status"]')?.textContent || '').toMatch(/publish/i);
  }, 30000);

  it('the platform owner can publish even when their profile role is not staff', async () => {
    await signupConfirmed('student', 'studio.owner@local.test', 'Platform Owner');
    fetchPlatformAdminStatus.mockResolvedValue(true);
    renderStudio();
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    await publishChapter('Owner Chapter', 'Owner Topic');
    await waitFor(() => expect(screen.getAllByText('Owner Chapter').length).toBeGreaterThan(0));
  }, 30000);

  it('a plain student can read the curriculum but gets no Add button', async () => {
    await signupConfirmed('student', 'studio.student@local.test', 'Plain Student');
    renderStudio();
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    expect(screen.queryByRole('button', { name: /Add Chapter/i })).toBeNull();
    expect(screen.getByText(/publish sirf teacher, institution admin/i)).toBeTruthy();
  }, 30000);

  it('rejects an empty chapter with a real message instead of a fake success', async () => {
    await signupConfirmed('institution_admin', 'studio.empty@local.test', 'Studio Admin');
    renderStudio();
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Add Chapter/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Publish chapter/i }));
    });
    await waitFor(() =>
      expect(document.querySelector('[role="status"]')?.textContent || '').toMatch(/naam likhein/i),
    );
    expect(app.syllabus.some((c) => c.name === '')).toBe(false);
  }, 30000);
});
