/** @vitest-environment jsdom */
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { StudentFeeLedgerEntry } from '../../../types';

const state = vi.hoisted(() => ({
  institution: {
    id: 'inst-1', name: 'Sunrise School', schoolConnectId: 'SC-INS-1',
    enrolledStudents: [], batches: [], studentFeeLedger: [],
  } as any,
  currentUser: { id: 'admin-1', name: 'Shalini Verma', email: 'admin@example.test', role: 'institution_admin', instituteDesignation: 'principal' } as any,
  updateInstitution: vi.fn(),
  recordStudentFeeLedgerEntry: vi.fn((_entry: StudentFeeLedgerEntry): boolean | Promise<boolean> => true),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));

import InstitutionStudentFees from '../InstitutionStudentFees';

const renderFees = (studentId = 'SC-STU-1', studentName = 'Aarav Sen') => render(
  <InstitutionStudentFees
    studentId={studentId}
    studentName={studentName}
    classLevel="Class 10"
    batchName="10-A"
  />,
);

describe('student fee ledger UI', () => {
  beforeEach(() => {
    state.institution = {
      id: 'inst-1', name: 'Sunrise School', schoolConnectId: 'SC-INS-1',
      enrolledStudents: [], batches: [], studentFeeLedger: [],
    };
    state.updateInstitution.mockReset();
    state.recordStudentFeeLedgerEntry.mockReset().mockReturnValue(true);
  });

  it('shows honest empty values instead of guessing a balance', () => {
    renderFees();
    expect(screen.getByText('No fee history recorded')).toBeTruthy();
    expect(screen.getAllByText('Not recorded')).toHaveLength(3);
    expect(screen.getByText('Not calculated')).toBeTruthy();
  });

  it('records a payment with its explicit period and months in the institution ledger', async () => {
    renderFees();
    fireEvent.click(screen.getByRole('button', { name: /Add fee or payment/ }));
    fireEvent.change(screen.getByLabelText('Amount (₹)'), { target: { value: '900' } });
    fireEvent.change(screen.getByLabelText('Payment date'), { target: { value: '2026-04-03' } });
    fireEvent.change(screen.getByLabelText('Period / months'), { target: { value: 'Apr 2026' } });
    fireEvent.change(screen.getByLabelText('Months paid'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Receipt / reference (optional)'), { target: { value: 'RCPT-001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save payment' }));

    await waitFor(() => expect(state.recordStudentFeeLedgerEntry).toHaveBeenCalledTimes(1));
    const recorded = state.recordStudentFeeLedgerEntry.mock.calls[0][0];
    expect(recorded).toMatchObject({
      studentId: 'SC-STU-1', studentName: 'Aarav Sen', classLevel: 'Class 10', batchName: '10-A',
      kind: 'payment', amountInr: 900, period: 'Apr 2026', monthsCovered: 1,
      reference: 'RCPT-001', recordedBy: 'Shalini Verma',
    });
  });

  it('prevents duplicate submissions while the server append is pending', async () => {
    let finishAppend!: (saved: boolean) => void;
    state.recordStudentFeeLedgerEntry.mockReturnValueOnce(new Promise<boolean>((resolve) => { finishAppend = resolve; }));
    renderFees();
    fireEvent.click(screen.getByRole('button', { name: /Add fee or payment/ }));
    fireEvent.change(screen.getByLabelText('Amount (₹)'), { target: { value: '900' } });
    fireEvent.change(screen.getByLabelText('Payment date'), { target: { value: '2026-04-03' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save payment' }));
    const savingButton = screen.getByRole('button', { name: 'Saving…' }) as HTMLButtonElement;
    expect(savingButton.disabled).toBe(true);
    fireEvent.click(savingButton);
    expect(state.recordStudentFeeLedgerEntry).toHaveBeenCalledTimes(1);
    finishAppend(true);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/payment recorded/i));
  });

  it('clears an unsaved draft when the profile changes to a different student', () => {
    const view = renderFees();
    fireEvent.click(screen.getByRole('button', { name: /Add fee or payment/ }));
    fireEvent.change(screen.getByLabelText('Amount (₹)'), { target: { value: '900' } });
    view.rerender(
      <InstitutionStudentFees studentId="SC-STU-2" studentName="Ira Bose" classLevel="Class 9" batchName="9-B" />,
    );
    expect(screen.queryByLabelText('Amount (₹)')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Add fee or payment/ }));
    expect((screen.getByLabelText('Amount (₹)') as HTMLInputElement).value).toBe('');
    expect(screen.getByText(/Add to Ira Bose/)).toBeTruthy();
  });

  it('rejects an amount whose paise precision cannot be represented safely', () => {
    renderFees();
    fireEvent.click(screen.getByRole('button', { name: /Add fee or payment/ }));
    fireEvent.change(screen.getByLabelText('Amount (₹)'), { target: { value: '1000000000000000' } });
    fireEvent.change(screen.getByLabelText('Payment date'), { target: { value: '2026-04-03' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save payment' }));
    expect(screen.getByRole('alert').textContent).toMatch(/recorded accurately to the nearest paise/i);
    expect(state.recordStudentFeeLedgerEntry).not.toHaveBeenCalled();
  });

  it('does not report success when the shared permission guard rejects a record', async () => {
    state.recordStudentFeeLedgerEntry.mockReturnValue(false);
    renderFees();
    fireEvent.click(screen.getByRole('button', { name: /Add fee or payment/ }));
    fireEvent.change(screen.getByLabelText('Amount (₹)'), { target: { value: '900' } });
    fireEvent.change(screen.getByLabelText('Payment date'), { target: { value: '2026-04-03' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save payment' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/could not be saved/i));
  });

  it('does not expose the payment-entry action to designations without C6', () => {
    state.currentUser = { id: 'admin-2', role: 'institution_admin', instituteDesignation: 'administrator' };
    renderFees();
    expect(screen.queryByRole('button', { name: /Add fee or payment/ })).toBeNull();
    expect(screen.queryByText('Payments & balance')).toBeNull();
    state.currentUser = { id: 'admin-1', name: 'Shalini Verma', role: 'institution_admin', instituteDesignation: 'principal' };
  });

  it('keeps its hook order when designation changes into and out of C6', () => {
    const view = renderFees();
    state.currentUser = { id: 'admin-2', role: 'institution_admin', instituteDesignation: 'administrator' };
    view.rerender(
      <InstitutionStudentFees studentId="SC-STU-1" studentName="Aarav Sen" classLevel="Class 10" batchName="10-A" />,
    );
    expect(screen.queryByText('Payments & balance')).toBeNull();

    state.currentUser = { id: 'admin-1', name: 'Shalini Verma', email: 'admin@example.test', role: 'institution_admin', instituteDesignation: 'principal' };
    view.rerender(
      <InstitutionStudentFees studentId="SC-STU-1" studentName="Aarav Sen" classLevel="Class 10" batchName="10-A" />,
    );
    expect(screen.getByText('Payments & balance')).toBeTruthy();
  });
});
