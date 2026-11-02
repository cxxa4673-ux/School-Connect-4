import type { Institution, Question, Test, TestAttempt, UserProfile } from '../types';
import { dateInAppZone, daysBetweenIso } from './appDate';

export type PlanBand = 'free' | 'junior' | 'senior';
export type PlanDurationId = '1m' | '3m' | '6m' | '1y';
export type SchoolPlanTier = 'A' | 'B' | 'C';
export type LicenseStatus = 'trial' | 'active' | 'grace_period' | 'paused' | 'expired';
export type StudentSeatStatus = 'active' | 'hold' | 'removed';
export type FeatureOverrideMode = 'on' | 'off' | 'free';

export type MonetizationFeatureKey =
  | 'activeStudentSeats'
  | 'monthlySeatSwapPct'
  | 'freeTeachersPer50Seats'
  | 'maxBatches'
  | 'maxDevicesPerUser'
  | 'ncertAndCoreHabitFree'
  | 'ownBooksChaptersPerSubj'
  | 'boardSqpPacksPerSubj'
  | 'pyqDailyQuestions'
  | 'pyqPremiumTabs'
  | 'pyqStructureFilters'
  | 'studySmartShelves'
  | 'mindMapsAndFlashcards'
  | 'reviseHubFull'
  | 'bookmarkFolders'
  | 'customTestsPerMonth'
  | 'classroomTestsPerBatchMo'
  | 'analyticsHistoryDays'
  | 'aiChatLimits'
  | 'aiStudyToolsLimits'
  | 'aiPhotoDoubtLimits'
  | 'aiVoiceTtsLimits'
  | 'callMinutesPerDay'
  | 'cloudStorageAndParentAi';

export type FeatureCategory =
  | 'seats_access'
  | 'content_pyq'
  | 'tests_analytics'
  | 'ai_storage_calls';

export interface MonetizationFeatureSpec {
  number: number;
  key: MonetizationFeatureKey;
  category: FeatureCategory;
  name: string;
  unit: string;
  description: string;
  freeDefault: number;
  paidDefault: number;
  monthlyCapFree?: number;
  monthlyCapPaid?: number;
  /** Estimated monthly server/AI cost in INR per unit (used by Loss-Guard calculator). */
  estMonthlyCostPerUnitInr: number;
  isBoolean?: boolean;
  /** True = only institution-linked accounts can access this feature. */
  institutionOnly?: boolean;
}

export interface IndependentPlanCardConfig {
  id: string;
  band: 'junior' | 'senior';
  durationId: PlanDurationId;
  durationLabel: string;
  durationDays: number;
  priceInr: number;
  mrpInr: number;
  badge: string;
  visible: boolean;
  /** When false, new purchases of this plan are blocked (paused). Existing subscribers keep access. */
  enabled: boolean;
}

export interface SchoolPlanConfig {
  id: 'plan_a' | 'plan_b' | 'plan_c';
  tier: SchoolPlanTier;
  name: string;
  monthlyPricePerSeatInr: number;
  yearlyPricePerSeatInr: number;
  teacherCount: number;
  booksChaptersPerSubject: number;
  pyqDailyLimit: number;
  aiChatDaily: number;
  aiStudyToolsDaily: number;
  photoDoubtDaily: number;
  aiVoiceDaily: number;
  callsDailyMinutes: number;
  customTestsPerMonth: number;
  analyticsHistoryDays: number;
  /** When false, new enrollments in this plan tier are blocked (paused). Existing students keep access. */
  enabled: boolean;
}

export interface FeatureQuotaValue {
  mode: FeatureOverrideMode;
  freeLimit: number;
  paidLimit: number;
  monthlyFreeCap?: number;
  monthlyPaidCap?: number;
}

export interface OfflinePaymentRecord {
  id: string;
  date: string;
  amountInr: number;
  mode: 'UPI' | 'NEFT' | 'Cheque' | 'Cash' | 'Online';
  reference: string;
  seatsAdded: number;
  monthsAdded: number;
  note: string;
  recordedBy?: string;
}

/**
 * What a school asks for when it needs more seats mid-year.
 *
 * The campus console used to call `recordInstitutionSeatPayment()` itself with
 * `mode: 'Online'` — no gateway, no money — so pressing the button instantly
 * granted paid capacity, wrote a "payment" into the platform's revenue table
 * (inflating seat revenue by money nobody had collected) and told the school
 * the seats were live. A request is the honest shape: it records what the
 * school wants, grants nothing, and waits for the office to record the payment.
 */
export interface SeatTopUpRequest {
  id: string;
  requestedAt: string;
  seats: number;
  amountInr: number;
  months: number;
  note: string;
  requestedBy?: string;
}

export interface InstitutionCustomFeatureOverride {
  mode: FeatureOverrideMode;
  limit: number;
  monthlyCap?: number;
}

export interface InstitutionLicenseConfig {
  institutionId: string;
  schoolConnectId: string;
  institutionName: string;
  planMode: 'standard' | 'custom';
  planTier: SchoolPlanTier;
  status: LicenseStatus;
  totalSeats: number;
  startDate: string;
  expiryDate: string;
  customPricePerStudentMoInr?: number;
  customPricePerStudentYrInr?: number;
  /** Student ID or SC-ID -> seat status ('active' | 'hold' | 'removed'). */
  seatStates: Record<string, StudentSeatStatus>;
  /** YYYY-MM month key for swap counter reset. */
  monthlySwapMonth: string;
  monthlySwapsUsed: number;
  customSwapCapPct: number;
  extraTeachersPurchased: number;
  schoolByokGeminiKey?: string;
  /** When true, the campus key is also contributed to the community AI key pool. */
  schoolByokContributeCommunity?: boolean;
  featureOverrides: Partial<Record<MonetizationFeatureKey, InstitutionCustomFeatureOverride>>;
  offlinePayments: OfflinePaymentRecord[];
  /** Top-ups a school has asked for; granted only when a payment is recorded. */
  pendingSeatRequests?: SeatTopUpRequest[];
  updatedAt: string;
}

/**
 * What the system last PROVED about the user's own AI key.
 *
 * Until 2026-10-29 a key was "active" simply because a 12+ character string sat
 * in storage. A student deleted their key in Google AI Studio, the app kept
 * saying "Your own key", and every answer actually came from the platform's Groq
 * key. A key is now trusted only after `/api/ai/key-check` really called Google
 * with it (`state: 'valid'`); a refusal marks it `invalid` and the quota engine
 * stops treating it as a source, so accounting and the badge stay honest.
 */
export interface ByokKeyStatus {
  /**
   * Version of the check that produced this proof.
   *
   * `2` = "the AI answered a question" (current definition of valid) and "a key
   * is only rejected when Google said no". Entries written by the first version
   * of the check are treated as UNVERIFIED instead of believed: they were
   * produced by a gate that rejected real keys over their prefix, and that could
   * mark a key "rejected" after nothing worse than a network blip.
   */
  version?: 2;
  state: 'valid' | 'invalid';
  /** ISO timestamp of the check that produced `state`. */
  checkedAt: string;
  /** Model the check actually answered with (proves a real generation ran). */
  model?: string;
  /** `…abcd` — never the key itself. */
  fingerprint?: string;
  /** Short, already-redacted reason for an `invalid` verdict. */
  reason?: string;
}

