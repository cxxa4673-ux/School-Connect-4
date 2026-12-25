import React, { useState, useEffect, useMemo } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobilePillStrip, MobileSegmented } from '../mobile/MobileLayout';
import {
  BadgeIndianRupee,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Users,
  ShieldCheck,
  Sliders,
  BarChart3,
  RefreshCw,
  Search,
  Plus,
  KeyRound,
  Layers,
  Clock,
  Trash2,
  Zap,
  Power,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import {
  MONETIZATION_FEATURES,
  DEFAULT_MONETIZATION_CONFIG,
  computePlanEconomics,
  ensureInstitutionLicense,
  calculateRoundMonthTopUp,
  computeInstituteUsageXRay,
  type FeatureCategory,
  type FeatureOverrideMode,
  type InstitutionLicenseConfig,
  type LicenseStatus,
  type MonetizationFeatureKey,
  type PlatformMonetizationConfig,
  type SchoolPlanTier,
  type SchoolPlanConfig,
  type StudentSeatStatus,
} from '../../lib/monetization';
import {
  loadMonetizationConfig,
  saveMonetizationConfig,
  syncMonetizationConfigFromServer,
  updateInstitutionStudentSeat,
  recordInstitutionSeatPayment,
  MONETIZATION_CHANGED_EVENT,
} from '../../services/monetizationService';

type MainTab = 'student' | 'dependent';
type DependentSection = 'standard_slabs' | 'custom_builder' | 'usage_xray';

const CATEGORY_LABELS: Record<FeatureCategory, { title: string; subtitle: string }> = {
  seats_access: {
    title: 'Category A · Seats, Roles & Device Locks',
    subtitle: 'Seat counts, monthly swap anti-rotation caps, teacher ratios, batches & device limits',
  },
  content_pyq: {
    title: 'Category B · 69 Books, Board SQPs, 6-Tab PYQ & Study Shelves',
    subtitle: 'Free habit hooks vs premium chapters, 5 PYQ tabs, structure filters, mind maps & revise hub',
  },
  tests_analytics: {
    title: 'Category C · Custom CBT Tests, Classroom Tests & Analytics',
    subtitle: 'Student custom test builder, teacher classroom tests, PYQ bank import & 7/30/90d readiness',
  },
  ai_storage_calls: {
    title: 'Category D · Dual-Cap AI, Vision, TTS, Video Calls & Storage',
    subtitle: 'Direct server-cost features with Daily Speed Limit + Monthly Cap + BYOK & Auto-Clean',
  },
};

const inputCls =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none';

export const AdminMonetizationPanel: React.FC = () => {
  const isMobileViewport = useIsMobileViewport();
  const { institution, tests, testAttempts, questions, currentUser } = useApp();

  const [config, setConfig] = useState<PlatformMonetizationConfig>(() => loadMonetizationConfig());
  const [mainTab, setMainTab] = useState<MainTab>('student');
  const [depSection, setDepSection] = useState<DependentSection>('standard_slabs');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [featureCatFilter, setFeatureCatFilter] = useState<'all' | FeatureCategory>('all');

  // Section 2B: School lookup & custom builder states
  const [schoolSearchInput, setSchoolSearchInput] = useState<string>(
    institution?.schoolConnectId || 'SC-INS-9001',
  );
  const [activeSchoolCode, setActiveSchoolCode] = useState<string>(
    (institution?.schoolConnectId || 'SC-INS-9001').toUpperCase(),
  );
  const [newStudentSeatInput, setNewStudentSeatInput] = useState('');
  const [topUpSeatsCount, setTopUpSeatsCount] = useState(30);
  const [paymentMode, setPaymentMode] = useState<'UPI' | 'NEFT' | 'Cheque' | 'Cash' | 'Online'>('NEFT');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentNote, setPaymentNote] = useState('');

  useEffect(() => {
    const sync = () => setConfig(loadMonetizationConfig());
    window.addEventListener(MONETIZATION_CHANGED_EVENT, sync);
    void syncMonetizationConfigFromServer();
    return () => window.removeEventListener(MONETIZATION_CHANGED_EVENT, sync);
  }, []);

  // One dismiss timer, cancelled and re-armed: two quick saves used to leave
  // the first timer running, which cleared the second save's confirmation
  // seconds early (or instantly).
  const noticeTimer = React.useRef<number | null>(null);
  const flash = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 5000) as unknown as number;
  };

  /**
   * A toggle here edits local state; nothing reaches students until "Publish
   * Live Changes". The header claims "changes apply immediately", so an admin
   * who pauses a plan (or repriced one) and navigates away loses the edit and
   * keeps selling at the old price — with no hint it was never saved. Track the
   * unsaved delta and say so.
   */
  const hasUnpublishedChanges = useMemo(() => {
    try {
      return JSON.stringify(config) !== JSON.stringify(loadMonetizationConfig());
    } catch {
      return false;
    }
  }, [config]);

  const handleSaveLiveConfig = (nextConfig = config, msg = 'Live pricing & feature quotas published across the platform! Existing active subscribers remain grandfathered at their locked price until renewal.') => {
    const saved = saveMonetizationConfig(nextConfig);
    setConfig(saved);
    flash(true, msg);
  };

  const handleResetDefaults = () => {
    const reset = saveMonetizationConfig({
      ...DEFAULT_MONETIZATION_CONFIG,
      institutionLicenses: config.institutionLicenses,
    });
    setConfig(reset);
    flash(true, 'Default 20–30% low-margin pricing & 24 feature quotas restored.');
  };

  // Resolve current institution license for Section 2B & 2C
  const currentSchoolLicense: InstitutionLicenseConfig = useMemo(() => {
    const code = activeSchoolCode.trim().toUpperCase() || 'SC-INS-9001';
    const existing = config.institutionLicenses[code];
    if (existing) return existing;
    const matchCurrent =
      institution &&
      (institution.schoolConnectId?.toUpperCase() === code || institution.id?.toUpperCase() === code);
    return ensureInstitutionLicense(
      matchCurrent
        ? institution
        : {
            id: `inst_${code.toLowerCase()}`,
            name: code === 'SC-INS-9001' ? institution?.name || 'Delhi Public School' : `Campus ${code}`,
            schoolConnectId: code,
            totalStudents: 120,
            enrolledStudents: institution?.enrolledStudents || [],
          },
      config,
    );
  }, [activeSchoolCode, config, institution]);

  const updateCurrentSchoolLicense = (patch: Partial<InstitutionLicenseConfig>, saveMsg?: string) => {
    const updated: InstitutionLicenseConfig = {
      ...currentSchoolLicense,
      ...patch,
      schoolConnectId: currentSchoolLicense.schoolConnectId.toUpperCase(),
      updatedAt: new Date().toISOString(),
    };
    const nextConfig: PlatformMonetizationConfig = {
      ...config,
      institutionLicenses: {
        ...config.institutionLicenses,
        [updated.schoolConnectId]: updated,
      },
    };
    handleSaveLiveConfig(
      nextConfig,
      saveMsg || `Updated custom license & quotas for ${updated.institutionName} (${updated.schoolConnectId}).`,
    );
  };

  // Economics checks for Independent Junior & Senior 1M and 1Y plans
  const junior1MEcon = useMemo(() => {
    const plan = config.independentPlans.find((p) => p.id === 'junior_1m');
    return computePlanEconomics(config, plan?.priceInr || 25, undefined, true);
  }, [config]);

  const senior1MEcon = useMemo(() => {
    const plan = config.independentPlans.find((p) => p.id === 'senior_1m');
    return computePlanEconomics(config, plan?.priceInr || 35, undefined, false);
  }, [config]);

  const customSchoolEcon = useMemo(() => {
    const plan =
      config.schoolPlans.find((s) => s.tier === currentSchoolLicense.planTier) || config.schoolPlans[1];
    const baseMo = plan.monthlyPricePerSeatInr;
    const effectiveMo =
      currentSchoolLicense.planMode === 'custom' &&
      currentSchoolLicense.customPricePerStudentMoInr !== undefined
        ? currentSchoolLicense.customPricePerStudentMoInr
        : baseMo;
    return computePlanEconomics(
      config,
      effectiveMo,
      currentSchoolLicense.featureOverrides,
      false,
    );
  }, [config, currentSchoolLicense]);

  const roundMonthTopUpPreview = useMemo(
    () => calculateRoundMonthTopUp(currentSchoolLicense, config, topUpSeatsCount),
    [currentSchoolLicense, config, topUpSeatsCount],
  );

  // All known institutions for Section 2C Usage X-Ray
  const allSchoolReports = useMemo(() => {
    const codes = new Set<string>([
      (institution?.schoolConnectId || 'SC-INS-9001').toUpperCase(),
      ...Object.keys(config.institutionLicenses),
    ]);
    return Array.from(codes).map((code) => {
      const lic =
        config.institutionLicenses[code] ||
        ensureInstitutionLicense(
          {
            id: institution?.id || `inst_${code}`,
            name:
              code === (institution?.schoolConnectId || '').toUpperCase()
                ? institution.name
                : `Institute ${code}`,
            schoolConnectId: code,
            totalStudents: institution?.totalStudents || 120,
            enrolledStudents: institution?.enrolledStudents || [],
          },
          config,
        );
      const instObj =
        code === (institution?.schoolConnectId || '').toUpperCase()
          ? institution
          : {
              ...institution,
              id: lic.institutionId,
              name: lic.institutionName,
              schoolConnectId: lic.schoolConnectId,
              totalStudents: lic.totalSeats,
            };
      return computeInstituteUsageXRay(instObj, lic, tests, testAttempts, questions, config);
    });
  }, [config, institution, tests, testAttempts, questions]);

  const filteredFeatures = useMemo(
    () =>
      MONETIZATION_FEATURES.filter(
        (f) => featureCatFilter === 'all' || f.category === featureCatFilter,
      ),
    [featureCatFilter],
  );

  const seatCounts = useMemo(() => {
    const vals = Object.values(currentSchoolLicense.seatStates || {});
    const active = vals.filter((v) => v === 'active').length;
    const hold = vals.filter((v) => v === 'hold').length;
    const vacant = Math.max(0, currentSchoolLicense.totalSeats - active);
    const maxSwaps = Math.max(
      1,
      Math.floor((currentSchoolLicense.totalSeats * (currentSchoolLicense.customSwapCapPct || 10)) / 100),
    );
    return { active, hold, vacant, maxSwaps };
  }, [currentSchoolLicense]);

  const phoneHead = (
    <div className="space-y-3">
      <MobileSegmented
        tone="admin"
        items={[
          { id: 'student', label: 'Student Plans', active: mainTab === 'student' },
          { id: 'dependent', label: 'School / Institute', active: mainTab === 'dependent' },
        ]}
        onSelect={(id) => setMainTab(id as MainTab)}
      />
      <MobileCard tone="admin" className="space-y-2.5">
        <h2 className="text-sm font-bold">Live price &amp; quota editor</h2>
        <p className="sc-text-11 text-slate-400">New checkouts use the published prices. Active subscribers keep their price until renewal.</p>
        <div className="flex gap-1.5">
          <MobileButton tone="admin" className="flex-1" onClick={() => handleSaveLiveConfig()}>Publish Live Changes</MobileButton>
          <MobileButton tone="admin" variant="ghost" onClick={handleResetDefaults}>Restore defaults</MobileButton>
        </div>
        {hasUnpublishedChanges && <p role="status" className="sc-text-11 font-semibold text-amber-300">You have unpublished edits. Students still see the saved prices.</p>}
        {notice && <p role="status" className={`sc-text-11 font-semibold ${notice.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{notice.text}</p>}
      </MobileCard>
    </div>
  );

  const content = (
    <div className={isMobileViewport ? 'sc-mob-plans space-y-3' : 'space-y-6'} data-testid="admin-monetization-studio">
      {/* Top Hero Banner */}
      {isMobileViewport ? phoneHead : (
      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300">
              <BadgeIndianRupee className="h-4 w-4" />
              Live Dynamic Pricing &amp; Seat Control Engine (v3.0)
            </p>
            <h2 className="mt-2 text-xl font-bold text-slate-100 sm:text-2xl">
              Plans, 24-Feature Quotas, Custom School Builder &amp; Usage X-Ray
            </h2>
            <p className="mt-1.5 text-xs leading-5 text-slate-400">
              Every price, MRP, slab, and feature quota below is 100% live-editable. Changes apply
              immediately to new checkouts across the website while grandfathering active subscribers
              until renewal. Includes 13 automated zero-loss &amp; anti-conflict guards.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleResetDefaults}>
              <RefreshCw className="h-3.5 w-3.5" />
              Restore 25% Margin Defaults
            </Button>
            <Button variant="success" size="sm" onClick={() => handleSaveLiveConfig()}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Publish Live Changes
            </Button>
            {hasUnpublishedChanges && (
              <span
                role="status"
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-200"
              >
                Unpublished edits — students still see the saved pricing until you publish.
              </span>
            )}
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
              notice.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        {/* Primary 3-Tab Switcher: Student | Teacher | Dependent */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <Chip
            selected={mainTab === 'student'}
            onClick={() => setMainTab('student')}
            className="justify-center py-3 text-xs font-bold"
          >
            <Sparkles className="h-4 w-4" />
            <span>Student Plans</span>
          </Chip>
          <Chip
            selected={mainTab === 'dependent'}
            onClick={() => setMainTab('dependent')}
            className="justify-center py-3 text-xs font-bold"
          >
            <Building2 className="h-4 w-4" />
            <span>School / Institute</span>
          </Chip>
        </div>
      </section>
      )}

      {/* =====================================================================
          TAB 1: STUDENT PLANS (Junior 1-8 + Senior 9-12 + 24-Feature Quotas)
         ===================================================================== */}
      {mainTab === 'student' && (
        <div className="space-y-5" data-testid="monetization-tab-student">
          {/* SECTION 1A: STUDENT PLANS & LIVE PRICING */}
          <div className="space-y-5">
            {/* Simplified Overview Cards */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  👶 Junior Pass
                </p>
                <p className="mt-1 text-lg font-extrabold text-slate-100">
                  ₹{junior1MEcon.effectiveMonthlyPriceInr}/mo
                </p>
                <p className={`mt-1 text-xs font-semibold ${junior1MEcon.isLossWarning ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {junior1MEcon.isLossWarning ? '⚠️ Low Margin' : `✓ +₹${junior1MEcon.netMonthlyProfitInr}/mo profit`}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  🚀 Senior Pass
                </p>
                <p className="mt-1 text-lg font-extrabold text-slate-100">
                  ₹{senior1MEcon.effectiveMonthlyPriceInr}/mo
                </p>
                <p className={`mt-1 text-xs font-semibold ${senior1MEcon.isLossWarning ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {senior1MEcon.isLossWarning ? '⚠️ Low Margin' : `✓ +₹${senior1MEcon.netMonthlyProfitInr}/mo profit`}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  ⚡ AI Booster Pack
                </p>
                <p className="mt-1 text-lg font-extrabold text-slate-100">
                  ₹{config.aiBoosterPriceInr}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {config.aiBoosterCredits} AI credits
                </p>
              </div>
            </div>

            {/* Plan Cards */}
            {(['junior', 'senior'] as const).map((band) => {
              const bandPlans = config.independentPlans.filter((p) => p.band === band);
              return (
                <section
                  key={band}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-100">
                        {band === 'junior'
                          ? '👶 Junior Pro Pass (Class 1–8)'
                          : '🚀 Senior Pro Pass (Class 9–12 & Dropper)'}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Edit prices below and click Publish Live Changes to update the website.
                      </p>
                    </div>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
                      Grandfathering Active
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {bandPlans.map((plan) => {
                      const monthlyEq = Math.round(plan.priceInr / (plan.durationDays / 30));
                      const econ = computePlanEconomics(
                        config,
                        monthlyEq,
                        undefined,
                        band === 'junior',
                      );
                      return (
                        <div
                          key={plan.id}
                          className={`rounded-2xl border p-4 space-y-3 ${plan.enabled ? 'border-slate-800 bg-slate-950' : 'border-amber-800 bg-amber-950/20'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-100">
                              {plan.durationLabel}
                            </span>
                            <Button
                              type="button"
                              variant={plan.enabled ? 'success' : 'secondary'}
                              size="sm"
                              aria-pressed={plan.enabled}
                              aria-label={`${plan.durationLabel} plan: ${plan.enabled ? 'active, click to pause' : 'paused, click to activate'}`}
                              onClick={() =>
                                setConfig({
                                  ...config,
                                  independentPlans: config.independentPlans.map((p) =>
                                    p.id === plan.id ? { ...p, enabled: !p.enabled } : p,
                                  ),
                                })
                              }
                            >
                              {plan.enabled ? '✓ Active' : '⏸ Paused'}
                            </Button>
                          </div>

                          <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-extrabold text-slate-100">
                              ₹{plan.priceInr}
                            </span>
                            <span className="text-sm text-slate-500 line-through">₹{plan.mrpInr}</span>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <label className="text-xs text-slate-400">
                              Price (₹)
                              <input
                                aria-label={`${plan.id} live price`}
                                type="number"
                                min={1}
                                value={plan.priceInr}
                                onChange={(e) => {
                                  const val = Math.max(1, Number(e.target.value) || 0);
                                  setConfig({
                                    ...config,
                                    independentPlans: config.independentPlans.map((p) =>
                                      p.id === plan.id ? { ...p, priceInr: val } : p,
                                    ),
                                  });
                                }}
                                className={inputCls + ' mt-1 font-bold'}
                              />
                            </label>
                            <label className="text-xs text-slate-400">
                              MRP (₹)
                              <input
                                aria-label={`${plan.id} strike mrp`}
                                type="number"
                                min={1}
                                value={plan.mrpInr}
                                onChange={(e) => {
                                  const val = Math.max(1, Number(e.target.value) || 0);
                                  setConfig({
                                    ...config,
                                    independentPlans: config.independentPlans.map((p) =>
                                      p.id === plan.id ? { ...p, mrpInr: val } : p,
                                    ),
                                  });
                                }}
                                className={inputCls + ' mt-1'}
                              />
                            </label>
                          </div>

                          <label className="block text-xs text-slate-400">
                            Badge
                            <input
                              aria-label={`${plan.id} badge`}
                              type="text"
                              value={plan.badge}
                              onChange={(e) =>
                                setConfig({
                                  ...config,
                                  independentPlans: config.independentPlans.map((p) =>
                                    p.id === plan.id ? { ...p, badge: e.target.value } : p,
                                  ),
                                })
                              }
                              className={inputCls + ' mt-1'}
                            />
                          </label>

                          <div className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-2 text-xs">
                            <span className="text-slate-400">₹{monthlyEq}/mo</span>
                            <span className={`font-bold ${econ.isLossWarning ? 'text-rose-300' : 'text-emerald-300'}`}>
                              {econ.isLossWarning
                                ? `⚠️ ${econ.marginPct}% margin`
                                : `✓ +₹${econ.netMonthlyProfitInr}/mo (${econ.marginPct}%)`}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* SECTION 1C: GLOBAL 24-FEATURE QUOTA CONTROLLER */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  🎛️ Section 1C · Complete 24-Feature Master List &amp; Global Units (Free vs Paid)
                </h3>
                <p className="text-xs text-slate-400">
                  Set the global Free limit, Paid limit, Monthly Dual-Cap, or mark any feature Free/Off across the platform.
                </p>
                <p className="text-xs text-amber-300 mt-1">
                  🔒 Features marked "Institution Only" are locked for solo teachers — they unlock only when a teacher links to an institution.
                  Solo teachers automatically get free student limits on all other features.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'seats_access', 'content_pyq', 'tests_analytics', 'ai_storage_calls'] as const).map(
                  (cat) => (
                    <Chip
                      key={cat}
                      selected={featureCatFilter === cat}
                      onClick={() => setFeatureCatFilter(cat)}
                    >
                      {cat === 'all'
                        ? 'All 24 Features'
                        : cat === 'seats_access'
                          ? 'Seats & Access'
                          : cat === 'content_pyq'
                            ? 'Books & PYQ'
                            : cat === 'tests_analytics'
                              ? 'Tests & Stats'
                              : 'AI, Calls & Storage'}
                    </Chip>
                  ),
                )}
              </div>
            </div>

            {/* Auto-Clean & Inactive Account Storage Saver Controls */}
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-950 p-4 sm:grid-cols-3">
              <label className="text-xs text-slate-400">
                <span className="font-bold text-amber-300">📧 Inactivity Warning Email (Days)</span>
                <input
                  type="number"
                  min={30}
                  value={config.inactivityWarningDays}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      inactivityWarningDays: Math.max(30, Number(e.target.value) || 80),
                    })
                  }
                  className={inputCls + ' mt-1'}
                />
              </label>
              <label className="text-xs text-slate-400">
                <span className="font-bold text-rose-300">🗑️ Inactive Free/Expired Auto-Delete (Days)</span>
                <input
                  type="number"
                  min={45}
                  value={config.inactivityDeleteDays}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      inactivityDeleteDays: Math.max(45, Number(e.target.value) || 90),
                    })
                  }
                  className={inputCls + ' mt-1'}
                />
              </label>
              <label className="text-xs text-slate-400">
                <span className="font-bold text-cyan-300">🧹 Chat Media (Photo/Voice) Auto-Clean (Days)</span>
                <input
                  type="number"
                  min={7}
                  value={config.chatMediaExpireDays}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      chatMediaExpireDays: Math.max(7, Number(e.target.value) || 30),
                    })
                  }
                  className={inputCls + ' mt-1'}
                />
              </label>
            </div>

            <div className="space-y-3">
              {filteredFeatures.map((spec) => {
                const qVal = config.globalQuotas[spec.key] || {
                  mode: 'on',
                  freeLimit: spec.freeDefault,
                  paidLimit: spec.paidDefault,
                  monthlyFreeCap: spec.monthlyCapFree,
                  monthlyPaidCap: spec.monthlyCapPaid,
                };
                return (
                  <div
                    key={spec.key}
                    className="rounded-2xl border border-slate-800 bg-slate-950 p-4 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between"
                  >
                    <div className="min-w-0 flex-1 max-w-xl">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-mono font-bold text-indigo-300">
                          #{spec.number}
                        </span>
                        <span className="text-sm font-bold text-slate-100">{spec.name}</span>
                        <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs text-amber-300">
                          Unit: {spec.unit}
                        </span>
                        {spec.institutionOnly && (
                          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                            🔒 Institution Only
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-4 text-slate-400">{spec.description}</p>
                    </div>

                    <div className="flex flex-wrap gap-3 items-end w-full xl:w-auto xl:min-w-[520px] xl:max-w-[580px] xl:justify-end">
                      <div className="min-w-[148px] flex-1 sm:flex-none">
                        <span className="block text-xs font-medium text-slate-400 mb-1.5">Mode</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(['on', 'free', 'off'] as FeatureOverrideMode[]).map((m) => (
                            <Chip
                              key={m}
                              selected={qVal.mode === m}
                              onClick={() =>
                                setConfig({
                                  ...config,
                                  globalQuotas: {
                                    ...config.globalQuotas,
                                    [spec.key]: { ...qVal, mode: m },
                                  },
                                })
                              }
                            >
                              {m.toUpperCase()}
                            </Chip>
                          ))}
                        </div>
                      </div>

                      <label className="min-w-[110px] flex-1 sm:flex-none sm:w-[120px] text-xs font-medium text-slate-400">
                        Free Tier Limit
                        <input
                          aria-label={`${spec.key} free limit`}
                          type="number"
                          min={0}
                          value={qVal.freeLimit}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              globalQuotas: {
                                ...config.globalQuotas,
                                [spec.key]: {
                                  ...qVal,
                                  freeLimit: Math.max(0, Number(e.target.value) || 0),
                                },
                              },
                            })
                          }
                          className={inputCls + ' mt-1.5'}
                        />
                      </label>

                      <label className="min-w-[120px] flex-1 sm:flex-none sm:w-[130px] text-xs font-medium text-slate-400">
                        Paid / School Limit
                        <input
                          aria-label={`${spec.key} paid limit`}
                          type="number"
                          min={0}
                          value={qVal.paidLimit}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              globalQuotas: {
                                ...config.globalQuotas,
                                [spec.key]: {
                                  ...qVal,
                                  paidLimit: Math.max(0, Number(e.target.value) || 0),
                                },
                              },
                            })
                          }
                          className={inputCls + ' mt-1 font-bold'}
                        />
                      </label>

                      {spec.monthlyCapPaid !== undefined ? (
                        <label className="min-w-[110px] flex-1 sm:flex-none sm:w-[120px] text-xs font-medium text-slate-400">
                          Paid Monthly Cap
                          <input
                            aria-label={`${spec.key} monthly paid cap`}
                            type="number"
                            min={0}
                            value={qVal.monthlyPaidCap ?? spec.monthlyCapPaid}
                            onChange={(e) =>
                              setConfig({
                                ...config,
                                globalQuotas: {
                                  ...config.globalQuotas,
                                  [spec.key]: {
                                    ...qVal,
                                    monthlyPaidCap: Math.max(0, Number(e.target.value) || 0),
                                  },
                                },
                              })
                            }
                            className={inputCls + ' mt-1.5'}
                          />
                        </label>
                      ) : (
                        <div className="min-w-[120px] flex items-center rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5 text-xs text-slate-400">
                          Est. cost: ₹{spec.estMonthlyCostPerUnitInr}/mo
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {mainTab === 'dependent' && (
        <div className="space-y-5" data-testid="monetization-tab-dependent">
          {/* 3-Section Switcher inside Tab 2 */}
          {isMobileViewport ? (
            <MobilePillStrip
              tone="admin"
              items={([['standard_slabs', 'Standard Slabs'], ['custom_builder', 'School Builder & Seats'], ['usage_xray', 'Usage X-Ray']] as const).map(([id, label]) => ({ id, label, active: depSection === id }))}
              onSelect={(id) => setDepSection(id as DependentSection)}
            />
          ) : (
          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-2 md:grid-cols-3">
            <Chip
              selected={depSection === 'standard_slabs'}
              onClick={() => setDepSection('standard_slabs')}
              className="justify-center py-2.5"
            >
              <Layers className="h-4 w-4" />
              <span>Section 1 · Standard School Slabs (Live Fixed Rates)</span>
            </Chip>
            <Chip
              selected={depSection === 'custom_builder'}
              onClick={() => setDepSection('custom_builder')}
              className="justify-center py-2.5"
            >
              <Sliders className="h-4 w-4" />
              <span>Section 2 · Custom School Builder &amp; Seats (SC-INS ID)</span>
            </Chip>
            <Chip
              selected={depSection === 'usage_xray'}
              onClick={() => setDepSection('usage_xray')}
              className="justify-center py-2.5"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Section 3 · Institute Usage X-Ray &amp; Smart Offers</span>
            </Chip>
          </div>
          )}

          {/* -----------------------------------------------------------------
              SECTION 1: STANDARD SCHOOL SLABS & LIVE PRICING (FIXED GLOBAL)
             ----------------------------------------------------------------- */}
          {depSection === 'standard_slabs' && (
            <section
              className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4"
              data-testid="dependent-section-standard-slabs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-100">
                    🏫 Section 1 · School Plans — 3 Tiers (A / B / C)
                  </h3>
                  <p className="text-xs text-slate-400">
                    3 plans per student. School assigns each student to a plan tier. Plan B is the most popular.
                  </p>
                </div>
                <Button
                  variant="success"
                  size="sm"
                  onClick={() =>
                    handleSaveLiveConfig(
                      config,
                      'School Plans (A/B/C) updated live!',
                    )
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Save School Plans
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {config.schoolPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border p-5 space-y-3 ${
                      plan.tier === 'B'
                        ? 'border-2 border-emerald-600/50 bg-emerald-950/20'
                        : 'border-slate-800 bg-slate-950'
                    }`}
                  >
                    {plan.tier === 'B' && (
                      <span className="inline-block rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                        ⭐ MOST POPULAR
                      </span>
                    )}
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-100">
                        {plan.tier === 'A' ? '📦 Starter' : plan.tier === 'B' ? '🚀 Complete' : '🏆 Pro'}
                      </h4>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500">Plan {plan.tier}</span>
                        <Button
                          type="button"
                          variant={plan.enabled ? 'success' : 'secondary'}
                          size="sm"
                          aria-pressed={plan.enabled}
                          aria-label={`Plan ${plan.tier}: ${plan.enabled ? 'active, click to pause' : 'paused, click to activate'}`}
                          onClick={() => {
                            setConfig({
                              ...config,
                              schoolPlans: config.schoolPlans.map((s) =>
                                s.id === plan.id ? { ...s, enabled: !s.enabled } : s
                              ),
                            });
                          }}
                        >
                          {plan.enabled ? '✓ Active' : '⏸ Paused'}
                        </Button>
                      </div>
                    </div>
                    {!plan.enabled && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 flex items-center gap-1.5">
                        Paused — new enrollments blocked
                      </div>
                    )}

                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-extrabold text-slate-100">
                        ₹{plan.monthlyPricePerSeatInr}
                      </span>
                      <span className="text-xs text-slate-500">/student/mo</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      ₹{plan.yearlyPricePerSeatInr}/yr
                    </p>

                    <div className="space-y-1 text-xs text-slate-400">
                      <p>👥 {plan.teacherCount} teachers</p>
                      <p>📚 {plan.booksChaptersPerSubject >= 999 ? 'All chapters' : plan.booksChaptersPerSubject + ' chapters'}</p>
                      <p>📝 {plan.pyqDailyLimit >= 9999 ? 'Unlimited PYQ' : plan.pyqDailyLimit + ' PYQ/day'}</p>
                      <p>🤖 {plan.aiChatDaily} AI msgs/day</p>
                      {plan.photoDoubtDaily > 0 && <p>📸 {plan.photoDoubtDaily} photo doubts/day</p>}
                      {plan.aiVoiceDaily > 0 && <p>🔊 {plan.aiVoiceDaily} voice clips/day</p>}
                      <p>📞 {plan.callsDailyMinutes} min calls/day</p>
                      {plan.customTestsPerMonth > 0 && <p>📝 {plan.customTestsPerMonth} tests/month</p>}
                      <p>📊 {plan.analyticsHistoryDays}-day analytics</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2">
                      <label className="text-xs text-slate-400">
                        Monthly ₹
                        <input
                          aria-label={`Plan ${plan.tier} monthly price`}
                          type="number"
                          min={0}
                          value={plan.monthlyPricePerSeatInr}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setConfig({
                              ...config,
                              schoolPlans: config.schoolPlans.map((s) =>
                                s.id === plan.id ? { ...s, monthlyPricePerSeatInr: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1 font-bold'}
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Yearly ₹
                        <input
                          aria-label={`Plan ${plan.tier} yearly price`}
                          type="number"
                          min={0}
                          value={plan.yearlyPricePerSeatInr}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setConfig({
                              ...config,
                              schoolPlans: config.schoolPlans.map((s) =>
                                s.id === plan.id ? { ...s, yearlyPricePerSeatInr: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1 font-bold'}
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Teachers
                        <input
                          aria-label={`Plan ${plan.tier} teacher count`}
                          type="number"
                          min={1}
                          value={plan.teacherCount}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            setConfig({
                              ...config,
                              schoolPlans: config.schoolPlans.map((s) =>
                                s.id === plan.id ? { ...s, teacherCount: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1'}
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        AI Chat/day
                        <input
                          aria-label={`Plan ${plan.tier} AI chat daily`}
                          type="number"
                          min={0}
                          value={plan.aiChatDaily}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setConfig({
                              ...config,
                              schoolPlans: config.schoolPlans.map((s) =>
                                s.id === plan.id ? { ...s, aiChatDaily: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1'}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <p className="text-xs text-slate-400">
                  📊 <b>Per-Student Assignment:</b> Each student in the school is assigned to one plan tier (A, B, or C).
                  The school pays the plan price per student per month. Students get the features of their assigned plan.
                  Plan B (₹99/mo) is the most popular — it includes all books, unlimited PYQ, full AI (chat + photo + voice),
                  and 10 custom tests per month.
                </p>
              </div>
            </section>
          )}
          {depSection === 'custom_builder' && (
            <div className="space-y-5" data-testid="dependent-section-custom-builder">
              {/* Lookup bar by SC-INS-xxxx ID */}
              <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex-1 min-w-[240px]">
                    <label className="block text-xs font-bold uppercase tracking-wider text-amber-300 mb-1">
                      🔍 Load School / Coaching by Unique ID (SC-INS-xxxx)
                    </label>
                    <div className="flex gap-2">
                      <input
                        aria-label="Enter School-Connect Institution ID"
                        type="text"
                        placeholder="e.g. SC-INS-9001"
                        value={schoolSearchInput}
                        onChange={(e) => setSchoolSearchInput(e.target.value.toUpperCase())}
                        className={inputCls + ' font-mono'}
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          setActiveSchoolCode(schoolSearchInput.trim().toUpperCase() || 'SC-INS-9001')
                        }
                      >
                        <Search className="h-3.5 w-3.5" />
                        Load Institute
                      </Button>
                    </div>
                  </div>

                  {/* Plan Mode Toggle: Standard vs Plan C Custom */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip
                      selected={currentSchoolLicense.planMode === 'standard'}
                      onClick={() => updateCurrentSchoolLicense({ planMode: 'standard' })}
                    >
                      Standard Global Slab
                    </Chip>
                    <Chip
                      selected={currentSchoolLicense.planMode === 'custom'}
                      onClick={() =>
                        updateCurrentSchoolLicense({
                          planMode: 'custom',
                          customPricePerStudentMoInr:
                            currentSchoolLicense.customPricePerStudentMoInr ?? 12,
                        })
                      }
                    >
                      ✨ Plan C · Custom Override Plan
                    </Chip>
                  </div>
                </div>

                {/* Live Seat Meter Bar */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <span className="text-xs text-slate-400">🪑 Total Purchased Seats</span>
                    <p className="mt-1 text-lg font-extrabold text-slate-100">
                      {currentSchoolLicense.totalSeats}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                    <span className="text-xs text-emerald-300">🟢 Active Assigned</span>
                    <p className="mt-1 text-lg font-extrabold text-emerald-200">{seatCounts.active}</p>
                  </div>
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                    <span className="text-xs text-amber-300">⏸️ Pending / On-Hold</span>
                    <p className="mt-1 text-lg font-extrabold text-amber-200">{seatCounts.hold}</p>
                  </div>
                  <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
                    <span className="text-xs text-cyan-300">✨ Vacant Available</span>
                    <p className="mt-1 text-lg font-extrabold text-cyan-200">{seatCounts.vacant}</p>
                  </div>
                  <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3">
                    <span className="text-xs text-indigo-300">🔄 Monthly Swaps Used</span>
                    <p className="mt-1 text-lg font-extrabold text-indigo-200">
                      {currentSchoolLicense.monthlySwapsUsed} / {seatCounts.maxSwaps}
                    </p>
                  </div>
                </div>

                {/* Core License Settings & Custom Price */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="text-xs text-slate-400">
                    License Status
                    <select
                      aria-label="School license status"
                      value={currentSchoolLicense.status}
                      onChange={(e) =>
                        updateCurrentSchoolLicense({ status: e.target.value as LicenseStatus })
                      }
                      className={inputCls + ' mt-1'}
                    >
                      <option value="trial">Trial (7-Day Locked)</option>
                      <option value="active">Active (Paid)</option>
                      <option value="grace_period">7-Day Grace Period</option>
                      <option value="paused">Paused / On-Hold</option>
                      <option value="expired">Expired</option>
                    </select>
                  </label>

                  <label className="text-xs text-slate-400">
                    Plan Tier
                    <select
                      aria-label="School plan tier"
                      value={currentSchoolLicense.planTier}
                      onChange={(e) =>
                        updateCurrentSchoolLicense({ planTier: e.target.value as SchoolPlanTier })
                      }
                      className={inputCls + ' mt-1'}
                    >
                      <option value="A">Plan A · Starter (₹49/mo)</option>
                      <option value="B">Plan B · Complete (₹99/mo)</option>
                      <option value="C">Plan C · Pro (₹149/mo)</option>
                    </select>
                  </label>

                  <label className="text-xs text-slate-400">
                    Total Seats Limit
                    <input
                      aria-label="Total school seats"
                      type="number"
                      min={1}
                      value={currentSchoolLicense.totalSeats}
                      onChange={(e) =>
                        updateCurrentSchoolLicense({
                          totalSeats: Math.max(1, Number(e.target.value) || 15),
                        })
                      }
                      className={inputCls + ' mt-1 font-bold'}
                    />
                  </label>

                  <label className="text-xs text-slate-400">
                    Expiry Date
                    <input
                      aria-label="School expiry date"
                      type="date"
                      value={currentSchoolLicense.expiryDate}
                      onChange={(e) => updateCurrentSchoolLicense({ expiryDate: e.target.value })}
                      className={inputCls + ' mt-1'}
                    />
                  </label>

                  <label className="text-xs text-slate-400">
                    Custom Rate (₹/Student/Mo)
                    <input
                      aria-label="Custom rate per student per month"
                      type="number"
                      min={1}
                      value={currentSchoolLicense.customPricePerStudentMoInr ?? 12}
                      onChange={(e) =>
                        updateCurrentSchoolLicense({
                          planMode: 'custom',
                          customPricePerStudentMoInr: Math.max(1, Number(e.target.value) || 12),
                        })
                      }
                      className={inputCls + ' mt-1 font-bold'}
                    />
                  </label>
                </div>

                {/* Live Economics Check for this School's Custom Setup */}
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-300">
                    <b>{currentSchoolLicense.institutionName} ({currentSchoolLicense.schoolConnectId})</b>{' '}
                    · Est. Server/AI Cost: <b>₹{customSchoolEcon.estMonthlyCostInr}/student/mo</b> vs
                    Charged Rate: <b>₹{customSchoolEcon.effectiveMonthlyPriceInr}/student/mo</b>
                  </span>
                  <span
                    className={`font-bold ${
                      customSchoolEcon.isLossWarning ? 'text-rose-300' : 'text-emerald-300'
                    }`}
                  >
                    {customSchoolEcon.isLossWarning
                      ? customSchoolEcon.warningMessage
                      : `✓ Net Profit: +₹${customSchoolEcon.netMonthlyProfitInr}/seat/mo (${customSchoolEcon.marginPct}% Margin)`}
                  </span>
                </div>
              </section>

              {/* Round-Month Mid-Session Seat Top-Up & Offline Payment Ledger */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
                  <h4 className="text-sm font-bold text-slate-100">
                    ➕ Scenario 1 &amp; 6 · Offline Payment &amp; Round-Month Mid-Session Seat Top-Up
                  </h4>
                  <p className="text-xs text-slate-400">
                    Add seats mid-session billed in whole months remaining until {currentSchoolLicense.expiryDate} (no messy day-level math).
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    <label className="text-xs text-slate-400">
                      Extra Seats (+N)
                      <input
                        aria-label="Extra seats to add"
                        type="number"
                        min={1}
                        value={topUpSeatsCount}
                        onChange={(e) => setTopUpSeatsCount(Math.max(1, Number(e.target.value) || 10))}
                        className={inputCls + ' mt-1 font-bold'}
                      />
                    </label>
                    <label className="text-xs text-slate-400">
                      Payment Mode
                      <select
                        value={paymentMode}
                        onChange={(e) => setPaymentMode(e.target.value as any)}
                        className={inputCls + ' mt-1'}
                      >
                        <option value="NEFT">Bank NEFT / RTGS</option>
                        <option value="UPI">UPI Transfer</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Cash">Cash Receipt</option>
                        <option value="Online">Razorpay Online</option>
                      </select>
                    </label>
                    <label className="text-xs text-slate-400">
                      UTR / Reference No.
                      <input
                        type="text"
                        placeholder="UTR-9928172"
                        value={paymentRef}
                        onChange={(e) => setPaymentRef(e.target.value)}
                        className={inputCls + ' mt-1'}
                      />
                    </label>
                  </div>

                  {(currentSchoolLicense.pendingSeatRequests || []).length > 0 && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
                      <b>Seat request(s) from the school:</b>
                      {(currentSchoolLicense.pendingSeatRequests || []).slice(0, 3).map((request) => (
                        <p key={request.id}>
                          +{request.seats} seats · ₹{request.amountInr.toLocaleString('en-IN')} · {request.note} — click below
                          once the money is actually received. Nothing is granted until then.
                        </p>
                      ))}
                    </div>
                  )}
                  <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-200">
                    <b>Round-Month Calculation:</b> {topUpSeatsCount} seats × ₹
                    {roundMonthTopUpPreview.monthlyRatePerSeatInr}/mo ×{' '}
                    {roundMonthTopUpPreview.wholeMonthsRemaining} remaining months ={' '}
                    <b>₹{roundMonthTopUpPreview.totalTopUpAmountInr.toLocaleString('en-IN')}</b> (Expiry aligned to{' '}
                    {roundMonthTopUpPreview.alignedExpiryDate})
                  </div>

                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => {
                      const updated = recordInstitutionSeatPayment(
                        {
                          id: currentSchoolLicense.institutionId,
                          name: currentSchoolLicense.institutionName,
                          schoolConnectId: currentSchoolLicense.schoolConnectId,
                          totalStudents: currentSchoolLicense.totalSeats,
                          enrolledStudents: institution?.enrolledStudents || [],
                        },
                        {
                          amountInr: roundMonthTopUpPreview.totalTopUpAmountInr,
                          mode: paymentMode,
                          reference: paymentRef.trim() || `OFFLINE-${Date.now()}`,
                          seatsAdded: topUpSeatsCount,
                          monthsAdded: roundMonthTopUpPreview.wholeMonthsRemaining,
                          note: paymentNote.trim() || 'Mid-session round-month seat top-up',
                          recordedBy: currentUser.email,
                        },
                      );
                      setConfig(loadMonetizationConfig());
                      setPaymentRef('');
                      flash(
                        true,
                        `Added +${topUpSeatsCount} seats to ${updated.schoolConnectId} (New total: ${updated.totalSeats} seats).`,
                      );
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Record Payment &amp; Add +{topUpSeatsCount} Seats
                  </Button>
                </section>

                {/* Student Seat Roster Manager (Active / Pending-Hold / Remove) */}
                <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
                  <h4 className="text-sm font-bold text-slate-100">
                    🪑 Student Seat Status Manager (Active ↔ Pending/Hold ↔ Remove)
                  </h4>
                  <div className="flex gap-2">
                    <input
                      aria-label="Add student ID to school seat"
                      type="text"
                      placeholder="Enter Student ID (e.g. SC-STU-4821)"
                      value={newStudentSeatInput}
                      onChange={(e) => setNewStudentSeatInput(e.target.value.toUpperCase())}
                      className={inputCls + ' font-mono'}
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const stuKey = newStudentSeatInput.trim().toUpperCase();
                        // A silent return on an empty field reads as a dead button:
                        // say what it needs instead of doing nothing at all.
                        if (!stuKey) {
                          flash(false, 'Enter the student’s School-Connect ID (SC-STU-…) to assign a seat.');
                          return;
                        }
                        const res = updateInstitutionStudentSeat(
                          {
                            id: currentSchoolLicense.institutionId,
                            name: currentSchoolLicense.institutionName,
                            schoolConnectId: currentSchoolLicense.schoolConnectId,
                            totalStudents: currentSchoolLicense.totalSeats,
                            enrolledStudents: institution?.enrolledStudents || [],
                          },
                          stuKey,
                          'active',
                        );
                        setConfig(loadMonetizationConfig());
                        setNewStudentSeatInput('');
                        flash(res.ok, res.message);
                      }}
                    >
                      Assign Seat
                    </Button>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                    {Object.entries(currentSchoolLicense.seatStates || {}).length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No individual student seats recorded yet. Enter a Student ID above to assign or hold a seat.
                      </p>
                    ) : (
                      Object.entries(currentSchoolLicense.seatStates).map(([stuKey, state]) => (
                        <div
                          key={stuKey}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs"
                        >
                          <span className="font-mono font-bold text-slate-200">{stuKey}</span>
                          <div className="flex items-center gap-1.5">
                            {(['active', 'hold', 'removed'] as StudentSeatStatus[]).map((targetState) => (
                              <Chip
                                key={targetState}
                                selected={state === targetState}
                                onClick={() => {
                                  const res = updateInstitutionStudentSeat(
                                    {
                                      id: currentSchoolLicense.institutionId,
                                      name: currentSchoolLicense.institutionName,
                                      schoolConnectId: currentSchoolLicense.schoolConnectId,
                                      totalStudents: currentSchoolLicense.totalSeats,
                                      enrolledStudents: institution?.enrolledStudents || [],
                                    },
                                    stuKey,
                                    targetState,
                                  );
                                  setConfig(loadMonetizationConfig());
                                  flash(res.ok, res.message);
                                }}
                              >
                                {targetState === 'active'
                                  ? '🟢 Active'
                                  : targetState === 'hold'
                                    ? '⏸️ Hold'
                                    : '🔴 Remove'}
                              </Chip>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>

              {/* 24-Feature Per-School Switchboard (Plan C) */}
              <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-base font-bold text-slate-100">
                      🎛️ Plan C · 24-Feature Custom Switchboard for {currentSchoolLicense.schoolConnectId}
                    </h4>
                    <p className="text-xs text-slate-400">
                      Allow, disable, or make any feature Free with a custom limit specifically for this school.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      updateCurrentSchoolLicense(
                        { featureOverrides: {} },
                        `Cleared custom feature overrides for ${currentSchoolLicense.schoolConnectId}.`,
                      )
                    }
                  >
                    Reset School Overrides
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {MONETIZATION_FEATURES.map((spec) => {
                    const ov = currentSchoolLicense.featureOverrides?.[spec.key];
                    const globalPaid = config.globalQuotas[spec.key]?.paidLimit ?? spec.paidDefault;
                    const mode: FeatureOverrideMode = ov?.mode || 'on';
                    const limitVal = ov?.limit !== undefined ? ov.limit : globalPaid;

                    return (
                      <div
                        key={spec.key}
                        className="rounded-xl border border-slate-800 bg-slate-950 p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-[180px] flex-1">
                          <p className="text-xs font-bold text-slate-100">
                            #{spec.number} · {spec.name}
                          </p>
                          <p className="text-xs text-slate-400">Unit: {spec.unit}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {(['on', 'free', 'off'] as FeatureOverrideMode[]).map((m) => (
                            <Chip
                              key={m}
                              selected={mode === m}
                              onClick={() =>
                                updateCurrentSchoolLicense({
                                  planMode: 'custom',
                                  featureOverrides: {
                                    ...currentSchoolLicense.featureOverrides,
                                    [spec.key]: { mode: m, limit: limitVal },
                                  },
                                })
                              }
                            >
                              {m.toUpperCase()}
                            </Chip>
                          ))}
                          <input
                            aria-label={`Custom limit ${spec.key}`}
                            type="number"
                            min={0}
                            value={limitVal}
                            onChange={(e) => {
                              const nextLim = Math.max(0, Number(e.target.value) || 0);
                              updateCurrentSchoolLicense({
                                planMode: 'custom',
                                featureOverrides: {
                                  ...currentSchoolLicense.featureOverrides,
                                  [spec.key]: { mode, limit: nextLim },
                                },
                              });
                            }}
                            className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-bold text-slate-100"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* -----------------------------------------------------------------
              SECTION 3: INSTITUTE USAGE X-RAY & SMART OFFER ENGINE
             ----------------------------------------------------------------- */}
          {depSection === 'usage_xray' && (
            <section
              className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-5"
              data-testid="dependent-section-usage-xray"
            >
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  🔬 Section 3 · Institute Service Usage X-Ray &amp; Smart Renewal Offer Engine
                </h3>
                <p className="text-xs text-slate-400">
                  See exactly which paid features each school uses and which ones sit unused—so you can offer custom renewal deals without ever taking a loss.
                </p>
              </div>

              {/* School Search Box */}
              <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-700 bg-slate-950 p-4">
                <div className="flex-1 min-w-[200px]">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Search by School / Institute ID
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        type="text"
                        value={schoolSearchInput}
                        onChange={(e) => setSchoolSearchInput(e.target.value.toUpperCase())}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const code = schoolSearchInput.trim().toUpperCase();
                            const found = allSchoolReports.find((r) => r.schoolConnectId === code);
                            if (found) {
                              setActiveSchoolCode(found.schoolConnectId);
                            }
                          }
                        }}
                        placeholder="e.g. SC-INS-9001"
                        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-9 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        const code = schoolSearchInput.trim().toUpperCase();
                        const found = allSchoolReports.find((r) => r.schoolConnectId === code);
                        if (found) {
                          setActiveSchoolCode(found.schoolConnectId);
                        }
                      }}
                    >
                      <Search className="h-4 w-4" />
                      Search
                    </Button>
                  </div>
                </div>
                <div className="text-xs text-slate-500">
                  {allSchoolReports.length} schools in system
                </div>
              </div>

              {/* Search Results */}
              {schoolSearchInput.trim() === '' ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-950 p-8 text-center">
                  <Search className="mx-auto h-8 w-8 text-slate-600" />
                  <p className="mt-3 text-sm text-slate-400">
                    Enter a School / Institute ID above to view detailed usage analytics.
                  </p>
                </div>
              ) : (() => {
                const searchCode = schoolSearchInput.trim().toUpperCase();
                const foundReport = allSchoolReports.find((r) => r.schoolConnectId === searchCode);
                if (!foundReport) {
                  return (
                    <div className="rounded-2xl border border-red-800 bg-red-950/40 p-8 text-center">
                      <AlertTriangle className="mx-auto h-8 w-8 text-red-400" />
                      <p className="mt-3 text-sm font-bold text-red-300">School Not Found</p>
                      <p className="mt-1 text-xs text-red-400">
                        No account found for ID <code className="font-mono text-slate-200">{searchCode}</code>.
                        <br />
                        Please check the ID and try again.
                      </p>
                    </div>
                  );
                }
                return (
                  <div
                    className="rounded-2xl border border-slate-800 bg-slate-950 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-100">
                          {foundReport.institutionName}{' '}
                          <span className="font-mono text-xs text-indigo-300">
                            ({foundReport.schoolConnectId})
                          </span>
                        </p>
                        <p className="text-xs text-slate-400">
                          Mode: <b>{foundReport.planMode.toUpperCase()}</b> · Status:{' '}
                          <b>{foundReport.status.toUpperCase()}</b> · Active Seats: {foundReport.activeSeats}/
                          {foundReport.totalSeats}
                        </p>
                      </div>
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs">
                        <span className="text-slate-300">
                          Fee Paid: <b>₹{foundReport.monthlyFeePaidInr}/mo</b> · Est. server cost (floor, not
                          measured):{' '}
                          <b>₹{foundReport.estimatedRealCostInr}/mo</b>
                        </span>
                        <span className="ml-3 font-extrabold text-emerald-300">
                          Profit: +₹{foundReport.netMonthlyProfitInr}/mo ({foundReport.profitMarginPct}%)
                        </span>
                      </div>
                    </div>

                    {/* Utilization Metric Tiles */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                        <span className="text-xs text-slate-400">🪑 Seats Used</span>
                        <p className="mt-1 text-sm font-bold text-slate-100">
                          {foundReport.seatUtilizationPct}% ({foundReport.activeSeats}/{foundReport.totalSeats})
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                        <span className="text-xs text-slate-400">📝 Classroom Tests</span>
                        <p className="mt-1 text-sm font-bold text-slate-100">
                          {foundReport.testUtilizationPct}% ({foundReport.classroomTestsCreated}/{foundReport.classroomTestsCap})
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                        <span className="text-xs text-slate-400">🎯 PYQ Solved</span>
                        <p className="mt-1 text-sm font-bold text-slate-100">
                          {foundReport.pyqQuestionsSolved} Qs
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                        <span className="text-xs text-slate-400">🤖 AI Quota Used</span>
                        {/* Not measured: the product keeps no per-school AI usage
                            log, and this tile used to show a percentage derived
                            from the school's test count. */}
                        <p className="mt-1 text-sm font-bold text-slate-500">
                          {foundReport.aiQuotaUsedPct === null ? 'Not measured' : `${foundReport.aiQuotaUsedPct}%`}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                        <span className="text-xs text-slate-400">📚 69 Books Used</span>
                        <p className="mt-1 text-sm font-bold text-slate-500">
                          {foundReport.ownBooksUsedPct === null ? 'Not measured' : `${foundReport.ownBooksUsedPct}%`}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                        <span className="text-xs text-slate-400">💾 Storage Used</span>
                        <p className="mt-1 text-sm font-bold text-slate-500">No cap</p>
                      </div>
                    </div>

                    {/* Smart Recommended Offers */}
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                        💡 Smart Recommended Offers for {foundReport.institutionName}
                      </p>
                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                        {foundReport.smartOffers.map((offer) => (
                          <div
                            key={offer.id}
                            className="rounded-xl border border-slate-800 bg-slate-900 p-3.5 flex flex-col justify-between gap-3"
                          >
                            <div>
                              <span className="inline-block rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                                {offer.badge}
                              </span>
                              <h5 className="mt-2 text-xs font-bold text-slate-100">{offer.title}</h5>
                              <p className="mt-1 text-xs leading-5 text-slate-400">
                                {offer.description}
                              </p>
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              fullWidth
                              onClick={() => {
                                setActiveSchoolCode(foundReport.schoolConnectId);
                                const targetLic =
                                  config.institutionLicenses[foundReport.schoolConnectId] ||
                                  currentSchoolLicense;
                                const nextLic: InstitutionLicenseConfig = {
                                  ...targetLic,
                                  planMode: 'custom',
                                  customPricePerStudentMoInr: offer.suggestedCustomPriceMoInr,
                                  featureOverrides: {
                                    ...targetLic.featureOverrides,
                                    ...offer.overridesToApply,
                                  },
                                  updatedAt: new Date().toISOString(),
                                };
                                handleSaveLiveConfig(
                                  {
                                    ...config,
                                    institutionLicenses: {
                                      ...config.institutionLicenses,
                                      [foundReport.schoolConnectId]: nextLic,
                                    },
                                  },
                                  `Applied "${offer.title}" to ${foundReport.institutionName} (${foundReport.schoolConnectId})!`,
                                );
                                setDepSection('custom_builder');
                              }}
                            >
                              <Zap className="h-3.5 w-3.5" />
                              Apply Offer in Custom Builder
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
            {content}
        </MobileShell>
      )}
      <DesktopShell className="h-full">{!isMobileViewport && content}</DesktopShell>
    </>
  );
};
