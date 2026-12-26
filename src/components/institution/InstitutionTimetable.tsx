import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileSelect, MobilePillStrip, MobileInput, MobileRowCard, MOBILE_TONES } from '../mobile/MobileLayout';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { CalendarDays, Pencil, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { facultyRosterWithOwner } from '../../lib/faculty';
import { hasCampusCap } from '../../lib/designations';
import {
  slotAt,
  teacherPeriodLoad,
  type TimetableSlot,
} from '../../lib/institutionPortalData';
import { saveCsv, toCsv } from '../../lib/csv';
import { nextTimetableDay } from '../../lib/campusFamily';
import { copyTimetableDay, deleteTimetableSlot, fetchTimetable, saveTimetableSlot } from '../../services/timetableService';
import { dateInAppZone } from '../../lib/appDate';
import { displayError } from '../../lib/userFacingError';
import { Button } from '../ui/Button';
import { EmptyState, InstitutionPageHead, LoadingRows, Panel } from './InstitutionUi';

const DAYS = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
];

const PERIOD_MINUTES = 45;
const DAY_START_MINUTES = 8 * 60;

const clock = (total: number): string =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

/**
 * The period slots, with their real times.
 *
 * The old table built its own times with `8 + floor(index*50/60)` and produced
 * the same `08:50–09:35` for period 1 AND period 2 — arithmetic, not a
 * timetable. Times now come from the saved slots (the demo school seeds them)
 * and fall back to a plain 45-minute grid from 08:00.
 */
const periodRows = (slots: TimetableSlot[]) => {
  const highest = Math.max(6, ...slots.map((slot) => Number(slot.periodNo) || 0));
  return Array.from({ length: highest }, (_, index) => {
    const no = index + 1;
    const onGrid = slots.filter((slot) => Number(slot.periodNo) === no && slot.startTime);
    const start = onGrid.length ? String(onGrid[0].startTime) : clock(DAY_START_MINUTES + index * PERIOD_MINUTES);
    const end = onGrid.length && onGrid[0].endTime ? String(onGrid[0].endTime) : clock(DAY_START_MINUTES + (index + 1) * PERIOD_MINUTES);
    return { no, start, end };
  });
};

/** Subject → the template's colour token (`.subj-ma`, `.subj-en`, …). */
const SUBJECT_CLASS: Array<[RegExp, string]> = [
  [/math/i, 'subj-ma'],
  [/english/i, 'subj-en'],
  [/science|physics|chemistry|biology/i, 'subj-sc'],
  [/french/i, 'subj-fr'],
  [/hindi/i, 'subj-hi'],
  [/geograph/i, 'subj-ge'],
  [/phys(ical)?\s*ed|sport|games/i, 'subj-pe'],
  [/art/i, 'subj-ar'],
  [/music/i, 'subj-mu'],
  [/comput|information tech|\bIT\b/i, 'subj-cs'],
];

const subjectClass = (subject: string): string =>
  SUBJECT_CLASS.find(([pattern]) => pattern.test(subject))?.[1] || 'subj-cs';

interface DraftSlot {
  dayOfWeek: number;
  periodNo: number;
  subject: string;
  teacherId: string;
  teacherName: string;
  room: string;
}

/**
 * The week, per batch.
 *
 * The grid is a lookup (`slotAt`), never a scan of rendered cells: saving a
 * slot replaces the cell's content, and the same (day, period) can never hold
 * two rows because the API upserts on that key.
 *
 * Layout is the Registrar pack's Timetable screen: a coloured lesson card per
 * cell with the subject, the teacher and the room; a homeroom band across the
 * top; recess and lunch bands between the periods; today's column marked.
 * Editing is a campus-admin right (C6); everyone else reads the grid. That is
 * the same split the register uses — staff data, one writer, many readers.
 */
