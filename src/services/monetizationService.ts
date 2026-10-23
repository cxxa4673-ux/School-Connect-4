import {
  DEFAULT_MONETIZATION_CONFIG,
  createDefaultUserSubscription,
  ensureInstitutionLicense,
  mutateInstitutionSeatState,
  syncSubscriptionWithSchoolSeat,
  bandForClass,
  type InstitutionLicenseConfig,
  type OfflinePaymentRecord,
  type PlatformMonetizationConfig,
  type StudentSeatStatus,
  type UserSubscriptionState,
} from '../lib/monetization';
import type { Institution, UserProfile } from '../types';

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
          ? parsed.independentPlans
          : DEFAULT_MONETIZATION_CONFIG.independentPlans,
      teacherPlan: {
        ...DEFAULT_MONETIZATION_CONFIG.teacherPlan,
        ...(parsed.teacherPlan || {}),
      },
      schoolSlabs:
        Array.isArray(parsed.schoolSlabs) && parsed.schoolSlabs.length > 0
          ? parsed.schoolSlabs
          : DEFAULT_MONETIZATION_CONFIG.schoolSlabs,
      globalQuotas: {
        ...DEFAULT_MONETIZATION_CONFIG.globalQuotas,
        ...(parsed.globalQuotas || {}),
      },
      institutionLicenses: {
        ...DEFAULT_MONETIZATION_CONFIG.institutionLicenses,
        ...(parsed.institutionLicenses || {}),
      },
      communityByokKeys: Array.isArray(parsed.communityByokKeys)
        ? parsed.communityByokKeys
        : DEFAULT_MONETIZATION_CONFIG.communityByokKeys,
    };
  } catch {
    return DEFAULT_MONETIZATION_CONFIG;
  }
}

export function saveMonetizationConfig(next: PlatformMonetizationConfig): PlatformMonetizationConfig {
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
  if (typeof fetch === 'function') {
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
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);

    const dailyUsage =
      parsed.dailyUsage?.date === today
        ? { ...base.dailyUsage, ...parsed.dailyUsage }
        : base.dailyUsage;
    const monthlyUsage =
      parsed.monthlyUsage?.month === month
        ? { ...base.monthlyUsage, ...parsed.monthlyUsage }
        : base.monthlyUsage;

    return {
      ...base,
      ...parsed,
      userId: cleanId,
      dailyUsage,
      monthlyUsage,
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

  if (planId === 'teacher_pro_1m' || planId === 'teacher_pro_1y') {
    const days = planId === 'teacher_pro_1y' ? 365 : 30;
    const price =
      planId === 'teacher_pro_1y'
        ? config.teacherPlan.yearlyPriceInr
        : config.teacherPlan.monthlyPriceInr;
    const next: UserSubscriptionState = {
      ...current,
      planId,
      band: 'teacher_pro',
      status: 'active',
      lockedPriceInr: price,
      startedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + days * 86400000).toISOString(),
    };
    saveUserSubscription(next);
    return {
      ok: true,
      message: `Teacher Pro Plan (${days} days) activated at locked price ₹${price}!`,
      subscription: next,
    };
  }

  const card = config.independentPlans.find((p) => p.id === planId);
  if (!card) {
    return { ok: false, message: 'Selected plan was not found.', subscription: current };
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
  const next: UserSubscriptionState = {
    ...current,
    aiBoosterCredits: (current.aiBoosterCredits || 0) + (config.aiBoosterCredits || 100),
  };
  return saveUserSubscription(next);
}

/**
 * Save user's optional BYOK (Bring Your Own Gemini API Key).
 * When contributeToCommunity is true, the key is also added to the community AI key pool
 * so that other users without their own key can benefit from unlimited AI.
 */
export function saveUserByokGeminiKey(
  userId: string,
  apiKey: string,
  contributeToCommunity = false,
): UserSubscriptionState {
  const current = loadUserSubscription(userId);
  const clean = apiKey.trim();
  const next: UserSubscriptionState = {
    ...current,
    byokGeminiKey: clean || undefined,
  };
  saveUserSubscription(next);
  if (contributeToCommunity && clean && clean.length >= 12) {
    addToCommunityKeyPool(clean, userId);
  }
  return next;
}

/**
 * Community AI Key Pool — user-contributed keys that are shared across all users.
 * When a user adds their key and opts in to share, other users without their own
 * key can use any available community key for unlimited AI.
 */
const COMMUNITY_KEY_STORAGE = 'sc_community_byok_pool_v1';

export function getCommunityKeyPool(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COMMUNITY_KEY_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed.filter((k) => k.length >= 12) : [];
  } catch {
    return [];
  }
}

export function addToCommunityKeyPool(apiKey: string, contributorId?: string): void {
  const clean = apiKey.trim();
  if (!clean || clean.length < 12) return;
  if (typeof window === 'undefined') return;
  const pool = getCommunityKeyPool();
  if (!pool.includes(clean)) {
    pool.push(clean);
    try {
      window.localStorage.setItem(COMMUNITY_KEY_STORAGE, JSON.stringify(pool));
    } catch {
      /* storage quota fallback */
    }
  }
  // Also sync to platform config so admin console can see the community pool
  const config = loadMonetizationConfig();
  const updated: PlatformMonetizationConfig = {
    ...config,
    communityByokKeys: Array.from(new Set([...config.communityByokKeys, ...getCommunityKeyPool()])),
  };
  saveMonetizationConfig(updated);
  emitChanged();
}