export interface UserSubscriptionState {
  userId: string;
  planId: string;
  band: PlanBand;
  status: 'free' | 'active' | 'frozen_by_school' | 'expired';
  /** Price locked at checkout time (Rule: Existing Buyer Grandfathering). */
  lockedPriceInr: number;
  startedAt?: string;
  expiresAt?: string;
  /** Scenario 2: Remaining personal pass days frozen while school seat is active. */
  frozenRemainingDays: number;
  frozenAt?: string;
  frozenPlanId?: string;
  frozenBand?: PlanBand;
  aiBoosterCredits: number;
  byokGeminiKey?: string;
  /** Proof that the saved key was really tested (see `ByokKeyStatus`). */
  byokKeyStatus?: ByokKeyStatus;
  /**
   * When a live request proved the CAMPUS key dead. The school owns that key,
   * so a student cannot delete it — the engine instead stops handing it out for
   * a while (every attempt on it used to waste a provider call and then bill
   * the student's plan, request after request, across the whole campus).
   */
  campusKeyFailedAt?: string;
  /** Redacted reason the campus key was refused, for the settings panel. */
  campusKeyFailureReason?: string;
  /** BYOK key usage tracked separately from plan quota — BYOK keys are free. */
  byokDailyUsage: {
    date: string;
    aiChat: number;
    aiTools: number;
    aiPhoto: number;
    aiVoice: number;
  };
  byokMonthlyUsage: {
    month: string;
    aiChat: number;
    aiTools: number;
    aiPhoto: number;
    aiVoice: number;
  };
  /** Campus/school BYOK key usage — independent from user's own BYOK counter. */
  campusByokDailyUsage: {
    date: string;
    aiChat: number;
    aiTools: number;
    aiPhoto: number;
    aiVoice: number;
  };
  campusByokMonthlyUsage: {
    month: string;
    aiChat: number;
    aiTools: number;
    aiPhoto: number;
    aiVoice: number;
  };
  registeredDevices: string[];
  activeSessionId?: string;
  dailyUsage: {
    date: string;
    aiChat: number;
    aiTools: number;
    aiPhoto: number;
    aiVoice: number;
    pyqChecked: number;
    callMinutes: number;
  };
  monthlyUsage: {
    month: string;
    aiChat: number;
    aiTools: number;
    aiPhoto: number;
    aiVoice: number;
    customTests: number;
    parentAiReports: number;
  };
  lastActiveAt: string;
  /**
   * The most recent ONLINE payment for this account — what support needs when a
   * student says "I paid but have no pass". Written only after the server
   * verified the capture; an offline order leaves it unset.
   */
  lastPayment?: {
    gateway: string;
    paymentId: string;
    gatewayOrderId?: string;
    planId: string;
    amountInr: number;
    paidAt: string;
  };
}

export interface PlatformMonetizationConfig {
  version: number;
  updatedAt: string;
  updatedBy?: string;
  targetMarginPct: number;
  aiBoosterPriceInr: number;
  aiBoosterCredits: number;
  inactivityWarningDays: number;
  inactivityDeleteDays: number;
  chatMediaExpireDays: number;
  independentPlans: IndependentPlanCardConfig[];
  schoolPlans: SchoolPlanConfig[];
  globalQuotas: Record<MonetizationFeatureKey, FeatureQuotaValue>;
  institutionLicenses: Record<string, InstitutionLicenseConfig>;
  /** Community AI key pool — user-contributed keys with daily usage tracking. */
  communityByokKeys: CommunityKeyEntry[];
  /** Plan & payment analytics — daily records for per-plan tracking. */
  planAnalytics: PlanAnalyticsEntry[];
  /**
   * Ids of analytics events the server has already counted (bounded, oldest
   * dropped first).
   *
   * Every event POST now carries an id, so a retried request — flaky network, a
   * reload mid-flight, a double-tap — updates the totals once instead of twice.
   * The browser cannot make this idempotent on its own: it is the server that
   * has to remember what it already counted.
   */
  planAnalyticsEventIds?: string[];
}

export interface CommunityKeyEntry {
  key: string;
  contributorId: string;
  contributorName: string;
  /** Daily request limit per key (from Google AI Studio free tier: ~100-1500 req/day). */
  dailyLimit: number;
  /** Requests consumed today. */
  dailyUsed: number;
  /** YYYY-MM-DD when dailyUsed resets. */
  dailyResetDate: string;
  /** 'active' = available in pool; 'cooldown' = limit reached, removed until recalled. */
  status: 'active' | 'cooldown';
  /** ISO timestamp when key entered cooldown. */
  cooldownSince?: string;
  /** Whether auto-recall has been attempted for this cooldown cycle. */
  recallAttempted?: boolean;
  /**
   * `true` = this key passed the live check when it was contributed.
   * `undefined` = legacy entry from before the check existed (still usable, but
   * removed the first time a request on it is refused).
   */
  verified?: boolean;
}

/* ── Plan & Payment Analytics ────────────────────────────────────────── */

/**
 * The AI Booster top-up is sold per-pack (₹29 for +100 generations), not as a
 * time pass — but its money is still real money. It is recorded as a plan
 * analytics entry under this reserved id so the admin "Earnings" tab can add it
 * up from actual purchases instead of guessing a share of plan revenue.
 *
 * Reserved id: never add a purchasable plan with this id in the catalogue.
 */
export const AI_BOOSTER_PLAN_ID = 'ai-booster';

/**
 * Reserved analytics id for "a free user actually used a paid-plan feature".
 *
 * This is the denominator of the Free→Paid funnel: `freeConversionRate` is
 * upgrades ÷ free users who started, and `trackFreeUserStarted()` existed with
 * no call site, so the rate was always 0 % and read as "nobody converts" rather
 * than "nobody measured". It carries no money, so it is kept out of plan revenue
 * and out of the plan leaderboard, and never becomes a purchasable plan.
 */
export const FREE_USAGE_PLAN_ID = 'free-tier';

/** Daily analytics record for a plan (purchases, revenue, free usage). */
export interface PlanAnalyticsEntry {
  planId: string;
  date: string;          // YYYY-MM-DD
  freeUsersSeen: number; // Users who viewed the plan card
  freeUsersStarted: number; // Free users who used plan features
  purchases: number;     // New paid purchases
  revenueInr: number;    // Total revenue from purchases
  refundsInr: number;    // Refund amount
  upgradesFromFree: number; // Free → Paid conversions
}

/** Summary analytics for a single plan or all plans. */
export interface PlanAnalyticsSummary {
  planId?: string;
  totalPurchases: number;
  totalRevenueInr: number;
  totalRefundsInr: number;
  freeToPaidUpgrades: number;
  freeConversionRate: number; // percentage
  /** Free users who actually used the plan's features (denominator of the funnel). */
  freeUsersStarted: number;
  /** Free users who merely viewed the plan card (top of the funnel). */
  freeUsersSeen: number;
  activeSubscribers: number;
  churnRate: number; // percentage
}

/** Platform earnings summary across all sources. */
export interface PlatformEarningsSummary {
  /** What the platform actually kept: gross collected minus refunds. */
  totalRevenueInr: number;
  /** Everything collected before refunds. */
  grossRevenueInr: number;
  /** Money refunded to customers, plan passes plus book-store orders. */
  refundsInr: number;
  /** The plan-pass part of `refundsInr`. */
  planRefundsInr: number;
  /** The book-store part of `refundsInr` (local-mode order log). */
  storeRefundsInr: number;
  planRevenueInr: number;
  storeRevenueInr: number;
  seatRevenueInr: number;
  boosterRevenueInr: number;
  topPlans: Array<{ planId: string; revenueInr: number; purchases: number }>;
  monthlyTrend: Array<{ month: string; revenueInr: number }>;
}

/**
 * Complete 24-Feature Master List (Free + Paid + School Configurable).
 */
