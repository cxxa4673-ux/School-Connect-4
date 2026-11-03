import React, { useState, useEffect, useMemo, useRef } from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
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
import { isIndependentAccount } from '../../lib/trackRules';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import {
  bandForClass,
  checkClassSwitchUpgradeNeeded,
  checkInactivityStatus,
  type PlatformMonetizationConfig,
} from '../../lib/monetization';
import { getActiveGateway } from '../../services/payments';
import {
  createUpiPlanIntent,
  planCheckoutAvailable,
  planCheckoutMode,
  purchasePlanOnline,
  waitForUpiPlanPayment,
  type UpiPlanIntent,
} from '../../services/planCheckoutService';
import {
  loadMonetizationConfig,
  getEffectiveUserSubscription,
  activateIndependentPlan,
  upgradeJuniorToSeniorPass,
  purchaseAiBoosterPack,
  checkAndConsumeAiQuota,
  getCommunityKey,
  trackPlanView,
  recordPlanPayment,
  MONETIZATION_CHANGED_EVENT,
} from '../../services/monetizationService';
import { retestSavedByokKey, verifyAndSaveByokKey } from '../../services/byokKeyService';
import { describeSavedKeyStatus } from '../../lib/aiKeySource';

export const PlanEntitlementBanner: React.FC = () => {
  const { currentUser, institution } = useApp();
  /**
   * Paid-plan ads belong to INDEPENDENT accounts only. A dependent
   * (school-linked) student's seat is bought by their school, so showing them
   * a "Unlock 3-in-1 Pro Pass" CTA, booster/upgrade upsells or the Institute
   * Plans price grid is both pointless and an invitation to pay twice. The
   * status header, AI quota strip, BYOK key and existing-pass receipts stay —
   * those are account facts, not an ad. See `isIndependentAccount`.
   */
  const showPaidPlans = isIndependentAccount(currentUser);
  const [config, setConfig] = useState<PlatformMonetizationConfig>(() => loadMonetizationConfig());
  const [tick, setTick] = useState(0);
  const [expandedPlans, setExpandedPlans] = useState(false);
  const [showByokBox, setShowByokBox] = useState(false);
  const [byokDraft, setByokDraft] = useState('');
  /**
   * Sharing a personal API key with the pool is OPT-IN.
   *
   * It used to default to on, so pasting your own key (which the panel promises
   * will answer "up to 200 a day") quietly donated it to a global pool where
   * every other user spends it. The pool counter is not Google's quota, so
   * someone else's usage silently ate the allowance the user was promised — for
   * a credential they may be paying for.
   */
  const [byokShareCommunity, setByokShareCommunity] = useState(false);
  /** Live-check feedback under the key box; `saving` disables double clicks. */
  const [byokNotice, setByokNotice] = useState<{ ok: boolean; text: string; detail?: string; retryable?: boolean } | null>(null);
  const [byokSaving, setByokSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  /**
   * Nothing in this banner collects money: a pass/booster click only writes a
   * LOCAL subscription + an order line in the payment ledger. The old buttons
   * said "Unlock for ₹199" / "Added +100 credits for ₹29" and activated on a
   * single tap, so a student could believe a card had been charged when the
   * amount was still due offline. Every paid action now passes through this
   * confirmation, which names the amount, the payment mode and what happens.
   */
  const [confirmPurchase, setConfirmPurchase] = useState<null | {
    title: string;
    amountInr: number;
    note: string;
    confirmLabel: string;
    run: () => void | Promise<void>;
  }>(null);
  /** True while the online payment window/verification is in flight. */
  const [paying, setPaying] = useState(false);
  /**
   * Direct-UPI purchase in progress: the server-created reference, the QR/link
   * to pay it, and the action to run once the SERVER confirms the money.
   */
  const [upiPurchase, setUpiPurchase] = useState<null | {
    intent: UpiPlanIntent;
    title: string;
    onPaid: (ref: string, amountInr: number) => void;
  }>(null);
  const [upiStatus, setUpiStatus] = useState<string>('');
  /** Bumped by "I have paid" so the poll restarts immediately instead of waiting. */
  const [upiRecheck, setUpiRecheck] = useState(0);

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

  /**
   * What we PROVED about the saved key. "Own AI Key Active ✓" used to be printed
   * for any string in storage — including a key the student had already deleted
   * in Google AI Studio, which is exactly the report this fixed.
   */
  const savedKeyStatus = describeSavedKeyStatus(eff.subscription.byokKeyStatus);

  // Poll the server while a UPI purchase is open. The plan is granted only when
  // the server reports `paid`, never from the browser's own belief.
  useEffect(() => {
    const pending = upiPurchase;
    if (!pending?.intent.ref) return;
    const controller = new AbortController();
    let cancelled = false;
    void (async () => {
      const result = await waitForUpiPlanPayment(pending.intent.ref!, {
        signal: controller.signal,
        // A deployment without the automation webhook waits for a human, so
        // polling forever would just drain battery — give it an hour.
        timeoutMs: pending.intent.autoConfirm ? 15 * 60 * 1000 : 60 * 60 * 1000,
      });
      if (cancelled) return;
      if (result.paid) {
        setUpiStatus('Payment received. Unlocking your pass…');
        pending.onPaid(pending.intent.ref!, result.amountInr ?? (pending.intent.amountPaise || 0) / 100);
        setUpiPurchase(null);
        return;
      }
      setUpiStatus(result.error || 'Payment not confirmed yet.');
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [upiPurchase, upiRecheck]);


  useEffect(() => {
    if (!confirmPurchase) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmPurchase(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmPurchase]);

  const classBand = bandForClass(currentUser?.standardClass);
  const visiblePlans = useMemo(
    () => config.independentPlans.filter((p) => p.band === classBand && p.visible && p.enabled),
    [config.independentPlans, classBand],
  );

  /**
   * Funnel top: a plan card was actually put in front of the student.
   *
   * `trackPlanView()` existed and was even imported by the admin panel, but no
   * screen ever called it, so `freeUsersSeen` stayed 0 and every funnel
   * percentage in the admin Analytics tab had no denominator. One view is
   * recorded per plan each time the picker is opened, and only for a viewer who
   * does not already own a pass (an owner is not a "free user").
   */
  const trackedPlanViews = React.useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!expandedPlans || !showPaidPlans) return;
    if (eff.hasFullProAccess || eff.schoolActiveAndLicensed) return;
    for (const plan of visiblePlans) {
      if (trackedPlanViews.current.has(plan.id)) continue;
      trackedPlanViews.current.add(plan.id);
      trackPlanView(plan.id);
    }
  }, [expandedPlans, showPaidPlans, visiblePlans, eff.hasFullProAccess, eff.schoolActiveAndLicensed]);

  /**
   * A school can approve a join request while this dashboard is open. The plan
   * picker must disappear the moment the account becomes dependent instead of
   * staying expanded behind a now-hidden button.
   */
  useEffect(() => {
    if (!showPaidPlans) setExpandedPlans(false);
  }, [showPaidPlans]);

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

  /**
   * What the confirm step tells the buyer about money. It must be true on every
   * deployment: plans are not run through the book-store gateway yet, so the
   * amount is always an offline order — never a card charge.
   */
  const onlineCheckout = planCheckoutAvailable();
  const paymentModeNote = (() => {
    const mode = planCheckoutMode();
    if (mode === 'razorpay') {
      return `Payment mode: online. ₹${confirmPurchase?.amountInr ?? 0} is charged through Razorpay, and the plan unlocks only after the server confirms the payment.`;
    }
    if (mode === 'upi') {
      return 'Payment mode: direct UPI (0% fee). You will get a QR / UPI link for the exact amount; the pass unlocks only after the payment is confirmed.';
    }
    const gateway = getActiveGateway();
    return gateway.id === 'manual'
      ? 'Payment mode: offline (UPI / cash / school counter). No card is charged inside the app — the amount is recorded as an order on the payment ledger for collection.'
      : `Payment mode: offline order. The ${gateway.label} gateway is configured for books but cannot confirm plan passes yet, so no card is charged inside the app — the amount is recorded for collection.`;
  })();

  /**
   * Buy a pass/booster: pay online when a gateway is configured, otherwise fall
   * back to the offline order this app has always used — saying which one
   * happened, never implying a card was charged when it was not.
   */
  const buy = async (opts: {
    planId: string;
    kind: 'plan' | 'booster';
    title: string;
    offlineRun: () => void;
    offlineSuccess: string;
  }) => {
    if (!currentUser) return;
    if (!onlineCheckout) {
      opts.offlineRun();
      showFlash(true, opts.offlineSuccess);
      setExpandedPlans(false);
      return;
    }
    const mode = planCheckoutMode();

    if (mode === 'upi') {
      // Direct UPI: create a server-side order, show the QR, and let the
      // webhook (or the platform owner) confirm it. Nothing unlocks on tap.
      setPaying(true);
      let intent: Awaited<ReturnType<typeof createUpiPlanIntent>>;
      try {
        intent = await createUpiPlanIntent({ planId: opts.planId, kind: opts.kind });
      } catch (err) {
        // A throw left the "Unlock for ₹X" button disabled with no word at all.
        showFlash(
          false,
          `UPI payment shuru nahi ho paya: ${userFacingMessage(String((err as Error)?.message || err), 'connection check karke dobara try karein.')}`,
        );
        return;
      } finally {
        setPaying(false);
      }
      if (intent.offline) {
        opts.offlineRun();
        showFlash(true, opts.offlineSuccess);
        setExpandedPlans(false);
        return;
      }
      if (!intent.ok || !intent.ref) {
        showFlash(false, intent.error || 'Could not start the UPI payment.');
        return;
      }
      setUpiStatus(
        intent.autoConfirm
          ? 'Waiting for the payment to be confirmed…'
          : 'Pay with any UPI app, then tap “I have paid — check now”. If the money has left your account, the pass unlocks as soon as the payment reaches us.',
      );
      setUpiPurchase({
        intent,
        title: opts.title,
        onPaid: (ref, amountInr) => {
          currentUser && recordPlanPayment(currentUser.id, {
            gateway: 'upi',
            paymentId: ref,
            planId: opts.planId,
            amountInr,
          });
          opts.offlineRun();
          setTick((t) => t + 1);
          showFlash(true, `UPI payment received. ${opts.title} is now active on this account.`);
          setExpandedPlans(false);
        },
      });
      return;
    }

    setPaying(true);
    let result: Awaited<ReturnType<typeof purchasePlanOnline>>;
    try {
      result = await purchasePlanOnline({
      planId: opts.planId,
      kind: opts.kind,
      title: opts.title,
      buyerName: currentUser.name,
      buyerEmail: currentUser.email,
      activate: ({ paymentId, gatewayOrderId, amountInr }) => {
        opts.offlineRun();
        recordPlanPayment(currentUser.id, {
          gateway: 'razorpay',
          paymentId,
          gatewayOrderId,
          planId: opts.planId,
          amountInr,
        });
      },
      });
    } catch (err) {
      /**
       * This one is about money. A throw can happen after the gateway took the
       * payment, so the message must not say "failed" — it says the outcome is
       * unknown, that a captured payment unlocks the pass by itself, and to check
       * "Mera pass" before paying again.
       */
      showFlash(
        false,
        `Payment ka jawab nahi mila (${userFacingMessage(String((err as Error)?.message || err), 'connection problem')}). Paise kat gaye hain to pass kuch minute me apne aap unlock ho jayega — "Mera pass" section check karein, dobara pay karne se pehle.`,
      );
      setTick((t) => t + 1);
      return;
    } finally {
      setPaying(false);
    }
    if (result.ok) {
      showFlash(true, `Payment received. ${opts.title} is now active on this account.`);
      setExpandedPlans(false);
      setTick((t) => t + 1);
      return;
    }
    if (result.offline) {
      // Gateway vanished between render and click (config changed, offline).
      opts.offlineRun();
      showFlash(true, opts.offlineSuccess);
      setExpandedPlans(false);
      return;
    }
    showFlash(false, result.error || 'Payment was not completed, so nothing was unlocked.');
  };

  /** Guards the dismiss timer: a second message must not be blanked by the first's tick. */
  const flashTimer = useRef<number | null>(null);
  const showFlash = (ok: boolean, text: string) => {
    setFeedback({ ok, text });
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFeedback(null), 5000) as unknown as number;
  };

  const role = currentUser?.role || 'student';
  if (!currentUser || (role !== 'student' && role !== 'teacher')) {
    return null;
  }

  // BYOK (personal AI key) feature: only Class 9+ students and teachers
  // Class 1-8 students cannot add or use personal AI keys
  const canUseByok = classBand === 'senior' || role === 'teacher';

  /** A dependent junior student is never told to buy a pass for AI tools. */
  const juniorAiLockedCopy = showPaidPlans
    ? '🔒 Available in Class 9+ — upgrade to Pro Pass for AI Study Tools'
    : '🔒 Available in Class 9+ — your school manages AI access';

  return (
    <section
      className="plan-entitlement-banner rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 space-y-3"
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
            ) : role === 'student' && !showPaidPlans ? (
              /**
               * Dependent student whose seat is on hold / license not running.
               * The old copy sold them a "Personal Pro Pass" here — but their
               * school buys the subscription, so there is nothing for them to
               * purchase. Tell them who fixes the seat instead.
               */
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-amber-200">
                    {eff.seatStatus === 'hold' ? '⏸️' : '🏫'}{' '}
                    {eff.seatStatus === 'hold' ? 'School Seat On-Hold' : 'School-Managed Seat'} ({eff.license?.institutionName || currentUser.institutionName || 'Your School'})
                  </span>
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                    School subscription
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Your school buys your subscription — you don't need a personal pass. Ask your school admin to reactivate your seat if classroom tests are paused.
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
              <span>
                {eff.subscription.byokGeminiKey
                  ? savedKeyStatus?.tone === 'invalid'
                    ? 'Own AI Key rejected — test again'
                    : savedKeyStatus?.tone === 'valid'
                      ? 'Own AI Key tested ✓'
                      : 'Own AI Key — not tested yet'
                  : getCommunityKey()
                    ? 'Community AI Key Active ✓'
                    : 'Use Own AI Key (Free AI)'}
              </span>
            </Button>
          )}

          {showPaidPlans && !eff.schoolActiveAndLicensed && (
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

      {/* Lock 2: Class 8 -> Class 9–12 Switch Upgrade Alert (independent accounts only) */}
      {showPaidPlans && classSwitchUpgrade.required && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>⚠️ {classSwitchUpgrade.message}</span>
          <Button
            variant="success"
            size="sm"
            onClick={() =>
              setConfirmPurchase({
                title: 'Switch to the Senior Exam Pro Pass',
                amountInr: classSwitchUpgrade.differenceInr,
                note: 'Only the pro-rata difference is charged. JEE/NEET/WBJEE 6-Tab PYQs unlock the moment the pass is active.',
                confirmLabel: `Confirm switch`,
                run: () => {
                  upgradeJuniorToSeniorPass(
                    currentUser.id,
                    classSwitchUpgrade.targetPlanId,
                    classSwitchUpgrade.differenceInr,
                  );
                  setTick((t) => t + 1);
                  showFlash(
                    true,
                    `Senior Exam Pro Pass activated. ₹${classSwitchUpgrade.differenceInr} recorded as an offline order — full JEE/NEET/WBJEE 6-Tab PYQs are unlocked.`,
                  );
                },
              })
            }
          >
            Pay ₹{classSwitchUpgrade.differenceInr} Difference &amp; Upgrade
          </Button>
        </div>
      )}

      {/* Scenario 7: 80-Day Inactivity Warning */}
      {inactivityInfo.shouldSend80DayWarning && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
          ⚠️ Storage Saver Notice: Accounts that remain inactive for {config.inactivityDeleteDays} days are auto-cleaned. Your login today keeps your account active!
        </div>
      )}

      {/* Compact AI & Feature Quota Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            💬 <b>AI Chat:</b>{' '}
            {!canUseByok && !eff.schoolActiveAndLicensed
              ? juniorAiLockedCopy
              : aiChatMeter.usingByok
                ? eff.subscription.byokGeminiKey
                  ? 'Own key · 200/day'
                  : eff.license?.schoolByokGeminiKey
                    ? 'Campus key · 300/day'
                    : 'Community key · 100/day'
                : `${aiChatMeter.dailyUsed}/${aiChatMeter.dailyLimit} today (${aiChatMeter.monthlyUsed}/${aiChatMeter.monthlyLimit} mo)`}
          </span>
          <span>
            ⚡ <b>10 AI Study Tools:</b>{' '}
            {!canUseByok && !eff.schoolActiveAndLicensed
              ? juniorAiLockedCopy
              : aiToolsMeter.usingByok
                ? eff.subscription.byokGeminiKey
                  ? 'Own key · 200/day'
                  : eff.license?.schoolByokGeminiKey
                    ? 'Campus key · 300/day'
                    : 'Community key · 100/day'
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

      {/*
        A failed payment used to be rendered in the same green box as a
        success — a student whose card was declined saw what looked like a
        confirmation. Colour, role and icon now follow `feedback.ok`.
      */}
      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? '✓ ' : '⚠ '}
          {feedback.text}
        </div>
      )}

      {/* Receipt for the last verified online payment — what support asks for. */}
      {eff.subscription.lastPayment && (
        <p className="text-xs text-slate-500">
          Last payment: ₹{eff.subscription.lastPayment.amountInr} for{' '}
          {eff.subscription.lastPayment.planId} · ref{' '}
          <span className="font-mono">{eff.subscription.lastPayment.paymentId}</span> ·{' '}
          {new Date(eff.subscription.lastPayment.paidAt).toLocaleDateString()}
        </p>
      )}

      {/* School-subscription prices are an ad — independent accounts only. */}
      {showPaidPlans && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
            🏫 Institute Plans (A / B / C) — School Subscription
          </p>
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
                  {currentUser.role === 'teacher'
                    ? 'Connect your institution to this plan tier.'
                    : 'Joining a school? Your school picks and pays for the tier.'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Optional BYOK Personal AI Access Key Drawer */}
      {showByokBox && canUseByok && (
        <div className="rounded-2xl border border-slate-700 bg-slate-950 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                🔑 Optional: Connect Your Free Personal AI Studio Key (200 AI runs/day)
              </h4>
              <p className="mt-1 text-xs text-slate-400">
                1. Open <b>aistudio.google.com/app/apikey</b> · 2. Click <b>Create Access Key</b> · 3. Paste below to keep using AI Chat &amp; Study Tools on your own key (200 runs/day) after your plan's daily quota ends!
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Your Personal AI Access Key"
              type="password"
              placeholder="Paste your AI Studio key here (AIza… / AQ…) — optional"
              value={byokDraft}
              onChange={(e) => setByokDraft(e.target.value)}
              className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 font-mono"
            />
            <Button
              variant="success"
              size="sm"
              disabled={byokSaving}
              onClick={async () => {
                // Verify BEFORE saving: the server runs a real generation with
                // this key, so a dead/revoked key can never be shown as active.
                setByokSaving(true);
                setByokNotice(null);
                try {
                  const result = await verifyAndSaveByokKey({
                    userId: currentUser.id,
                    apiKey: byokDraft,
                    contributeToCommunity: byokShareCommunity,
                    userName: currentUser.email,
                    standardClass: currentUser.standardClass,
                  });
                  setByokNotice({ ok: result.ok, text: result.message, detail: result.detail, retryable: result.retryable });
                  setTick((t) => t + 1);
                  if (result.ok) {
                    showFlash(true, result.message);
                    setShowByokBox(false);
                  }
                } finally {
                  setByokSaving(false);
                }
              }}
            >
              {byokSaving ? 'Testing key…' : byokDraft.trim() ? 'Test & Save Key' : 'Remove Key'}
            </Button>
            {eff.subscription.byokGeminiKey && (
              <Button
                variant="ghost"
                size="sm"
                disabled={byokSaving}
                title="Saved key ko Google par dobara test karein"
                onClick={async () => {
                  setByokSaving(true);
                  setByokNotice(null);
                  try {
                    const result = await retestSavedByokKey(currentUser.id);
                    setByokNotice({ ok: result.ok, text: result.message, detail: result.detail, retryable: result.retryable });
                    setTick((t) => t + 1);
                  } finally {
                    setByokSaving(false);
                  }
                }}
              >
                Test saved key
              </Button>
            )}
          </div>
          {byokSaving && (
            <p className="text-xs text-slate-400">
              Google par ek chhoti request chala kar dekh rahe hain ki key sach me kaam karti hai…
            </p>
          )}
          {byokNotice && (
            <div>
              <p
                data-byok-notice={byokNotice.ok ? 'ok' : 'error'}
                className={`text-xs ${
                  byokNotice.ok ? 'text-emerald-400' : byokNotice.retryable ? 'text-amber-300' : 'text-rose-300'
                }`}
              >
                {byokNotice.text}
              </p>
              {byokNotice.detail && (
                <p data-key-check-detail className="mt-0.5 text-xs text-slate-500">
                  {byokNotice.detail}
                </p>
              )}
            </div>
          )}
          {savedKeyStatus && (
            <p
              data-byok-status={savedKeyStatus.tone}
              className={`text-xs ${
                savedKeyStatus.tone === 'invalid'
                  ? 'text-rose-300'
                  : savedKeyStatus.tone === 'valid'
                    ? 'text-emerald-300'
                    : 'text-slate-400'
              }`}
            >
              {savedKeyStatus.label} — {savedKeyStatus.detail}
            </p>
          )}
          <label className="flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
            <input
              type="checkbox"
              checked={byokShareCommunity}
              onChange={(e) => setByokShareCommunity(e.target.checked)}
              className="h-3.5 w-3.5 accent-cyan-400"
            />
            <span>🌍 Share my key with community — other students without their own key can use it within its daily limit.</span>
          </label>
        </div>
      )}

      {/* Expandable paid plans / teacher connect — independent accounts only */}
      {showPaidPlans && expandedPlans && (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-4">
          {currentUser.role === 'teacher' ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-4 space-y-2">
              <p className="text-sm font-bold text-amber-200">🔗 Connect to an Institution</p>
              <p className="text-xs text-slate-400">
                Solo teachers get free student limits on all study features.
                Connect to an institution to unlock student management, batch creation & classroom tests.
                Institute Plans (A/B/C) are shown above — your school picks the tier.
              </p>
              <p className="text-xs text-slate-500">
                📚 Books · 📝 PYQ · 🤖 AI Chat · 📸 Photo Doubt · 🔊 Voice AI — all available with free limits.
              </p>
            </div>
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
                  onClick={() =>
                    setConfirmPurchase({
                      title: 'Add AI Booster credits',
                      amountInr: config.aiBoosterPriceInr,
                      note: `+${config.aiBoosterCredits} extra AI generations, added on top of this month's quota.`,
                      confirmLabel: onlineCheckout
                        ? `Pay ₹${config.aiBoosterPriceInr}`
                        : 'Confirm add-on',
                      run: () =>
                        buy({
                          planId: 'ai-booster',
                          kind: 'booster',
                          title: `AI Booster (+${config.aiBoosterCredits} generations)`,
                          offlineRun: () => {
                            purchaseAiBoosterPack(currentUser.id);
                            setTick((t) => t + 1);
                          },
                          offlineSuccess: `+${config.aiBoosterCredits} AI Booster Credits added. ₹${config.aiBoosterPriceInr} recorded as an offline order.`,
                        }),
                    })
                  }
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
                      onClick={() =>
                        setConfirmPurchase({
                          title: `${plan.durationLabel} pass`,
                          amountInr: plan.priceInr,
                          note: `Valid for ${plan.durationDays} days from today. Everything unlocked — books, PYQ, custom CBT and the AI tools.`,
                          confirmLabel: onlineCheckout ? `Pay ₹${plan.priceInr}` : `Confirm ₹${plan.priceInr}`,
                          run: () =>
                            buy({
                              planId: plan.id,
                              kind: 'plan',
                              title: plan.durationLabel,
                              offlineRun: () => {
                                const res = activateIndependentPlan(currentUser, plan.id, institution);
                                setTick((t) => t + 1);
                                if (!res.ok) showFlash(false, res.message);
                              },
                              offlineSuccess: `${plan.durationLabel} activated at ₹${plan.priceInr} — recorded as an offline order for collection.`,
                            }),
                        })
                      }
                    >
                      Unlock for ₹{plan.priceInr}
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {confirmPurchase && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 sm:items-center"
          onClick={() => setConfirmPurchase(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-confirm-title"
            aria-describedby="plan-confirm-note"
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="plan-confirm-title" className="text-sm font-bold text-white">
                {confirmPurchase.title}
              </h3>
              <span className="text-lg font-extrabold text-emerald-300">₹{confirmPurchase.amountInr}</span>
            </div>
            <p id="plan-confirm-note" className="text-xs text-slate-300">
              {confirmPurchase.note}
            </p>
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {paymentModeNote}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setConfirmPurchase(null)} autoFocus>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={paying}
                onClick={() => {
                  const action = confirmPurchase;
                  setConfirmPurchase(null);
                  // `run` may open a payment window; its own result is reported
                  // through the banner flash, so nothing is awaited here.
                  void action.run();
                }}
              >
                {paying ? 'Processing…' : confirmPurchase.confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
      {upiPurchase && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 sm:items-center"
          onClick={() => setUpiPurchase(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upi-plan-title"
            aria-describedby="upi-plan-note"
            className="w-full max-w-md space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="upi-plan-title" className="text-sm font-bold text-white">
                Pay for {upiPurchase.title}
              </h3>
              <span className="text-lg font-extrabold text-emerald-300">
                ₹{((upiPurchase.intent.amountPaise || 0) / 100).toFixed(0)}
              </span>
            </div>
            <p id="upi-plan-note" className="text-xs text-slate-300">
              Scan this QR with any UPI app (GPay / PhonePe / Paytm), or open it directly on your phone.
              Pay exactly ₹{((upiPurchase.intent.amountPaise || 0) / 100).toFixed(0)} — a different amount
              will not unlock the pass.
            </p>
            {upiPurchase.intent.qrImage && (
              <img
                src={upiPurchase.intent.qrImage}
                alt={`UPI QR code for ${upiPurchase.title}`}
                className="mx-auto h-48 w-48 rounded-xl bg-white p-2"
              />
            )}
            <p className="text-center text-xs text-slate-400">
              UPI ID: <span className="font-mono text-slate-200">{upiPurchase.intent.upiVpa}</span>
              <br />
              Note / reference: <span className="font-mono text-slate-200">{upiPurchase.intent.ref}</span>
            </p>
            <p role="status" className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300">
              {upiStatus}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setUpiPurchase(null)}>
                Cancel
              </Button>
              {upiPurchase.intent.link && (
                <a
                  href={upiPurchase.intent.link}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Open UPI app
                </a>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setUpiStatus('Checking with the bank… if money was debited it will show up in a moment.');
                  // Restart the poll right away — the student just told us the
                  // money left their account.
                  setUpiRecheck((n) => n + 1);
                }}
              >
                I have paid — check now
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
