/** @vitest-environment jsdom */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const state = vi.hoisted(() => ({
  institution: {
    id: 'inst-1',
    name: 'Sunrise School',
    enrolledStudents: [],
    batches: [],
    studentFeeLedger: [{
      id: 'private-payment',
      studentId: 'SC-STU-1',
      studentName: 'Aarav Sen',
      kind: 'payment',
      amountInr: 900,
      date: '2026-10-01',
      recordedAt: '2026-10-01T10:00:00.000Z',
    }],
  } as any,
  currentUser: { id: 'office-1', role: 'institution_admin', instituteDesignation: 'administrator' } as any,
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state, useOptionalApp: () => state }));

import InstitutionPayments from '../InstitutionPayments';

describe('institution payments authorization', () => {
  beforeEach(() => {
    state.currentUser = { id: 'office-1', role: 'institution_admin', instituteDesignation: 'administrator' };
  });

  it('does not mount student fee details for a designation without C6', () => {
    render(<InstitutionPayments />);
    expect(screen.getByText('Payments access restricted')).toBeTruthy();
    expect(screen.queryByText('Aarav Sen')).toBeNull();
    expect(screen.queryByText('₹900')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull();
  });
});