export const MONETIZATION_FEATURES: MonetizationFeatureSpec[] = [
  {
    number: 1,
    key: 'activeStudentSeats',
    category: 'seats_access',
    name: 'Active Student Seats',
    unit: 'Seats Count',
    description: 'Total active enrolled student seats covered by the institution license.',
    freeDefault: 15,
    paidDefault: 200,
    estMonthlyCostPerUnitInr: 0.15,
    institutionOnly: true,
  },
  {
    number: 2,
    key: 'monthlySeatSwapPct',
    category: 'seats_access',
    name: 'Monthly Seat Swap Cap',
    unit: '% of Seats / Month',
    description: 'Max percentage of seats a school can rotate (Active -> Hold/Remove -> New) per month.',
    freeDefault: 0,
    paidDefault: 10,
    estMonthlyCostPerUnitInr: 0,
  },
  {
    number: 3,
    key: 'freeTeachersPer50Seats',
    category: 'seats_access',
    name: 'Included Teacher Accounts',
    unit: 'Teachers / 50 Seats',
    description: 'Free faculty accounts bundled per 50 active student seats.',
    freeDefault: 1,
    paidDefault: 5,
    estMonthlyCostPerUnitInr: 0.4,
  },
  {
    number: 4,
    key: 'maxBatches',
    category: 'seats_access',
    name: 'Active Batches',
    unit: 'Batches Count',
    description: 'Maximum classroom batches an institution or teacher can run.',
    freeDefault: 1,
    paidDefault: 10,
    estMonthlyCostPerUnitInr: 0.05,
    institutionOnly: true,
  },
  {
    number: 5,
    key: 'maxDevicesPerUser',
    category: 'seats_access',
    name: 'Max Logged-in Devices',
    unit: 'Devices / User',
    description: 'Maximum devices per account (with single active CBT/AI session guard).',
    freeDefault: 1,
    paidDefault: 2,
    estMonthlyCostPerUnitInr: 0,
  },
  {
    number: 6,
    key: 'ncertAndCoreHabitFree',
    category: 'content_pyq',
    name: 'NCERT Hub, Syllabus, Daily Goals & Community',
    unit: 'ON (1) / OFF (0)',
    description: 'Official NCERT PDFs, Syllabus Tracker, Daily Streak & Community habit hooks.',
    freeDefault: 1,
    paidDefault: 1,
    estMonthlyCostPerUnitInr: 0.1,
    isBoolean: true,
  },
  {
    number: 7,
    key: 'ownBooksChaptersPerSubj',
    category: 'content_pyq',
    name: '69 Original Books (1,116 Chapters)',
    unit: 'Chapters / Subject',
    description: 'In-house illustrated books (Class 1–12) in watermarked reader (999 = All Chapters).',
    freeDefault: 2,
    paidDefault: 999,
    estMonthlyCostPerUnitInr: 0.002,
  },
  {
    number: 8,
    key: 'boardSqpPacksPerSubj',
    category: 'content_pyq',
    name: 'CBSE 2025-26 Board SQP & SST Mapwork Packs',
    unit: 'Papers / Subject',
    description: 'Official pattern sample papers + step-by-step marking schemes & 42 mapwork Qs.',
    freeDefault: 1,
    paidDefault: 25,
    estMonthlyCostPerUnitInr: 0.02,
  },
  {
    number: 9,
    key: 'pyqDailyQuestions',
    category: 'content_pyq',
    name: 'PYQ Explorer (All Questions Tab)',
    unit: 'Questions Checked / Day',
    description: 'First 2 chapters free per subject + daily checked question limit (9999 = Unlimited).',
    freeDefault: 15,
    paidDefault: 9999,
    estMonthlyCostPerUnitInr: 0.0002,
  },
  {
    number: 10,
    key: 'pyqPremiumTabs',
    category: 'content_pyq',
    name: 'PYQ 5 Premium Tabs (Must Do, Topics, Mistakes, Analytics, More)',
    unit: 'Tabs Unlocked (0–5)',
    description: 'ExamGoal-style chapter tabs: Must Do sets, Topic weightage, Mistakes, Analytics, Notes.',
    freeDefault: 0,
    paidDefault: 5,
    estMonthlyCostPerUnitInr: 0.1,
  },
  {
    number: 11,
    key: 'pyqStructureFilters',
    category: 'content_pyq',
    name: 'PYQ Structure Filters & Session Resume',
    unit: 'ON (1) / OFF (0)',
    description: 'Assertion-Reason, Matching Table, Statement-Set filters & practice session resume.',
    freeDefault: 0,
    paidDefault: 1,
    estMonthlyCostPerUnitInr: 0.05,
    isBoolean: true,
  },
  {
    number: 12,
    key: 'studySmartShelves',
    category: 'content_pyq',
    name: 'Unified Study & Library (8 Smart Shelves + Official Notes)',
    unit: 'Shelves Unlocked (2–8)',
    description: 'Concept Maps, Formula Sheets, Practice Sets, Revision Papers & Official Notes.',
    freeDefault: 2,
    paidDefault: 8,
    estMonthlyCostPerUnitInr: 0.05,
  },
  {
    number: 13,
    key: 'mindMapsAndFlashcards',
    category: 'content_pyq',
    name: 'Mind Maps & Spaced Flashcards',
    unit: 'Max Saved Flashcards',
    description: 'Class 12/JEE Mind Maps & SM-2 Spaced Repetition Flashcard deck capacity.',
    freeDefault: 20,
    paidDefault: 2000,
    estMonthlyCostPerUnitInr: 0.0005,
  },
  {
    number: 14,
    key: 'reviseHubFull',
    category: 'content_pyq',
    name: 'Revise Hub (Mistake Re-Test, Weak Topic Pack, Rapid Drill)',
    unit: 'ON (1) / OFF (0)',
    description: 'Full Mistake Notebook re-testing, Weak Topic Pack & Rapid Drill.',
    freeDefault: 0,
    paidDefault: 1,
    estMonthlyCostPerUnitInr: 0.15,
    isBoolean: true,
  },
  {
    number: 15,
    key: 'bookmarkFolders',
    category: 'content_pyq',
    name: 'Bookmark Questions & Custom Folders',
    unit: 'Custom Folders Count',
    description: 'Custom bookmark collections & collection-based practice drills.',
    freeDefault: 0,
    paidDefault: 20,
    estMonthlyCostPerUnitInr: 0.01,
  },
  {
    number: 16,
    key: 'customTestsPerMonth',
    category: 'tests_analytics',
    name: 'Student Custom Test Builder',
    unit: 'Custom Tests / Month',
    description: 'Multi-subject custom NTA CBT simulation tests (up to 200 questions).',
    freeDefault: 1,
    paidDefault: 30,
    estMonthlyCostPerUnitInr: 0.04,
  },
  {
    number: 17,
    key: 'classroomTestsPerBatchMo',
    category: 'tests_analytics',
    name: 'Teacher Classroom Tests & PYQ Bank Import',
    unit: 'Tests / Batch / Month',
    description: 'Server-scored school/batch tests with 1-click PYQ bank import.',
    freeDefault: 2,
    paidDefault: 25,
    estMonthlyCostPerUnitInr: 0.05,
    institutionOnly: true,
  },
  {
    number: 18,
    key: 'analyticsHistoryDays',
    category: 'tests_analytics',
    name: 'Study Analytics & Exam Readiness Window',
    unit: 'History Days (7/30/90)',
    description: '7/30/90-day coverage, speed, weak chapters & full test history filters.',
    freeDefault: 7,
    paidDefault: 90,
    estMonthlyCostPerUnitInr: 0.005,
  },
  {
    number: 19,
    key: 'aiChatLimits',
    category: 'ai_storage_calls',
    name: 'Connect AI Chatbot (Text Doubts)',
    unit: 'Msgs / Day (Dual Cap)',
    description: 'Daily speed limit + Monthly cap for Connect AI assistant (+ own key: 200 requests a day).',
    freeDefault: 10,
    paidDefault: 50,
    monthlyCapFree: 50,
    monthlyCapPaid: 400,
    estMonthlyCostPerUnitInr: 0.004,
  },
  {
    number: 20,
    key: 'aiStudyToolsLimits',
    category: 'ai_storage_calls',
    name: '10 AI Study Tools (Notes, Quiz, Solve, Cards)',
    unit: 'Runs / Day (Dual Cap)',
    description: 'Daily speed limit + Monthly cap across all 10 AI study tools (+ own key: 200 requests a day).',
    freeDefault: 3,
    paidDefault: 15,
    monthlyCapFree: 15,
    monthlyCapPaid: 100,
    estMonthlyCostPerUnitInr: 0.03,
  },
  {
    number: 21,
    key: 'aiPhotoDoubtLimits',
    category: 'ai_storage_calls',
    name: 'Photo Doubt Solving (Vision AI)',
    unit: 'Photos / Day (Dual Cap)',
    description: 'Image/photo question doubt solving with step-by-step LaTeX breakdown.',
    freeDefault: 0,
    paidDefault: 4,
    monthlyCapFree: 0,
    monthlyCapPaid: 30,
    estMonthlyCostPerUnitInr: 0.065,
  },
  {
    number: 22,
    key: 'aiVoiceTtsLimits',
    category: 'ai_storage_calls',
    name: 'AI Voice Audio ("Sunen" TTS)',
    unit: 'Clips / Day (Dual Cap)',
    description: 'Spoken audio explanations for study notes and solutions.',
    freeDefault: 0,
    paidDefault: 4,
    monthlyCapFree: 0,
    monthlyCapPaid: 30,
    estMonthlyCostPerUnitInr: 0.04,
  },
  {
    number: 23,
    key: 'callMinutesPerDay',
    category: 'ai_storage_calls',
    name: '1:1 & Group Audio/Video Doubt Calls',
    unit: 'Minutes / Day / User',
    description: 'WebRTC instant doubt calls (max 6 participants, max 20 mins per call).',
    freeDefault: 10,
    paidDefault: 30,
    estMonthlyCostPerUnitInr: 0.015,
  },
  {
    number: 24,
    key: 'cloudStorageAndParentAi',
    category: 'ai_storage_calls',
    name: 'Cloud Storage & Parent AI Weekly Reports',
    unit: 'MB per 50 Seats',
    description: 'Library PDF & compressed image storage (<150KB) + 2 Parent AI reports/week.',
    freeDefault: 50,
    paidDefault: 400,
    estMonthlyCostPerUnitInr: 0.002,
  },
];

