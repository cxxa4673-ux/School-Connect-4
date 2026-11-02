import {
  AI_BOOSTER_PLAN_ID,
  FREE_USAGE_PLAN_ID,
  DEFAULT_MONETIZATION_CONFIG,
  createDefaultUserSubscription,
  ensureInstitutionLicense,
  mutateInstitutionSeatState,
  syncSubscriptionWithSchoolSeat,
  bandForClass,
  type ByokKeyStatus,
  type CommunityKeyEntry,
  type PlanAnalyticsEntry,
  type PlanAnalyticsSummary,
  type PlatformEarningsSummary,
  type InstitutionLicenseConfig,
  type OfflinePaymentRecord,
  type SeatTopUpRequest,
  type PlatformMonetizationConfig,
  type StudentSeatStatus,
  type UserSubscriptionState,
} from '../lib/monetization';
import type { Institution, UserProfile } from '../types';
import { dateInAppZone } from '../lib/appDate';
import { GEMINI_KEY_REFUSED, isGeminiKey } from '../lib/geminiKey';
import { getRoleFromId, isValidIdFormat, roleTokenToUserRole } from '../lib/validate';

const CONFIG_STORAGE_KEY = 'sc_monetization_config_v3';
const SUB_STORAGE_PREFIX = 'sc_user_subscription_v3_';
const AI_EXPLAIN_CACHE_KEY = 'sc_global_pyq_ai_cache_v1';
export const MONETIZATION_CHANGED_EVENT = 'sc:monetization-changed';

function emitChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MONETIZATION_CHANGED_EVENT));
  }
}

export function loadMonetizationConfig(): PlatformMonetizationConfig {
  if (typeof window === 'undefined') return DEFAULT_MONETIZATION_CONFIG;
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_MONETIZATION_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PlatformMonetizationConfig>;
    return {
      ...DEFAULT_MONETIZATION_CONFIG,
      ...parsed,
      independentPlans:
        Array.isArray(parsed.independentPlans) && parsed.independentPlans.length > 0
          ? parsed.independentPlans.map((p) => ({ ...p, enabled: p.enabled ?? true }))
          : DEFAULT_MONETIZATION_CONFIG.independentPlans,
      schoolPlans:
        Array.isArray(parsed.schoolPlans) && parsed.schoolPlans.length > 0
          ? parsed.schoolPlans.map((p) => ({ ...p, enabled: p.enabled ?? true }))
          : DEFAULT_MONETIZATION_CONFIG.schoolPlans,
      globalQuotas: {
        ...DEFAULT_MONETIZATION_CONFIG.globalQuotas,
        ...(parsed.globalQuotas || {}),
      },
      institutionLicenses: {
        ...DEFAULT_MONETIZATION_CONFIG.institutionLicenses,
        ...(parsed.institutionLicenses || {}),
      },
      communityByokKeys: Array.isArray(parsed.communityByokKeys)
        ? parsed.communityByokKeys.map(normalizeKeyEntry)
        : DEFAULT_MONETIZATION_CONFIG.communityByokKeys,
      planAnalytics: Array.isArray(parsed.planAnalytics)
        ? parsed.planAnalytics.map(normalizePlanAnalyticsEntry)
        : DEFAULT_MONETIZATION_CONFIG.planAnalytics,
    };
  } catch {
    return DEFAULT_MONETIZATION_CONFIG;
  }
}

/**
 * Normalize a stored PlanAnalyticsEntry.
 *
 * These rows arrive from three places that can all be older or hand-edited: the
 * `sc_plan_analytics_v1` localStorage log, the monetization config blob, and the
 * server copy of that blob. `loadMonetizationConfig` only checked
 * `Array.isArray`, so a row missing `revenueInr` made every earnings total
 * `NaN` — the admin console showed "₹NaN" as platform revenue — and a row
 * missing `date` threw inside the monthly trend (`e.date.slice`), which is where
 * the whole earnings tab renders.
 */
export function normalizePlanAnalyticsEntry(raw: Partial<PlanAnalyticsEntry> | null | undefined): PlanAnalyticsEntry {
  const row = (raw || {}) as Partial<PlanAnalyticsEntry>;
  const num = (value: unknown): number => {
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const date = typeof row.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date) ? row.date : '';
  return {
    planId: typeof row.planId === 'string' ? row.planId : '',
    // An undated row is kept (its money still counts) but sorts first and never
    // contributes a bogus month bucket.
    date,
    freeUsersSeen: num(row.freeUsersSeen),
    freeUsersStarted: num(row.freeUsersStarted),
    purchases: num(row.purchases),
    revenueInr: num(row.revenueInr),
    refundsInr: num(row.refundsInr),
    upgradesFromFree: num(row.upgradesFromFree),
  };
}

/** Normalize a stored CommunityKeyEntry to ensure all fields exist. */
function normalizeKeyEntry(raw: Partial<CommunityKeyEntry>): CommunityKeyEntry {
  const today = dateInAppZone();
  return {
    key: raw.key || '',
    contributorId: raw.contributorId || 'unknown',
    contributorName: raw.contributorName || 'Unknown',
    dailyLimit: raw.dailyLimit || 100,
    dailyUsed: raw.dailyUsed || 0,
    dailyResetDate: raw.dailyResetDate || today,
    status: raw.status || 'active',
    cooldownSince: raw.cooldownSince,
    recallAttempted: raw.recallAttempted || false,
    // Proof travels with the entry: without this the flag was written on save
    // and silently dropped on the next read, so the pool could never tell a key
    // that really answered Google from one nobody has ever tested.
    verified: raw.verified,
  };
}

export function saveMonetizationConfig(next: PlatformMonetizationConfig, syncToServer = true): PlatformMonetizationConfig {
  const stamped: PlatformMonetizationConfig = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      /* storage quota fallback */
    }
  }
  emitChanged();
  // Only sync to server if explicitly requested. Most callers that need server
  // sync already fire their own specific endpoint (e.g., /api/institution/license/:code).
  // The platform-admin config endpoint returns 403 for non-platform-admins.
  if (syncToServer && typeof fetch === 'function') {
    void fetch('/api/platform-admin/monetization/config', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: stamped }),
    }).catch(() => {});
  }
  return stamped;
}

export async function syncMonetizationConfigFromServer(): Promise<PlatformMonetizationConfig> {
  try {
    const res = await fetch('/api/monetization/config');
    if (res.ok) {
      const data = await res.json();
      if (data?.config && typeof data.config === 'object') {
        const current = loadMonetizationConfig();
        const serverTime = Date.parse(data.config.updatedAt || '');
        const localTime = Date.parse(current.updatedAt || '');
        if (!Number.isFinite(localTime) || (Number.isFinite(serverTime) && serverTime > localTime)) {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(data.config));
          }
          emitChanged();
          return data.config as PlatformMonetizationConfig;
        }
      }
    }
  } catch {
    /* local fallback */
  }
  return loadMonetizationConfig();
}

export function loadUserSubscription(userId: string): UserSubscriptionState {
  const cleanId = userId || 'anon';
  if (typeof window === 'undefined') return createDefaultUserSubscription(cleanId);
  try {
    const raw = window.localStorage.getItem(`${SUB_STORAGE_PREFIX}${cleanId}`);
    if (!raw) return createDefaultUserSubscription(cleanId);
    const parsed = JSON.parse(raw) as Partial<UserSubscriptionState>;
    const base = createDefaultUserSubscription(cleanId);
    // Same day/month keys the default state writes (Asia/Kolkata), so the
    // counters reset when the student's own day changes — not at 05:30 IST.
    const today = dateInAppZone();
    const month = today.slice(0, 7);

    const dailyUsage =
      parsed.dailyUsage?.date === today
        ? { ...base.dailyUsage, ...parsed.dailyUsage }
        : base.dailyUsage;
    const monthlyUsage =
      parsed.monthlyUsage?.month === month
        ? { ...base.monthlyUsage, ...parsed.monthlyUsage }
        : base.monthlyUsage;
    const byokDailyUsage =
      parsed.byokDailyUsage?.date === today
        ? { ...base.byokDailyUsage, ...parsed.byokDailyUsage }
        : base.byokDailyUsage;
    const byokMonthlyUsage =
      parsed.byokMonthlyUsage?.month === month
        ? { ...base.byokMonthlyUsage, ...parsed.byokMonthlyUsage }
        : base.byokMonthlyUsage;
    const campusByokDailyUsage =
      parsed.campusByokDailyUsage?.date === today
        ? { ...base.campusByokDailyUsage, ...parsed.campusByokDailyUsage }
        : base.campusByokDailyUsage;
    const campusByokMonthlyUsage =
      parsed.campusByokMonthlyUsage?.month === month
        ? { ...base.campusByokMonthlyUsage, ...parsed.campusByokMonthlyUsage }
        : base.campusByokMonthlyUsage;

    return {
      ...base,
      ...parsed,
      userId: cleanId,
      dailyUsage,
      monthlyUsage,
      byokDailyUsage,
      byokMonthlyUsage,
      campusByokDailyUsage,
      campusByokMonthlyUsage,
    };
  } catch {
    return createDefaultUserSubscription(cleanId);
  }
}

