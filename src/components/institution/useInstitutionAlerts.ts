import { useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { lowAttendanceReading } from '../../lib/attendanceAlerts';
import type { AttendanceRecord } from '../../lib/institutionPortalData';
import { buildStudentFeeRows, formatInr } from '../../lib/studentFeeLedger';
import { fetchPublicInstitutionDetail } from '../../services/discoveryService';

const WINDOW_MS = 72 * 3600 * 1000;
const safeKey = (v: unknown) => String(v ?? '').replace(/[^\w-]/g, '').slice(0, 60);

function readSeen(key: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

function writeSeen(key: string, seen: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...seen].slice(-200)));
  } catch {
    /* private mode: duplicates are possible but harmless */
  }
}

/**
 * Campus-office alerts for the institution console. Each rule is gated by the
 * admin's own notificationPrefs (absent means ON) and dedupes per record, per
 * batch-month, or per day, so re-renders and reloads never repeat an alert.
 * They fire while the institution console is open.
 */
export function useInstitutionAlerts(records: AttendanceRecord[], loaded: boolean) {
  const { institution, currentUser, notifyInstitutionEvent } = useApp();
  const userKey = safeKey(currentUser.id);
  const instKey = safeKey(institution?.id);
  const prefs = currentUser.notificationPrefs;

  // 1. New join requests: pending, unseen, and fresh (72h) so an old backlog
  //    does not flood on first open.
  useEffect(() => {
    if (currentUser.role !== 'institution_admin' || !institution || prefs?.joinRequests === false) return;
    const key = `sc_inst_seen_joins_${userKey}_${instKey}`;
    const seen = readSeen(key);
    const now = Date.now();
    for (const r of institution.joinRequests || []) {
      if (!r?.id || r.status !== 'pending' || seen.has(r.id)) continue;
      seen.add(r.id);
      const at = Date.parse(r.requestedAt || '');
      if (!Number.isFinite(at) || now - at > WINDOW_MS) continue;
      notifyInstitutionEvent('joinRequests', '🙋 New join request', `${r.studentName || 'A student'} wants to join ${institution.name}.`, '/?view=institution-portal');
    }
    writeSeen(key, seen);
  }, [currentUser.role, institution, prefs?.joinRequests, userKey, instKey, notifyInstitutionEvent]);

  // 2. Fee ledger overdue: students with a balance outstanding, once per day.
  useEffect(() => {
    if (currentUser.role !== 'institution_admin' || !institution || prefs?.feeOverdue === false) return;
    const rows = buildStudentFeeRows(institution.enrolledStudents, institution.batches, institution.studentFeeLedger);
    const owing = rows.filter((row) => (row.balanceInr || 0) > 0);
    if (!owing.length) return;
    const day = new Date().toISOString().slice(0, 10);
    const key = `sc_inst_fee_overdue_${userKey}_${instKey}`;
    try {
      if (localStorage.getItem(key) === day) return;
      localStorage.setItem(key, day);
    } catch {
      /* private mode: at most one per mount */
    }
    const total = owing.reduce((sum, row) => sum + (row.balanceInr || 0), 0);
    notifyInstitutionEvent('feeOverdue', '💳 Fee dues outstanding', `${owing.length} student(s) owe ${formatInr(total)} in the fee ledger.`, '/?view=institution-portal');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [institution, prefs?.feeOverdue, userKey, instKey, notifyInstitutionEvent]);

  // 3. Batch attendance drops: a batch under the threshold this month.
  useEffect(() => {
    if (currentUser.role !== 'institution_admin' || !institution || !loaded || prefs?.batchAttendance === false) return;
    const month = new Date().toISOString().slice(0, 7);
    for (const batch of institution.batches || []) {
      const rows = records
        .filter((r) => r.batchId === batch.id && String(r.classDate || '').startsWith(month))
        .map((r) => ({ date: r.classDate, status: r.status }));
      const reading = lowAttendanceReading(rows);
      if (!reading) continue;
      const key = `sc_inst_batch_low_${userKey}_${safeKey(batch.id)}_${month}`;
      try {
        if (localStorage.getItem(key)) continue;
        localStorage.setItem(key, new Date().toISOString());
      } catch {
        /* private mode: at most one per mount */
      }
      notifyInstitutionEvent('batchAttendance', `📉 ${batch.name || 'A batch'} attendance is low`, `${reading.percentage}% across ${reading.marked} marked days this month (alert below 75%).`, '/?view=institution-portal');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, loaded, institution, prefs?.batchAttendance, userKey, notifyInstitutionEvent]);

  // 4. New public reviews: fresh reviews the admin has not seen yet.
  useEffect(() => {
    if (currentUser.role !== 'institution_admin' || !institution?.id || prefs?.publicReviews === false) return;
    let cancelled = false;
    fetchPublicInstitutionDetail(institution.id)
      .then((res) => {
        if (cancelled || !res.ok || !res.data) return;
        const key = `sc_inst_seen_reviews_${userKey}_${instKey}`;
        const seen = readSeen(key);
        const now = Date.now();
        for (const review of res.data.reviews || []) {
          if (!review?.id || seen.has(review.id)) continue;
          seen.add(review.id);
          const at = Date.parse(review.createdAt || '');
          if (!Number.isFinite(at) || now - at > WINDOW_MS) continue;
          notifyInstitutionEvent('publicReviews', '⭐ New public review', `${review.authorName || 'Someone'} rated ${review.rating}/5: ${(review.text || '').slice(0, 120)}`, '/?view=institution-portal');
        }
        writeSeen(key, seen);
      })
      .catch(() => {
        /* offline or endpoint down: try again on the next visit */
      });
    return () => {
      cancelled = true;
    };
  }, [institution?.id, prefs?.publicReviews, userKey, instKey, notifyInstitutionEvent]);
}