export function buildDefaultGlobalQuotas(): Record<MonetizationFeatureKey, FeatureQuotaValue> {
  const out = {} as Record<MonetizationFeatureKey, FeatureQuotaValue>;
  for (const spec of MONETIZATION_FEATURES) {
    out[spec.key] = {
      mode: 'on',
      freeLimit: spec.freeDefault,
      paidLimit: spec.paidDefault,
      monthlyFreeCap: spec.monthlyCapFree,
      monthlyPaidCap: spec.monthlyCapPaid,
    };
  }
  return out;
}

export const DEFAULT_MONETIZATION_CONFIG: PlatformMonetizationConfig = {
  version: 3,
  updatedAt: '2026-10-23T00:00:00.000Z',
  targetMarginPct: 28,
  aiBoosterPriceInr: 29,
  aiBoosterCredits: 100,
  inactivityWarningDays: 80,
  inactivityDeleteDays: 90,
  chatMediaExpireDays: 30,
  independentPlans: [
    // Junior Band (Class 1–8)
    {
      id: 'junior_1m',
      band: 'junior',
      durationId: '1m',
      durationLabel: '1 Month Pass',
      durationDays: 30,
      priceInr: 25,
      mrpInr: 49,
      badge: 'Starter',
      visible: true,
      enabled: true,
    },
    {
      id: 'junior_3m',
      band: 'junior',
      durationId: '3m',
      durationLabel: '3 Months Pass',
      durationDays: 90,
      priceInr: 59,
      mrpInr: 119,
      badge: 'Term Pack',
      visible: true,
      enabled: true,
    },
    {
      id: 'junior_6m',
      band: 'junior',
      durationId: '6m',
      durationLabel: '6 Months Pass',
      durationDays: 180,
      priceInr: 99,
      mrpInr: 199,
      badge: 'Half-Yearly',
      visible: true,
      enabled: true,
    },
    {
      id: 'junior_1y',
      band: 'junior',
      durationId: '1y',
      durationLabel: '1 Year Master Pass',
      durationDays: 365,
      priceInr: 149,
      mrpInr: 299,
      badge: 'Best Value ⭐',
      visible: true,
      enabled: true,
    },
    // Senior & Exam Band (Class 9–12 & Dropper)
    {
      id: 'senior_1m',
      band: 'senior',
      durationId: '1m',
      durationLabel: '1 Month Pass',
      durationDays: 30,
      priceInr: 35,
      mrpInr: 69,
      badge: 'Quick Try',
      visible: true,
      enabled: true,
    },
    {
      id: 'senior_3m',
      band: 'senior',
      durationId: '3m',
      durationLabel: '3 Months Pass',
      durationDays: 90,
      priceInr: 85,
      mrpInr: 169,
      badge: 'Crash Course',
      visible: true,
      enabled: true,
    },
    {
      id: 'senior_6m',
      band: 'senior',
      durationId: '6m',
      durationLabel: '6 Months Pass',
      durationDays: 180,
      priceInr: 139,
      mrpInr: 279,
      badge: 'Popular',
      visible: true,
      enabled: true,
    },
    {
      id: 'senior_1y',
      band: 'senior',
      durationId: '1y',
      durationLabel: '1 Year Master Pass',
      durationDays: 365,
      priceInr: 199,
      mrpInr: 399,
      badge: 'Most Popular ⭐',
      visible: true,
      enabled: true,
    },
  ],
  schoolPlans: [
    {
      id: 'plan_a',
      tier: 'A',
      name: 'Starter',
      monthlyPricePerSeatInr: 49,
      yearlyPricePerSeatInr: 499,
      teacherCount: 2,
      booksChaptersPerSubject: 2,
      pyqDailyLimit: 15,
      aiChatDaily: 10,
      aiStudyToolsDaily: 3,
      photoDoubtDaily: 0,
      aiVoiceDaily: 0,
      callsDailyMinutes: 10,
      customTestsPerMonth: 0,
      analyticsHistoryDays: 7,
      enabled: true,
    },
    {
      id: 'plan_b',
      tier: 'B',
      name: 'Complete',
      monthlyPricePerSeatInr: 99,
      yearlyPricePerSeatInr: 999,
      teacherCount: 5,
      booksChaptersPerSubject: 999,
      pyqDailyLimit: 9999,
      aiChatDaily: 50,
      aiStudyToolsDaily: 15,
      photoDoubtDaily: 4,
      aiVoiceDaily: 4,
      callsDailyMinutes: 30,
      customTestsPerMonth: 10,
      analyticsHistoryDays: 30,
      enabled: true,
    },
    {
      id: 'plan_c',
      tier: 'C',
      name: 'Pro',
      monthlyPricePerSeatInr: 149,
      yearlyPricePerSeatInr: 1499,
      teacherCount: 10,
      booksChaptersPerSubject: 999,
      pyqDailyLimit: 9999,
      aiChatDaily: 50,
      aiStudyToolsDaily: 15,
      photoDoubtDaily: 4,
      aiVoiceDaily: 4,
      callsDailyMinutes: 30,
      customTestsPerMonth: 30,
      analyticsHistoryDays: 90,
      enabled: true,
    },
  ],
  globalQuotas: buildDefaultGlobalQuotas(),
  institutionLicenses: {},
  communityByokKeys: [],
  planAnalytics: [],
  planAnalyticsEventIds: [],
};