export function saveUserSubscription(
  sub: UserSubscriptionState,
  silent = false,
): UserSubscriptionState {
  const stamped: UserSubscriptionState = {
    ...sub,
    lastActiveAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${SUB_STORAGE_PREFIX}${sub.userId}`, JSON.stringify(stamped));
    } catch {
      /* ignore storage errors */
    }
  }
  if (!silent) {
    emitChanged();
  }
  return stamped;
}

/**
 * Determine whether a student currently has an Active seat in their linked institution.
 */
export function getStudentInstitutionSeatStatus(
  user: Pick<UserProfile, 'id' | 'schoolConnectId' | 'institutionId' | 'role'>,
  institution: Institution | null | undefined,
  config: PlatformMonetizationConfig,
): {
  isSchoolLinked: boolean;
  seatStatus: StudentSeatStatus | 'none';
  license: InstitutionLicenseConfig | null;
  schoolActiveAndLicensed: boolean;
} {
  if (!user || user.role !== 'student' || !user.institutionId || user.institutionId === 'indep') {
    return {
      isSchoolLinked: false,
      seatStatus: 'none',
      license: null,
      schoolActiveAndLicensed: false,
    };
  }

  const inst =
    institution && (institution.id === user.institutionId || institution.schoolConnectId === user.institutionId)
      ? institution
      : {
          id: user.institutionId,
          name: 'Linked School',
          schoolConnectId: user.institutionId.startsWith('SC-INS-') ? user.institutionId : 'SC-INS-9001',
          totalStudents: 50,
          enrolledStudents: [],
        };

  const license = ensureInstitutionLicense(inst, config);
  const scKey = user.schoolConnectId?.trim();
  const idKey = user.id?.trim();
  const byScId = scKey
    ? license.seatStates[scKey] ?? license.seatStates[scKey.toUpperCase()]
    : undefined;
  const byId = idKey
    ? license.seatStates[idKey] ?? license.seatStates[idKey.toUpperCase()]
    : undefined;
  const seatStatus: StudentSeatStatus = byScId || byId || 'active';

  const licenseRunning = license.status === 'active' || license.status === 'trial';
  const schoolActiveAndLicensed = licenseRunning && seatStatus === 'active';

  return {
    isSchoolLinked: true,
    seatStatus,
    license,
    schoolActiveAndLicensed,
  };
}

/**
 * Resolve the student's subscription with automatic Freeze/Resume whenever school seat status changes.
 */
export function getEffectiveUserSubscription(
  user: Pick<UserProfile, 'id' | 'schoolConnectId' | 'institutionId' | 'role' | 'standardClass'>,
  institution: Institution | null | undefined,
  config = loadMonetizationConfig(),
): {
  subscription: UserSubscriptionState;
  isSchoolLinked: boolean;
  seatStatus: StudentSeatStatus | 'none';
  schoolActiveAndLicensed: boolean;
  license: InstitutionLicenseConfig | null;
  hasFullProAccess: boolean;
} {
  const uid = user?.id || 'anon';
  const rawSub = loadUserSubscription(uid);
  const seatInfo = getStudentInstitutionSeatStatus(user, institution, config);
  const synced = syncSubscriptionWithSchoolSeat(rawSub, seatInfo.schoolActiveAndLicensed);

  if (
    synced.status !== rawSub.status ||
    synced.frozenRemainingDays !== rawSub.frozenRemainingDays ||
    synced.expiresAt !== rawSub.expiresAt
  ) {
    saveUserSubscription(synced, true);
  }

  const personalActive =
    synced.status === 'active' &&
    synced.band !== 'free' &&
    (!synced.expiresAt || Date.parse(synced.expiresAt) > Date.now());

  const hasFullProAccess = seatInfo.schoolActiveAndLicensed || personalActive;

  return {
    subscription: synced,
    isSchoolLinked: seatInfo.isSchoolLinked,
    seatStatus: seatInfo.seatStatus,
    schoolActiveAndLicensed: seatInfo.schoolActiveAndLicensed,
    license: seatInfo.license,
    hasFullProAccess,
  };
}

/**
 * Activate an Independent Student Plan or Teacher Pro Plan (locks current price for Grandfathering).
 */
export function activateIndependentPlan(
  user: Pick<UserProfile, 'id' | 'role' | 'standardClass' | 'schoolConnectId' | 'institutionId'>,
  planId: string,
  institution?: Institution | null,
): { ok: boolean; message: string; subscription: UserSubscriptionState } {
  const config = loadMonetizationConfig();
  const current = loadUserSubscription(user.id);
  const now = new Date();

  // Teacher Pro plans removed — solo teachers use free student limits.

  const card = config.independentPlans.find((p) => p.id === planId);
  if (!card) {
    return { ok: false, message: 'Selected plan was not found.', subscription: current };
  }

  // ── Guard: Plan must be enabled for new purchases ──
  // If a plan is paused (enabled: false), new purchases are blocked.
  // Existing subscribers keep their access (grandfathered).
  if (!card.enabled) {
    return {
      ok: false,
      message:
        'This plan is currently paused for new purchases. Please choose another plan or try again later.',
      subscription: current,
    };
  }

  const existingRemDays =
    current.status === 'active' && current.expiresAt && Date.parse(current.expiresAt) > now.getTime()
      ? Math.max(0, Math.ceil((Date.parse(current.expiresAt) - now.getTime()) / 86400000))
      : 0;

  const totalDays = card.durationDays + existingRemDays;
  let next: UserSubscriptionState = {
    ...current,
    planId: card.id,
    band: card.band,
    status: 'active',
    lockedPriceInr: card.priceInr,
    startedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + totalDays * 86400000).toISOString(),
  };

  // If student already has an active school seat, auto-freeze the newly purchased days!
  const seatInfo = getStudentInstitutionSeatStatus(user, institution, config);
  if (seatInfo.schoolActiveAndLicensed) {
    next = syncSubscriptionWithSchoolSeat(next, true, now);
  }

    saveUserSubscription(next);
    // Track analytics: plan purchase + free→paid upgrade if user had free access
    try {
      trackPlanPurchase(card.id, card.priceInr);
      if (current.status !== 'active' || !current.expiresAt || Date.parse(current.expiresAt) <= now.getTime()) {
        trackFreeToPaidUpgrade(card.id);
      }
    } catch { /* analytics tracking failure should not break purchase */ }
    return {
      ok: true,
      message:
        next.status === 'frozen_by_school'
          ? `${card.durationLabel} purchased and safely frozen (${next.frozenRemainingDays} days in your Personal Pass Bank) while your School Seat is active!`
          : `${card.durationLabel} (${card.band === 'junior' ? 'Junior Class 1–8' : 'Senior Class 9–12'}) activated at locked price ₹${card.priceInr}!`,
      subscription: next,
  };
}

/**
 * Record a VERIFIED online payment against the account.
 *
 * Called only after `/api/payments/plan/verify` confirmed the capture, so the
 * browser never writes a payment reference it made up. It is deliberately a
 * receipt, not an entitlement: the pass itself is granted by
 * `activateIndependentPlan()`, which the caller runs first.
 */
export function recordPlanPayment(
  userId: string,
  payment: {
    gateway: string;
    paymentId: string;
    gatewayOrderId?: string;
    planId: string;
    amountInr: number;
  },
): UserSubscriptionState {
  const current = loadUserSubscription(userId);
  return saveUserSubscription({
    ...current,
    lastPayment: {
      gateway: payment.gateway || 'razorpay',
      paymentId: payment.paymentId,
      gatewayOrderId: payment.gatewayOrderId,
      planId: payment.planId,
      amountInr: payment.amountInr,
      paidAt: new Date().toISOString(),
    },
  });
}

/**
 * Upgrade a Junior Pass (Class 1–8) to Senior Pass (Class 9–12/Dropper) by paying only the difference.
 */
export function upgradeJuniorToSeniorPass(
  userId: string,
  targetPlanId: string,
  differenceInr: number,
): UserSubscriptionState {
  const current = loadUserSubscription(userId);
  const next: UserSubscriptionState = {
    ...current,
    planId: targetPlanId,
    band: 'senior',
    lockedPriceInr: (current.lockedPriceInr || 0) + differenceInr,
  };
  return saveUserSubscription(next);
}

/**
 * Add AI Booster Credits (+100 AI generations for ₹29).
 */
export function purchaseAiBoosterPack(userId: string): UserSubscriptionState {
  const config = loadMonetizationConfig();
  const current = loadUserSubscription(userId);
  const credits = config.aiBoosterCredits || 100;
  const next: UserSubscriptionState = {
    ...current,
    aiBoosterCredits: (current.aiBoosterCredits || 0) + credits,
  };
  saveUserSubscription(next);
  // Record the sale. The Earnings tab used to guess booster income as a flat
  // 5% of plan revenue; this row is the real amount, so that guess is gone.
  // A pack bought while a plan is active is an add-on, not a conversion.
  try {
    trackPlanPurchase(AI_BOOSTER_PLAN_ID, Number(config.aiBoosterPriceInr) || 0);
  } catch {
    /* analytics must never block the credits the user just bought */
  }
  return next;
}

/**
 * Save user's optional BYOK (Bring Your Own Gemini API Key).
 * When contributeToCommunity is true, the key is also added to the community AI key pool
 * so that other users without their own key can benefit from AI at ₹0 platform cost.
 * The key has a daily limit (100 requests) — when reached, it goes into cooldown
 * until the daily reset or the contributor recalls it.
 *
 * Class 1-8 students cannot save a personal AI key — this feature is only for
 * Class 9+ students and teachers.
 */
export function saveUserByokGeminiKey(
  userId: string,
  apiKey: string,
  contributeToCommunity = false,
  userName?: string,
  standardClass?: string,
  /**
   * Result of the live check. The UI must pass the check's verdict; omitting it
   * stores the key as UNVERIFIED (legacy callers), which the quota engine still
   * uses but marks invalid the first time a request on it is refused.
   */
  status?: ByokKeyStatus | null,
): UserSubscriptionState {
  // Guard: Class 1-8 students cannot add personal AI keys
  if (standardClass && bandForClass(standardClass) === 'junior') {
    throw new Error('Personal AI key feature is available for Class 9+ students only');
  }
  const current = loadUserSubscription(userId);
  const clean = apiKey.trim();
  /**
   * A key that no request builder will send is not a saved key.
   *
   * The engine accepted any 12+ character string, the panel said "Saved! Your
   * own key now carries your AI requests", and then `sendAIChatMessage` /
   * `runStudyTool` dropped it before sending because it was not shaped like a
   * Gemini key — the platform key answered while the badge claimed "Your own
   * key". Refusing here (and saying why in the same form) is the only honest
   * option: either the key works, or nothing was saved.
   */
  if (clean && !isGeminiKey(clean)) {
    throw new Error(GEMINI_KEY_REFUSED);
  }
  const oldKey = current.byokGeminiKey?.trim();
  const keyChanged = clean !== (oldKey || '');
  /**
   * A verdict belongs to ONE key, so:
   *   - no key            → no verdict;
   *   - `status === null` → explicit "unproven" (the caller cleared it);
   *   - a real verdict    → store it;
   *   - a NEW key without a verdict → drop the old proof (it was about another
   *     key), otherwise the badge would claim a test that never ran;
   *   - the SAME key without a verdict → keep whatever proof we already had.
   */
  const nextStatus: ByokKeyStatus | undefined = !clean
    ? undefined
    : status === null
      ? undefined
      : status
        ? status
        : keyChanged
          ? undefined
          : current.byokKeyStatus;
  const next: UserSubscriptionState = {
    ...current,
    byokGeminiKey: clean || undefined,
    byokKeyStatus: nextStatus ? { ...nextStatus, version: 2 } : undefined,
  };
  saveUserSubscription(next);
  // If the user changed or removed their key, remove the old key from the
  // community pool (only if it was contributed by this user).
  if (oldKey && oldKey !== clean) {
    const pool = getCommunityKeyPool();
    const idx = pool.findIndex((e) => e.key === oldKey && e.contributorId === userId);
    if (idx !== -1) {
      pool.splice(idx, 1);
      saveCommunityKeyPool(pool);
    }
  }
  /**
   * Shape-checked AND only when the live check passed: the old `length >= 12`
   * rule treated any long string as a key, and a dead key in the pool is not
   * "free AI" — it is a broken feature for everyone who draws it.
   */
  if (contributeToCommunity && isGeminiKey(clean)) {
    addToCommunityKeyPool(clean, userId, userName || userId, status?.state === 'valid' ? true : undefined);
  }
  return next;
}

/**
 * Record what the live check proved about the saved key (or clear it).
 *
 * Called after `/api/ai/key-check` in both directions:
 *   - `valid`   → the key really answered Google, so it may carry requests;
 *   - `invalid` → a request on it was refused; stop pretending it is a source.
 */
export function setByokKeyStatus(
  userId: string,
  status: ByokKeyStatus | null,
): UserSubscriptionState {
  const current = loadUserSubscription(userId);
  const next: UserSubscriptionState = {
    ...current,
    // Every proof written from here on carries the current check version, so a
    // proof produced by the old (prefix-based, false-negative-prone) gate is
    // never mistaken for this one.
    byokKeyStatus: status ? { ...status, version: 2 } : undefined,
  };
  return saveUserSubscription(next);
}

/**
 * Give back the BYOK unit a peek charged when the answer did NOT come from that
 * key.
 *
 * The quota engine picks a key before the call, but only the server knows which
 * key actually answered. When a dead own/community/campus key was picked and a
 * platform key answered instead, the old code still counted the request against
 * the "free 200/day" BYOK allowance — i.e. platform-paid AI that never touched
 * the plan quota. Refunding here + charging the plan in `chargePlanForAiReply()`
 * closes that hole.
 */
export function refundByokUsage(
  userId: string,
  kind: 'aiChat' | 'aiTools' | 'aiPhoto' | 'aiVoice',
  source: 'user' | 'community' | 'campus',
): void {
  const sub = loadUserSubscription(userId);
  if (source === 'community') {
    // Community consumption lives on the pool entry, not on the user's counters.
    return;
  }
  const daily = source === 'campus' ? sub.campusByokDailyUsage : sub.byokDailyUsage;
  const monthly = source === 'campus' ? sub.campusByokMonthlyUsage : sub.byokMonthlyUsage;
  daily[kind] = Math.max(0, (daily[kind] || 0) - 1);
  monthly[kind] = Math.max(0, (monthly[kind] || 0) - 1);
  saveUserSubscription(sub, true);
}

/**
 * Charge ONE reply to the plan allowance (used only when a platform key carried
 * a request that had been attributed to a dead BYOK key).
 *
 * Deliberately does not enforce the limit: the answer already happened, and
 * inventing a failure afterwards would be dishonest. The counters simply move,
 * so the next request sees the real usage.
 */
export function chargePlanForAiReply(
  userId: string,
  kind: 'aiChat' | 'aiTools' | 'aiPhoto' | 'aiVoice',
): void {
  const sub = loadUserSubscription(userId);
  sub.dailyUsage[kind] = (sub.dailyUsage[kind] || 0) + 1;
  sub.monthlyUsage[kind] = (sub.monthlyUsage[kind] || 0) + 1;
  saveUserSubscription(sub, true);
}

/** How long a campus key that refused a request is skipped. */
const CAMPUS_KEY_COOLDOWN_MS = 30 * 60 * 1000;

/**
 * Stop handing out the campus key for a while after it refused a real request.
 *
 * The school (not the student) owns this key, so there is nothing to delete —
 * without a cool-down every request on the campus retried the dead key first,
 * paid for a failed provider call, and then charged the student's plan.
 */
export function markCampusKeyFailure(userId: string, reason?: string): void {
  const sub = loadUserSubscription(userId);
  sub.campusKeyFailedAt = new Date().toISOString();
  if (reason) sub.campusKeyFailureReason = reason.slice(0, 200);
  saveUserSubscription(sub);
}

/** The campus key answered again — clear the cool-down. */
export function clearCampusKeyFailure(userId: string): void {
  const sub = loadUserSubscription(userId);
  if (!sub.campusKeyFailedAt && !sub.campusKeyFailureReason) return;
  sub.campusKeyFailedAt = undefined;
  sub.campusKeyFailureReason = undefined;
  saveUserSubscription(sub);
}

function campusKeyCoolingDown(sub: { campusKeyFailedAt?: string }): boolean {
  if (!sub.campusKeyFailedAt) return false;
  const failedAt = Date.parse(sub.campusKeyFailedAt);
  if (!Number.isFinite(failedAt)) return false;
  return Date.now() - failedAt < CAMPUS_KEY_COOLDOWN_MS;
}

/**
 * Record that a SHARED key really answered someone's question.
 *
 * The same rule as everywhere else in BYOK: proof comes from a real answer, not
 * from the string looking plausible. A community key enters the pool only after
 * the contributor's key-check passed, but that was minutes/hours ago — the first
 * live reply that it produces is a second, independent proof, so it is stamped
 * here and the pool prefers proven keys when handing one out.
 */
export function markCommunityKeyVerified(apiKey: string): void {
  const clean = String(apiKey || '').trim();
  if (!clean || typeof window === 'undefined') return;
  const pool = getCommunityKeyPool();
  const entry = pool.find((e) => e.key === clean);
  if (!entry || entry.verified === true) return;
  entry.verified = true;
  saveCommunityKeyPool(pool);
}

/** Remove a community key that a live request proved dead. */
export function retireCommunityKey(apiKey: string): void {
  if (!apiKey) return;
  removeFromCommunityKeyPool(apiKey);
}

/**
 * Community AI Key Pool — user-contributed keys with daily usage tracking.
 * Each key has a daily request limit. When the limit is reached, the key goes
 * into cooldown (removed from pool). It can be recalled by:
 *   1. The contributor using their own key again (manual recall)
 *   2. Auto-recall after the daily reset date passes
 *
 * Priority when consuming AI quota (see `checkAndConsumeAiQuota`):
 *   1. The user's OWN key — the key they pasted is always the one that answers
 *   2. Community pool key (random available key, never the caller's own)
 *   3. Campus/School key (LAST priority)
 *   4. Platform paid quota limits
 *
 * No user gets truly "unlimited" — each key has daily limits, and when all
 * keys are exhausted, the user falls back to their plan's quota limits.
 */
const COMMUNITY_KEY_STORAGE = 'sc_community_byok_pool_v1';

function todayKey(): string {
  // Community keys reset on the product's day (Asia/Kolkata), like the plan
  // quotas — a UTC key handed a shared key a fresh allowance at 05:30 IST.
  return dateInAppZone();
}

/** Load all community key entries, normalizing and resetting daily counters. */
export function getCommunityKeyPool(): CommunityKeyEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COMMUNITY_KEY_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<CommunityKeyEntry>[];
    if (!Array.isArray(parsed)) return [];
    const today = todayKey();
    return parsed
      .map(normalizeKeyEntry)
      .filter((e) => e.key.length >= 12)
      .map((e) => {
        // Auto-reset daily counter if the reset date has passed.
        // After the daily reset, ALL cooldown keys are recalled regardless of
        // recallAttempted — that flag only blocks recall BEFORE the reset.
        if (e.dailyResetDate !== today) {
          return {
            ...e,
            dailyUsed: 0,
            dailyResetDate: today,
            status: 'active' as CommunityKeyEntry['status'],
            recallAttempted: false,
            cooldownSince: undefined,
          };
        }
        return e;
      });
  } catch {
    return [];
  }
}

/**
 * Last result of pushing the community pool to the server.
 *
 * `null` = never attempted, `false` = the last push failed. The panel used to say
 * "saved and shared with the community — for you and for others in the pool"
 * while this PUT was fire-and-forget: a 401 or an offline device left the key in
 * ONE browser's localStorage and the promise on screen was simply untrue.
 */
let communitySyncOk: boolean | null = null;

/** Did the last community-pool push reach the server? */
export function communityKeySyncReachedServer(): boolean | null {
  return communitySyncOk;
}

/**
 * Push the community pool to the server and report whether it landed.
 *
 * Callers that promise a key is shared with other people must await this; a
 * device-local pool is not a shared pool.
 */
export async function pushCommunityKeysToServer(
  entries: CommunityKeyEntry[] = getCommunityKeyPool(),
): Promise<boolean> {
  if (typeof fetch !== 'function') return false;
  try {
    const res = await fetch('/api/community-keys', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keys: entries }),
    });
    communitySyncOk = res.ok;
    return res.ok;
  } catch {
    communitySyncOk = false;
    return false;
  }
}

/** Save the community key pool to localStorage and sync to server. */
function saveCommunityKeyPool(entries: CommunityKeyEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COMMUNITY_KEY_STORAGE, JSON.stringify(entries));
  } catch {
    /* storage quota fallback */
  }
  // Sync to server via the community-keys endpoint (not platform-admin).
  // Fire-and-forget is fine for counter bookkeeping; the result is recorded so a
  // caller that promised a SHARED key can check it (see pushCommunityKeysToServer).
  void pushCommunityKeysToServer(entries);
  emitChanged();
}

/**
 * Add a key to the community pool. If the key already exists, update its
 * contributor info and reset daily counters.
 */
export function addToCommunityKeyPool(
  apiKey: string,
  contributorId: string,
  contributorName: string,
  /** `true` only when the key really answered Google's live check. */
  verified?: boolean,
): CommunityKeyEntry {
  const clean = apiKey.trim();
  if (!clean || clean.length < 12) {
    throw new Error('Access key too short to be valid');
  }
  // A shared key that cannot answer a request just burns the pool's daily
  // counter and shows other students "community" while the platform key replies.
  if (!isGeminiKey(clean)) {
    throw new Error(GEMINI_KEY_REFUSED);
  }
  if (typeof window === 'undefined') {
    return normalizeKeyEntry({ key: clean, contributorId, contributorName });
  }
  const pool = getCommunityKeyPool();
  const existing = pool.find((e) => e.key === clean);
  if (existing) {
    // Update contributor info and reset to active
    existing.contributorId = contributorId;
    existing.contributorName = contributorName;
    existing.status = 'active';
    existing.cooldownSince = undefined;
    existing.recallAttempted = false;
    if (verified !== undefined) existing.verified = verified;
    saveCommunityKeyPool(pool);
    return existing;
  }
  const entry: CommunityKeyEntry = {
    key: clean,
    contributorId,
    contributorName,
    dailyLimit: 100, // Google AI Studio free tier: ~100 req/day per key
    dailyUsed: 0,
    dailyResetDate: todayKey(),
    status: 'active',
    ...(verified !== undefined ? { verified } : {}),
  };
  pool.push(entry);
  saveCommunityKeyPool(pool);
  return entry;
}

/** Remove a key from the community pool entirely. */
export function removeFromCommunityKeyPool(apiKey: string): void {
  const clean = apiKey.trim();
  if (typeof window === 'undefined') return;
  const pool = getCommunityKeyPool().filter((e) => e.key !== clean);
  saveCommunityKeyPool(pool);
}

/**
 * Get a random active community key (not in cooldown, daily limit not reached).
 * Returns undefined if no key is available.
 *
 * `excludeContributorId` keeps a user from being handed back their OWN key as a
 * "community" key. That was a real mislabel: a user who shared their key also
 * had their own key served from the pool, so the panel said "community" while
 * their own key was answering — and the shared pool's daily counter was spent
 * instead of their personal 200/day allowance.
 */
export function getRandomCommunityKey(excludeContributorId?: string): CommunityKeyEntry | undefined {
  const pool = getCommunityKeyPool();
  const active = pool.filter(
    (e) =>
      e.status === 'active' &&
      e.dailyUsed < e.dailyLimit &&
      // A junk entry added before the shape check existed burns the pool's
      // counter and shows "community" while the platform key silently answers,
      // because every request builder drops a key it cannot send.
      isGeminiKey(e.key) &&
      !(excludeContributorId && e.contributorId === excludeContributorId),
  );
  if (active.length === 0) return undefined;
  // Prefer keys a live check actually proved. Untested (legacy) entries stay
  // usable so an existing pool keeps working, but they are the fallback: a dead
  // key handed out first burns a request for every student who draws it.
  const proven = active.filter((e) => e.verified === true);
  const candidates = proven.length > 0 ? proven : active;
  // Pick a random key to distribute load across contributors
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Consume one request from a community key entry.
 * Returns the updated entry, or undefined if the key is now in cooldown.
 */
export function consumeCommunityKey(entry: CommunityKeyEntry): CommunityKeyEntry | undefined {
  const pool = getCommunityKeyPool();
  const idx = pool.findIndex((e) => e.key === entry.key);
  if (idx === -1) return undefined;
  const updated = { ...pool[idx], dailyUsed: pool[idx].dailyUsed + 1 };
  if (updated.dailyUsed >= updated.dailyLimit) {
    // Limit reached → cooldown
    updated.status = 'cooldown' as const;
    updated.cooldownSince = new Date().toISOString();
    updated.recallAttempted = false;
  }
  pool[idx] = updated;
  saveCommunityKeyPool(pool);
  return updated;
}

/**
 * Recall a cooldown key — check if the daily reset has happened.
 * If yes, reset the key and put it back in the pool.
 * Returns true if the key was recalled, false if it stays in cooldown.
 */
export function recallCommunityKey(apiKey: string): boolean {
  const clean = apiKey.trim();
  if (typeof window === 'undefined') return false;
  const pool = getCommunityKeyPool();
  const idx = pool.findIndex((e) => e.key === clean);
  if (idx === -1) return false;
  const entry = pool[idx];
  if (entry.status !== 'cooldown') return true; // Already active
  // Check if daily reset date has passed
  if (entry.dailyResetDate !== todayKey()) {
    // Daily reset happened → recall
    pool[idx] = {
      ...entry,
      dailyUsed: 0,
      dailyResetDate: todayKey(),
      status: 'active' as const,
      cooldownSince: undefined,
      recallAttempted: true,
    };
    saveCommunityKeyPool(pool);
    return true;
  }
  // Mark recall as attempted for this cooldown cycle
  if (!entry.recallAttempted) {
    pool[idx] = { ...entry, recallAttempted: true };
    saveCommunityKeyPool(pool);
  }
  return false;
}

/**
 * Get a simple community key string for display purposes.
 * Returns undefined if no active key is available.
 */
export function getCommunityKey(): string | undefined {
  return getRandomCommunityKey()?.key;
}

/**
 * Check and consume AI Quota with Priority-Based BYOK Key Selection.
 *
 * Priority order (first available wins):
 *   1. User's own BYOK key (daily limit: 200) — the key the user typed in is
 *      always the one that answers. Community first meant a student who had
 *      just added their own key was told "community" and had someone else's
 *      pool spent instead of their own key.
 *   2. Community pool key (random available key with daily capacity, never the
 *      caller's own contribution)
 *   3. Campus/School key (LAST priority, daily limit: 300)
 *   4. Platform paid plan quota limits (daily + monthly caps)
 *   5. AI Booster Credits (₹29 for +100 runs)
 *
 * No "unlimited" — every key has daily limits. When all keys are exhausted,
 * the user falls back to their plan's quota. If the plan quota is also
 * exhausted, AI is unavailable for that day.
 *
 * `pin` closes an accounting hole: the UI asks this function TWICE — once with
 * `consume: false` to decide which key to spend for the request, then again
 * with `consume: true` once the answer arrived. Without a pin the second call
 * re-ran the whole selection, and because a community key is picked at RANDOM
 * it usually charged a DIFFERENT pool key than the one that answered: the key
 * that did the work kept a free slot, a key that never answered burned one, and
 * an exhausted pool key could silently answer past its limit.
 */
export type AiQuotaPin = {
  byokSource: 'user' | 'community' | 'campus';
  byokKey: string;
};

/**
 * The key to settle a run against: whatever the check-time selection reported.
 * Pass the result of the `consume: false` call into the `consume: true` one so
 * both name the same key (see `AiQuotaPin`).
 */
export function aiQuotaPinFrom(result: {
  usingByok?: boolean;
  byokSource?: 'user' | 'community' | 'campus';
  byokKey?: string;
} | null | undefined): AiQuotaPin | null {
  if (!result?.usingByok || !result.byokSource || !result.byokKey) return null;
  return { byokSource: result.byokSource, byokKey: result.byokKey };
}

export function checkAndConsumeAiQuota(
  user: Pick<UserProfile, 'id' | 'role' | 'schoolConnectId' | 'institutionId' | 'standardClass'>,
  kind: 'aiChat' | 'aiTools' | 'aiPhoto' | 'aiVoice',
  institution?: Institution | null,
  consume = true,
  pin?: AiQuotaPin | null,
): {
  allowed: boolean;
  usingByok: boolean;
  byokKey?: string;
  byokSource?: 'community' | 'user' | 'campus';
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
  boosterRemaining: number;
  reason?: string;
} {
  const config = loadMonetizationConfig();
  const eff = getEffectiveUserSubscription(user, institution, config);
  const sub = eff.subscription;

  const userKey = sub.byokGeminiKey?.trim();
  /**
   * A key the system PROVED dead is not a source.
   *
   * Before this, a deleted/revoked key still picked "own key" here, so the
   * request went out labelled as the student's while the platform key actually
   * answered — free platform AI that never touched the plan quota (200/day of
   * loophole from a 12-character garbage string). Now: legacy keys without a
   * verdict are still tried once (and marked invalid when refused), but a key
   * already proven invalid falls through to community → campus → plan.
   */
  // Only a rejection recorded by the current check counts. A `state: 'invalid'`
  // with no `version` came from the first version of the gate, which could mark a
  // key rejected because Google was momentarily unreachable — that must not
  // permanently disable a working key (nor show it as "rejected").
  const ownKeyRejected = sub.byokKeyStatus?.state === 'invalid' && sub.byokKeyStatus?.version === 2;
  const schoolKey = eff.license?.schoolByokGeminiKey?.trim();

  // ── Pinned charge: settle the run against the key that ACTUALLY answered ──
  if (consume && pin?.byokKey) {
    if (pin.byokSource === 'user' && isGeminiKey(userKey) && pin.byokKey === userKey) {
      sub.byokDailyUsage[kind] = (sub.byokDailyUsage[kind] || 0) + 1;
      sub.byokMonthlyUsage[kind] = (sub.byokMonthlyUsage[kind] || 0) + 1;
      saveUserSubscription(sub);
      return {
        allowed: true,
        usingByok: true,
        byokKey: userKey,
        byokSource: 'user',
        dailyUsed: sub.byokDailyUsage[kind],
        dailyLimit: 200,
        monthlyUsed: sub.byokMonthlyUsage[kind],
        monthlyLimit: 99999,
        boosterRemaining: sub.aiBoosterCredits || 0,
      };
    }
    if (pin.byokSource === 'campus' && isGeminiKey(schoolKey) && pin.byokKey === schoolKey) {
      sub.campusByokDailyUsage[kind] = (sub.campusByokDailyUsage[kind] || 0) + 1;
      sub.campusByokMonthlyUsage[kind] = (sub.campusByokMonthlyUsage[kind] || 0) + 1;
      saveUserSubscription(sub);
      return {
        allowed: true,
        usingByok: true,
        byokKey: schoolKey,
        byokSource: 'campus',
        dailyUsed: sub.campusByokDailyUsage[kind],
        dailyLimit: 300,
        monthlyUsed: sub.campusByokMonthlyUsage[kind],
        monthlyLimit: 99999,
        boosterRemaining: sub.aiBoosterCredits || 0,
      };
    }
    if (pin.byokSource === 'community') {
      const entry = getCommunityKeyPool().find((candidate) => candidate.key === pin.byokKey);
      if (entry) {
        const updated = consumeCommunityKey(entry);
        if (updated) {
          return {
            allowed: true,
            usingByok: true,
            byokKey: updated.key,
            byokSource: 'community',
            dailyUsed: updated.dailyUsed,
            dailyLimit: updated.dailyLimit,
            monthlyUsed: 0,
            monthlyLimit: 99999,
            boosterRemaining: sub.aiBoosterCredits || 0,
          };
        }
      }
    }
    // The pinned key is gone (removed from the pool, or the plan changed) —
    // fall through and select again rather than refusing a run that answered.
  }

  // ── Guard: Class 1-8 students cannot use their OWN BYOK key ──
  // Community and campus keys are available to all users (school paid for them).
  // Only personal key ADDING is restricted to Class 9+ students and teachers.
  const isJuniorStudent = user.role === 'student' && bandForClass(user.standardClass) === 'junior';
  const canUseOwnKey = !isJuniorStudent || eff.schoolActiveAndLicensed;

  // ── Priority 1: User's own BYOK key (Class 9+ students & teachers only) ──
  // User's own key has a daily limit of 200 requests.
  // BYOK usage is tracked in byokDailyUsage — does NOT consume plan quota.
  // Shape-checked, not length-checked: a stored value that is not a Gemini key
  // cannot answer (the request builders drop it), so letting it win here made
  // the panel promise "your own key" while the platform key replied. A key the
  // live check rejected is skipped for the same reason.
  if (canUseOwnKey && !ownKeyRejected && isGeminiKey(userKey)) {
    const USER_KEY_DAILY_LIMIT = 200;
    const dU = sub.byokDailyUsage[kind] || 0;
    const mU = sub.byokMonthlyUsage[kind] || 0;
    // Check if user's own key daily limit is reached
    const totalDailyUsed =
      (sub.byokDailyUsage.aiChat || 0) +
      (sub.byokDailyUsage.aiTools || 0) +
      (sub.byokDailyUsage.aiPhoto || 0) +
      (sub.byokDailyUsage.aiVoice || 0);
    if (totalDailyUsed < USER_KEY_DAILY_LIMIT) {
      if (consume) {
        sub.byokDailyUsage[kind] = dU + 1;
        sub.byokMonthlyUsage[kind] = mU + 1;
        saveUserSubscription(sub);
      }
      return {
        allowed: true,
        usingByok: true,
        byokKey: userKey,
        byokSource: 'user',
        dailyUsed: dU + (consume ? 1 : 0),
        dailyLimit: USER_KEY_DAILY_LIMIT,
        monthlyUsed: mU + (consume ? 1 : 0),
        monthlyLimit: 99999,
        boosterRemaining: sub.aiBoosterCredits || 0,
      };
    }
    // User's own key limit reached → try community pool or campus key
  }

  // ── Priority 2: Community pool key ──────────────────────────────
  // Available to ALL users — community keys are shared and free.
  // Never hand a user their own shared key back as "community": that is
  // still their key, and it must spend their personal allowance.
  const communityEntry = getRandomCommunityKey(user.id);
  if (communityEntry) {
    if (communityEntry.dailyUsed < communityEntry.dailyLimit) {
      if (consume) {
        const updated = consumeCommunityKey(communityEntry);
        if (updated) {
          // Community keys are FREE — do NOT consume the user's plan quota.
          // The community key tracks its own dailyUsed internally.
          return {
            allowed: true,
            usingByok: true,
            byokKey: communityEntry.key,
            byokSource: 'community',
            dailyUsed: updated.dailyUsed,
            dailyLimit: updated.dailyLimit,
            monthlyUsed: 0,
            monthlyLimit: 99999,
            boosterRemaining: sub.aiBoosterCredits || 0,
          };
        }
      } else {
        // Don't consume plan quota when just checking — community key is free
        return {
          allowed: true,
          usingByok: true,
          byokKey: communityEntry.key,
          byokSource: 'community',
          dailyUsed: communityEntry.dailyUsed,
          dailyLimit: communityEntry.dailyLimit,
          monthlyUsed: 0,
          monthlyLimit: 99999,
          boosterRemaining: sub.aiBoosterCredits || 0,
        };
      }
    }
  }

  // ── Priority 3: Campus/School key (LAST BYOK priority) ─────────
  // Campus key has a daily limit of 300 requests.
  // Campus key usage is tracked in campusByokDailyUsage/campusByokMonthlyUsage —
  // independent from the user's own BYOK counters. Does NOT consume plan quota.
  const CAMPUS_KEY_DAILY_LIMIT = 300;
  if (isGeminiKey(schoolKey) && !campusKeyCoolingDown(sub)) {
    const dU = sub.campusByokDailyUsage[kind] || 0;
    const mU = sub.campusByokMonthlyUsage[kind] || 0;
    const totalDailyUsed =
      (sub.campusByokDailyUsage.aiChat || 0) +
      (sub.campusByokDailyUsage.aiTools || 0) +
      (sub.campusByokDailyUsage.aiPhoto || 0) +
      (sub.campusByokDailyUsage.aiVoice || 0);
    if (totalDailyUsed < CAMPUS_KEY_DAILY_LIMIT) {
      if (consume) {
        sub.campusByokDailyUsage[kind] = dU + 1;
        sub.campusByokMonthlyUsage[kind] = mU + 1;
        saveUserSubscription(sub);
      }
      return {
        allowed: true,
        usingByok: true,
        byokKey: schoolKey,
        byokSource: 'campus',
        dailyUsed: dU + (consume ? 1 : 0),
        dailyLimit: CAMPUS_KEY_DAILY_LIMIT,
        monthlyUsed: mU + (consume ? 1 : 0),
        monthlyLimit: 99999,
        boosterRemaining: sub.aiBoosterCredits || 0,
      };
    }
  }

  // ── Lock 4: Parent Portal is 100% Free ──────────────────────────
  // Parent can only use AI if they have BYOK or a community key is available
  if (user.role === 'parent') {
    return {
      allowed: false,
      usingByok: false,
      dailyUsed: 0,
      dailyLimit: 0,
      monthlyUsed: 0,
      monthlyLimit: 0,
      boosterRemaining: 0,
      reason:
        'Parent Monitoring Portal is 100% Free! Interactive AI Chat & Study Tools are reserved for student accounts (or connect a free personal AI access key).',
    };
  }

  // ── Priority 4: Platform paid plan quota limits ─────────────────
  const featureKey =
    kind === 'aiChat'
      ? 'aiChatLimits'
      : kind === 'aiTools'
        ? 'aiStudyToolsLimits'
        : kind === 'aiPhoto'
          ? 'aiPhotoDoubtLimits'
          : 'aiVoiceTtsLimits';

  const globalQ = config.globalQuotas[featureKey];
  const schoolOverride = eff.license?.featureOverrides?.[featureKey];

  let dailyLimit = eff.hasFullProAccess ? globalQ.paidLimit : globalQ.freeLimit;
  let monthlyLimit = eff.hasFullProAccess
    ? globalQ.monthlyPaidCap ?? globalQ.paidLimit * 8
    : globalQ.monthlyFreeCap ?? globalQ.freeLimit * 5;

  // Teacher Pro removed — teachers use global paid limits (same as students)
  // Solo teachers get free limits; institution-linked teachers get paid limits via school license.

  if (eff.schoolActiveAndLicensed && schoolOverride) {
    if (schoolOverride.mode === 'off') {
      dailyLimit = 0;
      monthlyLimit = 0;
    } else {
      dailyLimit = schoolOverride.limit;
      monthlyLimit = schoolOverride.monthlyCap ?? schoolOverride.limit * 8;
    }
  }

  const dailyUsed = sub.dailyUsage[kind] || 0;
  const monthlyUsed = sub.monthlyUsage[kind] || 0;

  if (dailyLimit <= 0) {
    return {
      allowed: false,
      usingByok: false,
      dailyUsed,
      dailyLimit,
      monthlyUsed,
      monthlyLimit,
      boosterRemaining: sub.aiBoosterCredits || 0,
      reason: eff.hasFullProAccess
        ? 'This AI feature is disabled in your current plan. Connect a personal AI access key or wait for community keys to refresh!'
        : `Unlock ${kind === 'aiPhoto' ? 'Photo Doubt Solving' : 'AI Voice Audio'} with the Pro Pass (starting at ₹${bandForClass(user.standardClass) === 'junior' ? 25 : 35}/mo) or connect a personal AI key!`,
    };
  }

  if (dailyUsed < dailyLimit && monthlyUsed < monthlyLimit) {
    if (consume) {
      sub.dailyUsage[kind] = dailyUsed + 1;
      sub.monthlyUsage[kind] = monthlyUsed + 1;
      saveUserSubscription(sub);
      // This is the Free→Paid denominator: a learner without a pass actually
      // used a paid feature. Recorded once per account per day (`todayStr()`
      // bucket in the analytics row, plus this per-user marker) so a chatty
      // user does not turn one engaged free user into fifty "starts" and push
      // the conversion rate toward zero.
      if (!eff.hasFullProAccess && !eff.schoolActiveAndLicensed) {
        markFreeUsageStarted(user.id);
      }
    }
    return {
      allowed: true,
      usingByok: false,
      dailyUsed: dailyUsed + (consume ? 1 : 0),
      dailyLimit,
      monthlyUsed: monthlyUsed + (consume ? 1 : 0),
      monthlyLimit,
      boosterRemaining: sub.aiBoosterCredits || 0,
    };
  }

  // ── Priority 5: AI Booster Credits ──────────────────────────────
  if ((sub.aiBoosterCredits || 0) > 0) {
    if (consume) {
      sub.aiBoosterCredits -= 1;
      sub.dailyUsage[kind] = dailyUsed + 1;
      sub.monthlyUsage[kind] = monthlyUsed + 1;
      saveUserSubscription(sub);
    }
    return {
      allowed: true,
      usingByok: false,
      dailyUsed: dailyUsed + (consume ? 1 : 0),
      dailyLimit,
      monthlyUsed: monthlyUsed + (consume ? 1 : 0),
      monthlyLimit,
      boosterRemaining: sub.aiBoosterCredits,
    };
  }

  // ── All keys and quotas exhausted ───────────────────────────────
  return {
    allowed: false,
    usingByok: false,
    dailyUsed,
    dailyLimit,
    monthlyUsed,
    monthlyLimit,
    boosterRemaining: 0,
    reason: dailyUsed >= dailyLimit
      ? `Today's AI quota (${dailyUsed}/${dailyLimit}) reached! Resets at 12:00 AM — or connect your free personal AI key / add an AI Booster Pack (₹${config.aiBoosterPriceInr}) to continue immediately.`
      : `Monthly AI quota (${monthlyUsed}/${monthlyLimit}) reached! Connect a personal AI key or add a ₹${config.aiBoosterPriceInr} AI Booster Pack (+${config.aiBoosterCredits} runs).`,
  };
}

