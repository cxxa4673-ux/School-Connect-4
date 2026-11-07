/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { viewFromUrl } from '../viewRoute';
import { isUnknownPublicPathname } from '../../constants/routes';
import {
  contactSupportSchema,
  loginFormSchema,
  signupFormSchema,
  validateWithSchema,
} from '../validationSchemas';
import { useFormDraft } from '../../hooks/useFormDraft';
import { safeApiCall } from '../safeApiClient';
import { Button } from '../../components/ui/Button';
import { EmptyStateCard } from '../../components/features/EmptyStateCard';
import { ServerErrorView } from '../../components/layout/ServerErrorView';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import {
  countThreadsByCategory,
  filterAndSortForumThreads,
} from '../../features/forum';
import { detectIdentifierKind } from '../../features/auth';

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('clean public legal & unknown URL routing', () => {
  it.each([
    ['/privacy-policy', 'privacy'],
    ['/terms-of-service', 'tos'],
    ['/refund-policy', 'refund'],
    ['/contact-us', 'contact'],
    ['/institutes', 'institutes'],
  ])('maps %s to view %s', (pathname, expectedView) => {
    window.history.replaceState(null, '', pathname);
    expect(viewFromUrl()).toBe(expectedView);
    expect(isUnknownPublicPathname(pathname)).toBe(false);
  });

  it('flags nonexistent paths as 404 candidates while keeping root paths valid', () => {
    expect(isUnknownPublicPathname('/')).toBe(false);
    expect(isUnknownPublicPathname('/landing.html')).toBe(false);
    expect(isUnknownPublicPathname('/this-page-does-not-exist')).toBe(true);
  });
});

describe('Zod form validation schemas', () => {
  it('validates login and signup credentials with clear messages', () => {
    expect(validateWithSchema(loginFormSchema, { email: 'bad', password: '123' }).ok).toBe(false);
    expect(
      validateWithSchema(loginFormSchema, { email: 'student@example.com', password: 'password123' }).ok,
    ).toBe(true);
    expect(
      validateWithSchema(signupFormSchema, {
        name: 'Aarav',
        email: 'aarav@example.com',
        password: 'password123',
      }).ok,
    ).toBe(true);
  });

  it('rejects short or malformed contact form messages', () => {
    const bad = validateWithSchema(contactSupportSchema, {
      name: 'A',
      email: 'not-an-email',
      category: 'account',
      message: 'too short',
    });
    expect(bad.ok).toBe(false);
    expect(bad.fieldErrors.name).toBeTruthy();
    expect(bad.fieldErrors.email).toBeTruthy();
    expect(bad.fieldErrors.message).toBeTruthy();
  });
});

describe('useFormDraft — localStorage auto-save with credential scrubbing', () => {
  it('persists non-sensitive fields across remounts and strips password fields', () => {
    const initial = { name: '', email: '', notes: '', password: '' };
    const { result, unmount } = renderHook(() => useFormDraft('test_form', initial));

    act(() => {
      result.current.updateField('name', 'Riya');
      result.current.updateField('email', 'riya@example.com');
      result.current.updateField('notes', 'Need batch transfer');
      result.current.updateField('password', 'SuperSecret123!');
    });

    const raw = localStorage.getItem('sc_draft_test_form') || '';
    expect(raw).toContain('Riya');
    expect(raw).not.toContain('SuperSecret123!');
    unmount();

    const remounted = renderHook(() => useFormDraft('test_form', initial));
    expect(remounted.result.current.values.name).toBe('Riya');
    expect(remounted.result.current.values.password).toBe('');
    expect(remounted.result.current.hasRestoredDraft).toBe(true);
  });
});

describe('Button async double-click prevention', () => {
  it('ignores rapid second clicks while an async handler is in flight', async () => {
    let resolveCall!: () => void;
    const handler = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveCall = resolve;
        }),
    );

    render(<Button variant="primary" onClick={handler}>Submit</Button>);
    const btn = screen.getByRole('button', { name: 'Submit' });

    fireEvent.click(btn);
    fireEvent.click(btn);
    fireEvent.click(btn);

    expect(handler).toHaveBeenCalledTimes(1);
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    expect(btn.getAttribute('aria-busy')).toBe('true');

    await act(async () => {
      resolveCall();
    });

    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('EmptyStateCard, ServerErrorView, and safeApiCall', () => {
  it('renders EmptyStateCard with CTA callback', () => {
    const onCreate = vi.fn();
    render(
      <EmptyStateCard
        title="No tests yet"
        description="Create your first practice test to begin."
        actionLabel="Create Test"
        onAction={onCreate}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create Test' }));
    expect(onCreate).toHaveBeenCalledOnce();
  });

  it('renders 500 ServerErrorView with retry and home actions', () => {
    const onRetry = vi.fn();
    const onHome = vi.fn();
    render(<ServerErrorView error={new Error('boom')} onRetry={onRetry} onGoHome={onHome} />);
    expect(screen.getByText(/500 · Something went wrong/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }));
    fireEvent.click(screen.getByRole('button', { name: /Back to Home/i }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(onHome).toHaveBeenCalledOnce();
  });

  it('wraps fetch failures cleanly in safeApiCall without throwing', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('network down'));
    const res = await safeApiCall('/api/health');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.retryable).toBe(true);
  });
});

describe('feature-driven auth, forum, and shared debounce utilities', () => {
  it('classifies email vs E.164 mobile identifiers accurately', () => {
    expect(detectIdentifierKind('aarav@school.in')).toBe('email');
    expect(detectIdentifierKind('+91 98765 43210')).toBe('phone');
    expect(detectIdentifierKind('short')).toBeNull();
  });

  it('debounces rapid search keystrokes and clears immediately on empty string', () => {
    vi.useFakeTimers();
    try {
      const { result, rerender } = renderHook(
        ({ value }) => useDebouncedValue(value, 250),
        { initialProps: { value: '' } },
      );
      rerender({ value: 'thermodynamics' });
      expect(result.current).toBe('');
      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(result.current).toBe('thermodynamics');

      rerender({ value: '' });
      expect(result.current).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('filters and counts forum threads by category and reply body', () => {
    const sampleThreads = [
      {
        id: 'th-1',
        userId: 'u-1',
        authorName: 'Neha',
        authorAvatar: '',
        authorRole: 'student' as const,
        title: 'Lens maker formula sign doubt',
        body: 'Convex lens focal length in water',
        category: 'Physics' as const,
        tags: ['optics'],
        upvotes: ['u-2'],
        views: 12,
        isPinned: false,
        isResolved: false,
        createdAt: '2026-10-01T10:00:00.000Z',
        updatedAt: '2026-10-01T10:00:00.000Z',
        replies: [],
      },
    ];
    expect(countThreadsByCategory(sampleThreads)).toEqual({ Physics: 1 });
    expect(
      filterAndSortForumThreads(sampleThreads, 'Physics', 'optics', 'recent', 'u-1'),
    ).toHaveLength(1);
    expect(
      filterAndSortForumThreads(sampleThreads, 'Chemistry', 'optics', 'recent', 'u-1'),
    ).toHaveLength(0);
  });
});
