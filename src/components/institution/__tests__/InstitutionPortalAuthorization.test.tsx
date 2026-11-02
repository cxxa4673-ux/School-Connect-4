/** @vitest-environment jsdom */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const state = vi.hoisted(() => ({
  currentUser: { id: 'office-1', role: 'institution_admin', instituteDesignation: 'administrator' } as any,
  institution: { id: 'inst-1', name: 'Sunrise School', schoolConnectId: 'SC-INS-1', batches: [], enrolledStudents: [], enrolledTeachers: [] } as any,
  tests: [],
  setCurrentView: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../InstitutionPortalShell', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('../InstitutionOverview', () => ({ default: () => <div>Safe overview</div> }));
vi.mock('../InstitutionPayments', () => ({ default: () => <div>Private payment ledger</div> }));

import InstitutionPortal from '../InstitutionPortal';

describe('institution portal capability rendering', () => {
  it('never renders a protected tab for a designation that lacks its capability, even on a deep link', () => {
    render(<InstitutionPortal initialTab="payments" />);
    expect(screen.getByText('Safe overview')).toBeTruthy();
    expect(screen.queryByText('Private payment ledger')).toBeNull();
  });
});
