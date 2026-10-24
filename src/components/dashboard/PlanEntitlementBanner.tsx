import React, { useState, useEffect, useMemo } from 'react';
import {
  BadgeIndianRupee,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  Sparkles,
  ShieldCheck,
  Zap,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import {
  bandForClass,
  checkClassSwitchUpgradeNeeded,
  checkInactivityStatus,
  type PlatformMonetizationConfig,
} from '../../lib/monetization';
import {
  loadMonetizationConfig,
  getEffectiveUserSubscription,
  activateIndependentPlan,
  upgradeJuniorToSeniorPass,
  purchaseAiBoosterPack,
  saveUserByokGeminiKey,
  checkAndConsumeAiQuota,
  getCommunityKey,
  MONETIZATION_CHANGED_EVENT,
} from '../../services/monetizationService';

export const PlanEntitlementBanner: React.FC = () => {
  const { currentUser, institution } = useApp();
  const [config, setConfig] = useState<PlatformMonetizationConfig>(() => loadMonetizationConfig());
  const [tick, setTick] = useState(0);
  const [expandedPlans, setExpandedPlans] = useState(false);
  const [showByokBox, setShowByokBox] = useState(false);
  const [byokDraft, setByokDraft] = useState('');
  const [byokShareCommunity, setByokShareCommunity] = useState(true);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const refresh = () => {
      setConfig(loadMonetizationConfig());
      setTick((t) => t + 1);
    };
    window.addEventListener(MONETIZATION_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(MONETIZATION_CHANGED_EVENT, refresh);
  }, []);

  const eff = useMemo(
    () => getEffectiveUserSubscription(currentUser, institution, config),
    [currentUser, institution, config, tick],
  );

  useEffect(() => {
    setByokDraft(eff.subscription.byokGeminiKey || '');
  }, [eff.subscription.byokGeminiKey]);

  const classBand = bandForClass(currentUser?.standardClass);
  const visiblePlans = useMemo(
    () => config.independentPlans.filter((p) => p.band === classBand && p.visible),
    [config.independentPlans, classBand],
  );

  const classSwitchUpgrade = useMemo(
    () => checkClassSwitchUpgradeNeeded(eff.subscription, currentUser?.standardClass, config),
    [eff.subscription, currentUser?.standardClass, config],
  );

  const inactivityInfo = useMemo(
    () => checkInactivityStatus(eff.subscription, eff.schoolActiveAndLicensed, config),
    [eff.subscription, eff.schoolActiveAndLicensed, config],
  );

  const aiChatMeter = useMemo(
    () => checkAndConsumeAiQuota(currentUser, 'aiChat', institution, false),
    [currentUser, institution, config, tick],
  );
  const aiToolsMeter = useMemo(
    () => checkAndConsumeAiQuota(currentUser, 'aiTools', institution, false),
    [currentUser, institution, config, tick],
  );

  const showFlash = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    window.setTimeout(() => setFeedback(null), 5000);
  };

  const role = currentUser?.role || 'student';
  if (!currentUser || (role !== 'student' && role !== 'teacher')) {
    return null;
  }

  // BYOK (personal AI key) feature: only Class 9+ students and teachers
  // Class 1-8 students cannot add or use personal AI keys
  const canUseByok = classBand === 'senior' || role === 'teacher';

  return (
    <section
      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 space-y-3"
      data-testid="plan-entitlement-banner"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-300">
            {eff.schoolActiveAndLicensed ? (
              <Building2 className="h-5 w-5" />
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
          </div>
          <div>
            {eff.schoolActiveAndLicensed ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-100">
                    🏫 Covered by {eff.license?.institutionName || currentUser.institutionName || 'Your School'}
                  </span>
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                    Campus Active Seat
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Full Classroom Tests, 69 Books, 6-Tab PYQ Explorer, Revise Hub &amp; AI Study Tools unlocked via your institution.
                </p>
              </>
            ) : eff.isSchoolLinked && eff.seatStatus === 'hold' ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-amber-200">
                    ⏸️ School Seat Currently On-Hold ({eff.license?.institutionName || 'Institution'})
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Classroom tests are paused by your school admin. You can unlock Self-Study (PYQs, 69 Books, Custom CBT &amp; AI) with a Personal Pro Pass—it will automatically freeze when your school seat resumes!
                </p>
              </>
            ) : currentUser.role === 'teacher' ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-100">
                    {eff.schoolActiveAndLicensed
                      ? '🏫 Institution-Linked Teacher'
                      : '👨‍🏫 Teacher (Free Student Limits)'}
                  </span>
                  <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
                    {eff.schoolActiveAndLicensed
                      ? 'Full access via institution license'
                      : 'Free student limits active'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {eff.schoolActiveAndLicensed
                    ? 'You have full access through your institution license. All features unlocked.'
                    : 'Solo teachers get free student limits on all study features. Connect to an institution to unlock student management, batch creation & classroom tests.'}
                </p>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-100">
                    {eff.hasFullProAccess
                      ? `🔥 3-in-1 Pro Pass Active (${eff.subscription.band === 'junior' ? 'Junior Class 1–8' : 'Senior Class 9–12'})`
                      : `🟢 Free Starter Plan (${classBand === 'junior' ? 'Junior Class 1–8' : 'Senior Class 9–12'})`}
                  </span>
                  {eff.hasFullProAccess && eff.subscription.expiresAt && (
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                      Valid till {new Date(eff.subscription.expiresAt).toLocaleDateString('en-IN')} · Locked ₹{eff.subscription.lockedPriceInr}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {eff.hasFullProAccess
                    ? 'All 69 Original Books, Board SQPs, 6-Tab PYQ Engine, Custom CBT Tests, Revise Hub & High-Speed AI unlocked.'
                    : `Free includes NCERT Hub, Syllabus, Daily Goals, first 2 chapters/subject, ${config.globalQuotas.pyqDailyQuestions?.freeLimit || 15} PYQs/day & ${aiChatMeter.dailyLimit} AI chats/day.`}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {canUseByok && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowByokBox((v) => !v)}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{eff.subscription.byokGeminiKey ? 'Own AI Key Active ✓' : getCommunityKey() ? 'Community AI Key Active ✓' : 'Use Own AI Key (Free AI)'}</span>
            </Button>
          )}

          {!eff.schoolActiveAndLicensed && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setExpandedPlans((v) => !v)}
            >
              <BadgeIndianRupee className="h-3.5 w-3.5" />
              <span>
                {eff.hasFullProAccess
                  ? 'Extend / Manage Pass'
                  : currentUser.role === 'teacher'
                    ? `Connect to Institution for Full Access`
                    : `Unlock 3-in-1 Pro Pass (From ₹${visiblePlans[0]?.priceInr || 35}/mo)`}
              </span>
              {expandedPlans ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>
      </div>

      {/* Scenario 2: Frozen Personal Pass Time-Bank Notice when covered by School */}
      {eff.subscription.frozenRemainingDays > 0 && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            🧊 <b>Personal Pass Time-Bank:</b> You have <b>{eff.subscription.frozenRemainingDays} days</b> of your personal Pro Pass safely paused while your school seat is active. Zero days wasted—they auto-resume if your school seat ever ends!
          </span>
        </div>
      )}

      {/* Lock 2: Class 8 -> Class 9–12 Switch Upgrade Alert */}
      {classSwitchUpgrade.required && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>⚠️ {classSwitchUpgrade.message}</span>
          <Button
            variant="success"
            size="sm"
            onClick={() => {
              upgradeJuniorToSeniorPass(
                currentUser.id,
                classSwitchUpgrade.targetPlanId,
                classSwitchUpgrade.differenceInr,
              );
              setTick((t) => t + 1);
              showFlash(
                true,
                `Upgraded to Senior Exam Pro Pass for ₹${classSwitchUpgrade.differenceInr}! Full JEE/NEET/WBJEE 6-Tab PYQs unlocked.`,
              );
            }}
          >
            Pay ₹{classSwitchUpgrade.differenceInr} Difference &amp; Upgrade
          </Button>
        </div>
      )}

      {/* Scenario 7: 80-Day Inactivity Warning */}
      {inactivityInfo.shouldSend80DayWarning && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
          ⚠️ Storage Saver Notice: Accounts without an active pass that remain inactive for {config.inactivityDeleteDays} days are auto-cleaned. Your login today keeps your account active!
        </div>
      )}

      {/* Compact AI & Feature Quota Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            💬 <b>AI Chat:</b>{' '}
            {!canUseByok && !eff.schoolActiveAndLicensed
              ? '🔒 Available in Class 9+ — upgrade to Pro Pass for AI Study Tools'
              : aiChatMeter.usingByok
                ? eff.subscription.byokGeminiKey
                  ? 'Unlimited (Own Key)'
                  : eff.license?.schoolByokGeminiKey
                    ? 'Unlimited (Campus Key)'
                    : 'Unlimited (Community Key 🌍)'
                : `${aiChatMeter.dailyUsed}/${aiChatMeter.dailyLimit} today (${aiChatMeter.monthlyUsed}/${aiChatMeter.monthlyLimit} mo)`}
          </span>
          <span>
            ⚡ <b>10 AI Study Tools:</b>{' '}
            {!canUseByok && !eff.schoolActiveAndLicensed
              ? '🔒 Available in Class 9+ — upgrade to Pro Pass for AI Study Tools'
              : aiToolsMeter.usingByok
                ? eff.subscription.byokGeminiKey
                  ? 'Unlimited (Own Key)'
                  : eff.license?.schoolByokGeminiKey
                    ? 'Unlimited (Campus Key)'
                    : 'Unlimited (Community Key 🌍)'
                : `${aiToolsMeter.dailyUsed}/${aiToolsMeter.dailyLimit} today (${aiToolsMeter.monthlyUsed}/${aiToolsMeter.monthlyLimit} mo)`}
          </span>
          {eff.subscription.aiBoosterCredits > 0 && (
            <span className="text-amber-300 font-semibold">
              🚀 +{eff.subscription.aiBoosterCredits} Booster Credits
            </span>
          )}
        </div>
        <span className="text-slate-500">
          🧹 Chat photos/audio auto-clean after {config.chatMediaExpireDays} days
        </span>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200"
        >
          {feedback.text}
        </div>
      )}

      {/* Optional BYOK Personal AI Access Key Drawer */}
      {showByokBox && canUseByok && (
        <div className="rounded-2xl border border-slate-700 bg-slate-950 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                🔑 Optional: Connect Your Free Personal AI Studio Key (Unlimited AI)
              </h4>
              <p className="mt-1 text-xs text-slate-400">
                1. Open <b>aistudio.google.com/app/apikey</b> · 2. Click <b>Create Access Key</b> · 3. Paste below to enjoy Unlimited AI Chat &amp; Study Tools even after your daily quota ends!
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Your Personal AI Access Key"
              type="password"
              placeholder="Paste AIzaSy... personal AI key here (optional)"
              value={byokDraft}
              onChange={(e) => setByokDraft(e.target.value)}
              className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 font-mono"
            />
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                saveUserByokGeminiKey(currentUser.id, byokDraft, byokShareCommunity, currentUser.email, currentUser.standardClass);
                setTick((t) => t + 1);
                showFlash(
                  true,
                  byokDraft.trim()
                    ? byokShareCommunity
                      ? 'Your personal AI key is saved and shared with the community! Unlimited AI unlocked for you and others.'
                      : 'Your personal AI access key is saved! Unlimited AI unlocked.'
                    : 'Removed personal AI access key; using platform AI quota.',
                );
                setShowByokBox(false);
              }}
            >
              Save Key
            </Button>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
            <input
              type="checkbox"
              checked={byokShareCommunity}
              onChange={(e) => setByokShareCommunity(e.target.checked)}
              className="h-3.5 w-3.5 accent-cyan-400"
            />
            <span>🌍 Share my key with community — other users without their own key can use it for unlimited AI too!</span>
          </label>
        </div>
      )}

      {/* Expandable Plans Section */}
      {expandedPlans && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-4">
          {currentUser.role === 'teacher' ? (
            <>
              {/* Institute Plans for Teachers */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  🏫 Institute Plans (A / B / C) — School Subscription
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {config.schoolPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      plan.tier === 'B'
                        ? 'border-2 border-emerald-600/50 bg-emerald-950/20'
                        : 'border-slate-800 bg-slate-900'
                    }`}
                  >
                    {plan.tier === 'B' && (
                      <span className="inline-block self-start rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                        ⭐ MOST POPULAR
                      </span>
                    )}
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-bold text-slate-100">
                          {plan.tier === 'A' ? '📦 Starter' : plan.tier === 'B' ? '🚀 Complete' : '🏆 Pro'}
                        </span>
                        <span className="text-xs text-slate-500">Plan {plan.tier}</span>
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-white">₹{plan.monthlyPricePerSeatInr}</span>
                        <span className="text-xs text-slate-500">/student/mo</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">₹{plan.yearlyPricePerSeatInr}/yr</p>
                    </div>
                    <div className="space-y-1 text-xs text-slate-400">
                      <p>👥 {plan.teacherCount} teachers</p>
                      <p>📚 {plan.booksChaptersPerSubject >= 999 ? 'All books' : plan.booksChaptersPerSubject + ' chapters'}</p>
                      <p>📝 {plan.pyqDailyLimit >= 9999 ? 'Unlimited PYQ' : plan.pyqDailyLimit + ' PYQ/day'}</p>
                      <p>🤖 {plan.aiChatDaily} AI msgs/day</p>
                      {plan.photoDoubtDaily > 0 && <p>📸 {plan.photoDoubtDaily} photo doubts/day</p>}
                      {plan.aiVoiceDaily > 0 && <p>🔊 {plan.aiVoiceDaily} voice clips/day</p>}
                      <p>📞 {plan.callsDailyMinutes} min calls/day</p>
                      {plan.customTestsPerMonth > 0 && <p>📝 {plan.customTestsPerMonth} tests/month</p>}
                      <p>📊 {plan.analyticsHistoryDays}-day analytics</p>
                    </div>
                    <p className="text-xs text-slate-500">
                      Connect your institution to this plan tier.
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  {classBand === 'junior'
                    ? '👶 Junior 3-in-1 Pro Pass (Class 1–8 · 69 Books + Boards + Mind Maps + AI)'
                    : '🚀 Senior 3-in-1 Pro Pass (Class 9–12 & Dropper · 6-Tab PYQ + Custom CBT + 69 Books + SQPs + AI)'}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    purchaseAiBoosterPack(currentUser.id);
                    setTick((t) => t + 1);
                    showFlash(
                      true,
                      `Added +${config.aiBoosterCredits} AI Booster Credits for ₹${config.aiBoosterPriceInr}!`,
                    );
                  }}
                >
                  <Zap className="h-3.5 w-3.5" />
                  +Add {config.aiBoosterCredits} AI Booster Credits (₹{config.aiBoosterPriceInr})
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {visiblePlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="rounded-xl border border-slate-800 bg-slate-900 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-200">{plan.durationLabel}</span>
                        {plan.badge && (
                          <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-xs font-bold text-indigo-300">
                            {plan.badge}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-white">₹{plan.priceInr}</span>
                        <span className="text-xs text-slate-500 line-through">₹{plan.mrpInr}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        ~₹{Math.round(plan.priceInr / (plan.durationDays / 30))}/month · Everything Unlocked
                      </p>
                    </div>
                    <Button
                      variant={plan.durationId === '1y' ? 'success' : 'primary'}
                      size="sm"
                      fullWidth
                      onClick={() => {
                        const res = activateIndependentPlan(currentUser, plan.id, institution);
                        setTick((t) => t + 1);
                        showFlash(res.ok, res.message);
                        setExpandedPlans(false);
                      }}
                    >
                      Unlock for ₹{plan.priceInr}
                    </Button>
                  </div>
                ))}
              </div>

              {/* Institute Plans for Students (School Subscription) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                  🏫 Institute Plans (A / B / C) — School Subscription
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {config.schoolPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      plan.tier === 'B'
                        ? 'border-2 border-emerald-600/50 bg-emerald-950/20'
                        : 'border-slate-800 bg-slate-900'
                    }`}
                  >
                    {plan.tier === 'B' && (
                      <span className="inline-block self-start rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                        ⭐ MOST POPULAR
                      </span>
                    )}
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-bold text-slate-100">
                          {plan.tier === 'A' ? '📦 Starter' : plan.tier === 'B' ? '🚀 Complete' : '🏆 Pro'}
                        </span>
                        <span className="text-xs text-slate-500">Plan {plan.tier}</span>
                      </div>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold text-white">₹{plan.monthlyPricePerSeatInr}</span>
                        <span className="text-xs text-slate-500">/student/mo</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">₹{plan.yearlyPricePerSeatInr}/yr</p>
                    </div>
                    <div className="space-y-1 text-xs text-slate-400">
                      <p>👥 {plan.teacherCount} teachers</p>
                      <p>📚 {plan.booksChaptersPerSubject >= 999 ? 'All books' : plan.booksChaptersPerSubject + ' chapters'}</p>
                      <p>📝 {plan.pyqDailyLimit >= 9999 ? 'Unlimited PYQ' : plan.pyqDailyLimit + ' PYQ/day'}</p>
                      <p>🤖 {plan.aiChatDaily} AI msgs/day</p>
                      {plan.photoDoubtDaily > 0 && <p>📸 {plan.photoDoubtDaily} photo doubts/day</p>}
                      {plan.aiVoiceDaily > 0 && <p>🔊 {plan.aiVoiceDaily} voice clips/day</p>}
                      <p>📞 {plan.callsDailyMinutes} min calls/day</p>
                      {plan.customTestsPerMonth > 0 && <p>📝 {plan.customTestsPerMonth} tests/month</p>}
                      <p>📊 {plan.analyticsHistoryDays}-day analytics</p>
                    </div>
                    <p className="text-xs text-slate-500">
                      Your school assigns students to plan tiers.
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
