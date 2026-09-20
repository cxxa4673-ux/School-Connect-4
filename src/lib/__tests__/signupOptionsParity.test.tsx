/**
 * @vitest-environment jsdom
 *
 * The Create Account card must offer the SAME choices as the onboarding
 * wizard — a candidate who signs up with e-mail must not get a shorter list
 * of exams / classes than one who arrives through Google onboarding.
 */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const ctx = {
  loginAccount: vi.fn(),
  registerAccount: vi.fn(async () => ({ ok: true, needsConfirmation: true })),
  loginWithGoogle: vi.fn(),
  applyAuthResult: vi.fn(),
  availableExams: ['JEE Main', 'JEE Advanced', 'NEET UG', 'SSC CGL', 'UPSC CSE', 'CBSE Class 12', 'CBSE Class 10', 'NDA / CDS'],
  classes: ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Dropper Batch', 'Graduate / Other'],
};
vi.mock('../../context/AppContext', () => ({ useApp: () => ctx, useOptionalApp: () => ctx }));
vi.mock('../../services/analytics', () => ({ trackEvent: vi.fn(), initAnalytics: vi.fn() }));

import { AuthCard } from '../../components/auth/AuthCard';

const optionsOf = (label: string) =>
  Array.from((screen.getByLabelText(label) as HTMLSelectElement).options).map((o) => o.value);

const pickRole = (label: string) => fireEvent.click(screen.getByRole('radio', { name: label }));

afterEach(cleanup);

describe('sign-up card offers the onboarding choices', () => {
  it('student: all eight exams and Class 6 → 12 + Dropper + Graduate', () => {
    render(<AuthCard />);
    expect(optionsOf('Target exam')).toEqual(ctx.availableExams);
    expect(optionsOf('Class')).toEqual(ctx.classes);
    // Defaults stay sensible.
    expect((screen.getByLabelText('Target exam') as HTMLSelectElement).value).toBe('JEE Main');
    expect((screen.getByLabelText('Class') as HTMLSelectElement).value).toBe('Class 12');
  });

  it('teacher: subject select + credentials; parent: child ID box; no student fields', () => {
    render(<AuthCard />);
    pickRole('Teacher');
    expect(optionsOf('Teaching subject')).toEqual(['Physics', 'Chemistry', 'Mathematics', 'Biology']);
    expect(screen.getByLabelText('Qualifications')).toBeTruthy();
    expect(screen.getByLabelText('Experience')).toBeTruthy();
    expect(screen.queryByLabelText('Target exam')).toBeNull();
    expect(screen.queryByLabelText('Class')).toBeNull();

    pickRole('Parent');
    expect(screen.getByLabelText("Child's School-Connect ID")).toBeTruthy();
    expect(screen.queryByLabelText('Teaching subject')).toBeNull();
  });

  it('institution: type + designation selects, and no student class field leaks in', () => {
    render(<AuthCard />);
    fireEvent.click(screen.getByRole('button', { name: /Institution/ }));
    expect(optionsOf('Institution type')).toEqual(['School', 'Coaching Institute', 'Tuition Center']);
    expect(optionsOf('Your designation')).toEqual(['Principal', 'Director', 'Coordinator', 'Administrator', 'Owner']);
    expect(screen.getByLabelText('City')).toBeTruthy();
    expect(screen.getByLabelText('Established year')).toBeTruthy();
    expect(screen.queryByLabelText('Class')).toBeNull();
    expect(screen.queryByLabelText('Target exam')).toBeNull();
  });

  it('falls back to the full lists when the context lists are empty', () => {
    const saved = { exams: ctx.availableExams, classes: ctx.classes };
    ctx.availableExams = [];
    ctx.classes = [];
    try {
      render(<AuthCard />);
      expect(optionsOf('Target exam')).toEqual(saved.exams);
      expect(optionsOf('Class')).toEqual(saved.classes);
    } finally {
      ctx.availableExams = saved.exams;
      ctx.classes = saved.classes;
    }
  });
});