/**
 * Global PYQ AI Solution Cache (Rule: 1st student generates, next 50,000 students read for ₹0 AI cost!).
 */
export function getCachedQuestionAiExplanation(questionId: string): string | null {
  if (!questionId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AI_EXPLAIN_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, { text: string; at: string }>;
    return map[questionId]?.text || null;
  } catch {
    return null;
  }
}

export function setCachedQuestionAiExplanation(questionId: string, explanation: string): void {
  if (!questionId || !explanation || typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(AI_EXPLAIN_CACHE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, { text: string; at: string }>) : {};
    map[questionId] = { text: explanation, at: new Date().toISOString() };
    window.localStorage.setItem(AI_EXPLAIN_CACHE_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

/**
 * Push one institution's license to its own endpoint.
 *
 * This used to be a fire-and-forget `.catch(() => {})` inside
 * `saveInstitutionLicense`, so the college office saw "Campus AI key saved — all
 * students now have AI" while the PUT was still in flight (and after it failed
 * with a 401/403, which it does for anyone who is not the licensed owner). The
 * key then existed on ONE browser, and every student on every other device fell
 * back to the platform key. Callers that can report the outcome now await this.
 */
export async function syncInstitutionLicense(
  license: InstitutionLicenseConfig,
): Promise<{ ok: boolean; message: string }> {
  if (typeof fetch !== 'function') {
    return { ok: false, message: 'This browser cannot reach the server.' };
  }
  const code = (license.schoolConnectId || license.institutionId).toUpperCase();
  try {
    const res = await fetch(`/api/institution/license/${encodeURIComponent(code)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ license }),
    });
    if (res.ok) return { ok: true, message: 'Saved to the campus account.' };
    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        message: 'Only the licensed campus account can save this on the server — it is on this device only.',
      };
    }
    return { ok: false, message: `The server did not accept the change (${res.status}). It is on this device only.` };
  } catch {
    return {
      ok: false,
      message: 'Could not reach the server. The change is on this device only — retry when you are back online.',
    };
  }
}

/**
 * Update an institution's license record inside PlatformMonetizationConfig.
 *
 * `sync: false` skips the background PUT so the caller can await
 * `syncInstitutionLicense` and report what actually happened.
 */
export function saveInstitutionLicense(
  license: InstitutionLicenseConfig,
  options: { sync?: boolean } = {},
): PlatformMonetizationConfig {
  const config = loadMonetizationConfig();
  const code = (license.schoolConnectId || license.institutionId).toUpperCase();
  const next: PlatformMonetizationConfig = {
    ...config,
    institutionLicenses: {
      ...config.institutionLicenses,
      [code]: {
        ...license,
        schoolConnectId: code,
        updatedAt: new Date().toISOString(),
      },
    },
  };
  saveMonetizationConfig(next, false); // Don't sync to platform-admin endpoint — we sync via /api/institution/license/:code
  if (options.sync !== false) {
    // Background by default for callers that have no UI to report failures; the
    // campus console awaits `syncInstitutionLicense` instead.
    void syncInstitutionLicense(license);
  }
  return next;
}

/**
 * Update a student's seat state from the School/Institution Dashboard or Admin Console.
 */
export function updateInstitutionStudentSeat(
  inst: Pick<Institution, 'id' | 'name' | 'schoolConnectId' | 'totalStudents' | 'enrolledStudents'>,
  studentKey: string,
  nextState: StudentSeatStatus,
): { ok: boolean; message: string; license: InstitutionLicenseConfig } {
  const config = loadMonetizationConfig();
  const currentLicense = ensureInstitutionLicense(inst, config);
  const key = String(studentKey || '').trim().toUpperCase();
  /**
   * A typo must not consume a paid seat.
   *
   * `seatStates` is keyed by whatever was typed, and an `active` entry counts
   * against `totalSeats` — so "SC-STU-577" or a student's NAME burning a seat
   * leaves the campus one seat short for a real child, with no way to notice
   * which entry is junk. Anything that is not a student SC-ID is refused;
   * 'removed' stays allowed so a bad entry recorded earlier can be cleared.
   */
  if (nextState !== 'removed' && !isValidIdFormat(key)) {
    return {
      ok: false,
      message: `${key || 'That value'} is not a School-Connect ID — use the student's ID (SC-STU-…) so a typo cannot take up a paid seat.`,
      license: currentLicense,
    };
  }
  if (nextState !== 'removed' && getRoleFromId(key) !== 'STU') {
    return {
      ok: false,
      message: `${key} is a ${roleTokenToUserRole(getRoleFromId(key)) || 'non-student'} ID — only student IDs can hold a campus seat.`,
      license: currentLicense,
    };
  }
  const res = mutateInstitutionSeatState(currentLicense, key, nextState);
  if (res.ok) {
    saveInstitutionLicense(res.updated);
  }
  return {
    ok: res.ok,
    message: res.message,
    license: res.updated,
  };
}

/**
 * Record an offline or online seat top-up / renewal payment for a school.
 */
export function recordInstitutionSeatPayment(
  inst: Pick<Institution, 'id' | 'name' | 'schoolConnectId' | 'totalStudents' | 'enrolledStudents'>,
  payment: Omit<OfflinePaymentRecord, 'id' | 'date'>,
  extendExpiryDate?: string,
): InstitutionLicenseConfig {
  const config = loadMonetizationConfig();
  const current = ensureInstitutionLicense(inst, config);
  const normalizedReference = typeof payment.reference === 'string' ? payment.reference.trim() : '';
  const allowedModes: OfflinePaymentRecord['mode'][] = ['UPI', 'NEFT', 'Cheque', 'Cash', 'Online'];
  if (!Number.isFinite(payment.amountInr) || payment.amountInr <= 0) {
    throw new RangeError('Payment amount must be a finite positive value.');
  }
  if (!Number.isSafeInteger(payment.seatsAdded) || payment.seatsAdded < 0
    || !Number.isSafeInteger(payment.monthsAdded) || payment.monthsAdded < 0
    || (payment.seatsAdded === 0 && payment.monthsAdded === 0)) {
    throw new RangeError('Payment must add a valid positive number of seats or months.');
  }
  if (!allowedModes.includes(payment.mode) || !normalizedReference) {
    throw new Error('Choose a supported payment channel and enter its receipt reference.');
  }
  if (current.offlinePayments !== undefined && !Array.isArray(current.offlinePayments)) {
    throw new Error('The campus payment history is malformed and must be repaired before recording another payment.');
  }
  const paymentHistory = current.offlinePayments || [];
  const duplicate = paymentHistory.some((existing) =>
    existing?.mode === payment.mode
    && typeof existing.reference === 'string'
    && existing.reference.trim().toLowerCase() === normalizedReference.toLowerCase(),
  );
  if (duplicate) throw new Error('This payment reference has already been recorded for the selected channel.');
  if (!Number.isSafeInteger(current.totalSeats) || current.totalSeats < 1
    || !Number.isSafeInteger(current.totalSeats + payment.seatsAdded)) {
    throw new RangeError('The campus seat total is outside the supported whole-number range.');
  }

  const entry: OfflinePaymentRecord = {
    ...payment,
    reference: normalizedReference,
    id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    date: new Date().toISOString(),
  };
  const updated: InstitutionLicenseConfig = {
    ...current,
    status: 'active',
    totalSeats: Math.max(1, current.totalSeats + (payment.seatsAdded || 0)),
    expiryDate: extendExpiryDate || current.expiryDate,
    offlinePayments: [entry, ...paymentHistory],
    // The school asked, the office has now recorded the money: the ask is spent.
    pendingSeatRequests: [],
    updatedAt: new Date().toISOString(),
  };
  saveInstitutionLicense(updated);
  return updated;
}

/**
 * A school asks for more seats. Grants NOTHING and records NO money.
 *
 * This is the honest half of the mid-year top-up: the campus console used to
 * call `recordInstitutionSeatPayment()` directly with `mode: 'Online'`, so a
 * click instantly added paid capacity and wrote a payment into the platform's
 * revenue table that no gateway had taken. The request is what the school can
 * legitimately do on its own; the seats appear when the office records the
 * payment (`recordInstitutionSeatPayment`), which also clears this queue.
 */
export function requestInstitutionSeatTopUp(
  inst: Pick<Institution, 'id' | 'name' | 'schoolConnectId' | 'totalStudents' | 'enrolledStudents'>,
  request: Omit<SeatTopUpRequest, 'id' | 'requestedAt'>,
): InstitutionLicenseConfig {
  const config = loadMonetizationConfig();
  const current = ensureInstitutionLicense(inst, config);
  const entry: SeatTopUpRequest = {
    ...request,
    seats: Math.max(1, Math.floor(Number(request.seats) || 0)),
    amountInr: Math.max(0, Number(request.amountInr) || 0),
    months: Math.max(0, Math.floor(Number(request.months) || 0)),
    id: `seatreq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    requestedAt: new Date().toISOString(),
  };
  const updated: InstitutionLicenseConfig = {
    ...current,
    // Status, seats and expiry are untouched — a request is not a purchase.
    pendingSeatRequests: [
      entry,
      ...(current.pendingSeatRequests || []).filter((item) => item.seats !== entry.seats || item.months !== entry.months),
    ],
  };
  saveInstitutionLicense(updated);
  return updated;
}

/* ── Plan & Payment Analytics ───────────────────────────────────────── */

/**
 * Record "this free account started using paid features today", at most once
 * per account per day. The analytics row itself is per-plan-per-day, so the
 * extra marker is what keeps one busy learner from counting as many.
 */
function markFreeUsageStarted(userId: string): void {
  if (typeof window === 'undefined') return;
  const id = String(userId || '').trim();
  if (!id) return;
  const key = `sc_free_usage_marked_${id}`;
  const today = todayStr();
  try {
    if (window.localStorage.getItem(key) === today) return;
    window.localStorage.setItem(key, today);
  } catch {
    /* storage full / private mode — better to record than to lose the event */
  }
  try {
    trackFreeUserStarted(FREE_USAGE_PLAN_ID);
  } catch {
    /* analytics must never block the feature the learner asked for */
  }
}

const PLAN_ANALYTICS_STORAGE = 'sc_plan_analytics_v1';

function todayStr(): string {
  // Analytics buckets use the same day the admin dashboard is read in; a UTC
  // bucket split one IST evening's sales across two rows.
  return dateInAppZone();
}

/**
 * Get or create today's analytics entry for a plan.
 * Merges with existing record if one already exists for today.
 */
function getTodayEntry(planId: string): PlanAnalyticsEntry {
  const pool = getPlanAnalyticsEntries();
  const today = todayStr();
  const existing = pool.find((e) => e.planId === planId && e.date === today);
  if (existing) return existing;
  return {
    planId,
    date: today,
    freeUsersSeen: 0,
    freeUsersStarted: 0,
    purchases: 0,
    revenueInr: 0,
    refundsInr: 0,
    upgradesFromFree: 0,
  };
}

/** Load all analytics entries from localStorage + config. */
function getPlanAnalyticsEntries(): PlanAnalyticsEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PLAN_ANALYTICS_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(normalizePlanAnalyticsEntry);
    }
  } catch { /* ignore */ }
  return [];
}

/** Save analytics entries to localStorage + sync to config. */
function savePlanAnalyticsEntries(entries: PlanAnalyticsEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLAN_ANALYTICS_STORAGE, JSON.stringify(entries));
  } catch { /* storage quota fallback */ }
  const config = loadMonetizationConfig();
  saveMonetizationConfig({ ...config, planAnalytics: entries });
  emitChanged();
}

/**
 * A unique id for one analytics event, so the server can count it exactly once.
 *
 * Each analytics POST from this file used to be a blind "increment" that a retry
 * could apply twice (flaky network, a reload mid-flight, a double-tap). The id
 * travels with the event and lives in a bounded list on the server config.
 */
function newAnalyticsEventId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID().replace(/-/g, '');
  return `ev_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Record a plan purchase. Updates daily analytics for the plan.
 * Called when a user successfully activates a paid plan.
 * Records to localStorage AND syncs to server KV so platform admin analytics are accurate.
 */
export function trackPlanPurchase(planId: string, amountInr: number): void {
  const entries = getPlanAnalyticsEntries();
  const today = todayStr();
  const idx = entries.findIndex((e) => e.planId === planId && e.date === today);
  if (idx >= 0) {
    entries[idx].purchases += 1;
    entries[idx].revenueInr += amountInr;
  } else {
    entries.push({
      planId,
      date: today,
      freeUsersSeen: 0,
      freeUsersStarted: 0,
      purchases: 1,
      revenueInr: amountInr,
      refundsInr: 0,
      upgradesFromFree: 0,
    });
  }
  savePlanAnalyticsEntries(entries);
  // Sync to server KV
  if (typeof fetch === 'function') {
    void fetch('/api/plan-analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: newAnalyticsEventId(), eventType: 'purchase', planId, amountInr }),
    }).catch(() => { /* analytics sync failure should not break purchase */ });
  }
}

/**
 * Record a plan refund. Updates daily analytics for the plan.
 */
export function trackPlanRefund(planId: string, amountInr: number): void {
  const entries = getPlanAnalyticsEntries();
  const today = todayStr();
  const idx = entries.findIndex((e) => e.planId === planId && e.date === today);
  if (idx >= 0) {
    entries[idx].refundsInr += amountInr;
  } else {
    entries.push({
      planId,
      date: today,
      freeUsersSeen: 0,
      freeUsersStarted: 0,
      purchases: 0,
      revenueInr: 0,
      refundsInr: amountInr,
      upgradesFromFree: 0,
    });
  }
  savePlanAnalyticsEntries(entries);
  // Purchases and upgrades were mirrored to the server, refunds were not — so
  // the platform dashboard showed every refund as money still in the bank.
  if (typeof fetch === 'function') {
    void fetch('/api/plan-analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: newAnalyticsEventId(), eventType: 'refund', planId, amountInr }),
    }).catch(() => { /* analytics sync failure should not break the refund */ });
  }
}

/**
 * Record a free user starting to use plan features (e.g., first AI query).
 * Tracks free-tier engagement per plan.
 */
export function trackFreeUserStarted(planId: string): void {
  const entries = getPlanAnalyticsEntries();
  const today = todayStr();
  const idx = entries.findIndex((e) => e.planId === planId && e.date === today);
  if (idx >= 0) {
    entries[idx].freeUsersStarted += 1;
  } else {
    entries.push({
      planId,
      date: today,
      freeUsersSeen: 0,
      freeUsersStarted: 1,
      purchases: 0,
      revenueInr: 0,
      refundsInr: 0,
      upgradesFromFree: 0,
    });
  }
  savePlanAnalyticsEntries(entries);
  if (typeof fetch === 'function') {
    void fetch('/api/plan-analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: newAnalyticsEventId(), eventType: 'free_user_started', planId }),
    }).catch(() => { /* analytics sync failure should not break */ });
  }
}

/**
 * Record a free → paid upgrade. Tracks conversion from free tier to paid plan.
 */
export function trackFreeToPaidUpgrade(planId: string): void {
  const entries = getPlanAnalyticsEntries();
  const today = todayStr();
  const idx = entries.findIndex((e) => e.planId === planId && e.date === today);
  if (idx >= 0) {
    entries[idx].upgradesFromFree += 1;
  } else {
    entries.push({
      planId,
      date: today,
      freeUsersSeen: 0,
      freeUsersStarted: 0,
      purchases: 0,
      revenueInr: 0,
      refundsInr: 0,
      upgradesFromFree: 1,
    });
  }
  savePlanAnalyticsEntries(entries);
  if (typeof fetch === 'function') {
    void fetch('/api/plan-analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: newAnalyticsEventId(), eventType: 'upgrade_from_free', planId }),
    }).catch(() => { /* analytics sync failure should not break */ });
  }
}

/**
 * Record a plan card view (free user saw the plan).
 */
export function trackPlanView(planId: string): void {
  const entries = getPlanAnalyticsEntries();
  const today = todayStr();
  const idx = entries.findIndex((e) => e.planId === planId && e.date === today);
  if (idx >= 0) {
    entries[idx].freeUsersSeen += 1;
  } else {
    entries.push({
      planId,
      date: today,
      freeUsersSeen: 1,
      freeUsersStarted: 0,
      purchases: 0,
      revenueInr: 0,
      refundsInr: 0,
      upgradesFromFree: 0,
    });
  }
  savePlanAnalyticsEntries(entries);
  if (typeof fetch === 'function') {
    void fetch('/api/plan-analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: newAnalyticsEventId(), eventType: 'free_user_seen', planId }),
    }).catch(() => { /* analytics sync failure should not break the page */ });
  }
}

