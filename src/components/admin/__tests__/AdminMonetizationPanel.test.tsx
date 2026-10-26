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

describe('AdminMonetizationPanel (Live Pricing Studio)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the Student Plans tab with both bands and the 24-feature list, and publishes a live price change', () => {
    render(<AdminMonetizationPanel />);

    // The studio ships two primary tabs (Student | School·Institute). The old
    // 1A/1B/1C sub-tabs these assertions used to query were folded into the
    // Student tab, so a query on them could only ever fail — the sections are
    // stacked instead of tabbed now.
    expect(screen.getByRole('button', { name: /Student Plans/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /School \/ Institute/i })).toBeTruthy();

    // Both student bands and the 24-feature quota section are on screen.
    expect(screen.getByText(/Junior Pro Pass \(Class 1–8\)/i)).toBeTruthy();
    expect(screen.getByText(/Senior Pro Pass \(Class 9–12 & Dropper\)/i)).toBeTruthy();
    expect(screen.getByText(/Section 1C · Complete 24-Feature Master List/i)).toBeTruthy();

    // Update Senior 1 Year selling price from ₹199 to ₹219 and publish.
    const priceInput = screen.getByLabelText('senior_1y live price') as HTMLInputElement;
    expect(priceInput.value).toBe('199');
    fireEvent.change(priceInput, { target: { value: '219' } });

    fireEvent.click(screen.getByRole('button', { name: /Publish Live Changes/i }));

    const saved = loadMonetizationConfig();
    expect(saved.independentPlans.find((p) => p.id === 'senior_1y')?.priceInr).toBe(219);
  });

  it('switches to the School / Institute tab and walks all three sections', () => {
    render(<AdminMonetizationPanel />);

    fireEvent.click(screen.getByRole('button', { name: /School \/ Institute/i }));

    // Section 1 — standard slabs (live fixed rates).
    expect(screen.getByTestId('dependent-section-standard-slabs')).toBeTruthy();
    const slabInput = screen.getByLabelText('Plan A yearly price') as HTMLInputElement;
    expect(slabInput.value).toBe('499');
    fireEvent.change(slabInput, { target: { value: '549' } });
    expect((screen.getByLabelText('Plan A yearly price') as HTMLInputElement).value).toBe('549');

    // Section 2 — custom school builder (SC-INS lookup).
    fireEvent.click(screen.getByRole('button', { name: /Section 2 · Custom School Builder/i }));
    expect(screen.getByTestId('dependent-section-custom-builder')).toBeTruthy();
    expect(screen.getByLabelText(/Enter School-Connect Institution ID/i)).toBeTruthy();

    // Section 3 — usage X-ray & smart offers.
    fireEvent.click(screen.getByRole('button', { name: /Section 3 · Institute Usage X-Ray/i }));
    expect(screen.getByTestId('dependent-section-usage-xray')).toBeTruthy();
    expect(screen.getByText(/Section 3 · Institute Service Usage X-Ray/i)).toBeTruthy();

    // Section 1's school cards are gone while another section is open.
    expect(screen.queryByTestId('dependent-section-standard-slabs')).toBeNull();
  });
});
