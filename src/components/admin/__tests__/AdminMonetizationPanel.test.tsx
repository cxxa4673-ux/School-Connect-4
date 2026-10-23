/** @vitest-environment jsdom */
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { AdminMonetizationPanel } from '../AdminMonetizationPanel';
import { loadMonetizationConfig } from '../../../services/monetizationService';

const state = vi.hoisted(() => ({
  currentUser: {
    id: 'owner-1',
    name: 'Platform Owner',
    email: 'owner@schoolconnect.in',
    role: 'institution_admin',
    accountType: 'independent',
    schoolConnectId: 'SC-ADM-0001',
    avatar: '',
  },
  institution: {
    id: 'inst-demo-1',
    name: 'Allen Star Academy',
    type: 'Coaching' as const,
    schoolConnectId: 'SC-INS-1001',
    logo: '',
    city: 'Kota',
    contactEmail: 'contact@allenstar.in',
    contactPhone: '9876543210',
    totalStudents: 200,
    totalTeachers: 15,
    establishedYear: 2015,
    batches: [],
    teachers: [],
    enrolledStudents: [
      { id: 'stu-1', name: 'Riya Verma', batch: 'B1', accuracy: '85%', status: 'Active', schoolConnectId: 'SC-STU-4821' },
      { id: 'stu-2', name: 'Karan Mehta', batch: 'B1', accuracy: '76%', status: 'Active', schoolConnectId: 'SC-STU-4822' },
    ],
  },
  tests: [],
  testAttempts: [],
  questions: [],
}));

vi.mock('../../../context/AppContext', () => ({
  useApp: () => state,
}));

describe('AdminMonetizationPanel (2-Tab + 3-Section Live Pricing Studio)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Tab 1 (Independent Plans Manager) with Sections 1A, 1B, 1C and publishes live price changes', () => {
    render(<AdminMonetizationPanel />);

    // Sub-tabs 1A, 1B, 1C are visible
    expect(screen.getByRole('button', { name: /1A · Student 3-in-1 Pro Pass/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /1B · Independent Teacher Plan/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /1C · All 24 Features & Global Quotas/i })).toBeTruthy();

    // Update Senior 1 Year selling price from ₹199 to ₹219
    const priceInput = screen.getByLabelText('senior_1y live price') as HTMLInputElement;
    expect(priceInput.value).toBe('199');
    fireEvent.change(priceInput, { target: { value: '219' } });

    fireEvent.click(screen.getByRole('button', { name: /Publish Live Changes/i }));

    const saved = loadMonetizationConfig();
    expect(saved.independentPlans.find((p) => p.id === 'senior_1y')?.priceInr).toBe(219);

    // Switch to Section 1B & Section 1C
    fireEvent.click(screen.getByRole('button', { name: /1B · Independent Teacher Plan/i }));
    expect(screen.getByText(/Section 1B · Independent Teacher Plan/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /1C · All 24 Features & Global Quotas/i }));
    expect(screen.getByText(/Section 1C · Complete 24-Feature Master List/i)).toBeTruthy();
  });

  it('switches to Tab 2 (Dependent School / Institute Manager) and navigates all 3 sections', () => {
    render(<AdminMonetizationPanel />);

    fireEvent.click(screen.getByRole('button', { name: /Tab 2 · Dependent School \/ Institute Manager/i }));

    // Section 1: Standard School Slabs & Live Pricing
    expect(screen.getByText(/Section 1 · Standard School & Coaching Slabs/i)).toBeTruthy();
    const slabInput = screen.getByLabelText('slab_1_small track2 yearly') as HTMLInputElement;
    expect(slabInput.value).toBe('179');
    fireEvent.change(slabInput, { target: { value: '189' } });

    // Switch to Section 2: Custom School Builder & Seats (SC-INS ID)
    fireEvent.click(screen.getByRole('button', { name: /Section 2 · Custom School Builder & Seats/i }));
    expect(screen.getByTestId('dependent-section-custom-builder')).toBeTruthy();

    // Switch to Section 3: Institute Usage X-Ray & Smart Offers
    fireEvent.click(screen.getByRole('button', { name: /Section 3 · Institute Usage X-Ray & Smart Offers/i }));
    expect(screen.getByTestId('dependent-section-usage-xray')).toBeTruthy();
    expect(screen.getByText(/Section 3 · Institute Service Usage X-Ray/i)).toBeTruthy();

    // Click 1-Click Apply Offer in Custom Builder -> switches to Section 2
    const applyBtns = screen.getAllByRole('button', { name: /Apply Offer in Custom Builder/i });
    expect(applyBtns.length).toBeGreaterThan(0);
    fireEvent.click(applyBtns[0]);
    expect(screen.getByTestId('dependent-section-custom-builder')).toBeTruthy();
  });
});
