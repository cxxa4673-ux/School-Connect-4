import React, { useEffect, useMemo, useState } from 'react';
import { Building2, KeyRound, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { hasCampusCap } from '../../lib/designations';
import {
  ensureInstitutionLicense,
  calculateRoundMonthTopUp,
  type PlatformMonetizationConfig,
} from '../../lib/monetization';
import {
  loadMonetizationConfig,
  saveInstitutionLicense,
  recordInstitutionSeatPayment,
  getCommunityKey,
  addToCommunityKeyPool,
  MONETIZATION_CHANGED_EVENT,
} from '../../services/monetizationService';
import { Panel } from './InstitutionUi';
import { Button } from '../ui/Button';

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

const InstitutionSeatControlPanel: React.FC = () => {
  const { currentUser } = useApp();
  const { institution, license } = useInstitutionLicenseState();
  const canManagePlan = hasCampusCap(currentUser, 'C6');
  const [showSchoolByok, setShowSchoolByok] = useState(false);
  const [schoolByokDraft, setSchoolByokDraft] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setSchoolByokDraft(license.schoolByokGeminiKey || '');
  }, [license.schoolByokGeminiKey]);

  const metrics = useMemo(() => {
    let active = 0;
    let hold = 0;
    const seen = new Set<string>();
    for (const student of institution.enrolledStudents || []) {
      const key = student.studentId.toUpperCase();
      seen.add(key);
      const status = license.seatStates[key] || license.seatStates[student.studentId] || 'active';
      if (status === 'active') active++;
      else if (status === 'hold') hold++;
    }
    for (const [rawKey, status] of Object.entries(license.seatStates || {})) {
      const key = rawKey.toUpperCase();
      if (seen.has(key)) continue;
      if (status === 'active') active++;
      else if (status === 'hold') hold++;
    }
    return {
      active,
      hold,
      vacant: Math.max(0, license.totalSeats - active),
      maxSwaps: Math.max(1, Math.floor((license.totalSeats * (license.customSwapCapPct || 10)) / 100)),
    };
  }, [institution.enrolledStudents, license]);

  if (!hasCampusCap(currentUser, 'C2')) return null;

  return (
    <Panel
      title="Campus plan & seat summary"
      id="institution-seat-summary-title"
      sub={`Seat status and plan validity for ${license.schoolConnectId}. Manage each student in the roster below.`}
      tools={canManagePlan ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setShowSchoolByok((value) => !value)}
        >
          <KeyRound size={14} aria-hidden="true" />
          <span>{license.schoolByokGeminiKey ? 'Campus AI key active' : getCommunityKey() ? 'Community AI key active' : 'Campus AI key'}</span>
        </Button>
      ) : null}
    >
      <div className="seat-summary-heading">
        <span className="seat-plan-label"><Building2 size={14} aria-hidden="true" />
          {license.planMode === 'custom' ? 'Plan C · Custom Campus Plan' : 'Standard Campus Plan'} · {license.status.toUpperCase()}
        </span>
        <span className="seat-swap-note"><ShieldCheck size={14} aria-hidden="true" />
          {license.customSwapCapPct || 10}% monthly seat swap cap · {license.monthlySwapsUsed}/{metrics.maxSwaps} swaps used
        </span>
      </div>

      <div className="seat-summary-grid" aria-label="Seat totals">
        <div className="seat-summary-tile">
          <span>Total seats</span><strong>{license.totalSeats}</strong>
        </div>
        <div className="seat-summary-tile is-good">
          <span>Active students</span><strong>{metrics.active}</strong>
        </div>
        <div className="seat-summary-tile is-warn">
          <span>Pending / hold</span><strong>{metrics.hold}</strong>
        </div>
        <div className="seat-summary-tile is-info">
          <span>Vacant seats</span><strong>{metrics.vacant}</strong>
        </div>
        <div className="seat-summary-tile is-accent">
          <span>Valid till</span><strong>{license.expiryDate || '—'}</strong>
        </div>
      </div>

      {msg ? <p className={`notice ${msg.ok ? 'notice-ok' : 'notice-bad'}`} role="status">{msg.text}</p> : null}
      {showSchoolByok && canManagePlan ? (
        <div className="seat-key-box">
          <label className="form-label" htmlFor="campus-ai-key">Campus AI Studio key (optional)</label>
          <div className="seat-key-controls">
            <input
              id="campus-ai-key"
              aria-label="Campus Personal AI Access Key"
              type="password"
              autoComplete="new-password"
              placeholder="Paste campus AI Studio key"
              value={schoolByokDraft}
              onChange={(event) => setSchoolByokDraft(event.target.value)}
              className="form-control"
            />
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                const campusKey = schoolByokDraft.trim();
                saveInstitutionLicense({
                  ...license,
                  schoolByokGeminiKey: campusKey || undefined,
                  schoolByokContributeCommunity: campusKey.length >= 12,
                });
                if (campusKey.length >= 12) {
                  addToCommunityKeyPool(campusKey, license.schoolConnectId, license.institutionName);
                }
                setMsg({ ok: true, text: campusKey ? 'Campus AI key saved.' : 'Campus AI key cleared.' });
                setShowSchoolByok(false);
              }}
            >
              Save key
            </Button>
          </div>
        </div>
      ) : null}
    </Panel>
  );
};