export function removeFromCommunityKeyPool(apiKey: string): void {
  const clean = apiKey.trim();
  if (typeof window === 'undefined') return;
  const pool = getCommunityKeyPool().filter((k) => k !== clean);
  try {
    window.localStorage.setItem(COMMUNITY_KEY_STORAGE, JSON.stringify(pool));
  } catch {
    /* ignore */
  }
  const config = loadMonetizationConfig();
  saveMonetizationConfig({
    ...config,
    communityByokKeys: pool,
  });
  emitChanged();
}

/**
 * Get a valid community key from the pool (first available).
 */
export function getCommunityKey(): string | undefined {
  const pool = getCommunityKeyPool();
  return pool[0] || undefined;
}

/**
 * Check and consume Dual-Cap AI Quota (Daily Speed Limit + Monthly Cap + BYOK Bypass + Booster Credits).
 */
export function checkAndConsumeAiQuota(
  user: Pick<UserProfile, 'id' | 'role' | 'schoolConnectId' | 'institutionId' | 'standardClass'>,
  kind: 'aiChat' | 'aiTools' | 'aiPhoto' | 'aiVoice',
  institution?: Institution | null,
  consume = true,
): {
  allowed: boolean;
  usingByok: boolean;
  byokKey?: string;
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
  const schoolKey = eff.license?.schoolByokGeminiKey?.trim();
  // Community key pool: if user has no own key and school has no key, fall back to community pool
  const communityKey = !userKey && !schoolKey ? getCommunityKey() : undefined;
  const activeByok = userKey || schoolKey || communityKey;

  // Lock 4: Parent Portal is 100% Free for monitoring; interactive AI chat & tools are locked unless BYOK is provided
  if (user.role === 'parent' && !activeByok) {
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

  // Honor Teacher Pro configured AI limits from Tab 1 -> Section 1B
  if (user?.role === 'teacher' && eff.hasFullProAccess) {
    if (kind === 'aiChat') {
      dailyLimit = config.teacherPlan.proAiChatDaily || dailyLimit;
      monthlyLimit = config.teacherPlan.proAiChatMonthly || monthlyLimit;
    } else if (kind === 'aiTools') {
      dailyLimit = config.teacherPlan.proAiToolsDaily || dailyLimit;
      monthlyLimit = config.teacherPlan.proAiToolsMonthly || monthlyLimit;
    }
  }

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

  // If user or school has configured their own Gemini API key -> Unlimited AI at ₹0 server cost!
  if (activeByok && activeByok.length >= 12) {
    if (consume) {
      sub.dailyUsage[kind] = dailyUsed + 1;
      sub.monthlyUsage[kind] = monthlyUsed + 1;
      saveUserSubscription(sub);
    }
    return {
      allowed: true,
      usingByok: true,
      byokKey: activeByok,
      dailyUsed: dailyUsed + (consume ? 1 : 0),
      dailyLimit: 9999,
      monthlyUsed: monthlyUsed + (consume ? 1 : 0),
      monthlyLimit: 99999,
      boosterRemaining: sub.aiBoosterCredits || 0,
    };
  }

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
        ? 'This AI feature is disabled in your current plan. Paste your free personal AI access key to unlock unlimited AI!'
        : `Unlock ${kind === 'aiPhoto' ? 'Photo Doubt Solving' : 'AI Voice Audio'} with the Pro Pass (starting at ₹${bandForClass(user.standardClass) === 'junior' ? 25 : 35}/mo) or paste your free personal AI key!`,
    };
  }

  if (dailyUsed >= dailyLimit || monthlyUsed >= monthlyLimit) {
    // Check if user has AI Booster Credits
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

    return {
      allowed: false,
      usingByok: false,
      dailyUsed,
      dailyLimit,
      monthlyUsed,
      monthlyLimit,
      boosterRemaining: 0,
      reason:
        dailyUsed >= dailyLimit
          ? `Today's high-speed quota (${dailyUsed}/${dailyLimit}) reached! Resets at 12:00 AM — or paste your free personal AI key / add an AI Booster Pack (₹${config.aiBoosterPriceInr}) to continue immediately.`
          : `Monthly fair-use AI quota (${monthlyUsed}/${monthlyLimit}) reached! Paste your free personal AI key or add a ₹${config.aiBoosterPriceInr} AI Booster Pack (+${config.aiBoosterCredits} runs).`,
    };
  }

  if (consume) {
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
    boosterRemaining: sub.aiBoosterCredits || 0,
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
 * Update an institution's license record inside PlatformMonetizationConfig.
 */
export function saveInstitutionLicense(license: InstitutionLicenseConfig): PlatformMonetizationConfig {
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
  return saveMonetizationConfig(next);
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
  const res = mutateInstitutionSeatState(currentLicense, studentKey, nextState);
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
  const entry: OfflinePaymentRecord = {
    ...payment,
    id: `pay_${Date.now()}`,
    date: new Date().toISOString(),
  };
  const updated: InstitutionLicenseConfig = {
    ...current,
    status: 'active',
    totalSeats: Math.max(1, current.totalSeats + (payment.seatsAdded || 0)),
    expiryDate: extendExpiryDate || current.expiryDate,
    offlinePayments: [entry, ...(current.offlinePayments || [])],
    updatedAt: new Date().toISOString(),
  };
  saveInstitutionLicense(updated);
  return updated;
}
