/**
 * THE LINK-CHILD TAB'S TWO DESIGN CARDS — Campus Fee Ledger and Parent Alert
 * Preferences.
 *
 * The v4 design puts both on the "Link Child" screen: the fee ledger for the
 * selected child (Due / Paid to Date / receipt CSV) and four alert toggles.
 * The app had the fee data (the office's ledger, mirrored to the parent's
 * desk) and the notification prefs, but this tab showed neither — a parent
 * had to find Fees on the Overview and had no alert switches at all.
 *
 * Honesty rules followed here:
 *  - the ledger is the school office's own record, fetched per selected child;
 *    "Contact the office to pay" replaces the design's dead "Pay" button,
 *    because this build has no payment gateway behind it;
 *  - "CBT Scorecard Push" is the existing `testScore` preference, which a real
 *    consumer reads (`notifyParentEvent` in AppContext);
 *  - "Fee Due Reminders" fires a real in-app reminder once a day while a
 *    balance stands and the switch is on;
 *  - "Absence SMS / WhatsApp" and "Weekly AI Progress Digest" save the choice
 *    and say plainly that the delivery channel is the school office's to
 *    enable — a saved preference is not pretended to be a sent message.
 */
import React from 'react';
import { formatAppDate } from '../../lib/appDate';
import { saveCsv, toCsv } from '../../lib/csv';
import { formatInr, summarizeStudentFees } from '../../lib/studentFeeLedger';
import { fetchParentDesk } from '../../services/campusFamilyService';
import { notificationService } from '../../services/notificationService';
import type { ParentDesk } from '../../lib/campusFamily';
import type { StudentFeeLedgerEntry, UserProfile } from '../../types';
import { MobileButton, MobileCard, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { Button } from '../ui/Button';

type PrefKey = 'absenceAlerts' | 'testScore' | 'feeReminders' | 'weeklyDigest';

const PREF_ROWS: Array<{ key: PrefKey; label: string; note: string }> = [
  { key: 'absenceAlerts', label: 'Absence SMS / WhatsApp Alert', note: 'Delivery needs the school office’s gateway — your choice is saved.' },
  { key: 'testScore', label: 'CBT Scorecard Push', note: 'A browser alert the moment a scorecard is published.' },
  { key: 'feeReminders', label: 'Fee Due Reminders', note: 'An in-app reminder while a balance stands.' },
  { key: 'weeklyDigest', label: 'Weekly AI Progress Digest', note: 'Saved — the digest starts once the school enables it.' },
];

const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export function ParentLinkExtras({
  user,
  childId,
  childName,
  onUpdateProfile,
  tone = 'parent',
  desktop = false,
}: {
  user: UserProfile;
  childId: string | null;
  childName: string;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  tone?: 'parent';
  desktop?: boolean;
}) {
  const [desk, setDesk] = React.useState<ParentDesk | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let active = true;
    if (!childId) {
      setDesk(null);
      return;
    }
    setLoading(true);
    setError('');
    fetchParentDesk(user, childId)
      .then((result) => {
        if (!active) return;
        if (result.ok) setDesk(result.data);
        else setError(result.message || 'The fee ledger could not be loaded.');
      })
      .catch(() => active && setError('The fee ledger could not be loaded.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [user, childId]);

  const fees = (desk?.fees || []) as StudentFeeLedgerEntry[];
  const summary = summarizeStudentFees(fees);
  const prefs = user.notificationPrefs || {};

  // Real consumer for "Fee Due Reminders": one in-app reminder per day while
  // a balance stands and the switch is on. The dedupe key is per parent+child
  // so a family with two children gets one reminder each, not a flood.
  React.useEffect(() => {
    if (!childId || !summary.hasCharges || !summary.balanceInr || summary.balanceInr <= 0) return;
    if (prefs.feeReminders === false) return;
    const key = `sc_fee_reminder_${String(user.id).replace(/[^\w-]/g, '').slice(0, 60)}_${String(childId).replace(/[^\w-]/g, '').slice(0, 60)}`;
    try {
      if (localStorage.getItem(key) === todayKey()) return;
      localStorage.setItem(key, todayKey());
    } catch {
      /* private mode — still show the reminder once per mount */
    }
    notificationService.show(
      'link_update',
      '💳 Fee due reminder',
      { body: `${childName}: ${formatInr(summary.balanceInr)} outstanding in the campus fee ledger.`, tag: 'fee_due', url: '/?view=parent-link' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childId, summary.hasCharges, summary.balanceInr, prefs.feeReminders]);

  const toggle = (key: PrefKey) => {
    const on = prefs[key] !== false;
    onUpdateProfile({ notificationPrefs: { ...prefs, [key]: !on } });
  };

  const downloadCsv = () =>
    saveCsv(
      `fee-ledger-${childId || 'child'}.csv`,
      toCsv(
        ['Date', 'Type', 'Period', 'Amount (INR)', 'Method', 'Reference'],
        fees.map((entry) => [entry.date, entry.kind === 'payment' ? 'Payment' : 'Fee', entry.period || '', String(entry.amountInr), entry.method || '', entry.reference || '']),
      ),
    );

  const cardClass = desktop
    ? 'po-card'
    : `space-y-2.5 ${MOBILE_TONES[tone].card} p-3`;

  return (
    <>
      <section className={cardClass} aria-label="Campus fee ledger">
        {desktop ? (
          <div className="po-card-title"><h2>Campus Fee Ledger</h2>{fees.length > 0 && <button type="button" className="po-mini-btn" onClick={downloadCsv}>Receipt CSV</button>}</div>
        ) : (
          <MobileSectionTitle tone={tone} action={fees.length ? <MobileButton tone={tone} variant="ghost" onClick={downloadCsv}>Receipt CSV</MobileButton> : null}>Campus Fee Ledger</MobileSectionTitle>
        )}
        {!childId ? (
          <p className={desktop ? 'po-empty' : `sc-text-11 ${MOBILE_TONES[tone].muted}`}>Link a child to see their campus fee ledger.</p>
        ) : loading ? (
          <p className={desktop ? 'po-empty' : `sc-text-11 ${MOBILE_TONES[tone].muted}`}>Loading the ledger…</p>
        ) : error ? (
          <p className={desktop ? 'po-empty' : `sc-text-11 text-rose-600 dark:text-rose-400`}>{error}</p>
        ) : !fees.length ? (
          <p className={desktop ? 'po-empty' : `sc-text-11 ${MOBILE_TONES[tone].muted}`}>The school has not recorded any fees for {childName}.</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-2">
              <div className={desktop ? 'pp-fee-stat' : `p-2.5 ${MOBILE_TONES[tone].cardSoft}`}>
                <dt className={desktop ? undefined : `sc-text-10 ${MOBILE_TONES[tone].muted}`}>Due</dt>
                <dd className="text-base font-bold">{summary.balanceInr ? formatInr(summary.balanceInr) : '₹0 — fully paid'}</dd>
              </div>
              <div className={desktop ? 'pp-fee-stat' : `p-2.5 ${MOBILE_TONES[tone].cardSoft}`}>
                <dt className={desktop ? undefined : `sc-text-10 ${MOBILE_TONES[tone].muted}`}>Paid to date</dt>
                <dd className="text-base font-bold">{formatInr(summary.totalPaidInr)}</dd>
              </div>
            </dl>
            <ul className={desktop ? 'pp-fee-list' : 'space-y-1.5'}>
              {fees.slice(0, 4).map((entry) => (
                <li key={entry.id} className={desktop ? 'pp-fee-row' : `flex items-start justify-between gap-2 p-2 ${MOBILE_TONES[tone].cardSoft}`}>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold">{entry.kind === 'payment' ? 'Payment' : 'Fee'}{entry.period ? ` · ${entry.period}` : ''}</span>
                    <span className={desktop ? undefined : `block sc-text-10 ${MOBILE_TONES[tone].muted}`}>{[formatAppDate(entry.date), entry.method, entry.reference && `Ref ${entry.reference}`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="shrink-0 text-xs font-bold">{formatInr(entry.amountInr)}</span>
                </li>
              ))}
            </ul>
            <p className={desktop ? 'po-empty' : `sc-text-10 ${MOBILE_TONES[tone].muted}`}>
              As recorded by the school office. Contact the office to pay or to correct an entry.
            </p>
          </>
        )}
      </section>

      <section className={cardClass} aria-label="Parent alert preferences">
        {desktop ? (
          <div className="po-card-title"><h2>Parent Alert Preferences</h2></div>
        ) : (
          <MobileSectionTitle tone={tone}>Parent Alert Preferences</MobileSectionTitle>
        )}
        <div className={desktop ? 'pp-pref-list' : 'space-y-1.5'}>
          {PREF_ROWS.map((row) => {
            const on = prefs[row.key] !== false;
            return (
              <div key={row.key} className={desktop ? 'pp-pref-row' : `flex items-center justify-between gap-2 p-2 ${MOBILE_TONES[tone].cardSoft}`}>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold">{row.label}</span>
                  <span className={desktop ? undefined : `block sc-text-10 ${MOBILE_TONES[tone].muted}`}>{row.note}</span>
                </span>
                <Button
                  variant="ghost"
                  role="switch"
                  aria-checked={on}
                  aria-label={row.label}
                  onClick={() => toggle(row.key)}
                  className={`!relative !h-5 !min-h-0 !w-9 shrink-0 rounded-full !p-0 transition ${on ? '!bg-emerald-500' : '!bg-slate-400/60'}`}
                >
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} aria-hidden="true" />
                </Button>
              </div>
            );
          })}
        </div>
        <p className={desktop ? 'po-empty' : `sc-text-10 ${MOBILE_TONES[tone].muted}`}>Changes are saved with your profile on this account.</p>
      </section>
    </>
  );
}

export default ParentLinkExtras;
