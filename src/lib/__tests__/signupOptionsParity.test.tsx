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
import { NO_EXAM_VALUE } from '../../components/auth/ExamTrackPicker';
import { DEFAULT_CLASS_CATALOG, DEFAULT_EXAM_CATALOG, mergeCatalogWithDefaults } from '../../lib/examCatalog';

const optionsOf = (label: string) =>
  Array.from((screen.getByLabelText(label) as HTMLSelectElement).options).map((o) => o.value);

const pickRole = (label: string) => fireEvent.click(screen.getByRole('radio', { name: label }));

afterEach(cleanup);

describe('sign-up card offers the onboarding choices', () => {
  it('student: the shared exam catalogue (plain dropdown) and Class 1 → 12 + Dropper + Graduate', () => {
    render(<AuthCard />);
    // Same derivation the onboarding page uses: curated catalogue first, then
    // every exam the context offers — nothing from the context list is dropped.
    const exams = optionsOf('Target exam');
    // The catalogue PLUS the school-only answer (`NO_EXAM_VALUE` = ''): exam
    // prep is optional (UserProfile.enrolledExams), so "prepare for nothing but
    // my class" is a first-class choice on both doors, not a missing value.
    expect(exams).toEqual([NO_EXAM_VALUE, ...mergeCatalogWithDefaults(ctx.availableExams, DEFAULT_EXAM_CATALOG)]);
    for (const ex of ctx.availableExams) expect(exams).toContain(ex);
    expect(optionsOf('Class')).toEqual(mergeCatalogWithDefaults(ctx.classes, DEFAULT_CLASS_CATALOG));
    expect(optionsOf('Class').slice(0, 12)).toEqual(DEFAULT_CLASS_CATALOG.slice(0, 12));
    // Defaults stay sensible — and the exam default is now "none chosen":
    // pre-selecting JEE Main is what put a school-only student on an entrance
    // track they never picked.
    expect((screen.getByLabelText('Target exam') as HTMLSelectElement).value).toBe(NO_EXAM_VALUE);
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

  it('institution: type + the role picker, and no student class field leaks in', () => {
    render(<AuthCard />);
    fireEvent.click(screen.getByRole('button', { name: /Institution/ }));
    expect(optionsOf('Institution type')).toEqual(['School', 'Coaching Institute', 'Tuition Center']);
    // ONE control answers "what are you in this institute": the role picker.
    // There is no second "Your designation" dropdown beside it — two controls
    // asking the same question let a person answer "Coordinator by role,
    // Director by title", and only the role had any power behind it.
    expect(screen.queryByLabelText('Your designation')).toBeNull();
    expect(screen.getByLabelText('City')).toBeTruthy();
    expect(screen.getByLabelText('Established year')).toBeTruthy();
    expect(screen.queryByLabelText('Class')).toBeNull();
    expect(screen.queryByLabelText('Target exam')).toBeNull();
  });

  it('institution: the title on the profile FOLLOWS the role, never contradicts it', () => {
    render(<AuthCard />);
    fireEvent.click(screen.getByRole('button', { name: /Institution/ }));
    const title = () => screen.getByText((_, el) =>
      el instanceof HTMLElement && el.hasAttribute('data-designation-title')
    ).textContent;
    // The default role is a legacy principal.
    expect(title()).toBe('Principal');
    fireEvent.change(screen.getByLabelText('Your role in this institute'), { target: { value: 'coordinator' } });
    expect(title()).toBe('Coordinator');
    fireEvent.change(screen.getByLabelText('Your role in this institute'), { target: { value: 'director' } });
    expect(title()).toBe('Director');
    fireEvent.change(screen.getByLabelText('Your role in this institute'), { target: { value: 'teacher' } });
    expect(title()).toBe('Teacher');
  });

  it('institution: asks which role the account has inside the institute', () => {
    render(<AuthCard />);
    fireEvent.click(screen.getByRole('button', { name: /Institution/ }));
    // The founder shape: a teacher who runs the place. The six designations
    // are offered in a single dropdown, and the teaching fields only appear
    // for the founder.
    const roleSelect = screen.getByLabelText('Your role in this institute') as HTMLSelectElement;
    const labels = Array.from(roleSelect.options).map((o) => o.textContent || '');
    // The six designations, each with what it opens. A NON-teaching one and a
    // TEACHING one must both be offered — that pair is the whole feature: the
    // tuition owner picks the teaching one and gets both portals.
    expect(labels.some((l) => l.includes('Principal'))).toBe(true);
    expect(labels.some((l) => l.includes('Teacher / Owner-Teacher'))).toBe(true);
    expect(labels.some((l) => l.includes('Academic Coordinator'))).toBe(true);
    // A plain admin does not teach, so no subject field leaks in.
    expect(screen.queryByLabelText('Teaching subject')).toBeNull();
    fireEvent.change(roleSelect, { target: { value: 'teacher' } });
    expect(optionsOf('Teaching subject')).toEqual(['Physics', 'Chemistry', 'Mathematics', 'Biology']);
    expect(screen.getByLabelText('Qualifications')).toBeTruthy();
    expect(screen.getByLabelText('Experience')).toBeTruthy();
  });

  it('falls back to the full lists when the context lists are empty', () => {
    const saved = { exams: ctx.availableExams, classes: ctx.classes };
    ctx.availableExams = [];
    ctx.classes = [];
    try {
      render(<AuthCard />);
      expect(optionsOf('Target exam')).toEqual([NO_EXAM_VALUE, ...DEFAULT_EXAM_CATALOG]);
      expect(optionsOf('Class')).toEqual(DEFAULT_CLASS_CATALOG);
    } finally {
      ctx.availableExams = saved.exams;
      ctx.classes = saved.classes;
    }
  });
});