export const InstitutionSeatTopUp: React.FC = () => {
  const { currentUser } = useApp();
  const { institution, config, license, refresh } = useInstitutionLicenseState();
  const [extraSeatsDraft, setExtraSeatsDraft] = useState(25);
  const [msg, setMsg] = useState<string | null>(null);
  const [paymentFormOpen, setPaymentFormOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'UPI' | 'NEFT' | 'Cheque' | 'Cash'>('UPI');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const topUpQuote = useMemo(
    () => calculateRoundMonthTopUp(license, config, extraSeatsDraft),
    [license, config, extraSeatsDraft],
  );
  const [reviewedQuote, setReviewedQuote] = useState<typeof topUpQuote | null>(null);
  const licenseCanTakeTopUp = license.status === 'active' || license.status === 'trial';

  if (!hasCampusCap(currentUser, 'C6')) return null;

  return (
    <Panel
      title="Mid-session seat top-up"
      id="institution-seat-topup-title"
      sub={`Add campus seats billed in whole remaining months, through ${license.expiryDate || 'the plan expiry date'}. This is institution seat billing, not student tuition.`}
    >
      <div className="seat-topup-layout">
        <label className="seat-topup-quantity">
          <span className="form-label">Extra seats needed</span>
          <input
            aria-label="Mid-session extra seats"
            type="number"
            min={5}
            step={1}
            disabled={paymentFormOpen}
            value={extraSeatsDraft}
            onChange={(event) => {
              const value = Number(event.target.value);
              setExtraSeatsDraft(Number.isFinite(value) ? Math.max(5, Math.floor(value)) : 5);
            }}
            className="form-control"
          />
        </label>
        <div className="seat-topup-quote" aria-live="polite">
          <span><b>Remaining validity</b>{topUpQuote.wholeMonthsRemaining} whole months</span>
          <span><b>Rate</b>{`₹${topUpQuote.monthlyRatePerSeatInr}/seat/month`}</span>
          <strong>{`Total ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(topUpQuote.totalTopUpAmountInr)}`}</strong>
        </div>
        {topUpQuote.wholeMonthsRemaining === 0 ? (
          <p className="notice notice-bad" role="status">
            {licenseCanTakeTopUp
              ? 'The plan expiry is missing or has passed. Renew the campus plan before adding seats.'
              : `The campus plan is ${license.status.replace('_', ' ')}. Reactivate or renew it before adding seats.`}
          </p>
        ) : topUpQuote.totalTopUpAmountInr <= 0 ? (
          <p className="notice notice-bad" role="status">This seat count or plan rate cannot produce a valid positive quote.</p>
        ) : null}
        <p className="panel-sub">
          This is a quote only; this screen does not process money. Record seats only after your campus has received and verified payment through your usual channel.
        </p>
        <div className="seat-topup-action">
          {!paymentFormOpen ? (
            <Button
              type="button"
              variant="success"
              fullWidth
              disabled={topUpQuote.wholeMonthsRemaining === 0 || topUpQuote.totalTopUpAmountInr <= 0}
              onClick={() => { setMsg(null); setReviewedQuote({ ...topUpQuote }); setPaymentFormOpen(true); }}
            >
              Review payment details
            </Button>
          ) : (
            <form
              className="fee-entry-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!paymentConfirmed || !paymentReference.trim()) return;
                const quoteStillMatches = reviewedQuote
                  && licenseCanTakeTopUp
                  && reviewedQuote.wholeMonthsRemaining === topUpQuote.wholeMonthsRemaining
                  && reviewedQuote.monthlyRatePerSeatInr === topUpQuote.monthlyRatePerSeatInr
                  && reviewedQuote.totalTopUpAmountInr === topUpQuote.totalTopUpAmountInr;
                if (!quoteStillMatches || topUpQuote.totalTopUpAmountInr <= 0) {
                  setMsg('The seat quote changed. Review the updated quote before confirming payment.');
                  setPaymentFormOpen(false);
                  setReviewedQuote(null);
                  setPaymentConfirmed(false);
                  return;
                }
                const reference = paymentReference.trim();
                try {
                  const updated = recordInstitutionSeatPayment(institution, {
                    amountInr: topUpQuote.totalTopUpAmountInr,
                    mode: paymentMode,
                    reference,
                    seatsAdded: extraSeatsDraft,
                    monthsAdded: topUpQuote.wholeMonthsRemaining,
                    note: `Verified external round-month top-up (+${extraSeatsDraft} seats)`,
                    recordedBy: currentUser.email,
                  });
                  refresh();
                  setMsg(`Confirmed ${paymentMode} payment recorded. Campus total: ${updated.totalSeats}; valid till ${updated.expiryDate}.`);
                  setPaymentFormOpen(false);
                  setReviewedQuote(null);
                  setPaymentReference('');
                  setPaymentConfirmed(false);
                } catch {
                  // Service/database exceptions may contain raw internals; keep
                  // them in diagnostics rather than showing them in the campus UI.
                  setMsg('Payment could not be recorded. Check the receipt reference and try again.');
                }
              }}
            >
              <div className="fee-entry-grid">
                <div>
                  <label className="form-label" htmlFor="seat-payment-mode">Payment channel</label>
                  <select id="seat-payment-mode" className="form-select" value={paymentMode} onChange={(event) => { setPaymentMode(event.target.value as typeof paymentMode); setPaymentConfirmed(false); }}>
                    <option value="UPI">UPI</option>
                    <option value="NEFT">NEFT / bank transfer</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="form-label" htmlFor="seat-payment-reference">
                    {paymentMode === 'Cash' ? 'Cash receipt / voucher reference' : 'Transaction / receipt reference'}
                  </label>
                  <input id="seat-payment-reference" className="form-control" value={paymentReference} onChange={(event) => { setPaymentReference(event.target.value); setPaymentConfirmed(false); }} maxLength={100} required />
                </div>
              </div>
              <label className="check-row">
                <input type="checkbox" checked={paymentConfirmed} onChange={(event) => setPaymentConfirmed(event.target.checked)} />
                <span>I verified that this payment was received outside School Connect.</span>
              </label>
              <div className="fee-entry-actions">
                <Button type="button" variant="secondary" onClick={() => { setPaymentFormOpen(false); setReviewedQuote(null); setPaymentConfirmed(false); setPaymentReference(''); }}>Cancel</Button>
                <Button type="submit" variant="success" disabled={!paymentConfirmed || !paymentReference.trim()}>
                  Confirm payment &amp; add {extraSeatsDraft} seats
                </Button>
              </div>
            </form>
          )}
          {msg ? <span className="seat-topup-message" role="status">{msg}</span> : null}
        </div>
      </div>
    </Panel>
  );
};

export { InstitutionSeatControlPanel };
export default InstitutionSeatControlPanel;