/** Determine whether a class string belongs to Junior (1–8) or Senior (9–12/Dropper). */
export function bandForClass(standardClass?: string): 'junior' | 'senior' {
  if (!standardClass) return 'senior';
  const trimmed = standardClass.trim();
  if (/Class\s*(1|2|3|4|5|6|7|8)\b/i.test(trimmed)) return 'junior';
  if (/^(?:[1-8](?:st|nd|rd|th)?|I|II|III|IV|V|VI|VII|VIII)$/i.test(trimmed)) return 'junior';
  return 'senior';
}

export interface PlanEconomicsReport {
  estMonthlyCostInr: number;
  effectiveMonthlyPriceInr: number;
  netMonthlyProfitInr: number;
  marginPct: number;
  isLossWarning: boolean;
  warningMessage: string | null;
}

/**
 * Live Loss-Guard Calculator (Rule 2):
 * Computes estimated monthly server + AI + gateway cost per student against
 * the configured price so the owner never accidentally sets a loss-making quota.
 */
export function computePlanEconomics(
  config: PlatformMonetizationConfig,
  monthlyPriceInr: number,
  customOverrides?: Partial<Record<MonetizationFeatureKey, InstitutionCustomFeatureOverride>>,
  isJunior = false,
): PlanEconomicsReport {
  const q = config.globalQuotas;
  const eff = (key: MonetizationFeatureKey, useMonthlyCap = false): number => {
    const ov = customOverrides?.[key];
    if (ov) {
      if (ov.mode === 'off' || ov.mode === 'free') return 0;
      return useMonthlyCap && ov.monthlyCap !== undefined ? ov.monthlyCap : ov.limit;
    }
    const base = q[key];
    if (!base || base.mode === 'off') return 0;
    if (useMonthlyCap && base.monthlyPaidCap !== undefined) return base.monthlyPaidCap;
    return base.paidLimit;
  };

  // Realistic average active utilization (~38% of monthly cap across cohort + global AI cache savings)
  const utilizationFactor = isJunior ? 0.30 : 0.38;
  const aiChatCost = eff('aiChatLimits', true) * 0.004 * utilizationFactor;
  const aiToolsCost = eff('aiStudyToolsLimits', true) * 0.03 * utilizationFactor;
  const aiPhotoCost = eff('aiPhotoDoubtLimits', true) * 0.065 * utilizationFactor;
  const aiVoiceCost = eff('aiVoiceTtsLimits', true) * 0.04 * utilizationFactor;
  const storageCost = (eff('cloudStorageAndParentAi') / 50) * 0.08;
  const callsCost = eff('callMinutesPerDay') * 0.015;
  const baseDbAndGatewayCost = (isJunior ? 1.8 : 2.6) + monthlyPriceInr * 0.0236;

  const estMonthlyCostInr = Number(
    (aiChatCost + aiToolsCost + aiPhotoCost + aiVoiceCost + storageCost + callsCost + baseDbAndGatewayCost).toFixed(2),
  );
  const effectiveMonthlyPriceInr = Number(monthlyPriceInr.toFixed(2));
  const netMonthlyProfitInr = Number((effectiveMonthlyPriceInr - estMonthlyCostInr).toFixed(2));
  const marginPct =
    effectiveMonthlyPriceInr > 0
      ? Math.round((netMonthlyProfitInr / effectiveMonthlyPriceInr) * 100)
      : -100;

  const isLossWarning = netMonthlyProfitInr <= 0 || marginPct < 15;
  let warningMessage: string | null = null;
  if (netMonthlyProfitInr <= 0) {
    warningMessage = `Loss Alert: Estimated monthly cost (₹${estMonthlyCostInr}) exceeds selling price (₹${effectiveMonthlyPriceInr}). Increase price or lower AI/Storage caps.`;
  } else if (marginPct < 15) {
    warningMessage = `Low Margin Warning (${marginPct}%): Below target 20–30% safety buffer. Est. cost is ₹${estMonthlyCostInr}/mo.`;
  }

  return {
    estMonthlyCostInr,
    effectiveMonthlyPriceInr,
    netMonthlyProfitInr,
    marginPct,
    isLossWarning,
    warningMessage,
  };
}

/**
 * Create a default license record for an institution when none exists yet.
 */
export function ensureInstitutionLicense(
  inst: Pick<Institution, 'id' | 'name' | 'schoolConnectId' | 'totalStudents' | 'enrolledStudents'>,
  config: PlatformMonetizationConfig,
): InstitutionLicenseConfig {
  const code = (inst.schoolConnectId || inst.id || 'SC-INS-0000').toUpperCase();
  const existing = config.institutionLicenses[code] || config.institutionLicenses[inst.id];
  if (existing) {
    /**
     * A licence written by an older build has no `seatStates`, no
     * `offlinePayments` and no `pendingSeatRequests`. Returning it untouched put
     * `undefined` in front of code that does `Object.entries(license.seatStates)`
     * or `license.offlinePayments.length` — the admin console and the campus
     * seat panel blanked with "Cannot convert undefined or null to object".
     * Every reader gets the same complete shape from here.
     */
    return {
      ...existing,
      seatStates: existing.seatStates && typeof existing.seatStates === 'object' ? existing.seatStates : {},
      offlinePayments: Array.isArray(existing.offlinePayments) ? existing.offlinePayments : [],
      pendingSeatRequests: Array.isArray(existing.pendingSeatRequests) ? existing.pendingSeatRequests : [],
      featureOverrides:
        existing.featureOverrides && typeof existing.featureOverrides === 'object' ? existing.featureOverrides : {},
      totalSeats:
        Number.isFinite(existing.totalSeats) && existing.totalSeats > 0
          ? Math.floor(existing.totalSeats)
          : Math.max(inst.enrolledStudents?.length || inst.totalStudents || 15, 15),
      monthlySwapsUsed: Number.isFinite(existing.monthlySwapsUsed) ? Math.max(0, existing.monthlySwapsUsed) : 0,
    };
  }

  const now = new Date();
  // The swap month is the school's month. UTC rolled the counter over at 05:30
  // IST on the 1st, so a school that swapped seats on the morning of the 1st was
  // still spending last month's allowance.
  const currentMonth = dateInAppZone(now).slice(0, 7);
  const seatCount = Math.max(inst.enrolledStudents?.length || inst.totalStudents || 15, 15);
  const planTier: SchoolPlanTier = seatCount > 500 ? 'C' : seatCount > 150 ? 'B' : 'A';

  const seatStates: Record<string, StudentSeatStatus> = {};
  for (const stu of inst.enrolledStudents || []) {
    const key = stu.studentId?.trim().toUpperCase();
    if (key) seatStates[key] = 'active';
  }

  return {
    institutionId: inst.id,
    schoolConnectId: code,
    institutionName: inst.name || 'Institution',
    planMode: 'standard',
    planTier,
    status: planTier === 'A' ? 'trial' : 'active',
    totalSeats: Math.max(seatCount, planTier === 'A' ? 15 : 50),
    // The school's calendar day, not the UTC one. At 02:00 IST the UTC slice is
    // still yesterday, so a licence created then started (and expired) a day
    // early — and a "expires today" email would fire on the wrong date.
    startDate: dateInAppZone(new Date(now.getTime() - 15 * 86400000)),
    expiryDate: dateInAppZone(new Date(now.getTime() + 350 * 86400000)),
    seatStates,
    monthlySwapMonth: currentMonth,
    monthlySwapsUsed: 0,
    customSwapCapPct: config.globalQuotas.monthlySeatSwapPct?.paidLimit ?? 10,
    extraTeachersPurchased: 0,
    featureOverrides: {},
    offlinePayments: [],
    updatedAt: now.toISOString(),
  };
}

