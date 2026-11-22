/**
 * @vitest-environment jsdom
 *
 * Paid-plan ads are for INDEPENDENT accounts only.
 *
 * The school buys a dependent (school-linked) student's seat, so the Pro Pass
 * CTA, the paid plan cards / AI Booster, the Class-8→9 upgrade upsell and the
 * Institute Plans price grid must not be put in front of them. Their status
 * header, AI quota strip, BYOK key and existing-pass receipts stay — those are
 * account facts, not an ad.
 *
 * The regression this pins: gating on `eff.schoolActiveAndLicensed` alone left
 * the whole ad visible for school-linked students whose seat was on hold or
 * whose license was not running, and the "Institute Plans — Always Visible"
 * grid was shown to everybody.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createDefaultUserSubscription, DEFAULT_MONETIZATION_CONFIG } from '../../../lib/monetization';
import { isIndependentAccount } from '../../../lib/trackRules';

const state = vi.hoisted(() => ({
  currentUser: {} as any,
  institution: null as any,
  eff: {} as any,
  config: {} as any,
  trackPlanView: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../services/monetizationService', () => ({
  loadMonetizationConfig: () => state.config,
  getEffectiveUserSubscription: () => state.eff,
  activateIndependentPlan: vi.fn(() => ({ ok: true, message: 'ok', subscription: createDefaultUserSubscription('u') })),
  upgradeJuniorToSeniorPass: vi.fn(),
  purchaseAiBoosterPack: vi.fn(),
  checkAndConsumeAiQuota: () => ({
    allowed: true, usingByok: false, dailyUsed: 0, dailyLimit: 10,
    monthlyUsed: 0, monthlyLimit: 100, boosterRemaining: 0,
  }),
  getCommunityKey: () => '',
  trackPlanView: (planId: string) => state.trackPlanView(planId),
  recordPlanPayment: vi.fn(),
  MONETIZATION_CHANGED_EVENT: 'monetization:changed',
}));
vi.mock('../../../services/payments', () => ({ getActiveGateway: () => ({ id: 'manual', label: 'Manual' }) }));
vi.mock('../../../services/planCheckoutService', () => ({
  planCheckoutAvailable: () => false,
  planCheckoutMode: () => 'offline',
  createUpiPlanIntent: vi.fn(),
  purchasePlanOnline: vi.fn(),
  waitForUpiPlanPayment: vi.fn(async () => ({ paid: false })),
}));
vi.mock('../../../services/byokKeyService', () => ({
  verifyAndSaveByokKey: vi.fn(),
  retestSavedByokKey: vi.fn(),
}));
vi.mock('../../../lib/userFacingError', () => ({
  userFacingMessage: (_raw: string, fallback: string) => fallback,
}));

import { PlanEntitlementBanner } from '../PlanEntitlementBanner';

const independentStudent = () => ({
  id: 'stu-1',
  name: 'Riya',
  email: 'riya@example.com',
  role: 'student',
  // NOTE: a student who joined a school LATER keeps this signup-time value.
  accountType: 'independent',
  schoolConnectId: 'SC-STU-1',
  standardClass: 'Class 12',
});

const freeEff = () => ({
  subscription: { ...createDefaultUserSubscription('stu-1'), lastPayment: null },
  isSchoolLinked: false,
  seatStatus: 'none',
  schoolActiveAndLicensed: false,
  license: null,
  hasFullProAccess: false,
});

const expectNoPaidAds = () => {
  expect(screen.queryByRole('button', { name: /Unlock 3-in-1 Pro Pass/i })).toBeNull();
  expect(screen.queryByRole('button', { name: /Extend \/ Manage Pass/i })).toBeNull();
  expect(screen.queryByText(/Institute Plans \(A \/ B \/ C\)/i)).toBeNull();
  expect(screen.queryByText(/Unlock for ₹/i)).toBeNull();
  expect(screen.queryByText(/Personal Pro Pass/i)).toBeNull();
  expect(screen.queryByText(/upgrade to Pro Pass/i)).toBeNull();
  expect(screen.queryByRole('button', { name: /Pay ₹.*Difference & Upgrade/i })).toBeNull();
};

beforeEach(() => {
  cleanup();
  state.currentUser = independentStudent();
  state.institution = null;
  state.eff = freeEff();
  state.config = DEFAULT_MONETIZATION_CONFIG;
  state.trackPlanView.mockClear();
});

afterEach(cleanup);

describe('independence is read from the live school link, not signup-time accountType', () => {
  it('is independent only without a school link (and the "indep" placeholder is not a school)', () => {
    expect(isIndependentAccount({ role: 'student', accountType: 'independent', institutionId: undefined })).toBe(true);
    expect(isIndependentAccount({ role: 'student', accountType: 'independent', institutionId: 'indep' })).toBe(true);
    // The exact stale-profile case: joined a school after signing up.
    expect(isIndependentAccount({ role: 'student', accountType: 'independent', institutionId: 'SC-INS-9001' })).toBe(false);
    // A pending institute account is dependent even before institutionId lands.
    expect(isIndependentAccount({ role: 'student', accountType: 'institution', institutionId: undefined })).toBe(false);
  });
});

describe('independent accounts see the paid plans', () => {
  it('shows the Pro Pass CTA, the school plans grid and the plan picker', () => {
    render(<PlanEntitlementBanner />);

    expect(screen.getByTestId('plan-entitlement-banner')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Unlock 3-in-1 Pro Pass/i })).toBeTruthy();
    expect(screen.getByText(/Institute Plans \(A \/ B \/ C\)/i)).toBeTruthy();
    // Non-paid account controls stay: BYOK is a free personal AI key.
    expect(screen.getByRole('button', { name: /Use Own AI Key/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Unlock 3-in-1 Pro Pass/i }));
    expect(screen.getByText(/Senior 3-in-1 Pro Pass/i)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Unlock for ₹/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /AI Booster Credits/i })).toBeTruthy();
    expect(state.trackPlanView).toHaveBeenCalled();
  });

  it("treats the 'indep' placeholder institution as independent", () => {
    state.currentUser = { ...independentStudent(), institutionId: 'indep' };
    render(<PlanEntitlementBanner />);
    expect(screen.getByRole('button', { name: /Unlock 3-in-1 Pro Pass/i })).toBeTruthy();
  });
});

describe('dependent (school-linked) students see no paid-plan ad', () => {
  it('an active campus seat keeps the status header and quotas but drops every price/CTA', () => {
    state.currentUser = { ...independentStudent(), institutionId: 'SC-INS-9001', institutionName: 'Sunrise School' };
    state.eff = {
      ...freeEff(),
      isSchoolLinked: true,
      seatStatus: 'active',
      schoolActiveAndLicensed: true,
      hasFullProAccess: true,
      license: { institutionName: 'Sunrise School' },
    };
    render(<PlanEntitlementBanner />);

    expect(screen.getByText(/Covered by Sunrise School/i)).toBeTruthy();
    expect(screen.getByText(/AI Chat:/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Use Own AI Key/i })).toBeTruthy();
    expectNoPaidAds();
    expect(state.trackPlanView).not.toHaveBeenCalled();
  });

  it('an on-hold seat is told to ask the school admin, not to buy a Personal Pro Pass', () => {
    state.currentUser = { ...independentStudent(), institutionId: 'SC-INS-9001' };
    state.eff = {
      ...freeEff(),
      isSchoolLinked: true,
      seatStatus: 'hold',
      license: { institutionName: 'Sunrise School' },
    };
    render(<PlanEntitlementBanner />);

    expect(screen.getByText(/School Seat On-Hold/i)).toBeTruthy();
    expect(screen.getByText(/Your school buys your subscription/i)).toBeTruthy();
    expectNoPaidAds();
  });

  it('a school-linked student with no license running is still not upsold', () => {
    state.currentUser = { ...independentStudent(), institutionId: 'SC-INS-9001' };
    state.eff = { ...freeEff(), isSchoolLinked: true, seatStatus: 'active', license: { institutionName: 'Sunrise School' } };
    render(<PlanEntitlementBanner />);
    expect(screen.getByText(/School-Managed Seat/i)).toBeTruthy();
    expectNoPaidAds();
  });

  it('an institute account is dependent even before institutionId is stamped', () => {
    state.currentUser = { ...independentStudent(), accountType: 'institution' };
    state.eff = { ...freeEff(), license: null };
    render(<PlanEntitlementBanner />);
    expectNoPaidAds();
  });

  it('never tracks a plan impression for a dependent student', () => {
    state.currentUser = { ...independentStudent(), institutionId: 'SC-INS-9001' };
    state.eff = { ...freeEff(), isSchoolLinked: true, license: { institutionName: 'Sunrise School' } };
    render(<PlanEntitlementBanner />);
    expect(state.trackPlanView).not.toHaveBeenCalled();
  });
});

describe('teachers follow the same rule', () => {
  it('an independent teacher keeps the school plans grid and the connect CTA', () => {
    state.currentUser = { ...independentStudent(), role: 'teacher' };
    render(<PlanEntitlementBanner />);
    expect(screen.getByText(/Institute Plans \(A \/ B \/ C\)/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Connect to Institution for Full Access/i })).toBeTruthy();
  });

  it('a school-linked teacher gets no plan ads', () => {
    state.currentUser = { ...independentStudent(), role: 'teacher', institutionId: 'SC-INS-9001' };
    render(<PlanEntitlementBanner />);
    expect(screen.queryByText(/Institute Plans \(A \/ B \/ C\)/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Connect to Institution for Full Access/i })).toBeNull();
  });
});