/**
 * Get analytics summary for a specific plan or all plans combined.
 */
export function getPlanAnalytics(planId?: string): PlanAnalyticsSummary {
  const entries = getPlanAnalyticsEntries();
  // A subscription summary ("All Plans") counts plans, not one-off top-ups:
  // booster packs have their own line in the Earnings tab, and the free-tier
  // row is a funnel measurement (it has no purchases or revenue at all).
  const filtered = planId
    ? entries.filter((e) => e.planId === planId)
    : entries.filter((e) => e.planId !== AI_BOOSTER_PLAN_ID && e.planId !== FREE_USAGE_PLAN_ID);
  /**
   * Top-of-funnel numbers are read from EVERY row (including the reserved
   * free-tier one): "how many free users started using the product" is not a
   * property of any single plan.
   */
  const funnel = planId ? filtered : entries;

  const totalPurchases = filtered.reduce((sum, e) => sum + e.purchases, 0);
  const totalRevenueInr = filtered.reduce((sum, e) => sum + e.revenueInr, 0);
  const totalRefundsInr = filtered.reduce((sum, e) => sum + e.refundsInr, 0);
  const freeToPaidUpgrades = filtered.reduce((sum, e) => sum + e.upgradesFromFree, 0);
  const totalFreeStarted = funnel.reduce((sum, e) => sum + e.freeUsersStarted, 0);
  const totalFreeSeen = funnel.reduce((sum, e) => sum + e.freeUsersSeen, 0);

  const freeConversionRate =
    totalFreeStarted > 0 ? Math.round((freeToPaidUpgrades / totalFreeStarted) * 100) : 0;

  // Count active subscribers from user subscriptions.
  //
  // Subscriptions are written per account under `sc_user_subscription_v3_<id>`
  // (see SUB_STORAGE_PREFIX). This block used to read only the old
  // `sc_user_subscription` map, which today's build never writes — so
  // `activeSubscribers` was always 0 and every plan reported 100% churn. Read
  // the current keys, and keep the legacy map as a fallback for old browsers
  // that still hold one.
  let activeSubscribers = 0;
  let churnRate = 0;
  try {
    const now = Date.now();
    const seenUsers = new Set<string>();
    const countsForSlice = (sub: { planId?: unknown; band?: unknown } | null | undefined): boolean => {
      if (!sub) return false;
      if (!planId) return true;
      if (sub.planId === planId) return true;
      return typeof sub.band === 'string' && sub.band === planId;
    };
    const isLive = (sub: { status?: unknown; expiresAt?: unknown } | null | undefined): boolean =>
      Boolean(sub) &&
      sub?.status === 'active' &&
      typeof sub?.expiresAt === 'string' &&
      Date.parse(sub.expiresAt) > now;

    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(SUB_STORAGE_PREFIX)) continue;
      try {
        const sub = JSON.parse(window.localStorage.getItem(key) || 'null');
        if (isLive(sub) && countsForSlice(sub)) {
          activeSubscribers += 1;
          seenUsers.add(key.slice(SUB_STORAGE_PREFIX.length));
        }
      } catch { /* skip one corrupt record, keep counting the rest */ }
    }

    const rawSubs = window.localStorage.getItem('sc_user_subscription');
    if (rawSubs) {
      const subs = JSON.parse(rawSubs);
      for (const userId in subs) {
        if (seenUsers.has(userId)) continue;
        const sub = subs[userId];
        if (isLive(sub) && countsForSlice(sub)) activeSubscribers += 1;
      }
    }
  } catch { /* ignore */ }

  if (totalPurchases > 0) {
    // A subscriber whose plan is not in this slice (or a school seat that is
    // still active) could push the raw ratio below zero or past 100 — a
    // "-40% churn" tile is nonsense. Clamp to the only range a rate can have.
    churnRate = Math.min(
      100,
      Math.max(0, Math.round(((totalPurchases - activeSubscribers) / totalPurchases) * 100)),
    );
  }

  return {
    planId,
    totalPurchases,
    totalRevenueInr,
    totalRefundsInr,
    freeToPaidUpgrades,
    freeConversionRate,
    freeUsersStarted: totalFreeStarted,
    freeUsersSeen: totalFreeSeen,
    activeSubscribers,
    churnRate,
  };
}