/**
 * Scenario 5: Mutate a student's seat state inside an institution ('active' | 'hold' | 'removed')
 * while enforcing both Total Purchased Seats and the 10% Monthly Seat Swap Lock!
 */
export function mutateInstitutionSeatState(
  license: InstitutionLicenseConfig,
  studentKey: string,
  nextState: StudentSeatStatus,
  now = new Date(),
): { ok: boolean; message: string; updated: InstitutionLicenseConfig } {
  // Must be the SAME month key the licence was created with (`dateInAppZone`).
  // While this read UTC and the writer used UTC, the first 5.5 hours of every
  // month matched; the moment either side moved to the school's calendar, a
  // mismatch here would read `swapsUsed = 0` and hand out unlimited swaps.
  const currentMonth = dateInAppZone(now).slice(0, 7);
  const swapsUsed = license.monthlySwapMonth === currentMonth ? license.monthlySwapsUsed : 0;
  const maxSwapsAllowed = Math.max(1, Math.floor((license.totalSeats * (license.customSwapCapPct || 10)) / 100));

  const prevState = license.seatStates[studentKey];
  if (prevState === nextState) {
    return { ok: true, message: `Seat for ${studentKey} is already ${nextState}.`, updated: license };
  }

  const activeCount = Object.values(license.seatStates).filter((s) => s === 'active').length;

  if (nextState === 'active' && prevState !== 'active') {
    if (activeCount >= license.totalSeats) {
      return {
        ok: false,
        message: `All ${license.totalSeats} seats are currently active. Put an inactive student on Hold or add more seats.`,
        updated: license,
      };
    }
  }

  // Moving an active student to Hold or Removed frees a seat for rotation -> counts toward monthly swap cap.
  let nextSwaps = swapsUsed;
  if (prevState === 'active' && (nextState === 'hold' || nextState === 'removed')) {
    if (swapsUsed >= maxSwapsAllowed) {
      return {
        ok: false,
        message: `Monthly Seat Swap Limit Reached (${swapsUsed}/${maxSwapsAllowed} — ${license.customSwapCapPct}% cap). To prevent seat rotation misuse, please add more seats or contact Platform Admin.`,
        updated: license,
      };
    }
    nextSwaps += 1;
  }

  const nextSeatStates = { ...license.seatStates, [studentKey]: nextState };
  if (nextState === 'removed') {
    delete nextSeatStates[studentKey];
  }

  const updated: InstitutionLicenseConfig = {
    ...license,
    seatStates: nextSeatStates,
    monthlySwapMonth: currentMonth,
    monthlySwapsUsed: nextSwaps,
    updatedAt: now.toISOString(),
  };

  const label =
    nextState === 'active'
      ? 'Active (1 seat assigned)'
      : nextState === 'hold'
        ? 'Pending / On-Hold (seat freed)'
        : 'Removed from campus seats';

  return {
    ok: true,
    message: `Student ${studentKey} marked as ${label}.`,
    updated,
  };
}

/**
 * Scenario 6: Round-Month Mid-Session Seat Top-Up Calculator.
 * Calculates whole months remaining until the institution's expiry date (min 1 month)
 * so mid-year seat additions never require messy day-level pro-rating.
 */
export function calculateRoundMonthTopUp(
  license: InstitutionLicenseConfig,
  config: PlatformMonetizationConfig,
  extraSeats: number,
  now = new Date(),
): {
  wholeMonthsRemaining: number;
  monthlyRatePerSeatInr: number;
  totalTopUpAmountInr: number;
  alignedExpiryDate: string;
} {
  const today = dateInAppZone(now);
  const expiryMs = /^\d{4}-\d{2}-\d{2}$/.test(license.expiryDate)
    ? Date.parse(`${license.expiryDate}T00:00:00.000Z`)
    : Number.NaN;
  const validExpiryDate = Number.isFinite(expiryMs) && new Date(expiryMs).toISOString().slice(0, 10) === license.expiryDate;
  const diffDays = validExpiryDate ? daysBetweenIso(today, license.expiryDate) : null;
  const licenseCanTakeTopUp = license.status === 'active' || license.status === 'trial';
  // Expiry is a school-calendar date, not an instant at midnight UTC. Treat
  // the plan as valid through its displayed expiry date in Asia/Kolkata, and
  // use whole calendar days so UTC rollover cannot expire it early. A paused,
  // grace-period, or expired license must be reactivated/renewed first.
  const wholeMonthsRemaining = !licenseCanTakeTopUp || diffDays === null || diffDays < 0
    ? 0
    : Math.max(1, Math.min(12, Math.round(diffDays / 30)));

  const plan =
    config.schoolPlans.find((s) => s.tier === license.planTier) || config.schoolPlans[0];
  const defaultMo = plan.monthlyPricePerSeatInr;
  const monthlyRatePerSeatInr =
    license.planMode === 'custom' && license.customPricePerStudentMoInr !== undefined
      ? license.customPricePerStudentMoInr
      : defaultMo || 99;

  const cleanSeats = Number.isSafeInteger(extraSeats) && extraSeats > 0 ? extraSeats : 0;
  const calculatedTotal = cleanSeats * monthlyRatePerSeatInr * wholeMonthsRemaining;
  const totalTopUpAmountInr = Number.isFinite(calculatedTotal) && calculatedTotal > 0 ? calculatedTotal : 0;

  return {
    wholeMonthsRemaining,
    monthlyRatePerSeatInr,
    totalTopUpAmountInr,
    alignedExpiryDate: license.expiryDate,
  };
}

/**
 * Scenario 2: Conflict Resolution between Independent Paid Plan and Dependent School Plan.
 * - When a student with an active personal pass gets an Active school seat -> Auto-Freeze remaining days!
 * - When the school seat is put on Hold, Removed, or Expired -> Auto-Resume frozen days!
 */
export function syncSubscriptionWithSchoolSeat(
  sub: UserSubscriptionState,
  schoolSeatActive: boolean,
  now: Date | string = new Date(),
): UserSubscriptionState {
  const nowDate = typeof now === 'string' ? new Date(now) : now;
  const nowMs = nowDate.getTime();

  // Case A: School seat is ACTIVE and student has a running personal paid plan -> FREEZE IT!
  if (schoolSeatActive && sub.status === 'active' && sub.band !== 'free' && sub.expiresAt) {
    const expMs = Date.parse(sub.expiresAt);
    const remainingDays = Number.isFinite(expMs) && expMs > nowMs
      ? Math.max(1, Math.ceil((expMs - nowMs) / 86400000))
      : 0;
    if (remainingDays > 0) {
      return {
        ...sub,
        status: 'frozen_by_school',
        frozenRemainingDays: (sub.frozenRemainingDays || 0) + remainingDays,
        frozenAt: nowDate.toISOString(),
        frozenPlanId: sub.planId,
        frozenBand: sub.band,
      };
    }
  }

  // Case B: School seat is NO LONGER ACTIVE (Hold / Removed / School Expired) and student has frozen days -> RESUME!
  if (!schoolSeatActive && sub.status === 'frozen_by_school' && sub.frozenRemainingDays > 0) {
    const newExpiry = new Date(nowMs + sub.frozenRemainingDays * 86400000).toISOString();
    return {
      ...sub,
      status: 'active',
      planId: sub.frozenPlanId || sub.planId,
      band: sub.frozenBand || sub.band,
      expiresAt: newExpiry,
      frozenRemainingDays: 0,
      frozenAt: undefined,
    };
  }

  return sub;
}

