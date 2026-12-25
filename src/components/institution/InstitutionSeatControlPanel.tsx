import React, { useState, useEffect, useMemo } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileKpi, MobileKpiGrid, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import {
  Building2,
  Users,
  CheckCircle2,
  KeyRound,
  Plus,
  ShieldCheck,
  Sparkles,
  Search,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { hasCampusCap } from '../../lib/designations';
import { userFacingMessage } from '../../lib/userFacingError';
import { Panel } from './InstitutionUi';
import { Button } from '../ui/Button';
import { geminiKeyProblem, isGeminiKey } from '../../lib/geminiKey';
import { Chip } from '../ui/Chip';
import './InstitutionSeatControlPanel.css';
import {
  ensureInstitutionLicense,
  calculateRoundMonthTopUp,
  MONETIZATION_FEATURES,
  type PlatformMonetizationConfig,
  type StudentSeatStatus,
} from '../../lib/monetization';
import {
  loadMonetizationConfig,
  saveInstitutionLicense,
  syncInstitutionLicense,
  updateInstitutionStudentSeat,
  requestInstitutionSeatTopUp,
  getCommunityKey,
  addToCommunityKeyPool,
  pushCommunityKeysToServer,
  MONETIZATION_CHANGED_EVENT,
} from '../../services/monetizationService';

export const InstitutionSeatControlPanel: React.FC = () => {
  const { institution, currentUser } = useApp();
  const [config, setConfig] = useState<PlatformMonetizationConfig>(() => loadMonetizationConfig());
  const [studentInput, setStudentInput] = useState('');
  const [filterText, setFilterText] = useState('');
  const [extraSeatsDraft, setExtraSeatsDraft] = useState(25);
  const [showSchoolByok, setShowSchoolByok] = useState(false);
  const [schoolByokDraft, setSchoolByokDraft] = useState('');
  /**
   * Sharing the campus key with the public pool is OPT-IN.
   *
   * It used to be automatic (`schoolByokContributeCommunity: !!campusKey`), so a
   * college that pasted the key it pays for donated it to every stranger using
   * this app — and the daily counter is this app's own, not Google's, so their
   * students competed with people the campus never enrolled.
   */
  const [shareCampusKey, setShareCampusKey] = useState(false);
  const [campusKeySaving, setCampusKeySaving] = useState(false);
  const isMobileViewport = useIsMobileViewport();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const sync = () => setConfig(loadMonetizationConfig());
    window.addEventListener(MONETIZATION_CHANGED_EVENT, sync);
    return () => window.removeEventListener(MONETIZATION_CHANGED_EVENT, sync);
  }, []);

  const license = useMemo(
    () => ensureInstitutionLicense(institution, config),
    [institution, config],
  );

  useEffect(() => {
    setSchoolByokDraft(license.schoolByokGeminiKey || '');
    // Reflect what is actually stored: a key shared before this option existed
    // must not appear "off" (which would silently un-share it on the next save).
    setShareCampusKey(!!license.schoolByokContributeCommunity);
  }, [license.schoolByokGeminiKey, license.schoolByokContributeCommunity]);

  const flashTimer = React.useRef<number | null>(null);
  const flash = (ok: boolean, text: string) => {
    // One timer for the panel: the old code armed a fresh 5s timer per message,
    // so an early notice cleared the one that replaced it.
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    setMsg({ ok, text });
    flashTimer.current = window.setTimeout(() => setMsg(null), 5000) as unknown as number;
  };

  // Merge enrolledStudents with license.seatStates so every enrolled student is visible and manageable
  // A licence restored from an older save (or a JSONB row) may carry no
  // `seatStates` at all; indexing it threw and took the seat panel down.
  const seatStates = license.seatStates || {};
  // Same for the seat count: an old record with no `totalSeats` rendered "NaN"
  // as the campus's capacity and made "vacant" NaN too.
  const totalSeats = Number.isFinite(license.totalSeats) ? license.totalSeats : 0;

  const combinedRoster = useMemo(() => {
    const map = new Map<string, { key: string; name: string; status: StudentSeatStatus }>();
    for (const s of institution.enrolledStudents || []) {
      const key = s.studentId.toUpperCase();
      const status = seatStates[key] || seatStates[s.studentId] || 'active';
      map.set(key, { key, name: s.studentName || key, status });
    }
    for (const [rawKey, st] of Object.entries(seatStates)) {
      const key = rawKey.toUpperCase();
      if (!map.has(key)) {
        map.set(key, { key, name: `Student ${key}`, status: st });
      }
    }
    return Array.from(map.values()).filter((row) => {
      if (!filterText.trim()) return true;
      const q = filterText.trim().toLowerCase();
      return row.key.toLowerCase().includes(q) || row.name.toLowerCase().includes(q);
    });
  }, [institution.enrolledStudents, seatStates, filterText]);

  const metrics = useMemo(() => {
    let active = 0;
    let hold = 0;
    const seen = new Set<string>();
    for (const s of institution.enrolledStudents || []) {
      const key = s.studentId.toUpperCase();
      seen.add(key);
      const st = seatStates[key] || seatStates[s.studentId] || 'active';
      if (st === 'active') active++;
      else if (st === 'hold') hold++;
    }
    for (const [k, st] of Object.entries(seatStates)) {
      const key = k.toUpperCase();
      if (seen.has(key)) continue;
      if (st === 'active') active++;
      else if (st === 'hold') hold++;
    }
    const vacant = Math.max(0, totalSeats - active);
    const maxSwaps = Math.max(
      1,
      Math.floor((totalSeats * (license.customSwapCapPct || 10)) / 100),
    );
    return { active, hold, vacant, maxSwaps };
  }, [institution.enrolledStudents, license, seatStates, totalSeats]);

  const topUpQuote = useMemo(
    () => calculateRoundMonthTopUp(license, config, extraSeatsDraft),
    [license, config, extraSeatsDraft],
  );

  if (currentUser.role !== 'institution_admin' && !currentUser.institutionId) {
    return null;
  }

  return (<>
    {isMobileViewport && (
      <MobileShell tone="institution">
        <MobileSectionTitle tone="institution">Student Seat Manager</MobileSectionTitle>
        <p className={`sc-text-10 ${MOBILE_TONES.institution.muted}`}>{license.schoolConnectId} · {license.status.toUpperCase()}</p>
        <MobileKpiGrid cols={2}>
          <MobileKpi tone="institution" label="Total seats" value={String(totalSeats)} sub={`${metrics.active} active`} />
          <MobileKpi tone="institution" label="Swaps" value={`${license.monthlySwapsUsed}/${metrics.maxSwaps}`} sub="this month" />
        </MobileKpiGrid>
        <MobileInput tone="institution" placeholder="Filter students" value={filterText} onChange={(e) => setFilterText(e.target.value)} />
        <div className="flex gap-2">
          <MobileInput tone="institution" placeholder="SC-STU-ID to add" value={studentInput} onChange={(e) => setStudentInput(e.target.value)} />
          <MobileButton tone="institution" variant="solid" onClick={() => { const code = studentInput.trim().toUpperCase(); if (code) { updateInstitutionStudentSeat(institution, code, 'active'); setStudentInput(''); } }}>Add seat</MobileButton>
        </div>
        {combinedRoster.map((row) => (
          <MobileRowCard key={row.key} tone="institution" title={row.name} sub={row.key} right={
            <span className="flex gap-1">
              {(['active', 'hold', 'removed'] as StudentSeatStatus[]).map((st) => (
                <MobileButton key={st} tone="institution" variant={row.status === st ? 'solid' : 'ghost'} onClick={() => { updateInstitutionStudentSeat(institution, row.key, st); }}>{st}</MobileButton>
              ))}
            </span>
          } />
        ))}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <section
      className="seat-manager rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4"
      data-testid="institution-seat-control-panel"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-amber-300" />
              Campus Plan &amp; Student Seat Manager ({license.schoolConnectId})
            </h3>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
              {license.planMode === 'custom' ? '✨ Plan C Custom Campus Plan' : 'Standard Campus Plan'} ·{' '}
              {license.status.toUpperCase()}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Assign Active seats, place fee-pending or absent students in Pending/Hold to free up their seat immediately, or add mid-session seats billed in whole remaining months.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowSchoolByok((v) => !v)}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>
              {/* Same rule as the quota engine: an unusable stored value is not
                  a campus key and must not be advertised as one. */}
              {isGeminiKey(license.schoolByokGeminiKey) ? 'Campus AI Key Active ✓' : getCommunityKey() ? 'Community AI Key Active ✓' : 'Connect Campus AI Key'}
            </span>
          </Button>
        </div>
      </div>

      {/* Live Seat Meter Tiles */}
      <div className="seat-metrics grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <span className="text-xs text-slate-400">Total Seats</span>
          <p className="mt-1 text-lg font-extrabold text-white">{totalSeats}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <span className="text-xs text-emerald-300">Active Students</span>
          <p className="mt-1 text-lg font-extrabold text-emerald-200">{metrics.active}</p>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <span className="text-xs text-amber-300">Pending / Hold</span>
          <p className="mt-1 text-lg font-extrabold text-amber-200">{metrics.hold}</p>
        </div>
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
          <span className="text-xs text-cyan-300">Vacant Seats</span>
          <p className="mt-1 text-lg font-extrabold text-cyan-200">{metrics.vacant}</p>
        </div>
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3">
          <span className="text-xs text-indigo-300">Valid Till · Swaps</span>
          <p className="mt-1 text-xs font-bold text-indigo-200">
            {license.expiryDate} ({license.monthlySwapsUsed}/{metrics.maxSwaps} swaps)
          </p>
        </div>
      </div>

      {msg && (
        <div
          role={msg.ok ? 'status' : 'alert'}
          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            msg.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Optional Campus BYOK AI Key */}
      {showSchoolByok && (
        <div className="rounded-2xl border border-slate-700 bg-slate-950 p-4 space-y-2.5">
          <p className="text-xs font-bold text-cyan-300">
            🔑 Connect School&apos;s Personal AI Studio Key (Optional — gives your enrolled
            students &amp; faculty priority access to campus AI)
          </p>
          <p className="text-xs text-slate-500">
            The key is billed by Google, not by us: each student gets up to 300 campus-key
            requests a day while the key&apos;s own free tier lasts. This is not unlimited.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Campus Personal AI Access Key"
              type="password"
              placeholder="Paste AIzaSy... key for campus-wide AI"
              value={schoolByokDraft}
              onChange={(e) => setSchoolByokDraft(e.target.value)}
              className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 font-mono"
            />
            <Button
              variant="success"
              size="sm"
              disabled={campusKeySaving}
              onClick={async () => {
                const campusKey = schoolByokDraft.trim();
                // A campus key has to be one the AI requests can actually send,
                // otherwise hundreds of students are promised "campus AI" that
                // the platform key silently answers instead.
                const problem = geminiKeyProblem(campusKey);
                if (problem) {
                  flash(false, problem);
                  return;
                }
                setCampusKeySaving(true);
                let saved;
                try {
                  saved = saveInstitutionLicense(
                    {
                      ...license,
                      schoolByokGeminiKey: campusKey || undefined,
                      // Opt-in, and only while a key is actually set.
                      schoolByokContributeCommunity: !!campusKey && shareCampusKey,
                    },
                    { sync: false },
                  );
                } catch (err) {
                  setCampusKeySaving(false);
                  flash(false, String((err as Error)?.message || err));
                  return;
                }
                // "It is also in the community pool" is a claim about OTHER
                // devices, so the local pool write is not enough: await the
                // server push and let the message say what actually happened.
                let communityShared = false;
                if (campusKey && shareCampusKey) {
                  try {
                    addToCommunityKeyPool(campusKey, license.schoolConnectId, license.institutionName);
                    communityShared = await pushCommunityKeysToServer();
                  } catch (err) {
                    flash(false, String((err as Error)?.message || err));
                  }
                }
                // A key only on this browser is not a campus key. Say which one
                // happened instead of always claiming success.
                const savedCode = (license.schoolConnectId || license.institutionId).toUpperCase();
                const synced = await syncInstitutionLicense(
                  saved.institutionLicenses[savedCode] || license,
                );
                setCampusKeySaving(false);
                setConfig(loadMonetizationConfig());
                if (!campusKey) {
                  flash(synced.ok, synced.ok
                    ? 'Campus AI key cleared everywhere; students use the standard quotas.'
                    : `Campus AI key cleared on this device only. ${synced.message}`);
                  setShowSchoolByok(false);
                  return;
                }
                const shareNote = !shareCampusKey
                  ? ' It is for your campus only.'
                  : communityShared
                    ? ' It is also in the community pool for other users.'
                    : ' It could NOT be shared with the community pool (server unreachable) — it works on this browser only for other users.';
                flash(
                  synced.ok,
                  synced.ok
                    ? `Campus AI key saved for your campus.${shareNote} Each student gets up to 300 campus-key requests a day while Google's free tier lasts.`
                    : `Campus AI key saved on THIS device only — other devices will not see it. ${synced.message}`,
                );
                setShowSchoolByok(false);
              }}
            >
              {campusKeySaving ? 'Saving…' : 'Save Campus Key'}
            </Button>
          </div>
          <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              className="mt-0.5 h-3.5 w-3.5 accent-cyan-500"
              checked={shareCampusKey}
              onChange={(e) => setShareCampusKey(e.target.checked)}
            />
            <span>
              Also share this key with the community pool — other users of this app may spend
              its daily limit (off by default).
            </span>
          </label>
        </div>
      )}

      {/* Seat Assignment & Hold Controls + Round-Month Seat Top-Up */}
      <div className="seat-management-grid grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Roster Seat Switcher (2 cols) */}
        <div className="seat-roster lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Manage Student Seats (Active ↔ Pending/Hold ↔ Remove)
            </h4>
            <span className="text-xs text-slate-500">
              {license.customSwapCapPct || 10}% monthly swap cap protects seat integrity
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Assign student seat by ID"
              type="text"
              placeholder="Add Student by ID (e.g. SC-STU-4821)"
              value={studentInput}
              onChange={(e) => setStudentInput(e.target.value.toUpperCase())}
              className="flex-1 min-w-[180px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 font-mono"
            />
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                const code = studentInput.trim().toUpperCase();
                if (!code) return;
                const res = updateInstitutionStudentSeat(institution, code, 'active');
                setConfig(loadMonetizationConfig());
                setStudentInput('');
                flash(res.ok, res.message);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Assign Active Seat
            </Button>
            <input
              aria-label="Filter seat roster"
              type="text"
              placeholder="Search student..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="w-40 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
            />
          </div>

          <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
            {combinedRoster.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">
                No students in seat roster yet. Add a student ID above to assign or hold a seat.
              </p>
            ) : (
              combinedRoster.map((row) => (
                <div
                  key={row.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-100">{row.name}</span>{' '}
                    <span className="font-mono text-slate-400">({row.key})</span>
                  </div>
                  <div className="seat-status-actions flex items-center gap-1.5">
                    {(['active', 'hold', 'removed'] as StudentSeatStatus[]).map((st) => (
                      <Chip
                        key={st}
                        selected={row.status === st}
                        onClick={() => {
                          const res = updateInstitutionStudentSeat(institution, row.key, st);
                          setConfig(loadMonetizationConfig());
                          flash(res.ok, res.message);
                        }}
                      >
                        {st === 'active'
                          ? 'Active'
                          : st === 'hold'
                            ? 'Pending/Hold'
                            : 'Remove'}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Mid-Session Round-Month Seat Top-Up Box */}
        <div className="seat-quote rounded-2xl border border-slate-800 bg-slate-950 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Mid-session seat top-up
            </h4>
            <p className="text-xs text-slate-400">
              Need more seats mid-year? Extra seats are calculated in whole months remaining until your expiry date ({license.expiryDate}).
            </p>
            <label className="block text-xs text-slate-400 pt-1">
              Extra Seats Needed
              <input
                aria-label="Mid-session extra seats"
                type="number"
                min={5}
                value={extraSeatsDraft}
                onChange={(e) => setExtraSeatsDraft(Math.max(5, Number(e.target.value) || 10))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-100"
              />
            </label>
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-200 space-y-1">
              <p>
                <b>Remaining Validity:</b> {topUpQuote.wholeMonthsRemaining} Whole Months
              </p>
              <p>
                <b>Rate:</b> ₹{topUpQuote.monthlyRatePerSeatInr}/seat/month
              </p>
              <p className="text-sm font-extrabold text-white">
                Total: ₹{topUpQuote.totalTopUpAmountInr.toLocaleString('en-IN')}
              </p>
            </div>
            {(license.pendingSeatRequests || []).length > 0 && (
              <ul className="space-y-1 text-xs text-amber-200" data-testid="seat-topup-requests">
                {(license.pendingSeatRequests || []).slice(0, 3).map((request) => (
                  <li key={request.id} className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2">
                    +{request.seats} seats requested · ₹{request.amountInr.toLocaleString('en-IN')} · payment pending
                    with the platform office — capacity is unchanged until they record it.
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button
            variant="success"
            size="sm"
            fullWidth
            onClick={() => {
              /**
               * A REQUEST, not a purchase.
               *
               * This used to call `recordInstitutionSeatPayment(..., mode:
               * 'Online')` from the campus console: no gateway ran, but the
               * click added paid seats on the spot and wrote a payment into the
               * platform's revenue table — money nobody had collected — while
               * the school was told the seats were live. The request grants
               * nothing; the seats appear when the office records the payment.
               */
              requestInstitutionSeatTopUp(institution, {
                seats: extraSeatsDraft,
                amountInr: topUpQuote.totalTopUpAmountInr,
                months: topUpQuote.wholeMonthsRemaining,
                note: `Round-month top-up request (+${extraSeatsDraft} seats)`,
                requestedBy: currentUser.email,
              });
              setConfig(loadMonetizationConfig());
              flash(
                true,
                `Request bhej di (+${extraSeatsDraft} seats). Seats tabhi add hongi jab platform office ₹${topUpQuote.totalTopUpAmountInr.toLocaleString('en-IN')} ka payment record karega — isliye capacity abhi nahi badhi.`,
              );
            }}
          >
            Request +{extraSeatsDraft} Seats (₹{topUpQuote.totalTopUpAmountInr.toLocaleString('en-IN')})
          </Button>
        </div>
      </div>
    </section>
    </DesktopShell>
  </>);
};

/**
 * Licence/config state shared by the campus screens that render seat capacity.
 *
 * `InstitutionStudents` needs the same licence the console above shows, and it
 * must follow the `MONETIZATION_CHANGED_EVENT` — a seat the office granted while
 * the page was open has to appear without a reload.
 */
export function useInstitutionLicenseState() {
  const { institution } = useApp();
  const [config, setConfig] = useState<PlatformMonetizationConfig>(() => loadMonetizationConfig());

  useEffect(() => {
    const sync = () => setConfig(loadMonetizationConfig());
    window.addEventListener(MONETIZATION_CHANGED_EVENT, sync);
    return () => window.removeEventListener(MONETIZATION_CHANGED_EVENT, sync);
  }, []);

  const license = useMemo(
    () => ensureInstitutionLicense(institution, config),
    [institution, config],
  );

  return { institution, config, license, refresh: () => setConfig(loadMonetizationConfig()) };
}

/** Seats sold against seats in use, from the same licence the seat manager edits. */
export function useCampusSeatUsage(): { total: number; active: number; percent: number } {
  const { institution, license } = useInstitutionLicenseState();
  return useMemo(() => {
    const status = new Map<string, StudentSeatStatus>();
    for (const row of institution.enrolledStudents || []) status.set(row.studentId.toUpperCase(), 'active');
    for (const [key, value] of Object.entries(license.seatStates || {})) status.set(key.toUpperCase(), value);
    const active = [...status.values()].filter((value) => value === 'active').length;
    const total = Number.isFinite(license.totalSeats) ? license.totalSeats : 0;
    return { total, active, percent: total ? Math.min(100, Math.round((active / total) * 100)) : 0 };
  }, [institution.enrolledStudents, license]);
}

/**
 * Mid-session seat top-up — a REQUEST, never a self-granted purchase.
 *
 * The campus console cannot add paid capacity by itself: no gateway runs on this
 * screen, so recording a "payment" here wrote revenue nobody collected and made
 * seats live that the office had never sold. The quote is shown, the request is
 * stamped with who asked, and the seats appear when the platform office records
 * the money.
 */
export const InstitutionSeatTopUp: React.FC = () => {
  const { currentUser } = useApp();
  const { institution, config, license, refresh } = useInstitutionLicenseState();
  const [seats, setSeats] = useState(25);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const isMobileViewport = useIsMobileViewport();

  const quote = useMemo(
    () => calculateRoundMonthTopUp(license, config, seats),
    [license, config, seats],
  );

  if (!hasCampusCap(currentUser, 'C6')) return null;

  const canRequest = quote.wholeMonthsRemaining > 0 && quote.totalTopUpAmountInr > 0;

  return (<>
    {isMobileViewport && (
      <MobileShell tone="institution">
        <MobileSectionTitle tone="institution">Mid-session seat top-up</MobileSectionTitle>
        <p className={`sc-text-10 ${MOBILE_TONES.institution.muted}`}>{license.schoolConnectId} · {license.planMode === 'custom' ? 'Plan C Custom' : 'Standard Plan'} · {license.status.toUpperCase()}</p>
        <MobileCard tone="institution" className="space-y-2">
          <MobileInput tone="institution" type="number" min={5} value={seats} onChange={(e) => { const v = Number(e.target.value); setSeats(Number.isFinite(v) ? Math.max(5, Math.floor(v)) : 5); }} aria-label="Mid-session extra seats" />
          <p className="sc-text-11">Remaining validity: {quote.wholeMonthsRemaining} whole months · ₹{quote.monthlyRatePerSeatInr}/seat/month</p>
          <p className="sc-text-11">Total ₹{quote.totalTopUpAmountInr.toLocaleString('en-IN')}</p>
          <MobileButton tone="institution" variant="solid" disabled={!canRequest} onClick={() => {
            try {
              requestInstitutionSeatTopUp(institution, { seats, amountInr: quote.totalTopUpAmountInr, months: quote.wholeMonthsRemaining, note: `Round-month top-up request (+${seats} seats)`, requestedBy: currentUser?.email || currentUser?.id || 'campus' });
            } catch { /* the request panel shows the failure */ }
          }}>Request {seats} seats</MobileButton>
          <p className={`sc-text-10 ${MOBILE_TONES.institution.muted}`}>This screen does not process money. The platform office adds the seats after payment is recorded.</p>
          {(license.pendingSeatRequests || []).slice(0, 3).map((request) => (
            <p key={request.id || `${request.seats}-${request.amountInr}`} className={`sc-text-10 ${MOBILE_TONES.institution.muted}`}>+{request.seats} seats requested · ₹{request.amountInr.toLocaleString('en-IN')}</p>
          ))}
        </MobileCard>
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <Panel
      className="seat-topup"
      title="Mid-session seat top-up"
      id="institution-seat-topup-title"
      sub={`Add campus seats billed in whole remaining months, through ${license.expiryDate || 'the plan expiry date'}.`}
    >
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-slate-300">
          Extra seats needed
          <input
            aria-label="Mid-session extra seats"
            type="number"
            min={5}
            step={1}
            value={seats}
            onChange={(event) => {
              const value = Number(event.target.value);
              setSeats(Number.isFinite(value) ? Math.max(5, Math.floor(value)) : 5);
            }}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100"
          />
        </label>

        <div className="grid grid-cols-2 gap-2 text-xs text-slate-300" aria-live="polite">
          <span>Remaining validity: <b>{quote.wholeMonthsRemaining}</b> whole months</span>
          <span>Rate: <b>₹{quote.monthlyRatePerSeatInr}/seat/month</b></span>
          <strong className="col-span-2 text-slate-100">
            {`Total ₹${quote.totalTopUpAmountInr.toLocaleString('en-IN')}`}
          </strong>
        </div>

        {!canRequest ? (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            {quote.wholeMonthsRemaining === 0
              ? 'The plan expiry is missing or has passed. Renew the campus plan before asking for seats.'
              : 'This seat count or plan rate cannot produce a valid positive quote.'}
          </p>
        ) : null}

        <p className="text-xs text-slate-400">
          This screen does not process money. Send the request and the platform office adds the seats
          once it has received and recorded the payment.
        </p>

        {(license.pendingSeatRequests || []).slice(0, 3).map((request) => (
          <p key={request.id} className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            +{request.seats} seats requested · ₹{request.amountInr.toLocaleString('en-IN')} · payment
            pending with the platform office — capacity is unchanged until they record it.
          </p>
        ))}

        <Button
          variant="success"
          fullWidth
          disabled={!canRequest}
          onClick={() => {
            try {
              requestInstitutionSeatTopUp(institution, {
                seats,
                amountInr: quote.totalTopUpAmountInr,
                months: quote.wholeMonthsRemaining,
                note: `Round-month top-up request (+${seats} seats)`,
                requestedBy: currentUser?.email || currentUser?.id || 'campus',
              });
            } catch (err) {
              setMsg({
                ok: false,
                text: userFacingMessage(
                  String((err as Error)?.message || err),
                  'Request save nahi hui — dobara try karein.',
                ),
              });
              return;
            }
            refresh();
            setMsg({
              ok: true,
              text: `Request bhej di (+${seats} seats). Seats tabhi add hongi jab platform office ₹${quote.totalTopUpAmountInr.toLocaleString('en-IN')} ka payment record karega — isliye capacity abhi nahi badhi.`,
            });
          }}
        >
          Request +{seats} Seats (₹{quote.totalTopUpAmountInr.toLocaleString('en-IN')})
        </Button>

        {msg ? (
          <p className={`text-xs ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`} role="status">
            {msg.text}
          </p>
        ) : null}
      </div>
    </Panel>
    </DesktopShell>
  </>);
};

export default InstitutionSeatControlPanel;
