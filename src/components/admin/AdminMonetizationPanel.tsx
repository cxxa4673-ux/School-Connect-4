import React, { useState, useEffect, useMemo } from 'react';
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
  GraduationCap,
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
  type SchoolSlabId,
  type SchoolTrackId,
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

type MainTab = 'student' | 'teacher' | 'dependent';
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

  const flash = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    window.setTimeout(() => setNotice(null), 5000);
  };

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
    const slab =
      config.schoolSlabs.find((s) => s.id === currentSchoolLicense.slabId) || config.schoolSlabs[1];
    const baseMo =
      currentSchoolLicense.track === 'track1_junior'
        ? slab.track1MonthlyPerSeatInr
        : slab.track2MonthlyPerSeatInr;
    const effectiveMo =
      currentSchoolLicense.planMode === 'custom' &&
      currentSchoolLicense.customPricePerStudentMoInr !== undefined
        ? currentSchoolLicense.customPricePerStudentMoInr
        : baseMo;
    return computePlanEconomics(
      config,
      effectiveMo,
      currentSchoolLicense.featureOverrides,
      currentSchoolLicense.track === 'track1_junior',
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

  return (
    <div className="space-y-6" data-testid="admin-monetization-studio">
      {/* Top Hero Banner */}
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
            selected={mainTab === 'teacher'}
            onClick={() => setMainTab('teacher')}
            className="justify-center py-3 text-xs font-bold"
          >
            <Users className="h-4 w-4" />
            <span>Teacher Plan</span>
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

      {/* =====================================================================
          TAB 1: STUDENT PLANS (Junior 1-8 + Senior 9-12 + 24-Feature Quotas)
         ===================================================================== */}
      {mainTab === 'student' && (
        <div className="space-y-5" data-testid="monetization-tab-student">
          {/* SECTION 1A: STUDENT PLANS & LIVE PRICING */}
          <div className="space-y-5">
            {/* Live Loss-Guard Status Strip */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  Junior Pass (Class 1–8) 1M Economics
                </p>
                <p className="mt-1 text-lg font-extrabold text-slate-100">
                  Price ₹{junior1MEcon.effectiveMonthlyPriceInr} · Cost ₹{junior1MEcon.estMonthlyCostInr}
                </p>
                <p
                  className={`mt-1 text-xs font-semibold ${
                    junior1MEcon.isLossWarning ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {junior1MEcon.isLossWarning
                    ? junior1MEcon.warningMessage
                    : `Safe Net Profit: +₹${junior1MEcon.netMonthlyProfitInr}/mo (${junior1MEcon.marginPct}% Margin)`}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  Senior Pass (Class 9–12/Dropper) 1M Economics
                </p>
                <p className="mt-1 text-lg font-extrabold text-slate-100">
                  Price ₹{senior1MEcon.effectiveMonthlyPriceInr} · Cost ₹{senior1MEcon.estMonthlyCostInr}
                </p>
                <p
                  className={`mt-1 text-xs font-semibold ${
                    senior1MEcon.isLossWarning ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {senior1MEcon.isLossWarning
                    ? senior1MEcon.warningMessage
                    : `Safe Net Profit: +₹${senior1MEcon.netMonthlyProfitInr}/mo (${senior1MEcon.marginPct}% Margin)`}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  AI Booster Top-Up Pack (Live Editable)
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-xs text-slate-400">
                    Price (₹)
                    <input
                      aria-label="AI Booster Price INR"
                      type="number"
                      min={9}
                      value={config.aiBoosterPriceInr}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          aiBoosterPriceInr: Math.max(9, Number(e.target.value) || 29),
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Extra AI Runs
                    <input
                      aria-label="AI Booster Credits"
                      type="number"
                      min={10}
                      value={config.aiBoosterCredits}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          aiBoosterCredits: Math.max(10, Number(e.target.value) || 100),
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Junior & Senior Plan Editable Grid */}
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
                          ? '👶 Junior All-in-One Pro Pass (Class 1 to 8 — Boards, 69 Books, Mind Maps, AI)'
                          : '🚀 Senior & Exam All-in-One Pro Pass (Class 9–12 & Dropper — 6-Tab PYQ, CBT, SQPs, 69 Books, AI)'}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Edit any price or MRP below and click Publish Live Changes to update the website immediately.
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
                          className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-100">
                              {plan.durationLabel}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Chip
                                selected={plan.enabled}
                                onClick={() =>
                                  setConfig({
                                    ...config,
                                    independentPlans: config.independentPlans.map((p) =>
                                      p.id === plan.id
                                        ? {
                                            ...p,
                                            enabled: !p.enabled,
                                          }
                                        : p,
                                    ),
                                  })
                                }
                              >
                                {plan.enabled ? 'Active' : 'Paused'}
                              </Chip>
                              <Chip
                                selected={plan.visible}
                                onClick={() =>
                                  setConfig({
                                    ...config,
                                    independentPlans: config.independentPlans.map((p) =>
                                      p.id === plan.id ? { ...p, visible: !p.visible } : p,
                                    ),
                                  })
                                }
                              >
                                {plan.visible ? 'Visible' : 'Hidden'}
                              </Chip>
                            </div>
                          </div>
                          {!plan.enabled && (
                            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 flex items-center gap-1.5">
                              <Power className="w-3.5 h-3.5" />
                              Paused — new purchases blocked. Existing subscribers keep access.
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-2">
                            <label className="text-xs text-slate-400">
                              Live Price (₹)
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
                              Strike MRP (₹)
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
                            Highlight Badge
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

                          <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-xs">
                            <div className="flex justify-between text-slate-300">
                              <span>Monthly Eq: ₹{monthlyEq}/mo</span>
                              <span>Est. Cost: ₹{econ.estMonthlyCostInr}/mo</span>
                            </div>
                            <p
                              className={`mt-1 font-bold ${
                                econ.isLossWarning ? 'text-rose-300' : 'text-emerald-300'
                              }`}
                            >
                              {econ.isLossWarning
                                ? `⚠️ Low/Negative Margin (${econ.marginPct}%)`
                                : `✓ Profit: +₹${econ.netMonthlyProfitInr}/mo (${econ.marginPct}%)`}
                            </p>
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

      {/* =====================================================================
          TAB 2: TEACHER PLAN
         ===================================================================== */}
      {mainTab === 'teacher' && (
        <div className="space-y-5" data-testid="monetization-tab-teacher">

                    {/* SECTION 1B: INDEPENDENT TEACHER PLAN */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-100">
                👨‍🏫 Section 1B · Independent Teacher Plan (Free Demo vs Teacher Pro)
              </h3>
              <p className="text-xs text-slate-400">
                Controls for solo teachers running private tuition batches without an institution license.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Free Teacher Tier */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3">
                <h4 className="text-sm font-bold text-slate-200">🟢 Teacher Free Tier (₹0)</h4>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-slate-400">
                    Max Batches
                    <input
                      type="number"
                      min={1}
                      value={config.teacherPlan.freeMaxBatches}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            freeMaxBatches: Math.max(1, Number(e.target.value) || 1),
                          },
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Max Students Total
                    <input
                      type="number"
                      min={1}
                      value={config.teacherPlan.freeMaxStudents}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            freeMaxStudents: Math.max(1, Number(e.target.value) || 15),
                          },
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Demo Classroom Tests
                    <input
                      type="number"
                      min={1}
                      value={config.teacherPlan.freeMaxTestsTotal}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            freeMaxTestsTotal: Math.max(1, Number(e.target.value) || 3),
                          },
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Cloud Storage (MB)
                    <input
                      type="number"
                      min={5}
                      value={config.teacherPlan.freeStorageMb}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            freeStorageMb: Math.max(5, Number(e.target.value) || 25),
                          },
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                  <label className="text-xs text-slate-400 col-span-2">
                    Book Store Platform Commission (%)
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={config.teacherPlan.freeStoreCommissionPct}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            freeStoreCommissionPct: Number.isFinite(n) ? Math.max(0, n) : 15,
                          },
                        });
                      }}
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                </div>
              </div>

              {/* Pro Teacher Tier */}
              <div className="rounded-2xl border border-indigo-500/30 bg-slate-950 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-indigo-300">
                    🔥 Teacher Pro Plan (Live Editable Price &amp; Quotas)
                  </h4>
                  <Chip
                    selected={config.teacherPlan.enabled}
                    onClick={() =>
                      setConfig({
                        ...config,
                        teacherPlan: {
                          ...config.teacherPlan,
                          enabled: !config.teacherPlan.enabled,
                        },
                      })
                    }
                  >
                    {config.teacherPlan.enabled ? 'Active' : 'Paused'}
                  </Chip>
                </div>
                {!config.teacherPlan.enabled && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200 flex items-center gap-1.5">
                    <Power className="w-3.5 h-3.5" />
                    Paused — new Teacher Pro purchases blocked. Existing subscribers keep access.
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-slate-400">
                    Monthly Price (₹)
                    <input
                      type="number"
                      min={19}
                      value={config.teacherPlan.monthlyPriceInr}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            monthlyPriceInr: Math.max(19, Number(e.target.value) || 149),
                          },
                        })
                      }
                      className={inputCls + ' mt-1 font-bold'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Yearly Price (₹)
                    <input
                      type="number"
                      min={99}
                      value={config.teacherPlan.yearlyPriceInr}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            yearlyPriceInr: Math.max(99, Number(e.target.value) || 999),
                          },
                        })
                      }
                      className={inputCls + ' mt-1 font-bold'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Max Batches
                    <input
                      type="number"
                      min={1}
                      value={config.teacherPlan.proMaxBatches}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            proMaxBatches: Math.max(1, Number(e.target.value) || 10),
                          },
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Max Students Total
                    <input
                      type="number"
                      min={10}
                      value={config.teacherPlan.proMaxStudents}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            proMaxStudents: Math.max(10, Number(e.target.value) || 300),
                          },
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Cloud Storage (MB)
                    <input
                      type="number"
                      min={50}
                      value={config.teacherPlan.proStorageMb}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            proStorageMb: Math.max(50, Number(e.target.value) || 1024),
                          },
                        })
                      }
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Book Store Fee (%)
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={config.teacherPlan.proStoreCommissionPct}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        setConfig({
                          ...config,
                          teacherPlan: {
                            ...config.teacherPlan,
                            proStoreCommissionPct: Number.isFinite(n) ? Math.max(0, n) : 10,
                          },
                        });
                      }}
                      className={inputCls + ' mt-1'}
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 2: DEPENDENT (SCHOOL / INSTITUTE) MANAGER — 3 SECTIONS
         ===================================================================== */}
      {mainTab === 'dependent' && (
        <div className="space-y-5" data-testid="monetization-tab-dependent">
          {/* 3-Section Switcher inside Tab 2 */}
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
                    🏫 Section 1 · Standard School &amp; Coaching Slabs (Live Editable Global Rates)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Change any seat slab price (e.g., 151–500 seats ₹10/mo or ₹15/mo) and click Publish Live Changes to update the default rate for all schools across the platform.
                  </p>
                </div>
                <Button
                  variant="success"
                  size="sm"
                  onClick={() =>
                    handleSaveLiveConfig(
                      config,
                      'Standard School Slab prices & bundled teacher/storage limits updated live!',
                    )
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Save Standard School Slabs
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {config.schoolSlabs.map((slab) => (
                  <div
                    key={slab.id}
                    className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-100">{slab.name}</span>
                      <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
                        {slab.minSeats} – {slab.maxSeats} Seats
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <label className="text-xs text-slate-400">
                        Track 1 (1–10) ₹/Mo
                        <input
                          aria-label={`${slab.id} track1 monthly`}
                          type="number"
                          min={0}
                          value={slab.track1MonthlyPerSeatInr}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setConfig({
                              ...config,
                              schoolSlabs: config.schoolSlabs.map((s) =>
                                s.id === slab.id ? { ...s, track1MonthlyPerSeatInr: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1 font-bold'}
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Track 1 (1–10) ₹/Yr
                        <input
                          aria-label={`${slab.id} track1 yearly`}
                          type="number"
                          min={0}
                          value={slab.track1YearlyPerSeatInr}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setConfig({
                              ...config,
                              schoolSlabs: config.schoolSlabs.map((s) =>
                                s.id === slab.id ? { ...s, track1YearlyPerSeatInr: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1 font-bold'}
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Track 2 (9–12) ₹/Mo
                        <input
                          aria-label={`${slab.id} track2 monthly`}
                          type="number"
                          min={0}
                          value={slab.track2MonthlyPerSeatInr}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setConfig({
                              ...config,
                              schoolSlabs: config.schoolSlabs.map((s) =>
                                s.id === slab.id ? { ...s, track2MonthlyPerSeatInr: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1 font-bold'}
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Track 2 (9–12) ₹/Yr
                        <input
                          aria-label={`${slab.id} track2 yearly`}
                          type="number"
                          min={0}
                          value={slab.track2YearlyPerSeatInr}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setConfig({
                              ...config,
                              schoolSlabs: config.schoolSlabs.map((s) =>
                                s.id === slab.id ? { ...s, track2YearlyPerSeatInr: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1 font-bold'}
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <label className="text-xs text-slate-400">
                        Free Teachers / 50 Seats
                        <input
                          type="number"
                          min={1}
                          value={slab.freeTeachersPer50Seats}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            setConfig({
                              ...config,
                              schoolSlabs: config.schoolSlabs.map((s) =>
                                s.id === slab.id ? { ...s, freeTeachersPer50Seats: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1'}
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Tests / Batch / Mo
                        <input
                          type="number"
                          min={1}
                          value={slab.classroomTestsPerBatchMo}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 2);
                            setConfig({
                              ...config,
                              schoolSlabs: config.schoolSlabs.map((s) =>
                                s.id === slab.id ? { ...s, classroomTestsPerBatchMo: val } : s,
                              ),
                            });
                          }}
                          className={inputCls + ' mt-1'}
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Storage MB / 50 Seats
                        <input
                          type="number"
                          min={25}
                          value={slab.storageMbPer50Seats}
                          onChange={(e) => {
                            const val = Math.max(25, Number(e.target.value) || 50);
                            setConfig({
                              ...config,
                              schoolSlabs: config.schoolSlabs.map((s) =>
                                s.id === slab.id ? { ...s, storageMbPer50Seats: val } : s,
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
            </section>
          )}

          {/* -----------------------------------------------------------------
              SECTION 2: CUSTOM SCHOOL BUILDER & SEAT MANAGER (PLAN C BY SC-INS)
             ----------------------------------------------------------------- */}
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
                    Campus Track
                    <select
                      aria-label="Campus track"
                      value={currentSchoolLicense.track}
                      onChange={(e) =>
                        updateCurrentSchoolLicense({ track: e.target.value as SchoolTrackId })
                      }
                      className={inputCls + ' mt-1'}
                    >
                      <option value="track1_junior">Track 1 · Junior/Board (1–10)</option>
                      <option value="track2_senior">Track 2 · Senior/JEE-NEET (9–12)</option>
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
                        if (!stuKey) return;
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
                          Fee Paid: <b>₹{foundReport.monthlyFeePaidInr}/mo</b> · Real Server Cost:{' '}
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
                        <p className="mt-1 text-sm font-bold text-amber-300">{foundReport.aiQuotaUsedPct}%</p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                        <span className="text-xs text-slate-400">📚 69 Books Used</span>
                        <p className="mt-1 text-sm font-bold text-cyan-300">{foundReport.ownBooksUsedPct}%</p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
                        <span className="text-xs text-slate-400">💾 Storage Used</span>
                        <p className="mt-1 text-sm font-bold text-slate-100">
                          {foundReport.storageUsedMb}/{foundReport.storageCapMb} MB
                        </p>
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
};