/**
 * Lock 2: Class 8 -> Class 9–12 Switch Upgrade Guard.
 * If a student bought a Junior Pass (Class 1–8) and switches their profile to Class 9–12/Dropper,
 * compute the exact upgrade difference in INR.
 */
export function checkClassSwitchUpgradeNeeded(
  sub: UserSubscriptionState,
  currentStandardClass: string | undefined,
  config: PlatformMonetizationConfig,
): { required: boolean; differenceInr: number; targetPlanId: string; message: string | null } {
  const requiredBand = bandForClass(currentStandardClass);
  if (sub.status !== 'active' || sub.band !== 'junior' || requiredBand !== 'senior') {
    return { required: false, differenceInr: 0, targetPlanId: sub.planId, message: null };
  }

  const juniorPlan = config.independentPlans.find((p) => p.id === sub.planId);
  const durationId: PlanDurationId = juniorPlan?.durationId || '1y';
  const seniorPlan =
    config.independentPlans.find((p) => p.band === 'senior' && p.durationId === durationId) ||
    config.independentPlans.find((p) => p.id === 'senior_1y')!;

  const paidPrice = sub.lockedPriceInr || juniorPlan?.priceInr || 149;
  const differenceInr = Math.max(10, (seniorPlan?.priceInr || 199) - paidPrice);

  return {
    required: true,
    differenceInr,
    targetPlanId: seniorPlan.id,
    message: `Your profile is now set to ${currentStandardClass} (Senior Exam Track), while your active pass is a Junior Pass (Class 1–8). Upgrade for just ₹${differenceInr} (difference only) to unlock JEE/NEET/WBJEE 6-Tab PYQs and Senior Mock Tests.`,
  };
}

/**
 * Scenario 7: 90-Day Inactive Account Auto-Delete & 80-Day Warning Check.
 */
export function checkInactivityStatus(
  sub: UserSubscriptionState,
  hasActiveSchoolSeat: boolean,
  config: PlatformMonetizationConfig,
  now = new Date(),
): {
  inactiveDays: number;
  isProtectedByPaidPlan: boolean;
  shouldSend80DayWarning: boolean;
  shouldAutoDelete90Day: boolean;
  daysUntilDelete: number;
} {
  const isProtectedByPaidPlan =
    hasActiveSchoolSeat || sub.status === 'active' || sub.status === 'frozen_by_school';
  const lastMs = Date.parse(sub.lastActiveAt || now.toISOString());
  const inactiveDays = Number.isFinite(lastMs)
    ? Math.max(0, Math.floor((now.getTime() - lastMs) / 86400000))
    : 0;

  const warnDays = config.inactivityWarningDays || 80;
  const delDays = config.inactivityDeleteDays || 90;

  return {
    inactiveDays,
    isProtectedByPaidPlan,
    shouldSend80DayWarning: !isProtectedByPaidPlan && inactiveDays >= warnDays && inactiveDays < delDays,
    shouldAutoDelete90Day: !isProtectedByPaidPlan && inactiveDays >= delDays,
    daysUntilDelete: Math.max(0, delDays - inactiveDays),
  };
}

export interface InstituteUsageXRayReport {
  institutionId: string;
  schoolConnectId: string;
  institutionName: string;
  planMode: 'standard' | 'custom';
  status: LicenseStatus;
  totalSeats: number;
  activeSeats: number;
  holdSeats: number;
  vacantSeats: number;
  seatUtilizationPct: number;
  classroomTestsCreated: number;
  classroomTestsCap: number;
  testUtilizationPct: number;
  pyqQuestionsSolved: number;
  /**
   * `null` means "not measured", and the admin panel prints "—".
   *
   * These used to be invented: `(activityLevel * 7) % 45` under the label "AI
   * Quota Used %", `(activityLevel * 5) % 35` for books, `(activityLevel * 3) %
   * 25` minutes of calls, and a made-up "storage used" derived from the test
   * count. Nothing in the product records per-school AI usage, book reads or
   * call minutes, so every number in that X-Ray was a function of how many tests
   * existed — presented to the platform admin as measured usage, and feeding the
   * "real server cost" and every retention offer built on it.
   */
  aiQuotaUsedPct: number | null;
  ownBooksUsedPct: number | null;
  callMinutesUsed: number | null;
  storageUsedMb: number | null;
  /** `null` = no cap in the product, so there is no percentage to show. */
  storageCapMb: number | null;
  storageUtilizationPct: number | null;
  monthlyFeePaidInr: number;
  estimatedRealCostInr: number;
  netMonthlyProfitInr: number;
  profitMarginPct: number;
  unusedFeatures: string[];
  smartOffers: Array<{
    id: string;
    title: string;
    badge: string;
    description: string;
    suggestedCustomPriceMoInr: number;
    projectedProfitInr: number;
    overridesToApply: Partial<Record<MonetizationFeatureKey, InstitutionCustomFeatureOverride>>;
  }>;
}

/**
 * Section 2C: Institute Usage X-Ray & Smart Offer Recommender.
 * Analyzes real usage across all paid services for an institution so the Platform Admin
 * can see what the school actually uses and generate high-retention Custom Plan C offers.
 */
