import React, { useState, useEffect, useMemo } from 'react';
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
import { Button } from '../ui/Button';
import { geminiKeyProblem } from '../../lib/geminiKey';
import { Chip } from '../ui/Chip';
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
  updateInstitutionStudentSeat,
  recordInstitutionSeatPayment,
  getCommunityKey,
  addToCommunityKeyPool,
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
  }, [license.schoolByokGeminiKey]);

  const flash = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    window.setTimeout(() => setMsg(null), 5000);
  };

  // Merge enrolledStudents with license.seatStates so every enrolled student is visible and manageable
  const combinedRoster = useMemo(() => {
    const map = new Map<string, { key: string; name: string; status: StudentSeatStatus }>();
    for (const s of institution.enrolledStudents || []) {
      const key = s.studentId.toUpperCase();
      const status = license.seatStates[key] || license.seatStates[s.studentId] || 'active';
      map.set(key, { key, name: s.studentName || key, status });
    }
    for (const [rawKey, st] of Object.entries(license.seatStates || {})) {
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
  }, [institution.enrolledStudents, license.seatStates, filterText]);

  const metrics = useMemo(() => {
    let active = 0;
    let hold = 0;
    const seen = new Set<string>();
    for (const s of institution.enrolledStudents || []) {
      const key = s.studentId.toUpperCase();
      seen.add(key);
      const st = license.seatStates[key] || license.seatStates[s.studentId] || 'active';
      if (st === 'active') active++;
      else if (st === 'hold') hold++;
    }
    for (const [k, st] of Object.entries(license.seatStates || {})) {
      const key = k.toUpperCase();
      if (seen.has(key)) continue;
      if (st === 'active') active++;
      else if (st === 'hold') hold++;
    }
    const vacant = Math.max(0, license.totalSeats - active);
    const maxSwaps = Math.max(
      1,
      Math.floor((license.totalSeats * (license.customSwapCapPct || 10)) / 100),
    );
    return { active, hold, vacant, maxSwaps };
  }, [institution.enrolledStudents, license]);

  const topUpQuote = useMemo(
    () => calculateRoundMonthTopUp(license, config, extraSeatsDraft),
    [license, config, extraSeatsDraft],
  );

  if (currentUser.role !== 'institution_admin' && !currentUser.institutionId) {
    return null;
  }

  return (
    <section
      className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4"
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
              {license.schoolByokGeminiKey ? 'Campus AI Key Active ✓' : getCommunityKey() ? 'Community AI Key Active ✓' : 'Connect Campus AI Key'}
            </span>
          </Button>
        </div>
      </div>

      {/* Live Seat Meter Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
          <span className="text-xs text-slate-400">🪑 Total Seats</span>
          <p className="mt-1 text-lg font-extrabold text-white">{license.totalSeats}</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
          <span className="text-xs text-emerald-300">🟢 Active Students</span>
          <p className="mt-1 text-lg font-extrabold text-emerald-200">{metrics.active}</p>
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <span className="text-xs text-amber-300">⏸️ Pending / Hold</span>
          <p className="mt-1 text-lg font-extrabold text-amber-200">{metrics.hold}</p>
        </div>
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3">
          <span className="text-xs text-cyan-300">✨ Vacant Seats</span>
          <p className="mt-1 text-lg font-extrabold text-cyan-200">{metrics.vacant}</p>
        </div>
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3">
          <span className="text-xs text-indigo-300">📅 Valid Till · Swaps</span>
          <p className="mt-1 text-xs font-bold text-indigo-200">
            {license.expiryDate} ({license.monthlySwapsUsed}/{metrics.maxSwaps} swaps)
          </p>
        </div>
      </div>

      {msg && (
        <div
          role="status"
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
            🔑 Connect School&apos;s Personal AI Studio Key (Optional — Unlocks Unlimited AI for All Enrolled Students &amp; Faculty)
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              aria-label="Campus Personal AI Access Key"
              type="password"
              placeholder="Paste AIzaSy... key for campus-wide AI (300 requests a day, shared)"
              value={schoolByokDraft}
              onChange={(e) => setSchoolByokDraft(e.target.value)}
              className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 font-mono"
            />
            <Button
              variant="success"
              size="sm"
              onClick={() => {
                const campusKey = schoolByokDraft.trim();
                // A campus key has to be one the AI requests can actually send,
                // otherwise hundreds of students are promised "campus AI" that
                // the platform key silently answers instead.
                const problem = geminiKeyProblem(campusKey);
                if (problem) {
                  flash(false, problem);
                  return;
                }
                try {
                  saveInstitutionLicense({
                    ...license,
                    schoolByokGeminiKey: campusKey || undefined,
                    schoolByokContributeCommunity: !!campusKey,
                  });
                  if (campusKey) {
                    addToCommunityKeyPool(campusKey, license.schoolConnectId, license.institutionName);
                  }
                } catch (err) {
                  flash(false, String((err as Error)?.message || err));
                  return;
                }
                setConfig(loadMonetizationConfig());
                flash(
                  true,
                  campusKey
                    ? 'Campus AI key saved and shared with community! All students, teachers, and community members now have Unlimited AI.'
                    : 'Cleared campus AI key; using standard campus AI quotas.',
                );
                setShowSchoolByok(false);
              }}
            >
              Save Campus Key
            </Button>
          </div>
        </div>
      )}

      {/* Seat Assignment & Hold Controls + Round-Month Seat Top-Up */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Roster Seat Switcher (2 cols) */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Manage Student Seats (Active ↔ Pending/Hold ↔ Remove)
            </h4>
            <span className="text-xs text-slate-500">
              10% monthly swap cap protects seat integrity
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
                  <div className="flex items-center gap-1.5">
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
                          ? '🟢 Active'
                          : st === 'hold'
                            ? '⏸️ Pending/Hold'
                            : '🔴 Remove'}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Mid-Session Round-Month Seat Top-Up Box */}
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              ➕ Mid-Session Seat Top-Up (Round-Month)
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
          </div>

          <Button
            variant="success"
            size="sm"
            fullWidth
            onClick={() => {
              const updated = recordInstitutionSeatPayment(institution, {
                amountInr: topUpQuote.totalTopUpAmountInr,
                mode: 'Online',
                reference: `INST-TOPUP-${Date.now()}`,
                seatsAdded: extraSeatsDraft,
                monthsAdded: topUpQuote.wholeMonthsRemaining,
                note: `Self-service round-month top-up (+${extraSeatsDraft} seats)`,
                recordedBy: currentUser.email,
              });
              setConfig(loadMonetizationConfig());
              flash(
                true,
                `Added +${extraSeatsDraft} seats! Your campus now has ${updated.totalSeats} total seats valid till ${updated.expiryDate}.`,
              );
            }}
          >
            Add +{extraSeatsDraft} Seats (₹{topUpQuote.totalTopUpAmountInr.toLocaleString('en-IN')})
          </Button>
        </div>
      </div>
    </section>
  );
};