/**
 * Get platform earnings summary across all sources.
 * Combines plan analytics + institution seat payments + AI booster purchases.
 */
export function getPlatformEarningsSummary(): PlatformEarningsSummary {
  const config = loadMonetizationConfig();
  const planEntries = config.planAnalytics || [];

  // Plan revenue and booster revenue are different lines: a pass is a
  // subscription, a booster pack is a one-off top-up. Counting a made-up 5%
  // share here used to inflate both the booster tile and the grand total.
  const planRevenueInr = planEntries
    .filter((e) => e.planId !== AI_BOOSTER_PLAN_ID)
    .reduce((sum, e) => sum + e.revenueInr, 0);
  const boosterRevenueInr = planEntries
    .filter((e) => e.planId === AI_BOOSTER_PLAN_ID)
    .reduce((sum, e) => sum + e.revenueInr, 0);

  // Seat revenue from institution offline payments
  let seatRevenueInr = 0;
  for (const code in config.institutionLicenses) {
    const lic = config.institutionLicenses[code];
    seatRevenueInr += (lic.offlinePayments || []).reduce((sum, p) => sum + (p.amountInr || 0), 0);
  }

  /**
   * Store revenue is separate — the book store keeps its own order log.
   *
   * The key read here used to be `sc_store_orders`, which no code has ever
   * written: the store writes a per-buyer list (`sc_store_orders_v1_<uid>`) and
   * a device-wide log (`sc_store_orders_v1_all`). So this tile was always ₹0 on
   * a device with real sales, while the Payments tab could show them. Both keys
   * are read now (legacy one last, for old browsers), de-duplicated by order id,
   * and refunded orders come off the total instead of staying counted as
   * revenue forever.
   */
  let storeRevenueInr = 0;
  let storeRefundsInr = 0;
  try {
    const seen = new Set<string>();
    const orders: any[] = [];
    const pushRows = (raw: string | null) => {
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      for (const row of parsed) {
        if (!row || typeof row !== 'object') continue;
        const id = String((row as any).id || '');
        if (id) {
          if (seen.has(id)) continue;
          seen.add(id);
        }
        orders.push(row);
      }
    };
    pushRows(window.localStorage.getItem('sc_store_orders_v1_all'));
    pushRows(window.localStorage.getItem('sc_store_orders'));
    // Gross store sales vs money handed back are counted separately; the net
    // figure is derived once, below, together with plan refunds.
    let grossStore = 0;
    for (const o of orders) {
      const paise = Number(o?.amountPaise) || 0;
      if (!Number.isFinite(paise) || paise <= 0) continue;
      if (o?.status === 'refunded') storeRefundsInr += paise / 100;
      else if (o?.status === 'paid' || o?.status === 'succeeded') grossStore += paise / 100;
    }
    storeRevenueInr = grossStore;
  } catch { /* ignore a corrupt log — revenue is not worth crashing a dashboard */ }

  const grossRevenueInr = planRevenueInr + storeRevenueInr + seatRevenueInr + boosterRevenueInr;

  /**
   * Refunds are money that came in and then went back out. The tab used to show
   * gross only, so a fully refunded pass still looked like profit. Both numbers
   * are exposed: gross is what was collected, net is what the platform kept.
   */
  const planRefundsInr = planEntries.reduce((sum, e) => sum + (e.refundsInr || 0), 0);
  const refundsInr = planRefundsInr + storeRefundsInr;
  const totalRevenueInr = Math.max(0, grossRevenueInr - refundsInr);

  // Top plans by revenue
  const planTotals: Record<string, { revenueInr: number; purchases: number }> = {};
  for (const e of planEntries) {
    if (e.planId === AI_BOOSTER_PLAN_ID) continue;
    if (!planTotals[e.planId]) planTotals[e.planId] = { revenueInr: 0, purchases: 0 };
    planTotals[e.planId].revenueInr += e.revenueInr;
    planTotals[e.planId].purchases += e.purchases;
  }
  const topPlans = Object.entries(planTotals)
    .map(([planId, val]) => ({ planId, ...val }))
    .sort((a, b) => b.revenueInr - a.revenueInr)
    .slice(0, 5);

  // Monthly trend
  const monthMap: Record<string, number> = {};
  for (const e of planEntries) {
    // The trend line is "subscription revenue this month".
    if (e.planId === AI_BOOSTER_PLAN_ID) continue;
    // A row with no usable date cannot be placed on a monthly line. It still
    // counts in the "this period" totals above; inventing a month for it would
    // put revenue on the chart that nobody can trace.
    if (!e.date) continue;
    const month = e.date.slice(0, 7); // YYYY-MM
    monthMap[month] = (monthMap[month] || 0) + e.revenueInr;
  }
  const monthlyTrend = Object.entries(monthMap)
    .map(([month, revenueInr]) => ({ month, revenueInr }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return {
    totalRevenueInr,
    grossRevenueInr,
    refundsInr,
    planRefundsInr,
    storeRefundsInr,
    planRevenueInr,
    storeRevenueInr,
    seatRevenueInr,
    boosterRevenueInr,
    topPlans,
    monthlyTrend,
  };
}

/**
 * Get per-plan analytics breakdown for all plans.
 */
export function getAllPlanAnalytics(): Array<PlanAnalyticsSummary & { planLabel: string; priceInr: number }> {
  const config = loadMonetizationConfig();
  const planIds = new Set<string>();
  for (const p of config.independentPlans) planIds.add(p.id);

  const results = [];
  for (const planId of planIds) {
    const summary = getPlanAnalytics(planId);
    const plan = config.independentPlans.find((p) => p.id === planId);
    results.push({
      ...summary,
      planId,
      planLabel: plan?.durationLabel || planId,
      priceInr: plan?.priceInr || 0,
    });
  }
  return results;
}