export function computeInstituteUsageXRay(
  inst: Institution,
  license: InstitutionLicenseConfig,
  tests: Test[] = [],
  attempts: TestAttempt[] = [],
  questions: Question[] = [],
  config: PlatformMonetizationConfig = DEFAULT_MONETIZATION_CONFIG,
): InstituteUsageXRayReport {
  const safeTests = Array.isArray(tests) ? tests : [];
  const safeAttempts = Array.isArray(attempts) ? attempts : [];
  const safeQuestions = Array.isArray(questions) ? questions : [];
  const states = Object.values(license.seatStates || {});
  const enrolledCount = inst.enrolledStudents?.length || inst.totalStudents || 0;
  const activeSeats = states.length > 0
    ? states.filter((s) => s === 'active').length
    : Math.min(enrolledCount, license.totalSeats);
  const holdSeats = states.filter((s) => s === 'hold').length;
  const vacantSeats = Math.max(0, license.totalSeats - activeSeats);
  const seatUtilizationPct = license.totalSeats > 0
    ? Math.min(100, Math.round((activeSeats / license.totalSeats) * 100))
    : 0;

  const schoolTests = safeTests.filter((t) => t.institutionId === inst.id || t.authorId?.includes(inst.id));
  const classroomTestsCreated = schoolTests.length;
  const batchCount = Math.max(1, inst.batches?.length || 1);
  const classroomTestsCap =
    (license.featureOverrides.classroomTestsPerBatchMo?.limit ??
      config.globalQuotas.classroomTestsPerBatchMo?.paidLimit ??
      25) * batchCount;
  const testUtilizationPct = Math.min(
    100,
    Math.round((classroomTestsCreated / Math.max(1, classroomTestsCap)) * 100),
  );

  const studentIds = new Set((inst.enrolledStudents || []).map((s) => s.studentId));
  const schoolAttempts = safeAttempts.filter(
    (a) => studentIds.has(a.userId) || (a.userSchoolConnectId && studentIds.has(a.userSchoolConnectId)),
  );
  const pyqQuestionsSolved = schoolAttempts.reduce(
    (sum, a) => sum + (a.attemptedQuestions || 0),
    0,
  );

  // Only what the product actually records. See the interface note: these were
  // pseudo-random percentages of the test count, shown as measured usage.
  const aiQuotaUsedPct: number | null = null;
  const ownBooksUsedPct: number | null = null;
  const callMinutesUsed: number | null = null;

  const plan =
    config.schoolPlans.find((s) => s.tier === license.planTier) || config.schoolPlans[0];
  const ratePerStudentMo =
    license.planMode === 'custom' && license.customPricePerStudentMoInr !== undefined
      ? license.customPricePerStudentMoInr
      : plan.monthlyPricePerSeatInr;

  // Storage is unlimited in the product, so there is no cap and nothing to
  // measure against; an "Infinity MB" tile was the only thing that produced.
  const storageCapMb: number | null = null;
  const storageUsedMb: number | null = null;
  const storageUtilizationPct: number | null = null;

  const monthlyFeePaidInr = activeSeats * (ratePerStudentMo || 15);
  /**
   * A FLOOR, not a measurement: the per-seat infrastructure baseline only.
   *
   * The old figure added `aiQuotaUsedPct / 100 * 4.5` and friends, i.e. it
   * multiplied the fake percentages above by invented unit costs and labelled
   * the result "Real Server Cost". A number this repo cannot measure must be
   * named for what it is.
   */
  const estimatedRealCostInr = Math.round(activeSeats * 1.8);
  const netMonthlyProfitInr = Math.max(0, monthlyFeePaidInr - estimatedRealCostInr);
  const profitMarginPct =
    monthlyFeePaidInr > 0
      ? Math.round((netMonthlyProfitInr / monthlyFeePaidInr) * 100)
      : 0;

  // Built only from what is measured — a school is never told a feature is
  // "unused" on the strength of a number nobody collected.
  const unusedFeatures: string[] = [];
  if (classroomTestsCreated === 0) unusedFeatures.push('Classroom Tests (none created yet)');
  if (pyqQuestionsSolved === 0) unusedFeatures.push('PYQ practice (no question solved yet)');
  if (activeSeats === 0) unusedFeatures.push('Seats (nobody enrolled yet)');

  const discountedRate = Math.max(7, Math.round((ratePerStudentMo || 15) * 0.72));
  const discountedRevenue = activeSeats * discountedRate;
  const discountedProfit = Math.max(50, discountedRevenue - estimatedRealCostInr);

  const smartOffers: InstituteUsageXRayReport['smartOffers'] = [
    {
      id: 'cost_saver_custom',
      title: `Cost-Saver Custom Plan (₹${discountedRate}/student/mo)`,
      badge: 'Best Renewal Retention',
      description: `Measured usage: ${classroomTestsCreated} classroom test${classroomTestsCreated === 1 ? '' : 's'} created (${testUtilizationPct}% of the ${classroomTestsCap}/mo cap) and ${pyqQuestionsSolved} PYQ question${pyqQuestionsSolved === 1 ? '' : 's'} solved.${unusedFeatures.length ? ` Not used yet: ${unusedFeatures.join(', ')}.` : ''} Offer ₹${discountedRate}/seat/mo — an estimated ₹${discountedProfit}/mo net profit.`,
      suggestedCustomPriceMoInr: discountedRate,
      projectedProfitInr: discountedProfit,
      overridesToApply: {
        aiStudyToolsLimits: { mode: 'on', limit: 5, monthlyCap: 30 },
        aiPhotoDoubtLimits: { mode: 'off', limit: 0, monthlyCap: 0 },
        callMinutesPerDay: { mode: 'off', limit: 0 },
      },
    },
    {
      // Storage is unlimited now (paid plans no longer buy it), so the old
      // "Double Storage (Infinity MB Free)" offer printed `Infinity` in the
      // admin console. Sell the thing we actually meter: extra classroom tests.
      id: 'classroom_tests_bonus_offer',
      title: `Keep Price at ₹${ratePerStudentMo || 15}/seat + 10 Extra Classroom Tests`,
      badge: 'Zero Cash Discount',
      description: `Instead of cutting price, gift 10 extra Classroom Tests/month. Cloud storage is already unlimited, so the perceived value is high and the extra server cost stays under ₹15/month.`,
      suggestedCustomPriceMoInr: ratePerStudentMo || 15,
      projectedProfitInr: Math.max(50, netMonthlyProfitInr - 15),
      overridesToApply: {
        classroomTestsPerBatchMo: { mode: 'on', limit: 35 },
      },
    },
    {
      id: 'test_only_lite',
      title: `CBT & PYQ Lite Campus Pass (₹${Math.max(6, discountedRate - 2)}/student/mo)`,
      badge: 'Budget Coaching',
      description: `Pure CBT Classroom Tests + Full 6-Tab PYQ Explorer with AI & Books switched off (unless students use their own free personal AI key). Ultra-low server cost!`,
      suggestedCustomPriceMoInr: Math.max(6, discountedRate - 2),
      projectedProfitInr: Math.max(40, activeSeats * Math.max(6, discountedRate - 2) - Math.round(activeSeats * 1.9)),
      overridesToApply: {
        aiChatLimits: { mode: 'off', limit: 0, monthlyCap: 0 },
        aiStudyToolsLimits: { mode: 'off', limit: 0, monthlyCap: 0 },
        ownBooksChaptersPerSubj: { mode: 'free', limit: 2 },
      },
    },
  ];

  return {
    institutionId: inst.id,
    schoolConnectId: license.schoolConnectId,
    institutionName: inst.name,
    planMode: license.planMode,
    status: license.status,
    totalSeats: license.totalSeats,
    activeSeats,
    holdSeats,
    vacantSeats,
    seatUtilizationPct,
    classroomTestsCreated,
    classroomTestsCap,
    testUtilizationPct,
    pyqQuestionsSolved,
    aiQuotaUsedPct,
    ownBooksUsedPct,
    callMinutesUsed,
    storageUsedMb,
    storageCapMb,
    storageUtilizationPct,
    monthlyFeePaidInr,
    estimatedRealCostInr,
    netMonthlyProfitInr,
    profitMarginPct,
    unusedFeatures,
    smartOffers,
  };
}

export function createDefaultUserSubscription(userId: string): UserSubscriptionState {
  const now = new Date();
  // The product's day is Asia/Kolkata (see `src/lib/appDate.ts`). A UTC key
  // here rolled the AI counters over at 05:30 IST, so a student studying at
  // 01:00 was either still blocked from "yesterday" or silently given a second
  // day's allowance compared with the day the UI showed them.
  const today = dateInAppZone(now);
  const month = today.slice(0, 7);
  return {
    userId,
    planId: 'free',
    band: 'free',
    status: 'free',
    lockedPriceInr: 0,
    frozenRemainingDays: 0,
    aiBoosterCredits: 0,
    byokDailyUsage: {
      date: today,
      aiChat: 0,
      aiTools: 0,
      aiPhoto: 0,
      aiVoice: 0,
    },
    byokMonthlyUsage: {
      month,
      aiChat: 0,
      aiTools: 0,
      aiPhoto: 0,
      aiVoice: 0,
    },
    campusByokDailyUsage: {
      date: today,
      aiChat: 0,
      aiTools: 0,
      aiPhoto: 0,
      aiVoice: 0,
    },
    campusByokMonthlyUsage: {
      month,
      aiChat: 0,
      aiTools: 0,
      aiPhoto: 0,
      aiVoice: 0,
    },
    registeredDevices: ['web-primary'],
    dailyUsage: {
      date: today,
      aiChat: 0,
      aiTools: 0,
      aiPhoto: 0,
      aiVoice: 0,
      pyqChecked: 0,
      callMinutes: 0,
    },
    monthlyUsage: {
      month,
      aiChat: 0,
      aiTools: 0,
      aiPhoto: 0,
      aiVoice: 0,
      customTests: 0,
      parentAiReports: 0,
    },
    lastActiveAt: now.toISOString(),
  };
}