const InstitutionTimetable: React.FC = () => {
  const { institution, currentUser, setCurrentView } = useApp();
  const batches = institution.batches || [];
  const canEdit = hasCampusCap(currentUser, 'C6');

  const [batchId, setBatchId] = useState(() => String(batches[0]?.id || ''));
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftSlot | null>(null);
  const isMobileViewport = useIsMobileViewport();
  /** The day the phone shows, and the day a copy starts from. */
  const [day, setDay] = useState(() => {
    const today = new Date(`${dateInAppZone()}T00:00:00`).getDay();
    return today === 0 ? 1 : today;
  });
  // Escape closes the slot editor (it has no backdrop click).
  useEscapeClose(Boolean(draft), () => setDraft(null), !saving);

  const faculty = useMemo(() => facultyRosterWithOwner(institution, currentUser), [institution, currentUser]);

  const load = useCallback(async () => {
    if (!batchId) {
      setSlots([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    let result: Awaited<ReturnType<typeof fetchTimetable>>;
    try {
      result = await fetchTimetable(batchId, currentUser as unknown as Record<string, unknown>);
    } catch {
      // Otherwise the grid sat on its skeleton for the rest of the session.
      setSlots([]);
      setError('Timetable load nahi hua — server se connection nahi bana.');
      setLoading(false);
      return;
    }
    setLoading(false);
    if (!result.ok) {
      // A project that has not run the migration yet shows an empty grid with
      // the reason, not a broken screen.
      setSlots([]);
      setError(result.code === 'MIGRATION_MISSING' ? null : result.message);
      return;
    }
    setSlots(result.data || []);
  }, [batchId, currentUser]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeBatch = batches.find((batch) => String(batch.id) === batchId);
  const load_ = useMemo(() => teacherPeriodLoad(slots), [slots]);
  const periods = useMemo(() => periodRows(slots), [slots]);

  const todayIndex = useMemo(() => {
    const day = new Date(`${dateInAppZone()}T00:00:00`).getDay();
    return day === 0 ? -1 : day - 1; // Monday = 0 … Saturday = 5, Sunday = none
  }, []);

  const subjects = useMemo(() => {
    const counts = new Map<string, number>();
    for (const slot of slots) {
      const subject = String(slot.subject || '').trim();
      if (!subject) continue;
      counts.set(subject, (counts.get(subject) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [slots]);

  const team = useMemo(() => {
    const byTeacher = new Map<string, { name: string; subjects: Set<string> }>();
    for (const slot of slots) {
      const key = String(slot.teacherId || slot.teacherName || '').trim();
      if (!key) continue;
      const entry = byTeacher.get(key) || { name: String(slot.teacherName || ''), subjects: new Set<string>() };
      if (slot.teacherName) entry.name = String(slot.teacherName);
      if (slot.subject) entry.subjects.add(String(slot.subject));
      byTeacher.set(key, entry);
    }
    return [...byTeacher.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [slots]);

  const openCell = (dayOfWeek: number, periodNo: number) => {
    if (!canEdit) return;
    const existing = slotAt(slots, dayOfWeek, periodNo);
    setDraft({
      dayOfWeek,
      periodNo,
      subject: existing?.subject || '',
      teacherId: existing?.teacherId || '',
      teacherName: existing?.teacherName || '',
      room: existing?.room || '',
    });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft || !batchId) return;
    if (!draft.subject.trim()) {
      setError('Which subject is this period? A slot without one shows as a blank cell.');
      return;
    }
    setSaving(true);
    const period = periods.find((row) => row.no === draft.periodNo);
    try {
      const result = await saveTimetableSlot(
        {
          batchId,
          dayOfWeek: draft.dayOfWeek,
          periodNo: draft.periodNo,
          subject: draft.subject.trim(),
          teacherId: draft.teacherId,
          teacherName: draft.teacherName,
          room: draft.room.trim(),
          startTime: period?.start || null,
          endTime: period?.end || null,
        },
        currentUser as unknown as Record<string, unknown>,
      );
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setDraft(null);
      setNotice('Slot saved.');
      void load();
    } catch (err) {
      // Without this a throw left `saving` true for good: the Save button stayed
      // disabled and the slot could never be saved again in that session.
      setError(
        displayError(String((err as Error)?.message || err), 'Slot save nahi hua. Dobara try karein.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const nextDay = nextTimetableDay(day);
  const dayName = (value: number) => DAYS.find((item) => item.value === value)?.label || '';
  const copyDay = async () => {
    if (!canEdit || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await copyTimetableDay(batchId, day, nextDay, currentUser as unknown as Record<string, unknown>);
      if (!result.ok || !result.data) {
        setError(result.message);
        return;
      }
      const { copied, kept } = result.data;
      setNotice(
        copied
          ? `${copied} period${copied === 1 ? '' : 's'} copied to ${dayName(nextDay)}.${kept ? ` ${kept} already set there and kept.` : ''}`
          : `Nothing copied. ${dayName(nextDay)} already has these periods.`,
      );
      setDay(nextDay);
      void load();
    } catch {
      setError('The day was not copied. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };
  const copyable = canEdit && slots.some((slot) => Number(slot.dayOfWeek) === day);

  const clear = async (slot: TimetableSlot) => {
    if (!canEdit) return;
    try {
      const result = await deleteTimetableSlot(slot.id, currentUser as unknown as Record<string, unknown>);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setNotice('Slot cleared.');
      void load();
    } catch (err) {
      setError(
        displayError(String((err as Error)?.message || err), 'Slot clear nahi hua. Dobara try karein.'),
      );
    }
  };

  const t = MOBILE_TONES.institution;
  const daySlots = periods.flatMap((row) => {
    const slot = slotAt(slots, day, row.no);
    return slot?.subject ? [{ row, slot }] : [];
  });
  // The phone form is always open: untouched, it points at the first free period.
  const phoneDraft: DraftSlot = draft || {
    dayOfWeek: day,
    periodNo: periods.find((row) => !daySlots.some((item) => item.row.no === row.no))?.no || periods[0]?.no || 1,
    subject: '',
    teacherId: '',
    teacherName: '',
    room: '',
  };
  const editingSlot = daySlots.some((item) => item.row.no === phoneDraft.periodNo);

  const teacherNameFor = (teacherId: string) =>
    faculty.find((entry) => entry.id === teacherId)?.name || '';

  return (<>{isMobileViewport && <MobileShell tone="institution">
      {notice && <div role="status" className="sc-text-11 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2 text-emerald-700 dark:text-emerald-400">{notice}</div>}
      {error && <div role="alert" className="sc-text-11 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2 text-rose-700 dark:text-rose-400">{error}</div>}
      <div className="flex items-center gap-2">
        <MobileSelect aria-label="Select batch" className="w-full min-w-0 flex-1 font-bold" value={batchId} onChange={e=>{setBatchId(e.target.value);setDraft(null);}}>{batches.map(batch=><option key={batch.id} value={String(batch.id)}>{batch.name}</option>)}</MobileSelect>
        <span className={`shrink-0 rounded-lg border px-2 py-1.5 sc-text-10 font-bold ${t.accentSoft}`}>{slots.filter(slot=>slot.subject).length} periods/wk</span>
      </div>
      <MobilePillStrip items={DAYS.map(item=>({id:String(item.value),label:item.short,active:day===item.value}))} onSelect={id=>{setDay(Number(id));setDraft(null);}} />
      <div className="space-y-2">
        {daySlots.map(({row,slot})=>(
          <MobileCard key={row.no} className="flex items-center justify-between gap-2 !p-3">
            <div className="min-w-0"><h2 className="truncate text-xs font-bold">{row.start?`${row.start} · `:''}{slot.subject}</h2><p className={`truncate sc-text-10 ${t.muted}`}>{[`Period ${row.no}`, slot.teacherName, slot.room?`Room ${slot.room}`:''].filter(Boolean).join(' · ')}</p></div>
            {canEdit && <div className="flex shrink-0 gap-1.5"><MobileButton variant="soft" ariaLabel={`Edit period ${row.no}`} onClick={()=>openCell(day,row.no)}>Edit</MobileButton><MobileButton variant="danger" className="!bg-transparent" ariaLabel={`Delete period ${row.no}`} onClick={()=>void clear(slot)}>Del</MobileButton></div>}
          </MobileCard>
        ))}
        {!daySlots.length && <MobileCard><p className={`text-center text-xs ${t.muted}`}>{loading?'Loading timetable…':`No periods scheduled for ${dayName(day)}`}</p></MobileCard>}
      </div>
      {canEdit && batches.length>0 && <MobileCard className="space-y-2">
        <h2 className={`text-xs font-bold ${t.accent}`}>{editingSlot?`Edit Period ${phoneDraft.periodNo}`:'+ Add Period'} ({dayName(day)})</h2>
        <div className="flex flex-wrap gap-1.5">
          {copyable && <MobileButton variant="soft" disabled={saving} onClick={()=>void copyDay()}>Copy {dayName(day)} to {dayName(nextDay)}</MobileButton>}
          {slots.length>0 && <MobileButton variant="ghost" onClick={()=>saveCsv(`timetable-${activeBatch?.name||'batch'}.csv`, toCsv(['Day','Period','Start','End','Subject','Teacher','Room'], [...slots].sort((a,b)=>Number(a.dayOfWeek)-Number(b.dayOfWeek)||a.periodNo-b.periodNo).map(slot=>[dayName(Number(slot.dayOfWeek)),slot.periodNo,slot.startTime||'',slot.endTime||'',slot.subject,slot.teacherName||'',slot.room||''])))}>CSV ↗</MobileButton>}
        </div>
        <form className="space-y-2" onSubmit={save}>
          <div className="grid grid-cols-2 gap-2">
            <MobileInput aria-label="Subject" placeholder="Subject (e.g. Physics)" value={phoneDraft.subject} onChange={e=>setDraft({...phoneDraft,subject:e.target.value})} />
            <MobileInput aria-label="Room" placeholder="Room (e.g. 204)" value={phoneDraft.room} onChange={e=>setDraft({...phoneDraft,room:e.target.value})} />
            <MobileSelect aria-label="Period number" value={String(phoneDraft.periodNo)} onChange={e=>setDraft({...phoneDraft,periodNo:Number(e.target.value)})}>{periods.map(row=><option key={row.no} value={String(row.no)}>Period {row.no}{row.start?` · ${row.start}`:''}</option>)}</MobileSelect>
            <MobileSelect aria-label="Teacher name" value={phoneDraft.teacherId} onChange={e=>setDraft({...phoneDraft,teacherId:e.target.value,teacherName:faculty.find(entry=>entry.id===e.target.value)?.name||''})}><option value="">{phoneDraft.teacherId?'No teacher':phoneDraft.teacherName||'No teacher'}</option>{faculty.map(entry=><option key={entry.id} value={entry.id}>{entry.name}</option>)}</MobileSelect>
          </div>
          <div className="flex gap-2">{draft && <MobileButton variant="ghost" onClick={()=>setDraft(null)}>Cancel</MobileButton>}<MobileButton full type="submit" disabled={saving||!phoneDraft.subject.trim()}>{saving?'Saving…':editingSlot?'Save Period':'Add Period'}</MobileButton></div>
        </form>
      </MobileCard>}
    </MobileShell>}<DesktopShell className="h-full">    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · Academics"
        title="Timetable"
        sub="One week per batch — periods down the side, days across. Today's column is marked."
      />

      {notice ? (
        <div className="notice notice-ok" role="status">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="notice notice-bad" role="alert">
          {error}
        </div>
      ) : null}

      {batches.length === 0 ? (
        <Panel title="No batches yet" id="inst-tt-empty-title">
          <EmptyState
            icon={CalendarDays}
            title="A timetable needs a batch"
            text="Create a batch first — the grid hangs off it."
            action={
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setCurrentView('institution-batches')}
              >
                Create a batch
              </button>
            }
          />
        </Panel>
      ) : (
        <div className="inst-split" style={{ alignItems: 'start' }}>
          <Panel
            title={`Week · ${activeBatch?.name || ''}`}
            id="inst-tt-title"
            sub={canEdit ? 'Click a period to set the subject, teacher and room.' : 'Read-only — a campus admin edits the grid.'}
            flush
            tools={
              <div className="tt-controls" style={{ padding: 0 }}>
                <div className="filter-field" style={{ maxWidth: 200 }}>
                  <label className="form-label" htmlFor="tt-batch">
                    Class
                  </label>
                  <select
                    id="tt-batch"
                    className="form-select form-select-sm"
                    value={batchId}
                    onChange={(event) => setBatchId(event.target.value)}
                  >
                    {batches.map((batch) => (
                      <option key={batch.id} value={batch.id}>
                        {batch.name}
                      </option>
                    ))}
                  </select>
                </div>
                {canEdit && !isMobileViewport ? (
                  <>
                    <div className="filter-field" style={{ maxWidth: 160 }}>
                      <label className="form-label" htmlFor="tt-copy-day">Copy day</label>
                      <select id="tt-copy-day" className="form-select form-select-sm" value={day} onChange={(event) => setDay(Number(event.target.value))}>
                        {DAYS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                      </select>
                    </div>
                    <Button variant="secondary" onClick={() => void copyDay()} disabled={!copyable || saving}>Copy to {dayName(nextDay)}</Button>
                  </>
                ) : null}
              </div>
            }
          >
            {subjects.length ? (
              <ul className="tt-legend" style={{ padding: '12px 20px 0' }}>
                {subjects.map(([subject]) => (
                  <li key={subject}>
                    <span className={`subj-dot ${subjectClass(subject)}`} aria-hidden="true" />
                    {subject}
                  </li>
                ))}
              </ul>
            ) : null}

            {loading ? (
              <div style={{ padding: 16 }}>
                <LoadingRows rows={5} />
              </div>
            ) : (
              <div className="tt-frame overflow-x-auto">
                <table className="tt-table">
                  <caption className="visually-hidden">Weekly timetable for {activeBatch?.name}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="tt-corner">
                        <span className="visually-hidden">Period</span>
                      </th>
                      {DAYS.map((day, index) => (
                        <th key={day.value} scope="col" className={index === todayIndex ? 'is-today' : undefined}>
                          {day.short}
                          {index === todayIndex ? <span className="tt-today">Today</span> : null}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="tt-homeroom">
                      <th scope="row">
                        <span className="tt-period">Homeroom</span>
                        <span className="tt-time">07:45–08:00</span>
                      </th>
                      <td colSpan={DAYS.length}>
                        Registration with {activeBatch?.teacherName || 'the homeroom teacher'} ·{' '}
                        {activeBatch?.schedule || activeBatch?.name || 'class'}
                      </td>
                    </tr>
                    {periods.map((period, index) => (
                      <React.Fragment key={period.no}>
                        {index === 2 ? (
                          <tr className="tt-break">
                            <td colSpan={DAYS.length + 1}>Recess · 10:30–10:45</td>
                          </tr>
                        ) : null}
                        {index === 4 ? (
                          <tr className="tt-break">
                            <td colSpan={DAYS.length + 1}>Lunch · 12:15–12:45</td>
                          </tr>
                        ) : null}
                        <tr>
                          <th scope="row">
                            <span className="tt-period">Period {period.no}</span>
                            <span className="tt-time">
                              {period.start}–{period.end}
                            </span>
                          </th>
                          {DAYS.map((day, dayIndex) => {
                            const slot = slotAt(slots, day.value, period.no);
                            const today = dayIndex === todayIndex ? ' is-today' : '';
                            if (!slot) {
                              return (
                                <td key={`${day.value}-${period.no}`} className={`tt-cell d-${dayIndex}${today}`}>
                                  <button
                                    type="button"
                                    className="tt-free"
                                    onClick={() => openCell(day.value, period.no)}
                                    disabled={!canEdit}
                                    aria-label={`Set ${day.label} period ${period.no}`}
                                  >
                                    {canEdit ? '+ add' : 'Free'}
                                  </button>
                                </td>
                              );
                            }
                            const subject = slot.subject || 'Lesson';
                            return (
                              <td key={`${day.value}-${period.no}`} className={`tt-cell d-${dayIndex}${today}`}>
                                <div className={`tt-lesson ${subjectClass(subject)}`}>
                                  <span className="tt-subject">{subject}</span>
                                  <span className="tt-who">
                                    {slot.teacherName || teacherNameFor(slot.teacherId) || 'Unassigned'}
                                  </span>
                                  {slot.room ? <span className="tt-room">Room {slot.room}</span> : null}
                                  {canEdit ? (
                                    <span style={{ display: 'flex', gap: 4, marginTop: 2 }}>
                                      <button
                                        type="button"
                                        className="link-btn"
                                        onClick={() => openCell(day.value, period.no)}
                                        aria-label={`Edit ${day.label} period ${period.no}`}
                                      >
                                        <Pencil size={12} aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        className="link-btn"
                                        onClick={() => clear(slot)}
                                        aria-label={`Clear ${day.label} period ${period.no}`}
                                      >
                                        <Trash2 size={12} aria-hidden="true" />
                                      </button>
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <div className="inst-stack">
            <Panel title="Periods per week" id="inst-tt-load-title" sub="How the week is shared out">
              {subjects.length === 0 ? (
                <EmptyState icon={CalendarDays} title="Nothing scheduled" text="Assign a period and the load appears here." />
              ) : (
                <ul className="bar-list">
                  {subjects.map(([subject, count]) => (
                    <li key={subject}>
                      <span className="bar-label">
                        <span className={`subj-dot ${subjectClass(subject)}`} aria-hidden="true" /> {subject}
                      </span>
                      <span
                        className={`meter meter-subj ${subjectClass(subject)}`}
                        aria-hidden="true"
                      >
                        <span style={{ width: `${Math.round((count / Math.max(1, subjects[0][1])) * 100)}%` }} />
                      </span>
                      <span className="bar-value">{count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Teaching team" id="inst-tt-team-title" sub={`${team.length} teachers on this grid`}>
              {team.length === 0 ? (
                <EmptyState icon={CalendarDays} title="No lessons assigned" text="Pick a teacher in a period and they appear here." />
              ) : (
                <ul className="team-list">
                  {team.map((entry) => (
                    <li key={entry.name}>
                      <span className={`subj-dot ${subjectClass([...entry.subjects][0] || '')}`} aria-hidden="true" />
                      <span className="team-subject">{[...entry.subjects].join(', ')}</span>
                      <span className="person-name">{entry.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Teaching load" id="inst-tt-teacher-load-title" sub="Periods per teacher this week">
              {load_.length === 0 ? (
                <EmptyState icon={CalendarDays} title="Nothing scheduled" text="Assign a period and the load appears here." />
              ) : (
                <ul className="bar-list">
                  {load_.slice(0, 8).map((row) => (
                    <li key={row.teacherId}>
                      <span className="bar-label">{teacherNameFor(row.teacherId) || row.teacherId}</span>
                      <span className="meter" aria-hidden="true">
                        <span
                          style={{
                            width: `${Math.round((row.periods / Math.max(1, ...load_.map((entry) => entry.periods))) * 100)}%`,
                          }}
                        />
                      </span>
                      <span className="bar-value">{row.periods}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}

      {draft ? (
        <div className="modal fade show" style={{ display: 'block' }} role="dialog" aria-modal="true" aria-labelledby="inst-slot-title">
          <div className="modal-dialog modal-dialog-centered">
            <form className="modal-content" onSubmit={save}>
              <div className="modal-header">
                <div>
                  <h2 className="modal-title" id="inst-slot-title">
                    {DAYS.find((day) => day.value === draft.dayOfWeek)?.label} · period {draft.periodNo}
                  </h2>
                  <p className="modal-sub">Changes apply to this batch’s week only.</p>
                </div>
                <button type="button" className="icon-btn" onClick={() => setDraft(null)} aria-label="Close">
                  <X aria-hidden="true" />
                </button>
              </div>
              <div className="modal-body">
                <div className="inst-stack" style={{ gap: 12 }}>
                  <div>
                    <label className="form-label" htmlFor="slot-subject">
                      Subject
                    </label>
                    <input
                      id="slot-subject"
                      className="form-control"
                      value={draft.subject}
                      onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
                      placeholder="Physics"
                      maxLength={40}
                    />
                  </div>
                  <div>
                    <label className="form-label" htmlFor="slot-teacher">
                      Teacher
                    </label>
                    <select
                      id="slot-teacher"
                      className="form-select"
                      value={draft.teacherId}
                      onChange={(event) => {
                        const teacherId = event.target.value;
                        setDraft({ ...draft, teacherId, teacherName: teacherNameFor(teacherId) });
                      }}
                    >
                      <option value="">Unassigned</option>
                      {faculty.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label" htmlFor="slot-room">
                      Room
                    </label>
                    <input
                      id="slot-room"
                      className="form-control"
                      value={draft.room}
                      onChange={(event) => setDraft({ ...draft, room: event.target.value })}
                      placeholder="101"
                      maxLength={24}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setDraft(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  </DesktopShell></>);
};

export default InstitutionTimetable;
