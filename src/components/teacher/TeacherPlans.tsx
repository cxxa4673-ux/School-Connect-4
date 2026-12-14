import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileSelect, MobileRowCard, MOBILE_TONES } from '../mobile/MobileLayout';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Batch } from '../../types';
import { useApp } from '../../context/AppContext';
import { addDaysIso, mondayOfIso } from '../../lib/appDate';
import {
  newId,
  normalisePlan,
  planLines,
  readTeacherRecords,
  todayKey,
  writeTeacherRecords,
  type LessonPlan,
  type LessonStatus,
} from '../../lib/teacherRecords';

/**
 * Lesson plans — the template's week board.
 *
 * The template (plans.html) draws five day columns, each holding lesson cards:
 * period + class chip on top, the lesson title, OBJECTIVES, RESOURCES, and a
 * footer with Edit and a taught/ready/draft state. A dashed "Add plan" closes
 * every column.
 *
 * A plan is the teacher's own note for a day of a batch. `slot` is free text
 * the teacher types ("P1 · 08:50"); nothing is assumed, because School-Connect
 * has no timetable model.
 *
 * Records live in the account's classroom bucket (`sc_teacher_records_<uid>`),
 * the same one the register and the marking sheets use.
 */

const DAYS = [
  { short: 'Mon', long: 'Monday' },
  { short: 'Tue', long: 'Tuesday' },
  { short: 'Wed', long: 'Wednesday' },
  { short: 'Thu', long: 'Thursday' },
  { short: 'Fri', long: 'Friday' },
] as const;

const STATUS_LABEL: Record<LessonStatus, string> = {
  draft: 'Draft',
  ready: 'Ready',
  taught: 'Taught',
};

/**
 * Monday of the week that contains `date`, as the SCHOOL's date key.
 *
 * Both halves used to be device-local: `date.getDay()` read the browser's
 * weekday while the key was written in IST, and `addDays` turned a date key into
 * local midnight and formatted it back through IST. On a laptop east of IST
 * (Auckland is UTC+13) that combination started the board on a Sunday and
 * shifted every column by a day; on a device in the Americas it could clip a
 * plan at the edge of the week. A week grid is a calendar fact about the campus,
 * so it is computed from the date string alone.
 */
const mondayOf = (date: Date): string => {
  const key = todayKey(date);
  return mondayOfIso(key) || key;
};

const addDays = (dateKey: string, days: number): string => addDaysIso(dateKey, days) || dateKey;

const dayLabel = (dateKey: string): string => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  });
};

const rangeLabel = (monday: string): string => `${dayLabel(monday)} – ${dayLabel(addDays(monday, 4))}`;

interface TeacherPlansProps {
  batches: Batch[];
}

interface DraftState {
  /** The day column the card is being written in. */
  date: string;
  id: string | null;
  title: string;
  slot: string;
  objectives: string;
  resources: string;
  status: LessonStatus;
  batchId: string;
}

const blankDraft = (date: string, batchId: string): DraftState => ({
  date,
  id: null,
  title: '',
  slot: '',
  objectives: '',
  resources: '',
  status: 'draft',
  batchId,
});

const draftFrom = (plan: LessonPlan): DraftState => ({
  date: plan.date,
  id: plan.id,
  title: plan.title,
  slot: plan.slot,
  objectives: plan.objectives.join('\n'),
  resources: plan.resources.join('\n'),
  status: plan.status,
  batchId: plan.batchId,
});

const TeacherPlans: React.FC<TeacherPlansProps> = ({ batches }) => {
  const { currentUser } = useApp();
  const [records, setRecords] = useState(() => readTeacherRecords(currentUser.id));
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const [batchFilter, setBatchFilter] = useState('');
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [error, setError] = useState('');
  const isMobileViewport = useIsMobileViewport();

  const batchName = (id: string) => batches.find((batch) => batch.id === id)?.name || 'Batch removed';
  const defaultBatch = batchFilter || batches[0]?.id || '';
  const planList = useMemo(() => records.plans.map(normalisePlan), [records.plans]);

  const persist = (plans: LessonPlan[]) => {
    const next = { ...records, plans };
    setRecords(next);
    writeTeacherRecords(currentUser.id, next);
  };

  const weekDays = useMemo(
    () => DAYS.map((day, index) => ({ ...day, date: addDays(monday, index) })),
    [monday],
  );

  const friday = addDays(monday, 4);
  const weekPlans = planList.filter((plan) => plan.date >= monday && plan.date <= friday);
  const visiblePlans = batchFilter ? weekPlans.filter((plan) => plan.batchId === batchFilter) : weekPlans;
  /** Card order matches the template: by period, then title. The store keeps
   *  insertion order, which is not what a teacher reading a day expects. */
  const dayPlans = (date: string) =>
    visiblePlans
      .filter((plan) => plan.date === date)
      .sort(
        (a, b) =>
          a.slot.localeCompare(b.slot, undefined, { numeric: true }) ||
          a.title.localeCompare(b.title),
      );

  const stats = {
    lessons: visiblePlans.length,
    taught: visiblePlans.filter((plan) => plan.status === 'taught').length,
    ready: visiblePlans.filter((plan) => plan.status === 'ready').length,
    draft: visiblePlans.filter((plan) => plan.status === 'draft').length,
  };

  const openDraft = (date: string) => {
    setError('');
    setDraft(blankDraft(date, defaultBatch));
  };

  const saveDraft = () => {
    if (!draft) return;
    const title = draft.title.trim();
    if (!title) {
      setError('Give the plan a title.');
      return;
    }
    if (!draft.batchId) {
      setError('Choose a batch first — a plan belongs to a class.');
      return;
    }
    const fields = {
      batchId: draft.batchId,
      date: draft.date,
      title,
      slot: draft.slot.trim(),
      objectives: planLines(draft.objectives),
      resources: planLines(draft.resources),
      status: draft.status,
    };
    if (draft.id) {
      persist(planList.map((plan) => (plan.id === draft.id ? { ...plan, ...fields } : plan)));
    } else {
      persist([
        ...planList,
        { id: newId('plan'), createdAt: new Date().toISOString(), ...fields },
      ]);
    }
    setDraft(null);
    setError('');
  };

  const remove = (id: string) => {
    persist(planList.filter((plan) => plan.id !== id));
    setDraft(null);
  };

  const today = todayKey();
  const thisWeek = mondayOf(new Date());

  const statusPill = (status: LessonStatus) => (
    <span className={`plan-status ${STATUS_LABEL[status].toLowerCase()}`}>{STATUS_LABEL[status]}</span>
  );

  /** The inline writer used for both a new plan and an edit. */
  const planForm = (state: DraftState) => (
    <form
      className="plan-card status-draft"
      onSubmit={(event) => {
        event.preventDefault();
        saveDraft();
      }}
    >
      <div className="plan-top">
        <label className="visually-hidden" htmlFor={`plan-slot-${state.date}`}>
          Period and time
        </label>
        <input
          id={`plan-slot-${state.date}`}
          className="form-control form-control-sm plan-period-input"
          placeholder="P1 · 08:50"
          value={state.slot}
          onChange={(event) => setDraft({ ...state, slot: event.target.value })}
        />
      </div>

      <label className="visually-hidden" htmlFor={`plan-title-${state.date}`}>
        Plan title
      </label>
      <input
        id={`plan-title-${state.date}`}
        className="form-control form-control-sm"
        placeholder="e.g. Rates of reaction: practical"
        autoComplete="off"
        value={state.title}
        onChange={(event) => setDraft({ ...state, title: event.target.value })}
      />

      <p className="plan-label">
        <label htmlFor={`plan-obj-${state.date}`}>Objectives</label>
      </p>
      <textarea
        id={`plan-obj-${state.date}`}
        className="form-control form-control-sm"
        rows={3}
        placeholder="One objective per line"
        value={state.objectives}
        onChange={(event) => setDraft({ ...state, objectives: event.target.value })}
      />

      <p className="plan-label">
        <label htmlFor={`plan-res-${state.date}`}>Resources</label>
      </p>
      <textarea
        id={`plan-res-${state.date}`}
        className="form-control form-control-sm"
        rows={2}
        placeholder="One resource per line"
        value={state.resources}
        onChange={(event) => setDraft({ ...state, resources: event.target.value })}
      />

      <div className="plan-form-row">
        <label className="visually-hidden" htmlFor={`plan-batch-${state.date}`}>
          Batch for this plan
        </label>
        <select
          id={`plan-batch-${state.date}`}
          className="form-select form-select-sm"
          value={state.batchId}
          onChange={(event) => setDraft({ ...state, batchId: event.target.value })}
        >
          <option value="">Choose a batch</option>
          {batches.map((batch) => (
            <option key={batch.id} value={batch.id}>
              {batch.name}
            </option>
          ))}
        </select>

        <label className="visually-hidden" htmlFor={`plan-status-${state.date}`}>
          Status
        </label>
        <select
          id={`plan-status-${state.date}`}
          className="form-select form-select-sm"
          value={state.status}
          onChange={(event) => setDraft({ ...state, status: event.target.value as LessonStatus })}
        >
          <option value="draft">Draft</option>
          <option value="ready">Ready</option>
          <option value="taught">Taught</option>
        </select>
      </div>

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <div className="plan-form-actions">
        <button type="submit" className="btn btn-sm btn-primary">
          Save plan
        </button>
        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={() => {
            setDraft(null);
            setError('');
          }}
        >
          <X className="ic" aria-hidden="true" /> Cancel
        </button>
      </div>
    </form>
  );

  return (<>{isMobileViewport && <MobileShell tone="teacher">
      <header className="space-y-1">
        <h1 className="text-lg font-bold">Lesson Plans</h1>
        <p className={`text-xs ${MOBILE_TONES.teacher.muted}`}>{stats.lessons} lesson{stats.lessons===1?'':'s'} this week · {stats.taught} taught · {stats.ready} ready · {stats.draft} draft</p>
      </header>
      <div className="flex items-center justify-between gap-2">
        <MobileButton tone="teacher" variant="ghost" onClick={()=>setMonday(addDays(monday, -7))}>← Week</MobileButton>
        <span className="sc-text-11 font-semibold">Week of {monday}</span>
        <MobileButton tone="teacher" variant="ghost" onClick={()=>setMonday(addDays(monday, 7))}>Week →</MobileButton>
      </div>
      <MobileSelect aria-label="Filter by batch" value={batchFilter} onChange={e=>setBatchFilter(e.target.value)}>
        <option value="">All batches</option>
        {batches.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </MobileSelect>
      {error && <p role="status" className="sc-text-11 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2 text-rose-600 dark:text-rose-400">{error}</p>}
      {draft && <MobileCard tone="teacher">{planForm(draft)}</MobileCard>}
      {weekDays.map(day=>{
        const dayPlansFor = dayPlans(day.date);
        return (
          <MobileCard key={day.date} tone="teacher">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold">{day.long}</div>
              <MobileButton tone="teacher" variant="ghost" onClick={()=>openDraft(day.date)}>Add lesson</MobileButton>
            </div>
            <div className="mt-2 space-y-2">
              {dayPlansFor.length ? dayPlansFor.map((plan: LessonPlan)=>(
                draft?.id === plan.id ? <React.Fragment key={plan.id}>{planForm(draft)}</React.Fragment> : (
                  <div key={plan.id} className={`rounded-xl border ${MOBILE_TONES.teacher.hairline} p-2.5`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{plan.slot ? `${plan.slot} · ` : ''}{batchName(plan.batchId)}</div>
                        <h3 className="truncate text-xs font-bold">{plan.title}</h3>
                      </div>
                      <span className={`sc-text-10 shrink-0 rounded-full px-2 py-0.5 font-semibold ${plan.status==='taught'?'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400':plan.status==='ready'?'bg-amber-500/15 text-amber-700 dark:text-amber-300':`bg-[#e4dac7]/70 dark:bg-[#2c3832]/80 ${MOBILE_TONES.teacher.muted}`}`}>{plan.status}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <MobileButton tone="teacher" variant="ghost" onClick={()=>setDraft(draftFrom(plan))}>Edit</MobileButton>
                      <MobileButton tone="teacher" variant="ghost" onClick={()=>remove(plan.id)}>Delete</MobileButton>
                    </div>
                  </div>
                )
              )) : <p className={`sc-text-11 text-center ${MOBILE_TONES.teacher.muted}`}>No lessons planned.</p>}
            </div>
          </MobileCard>
        );
      })}
    </MobileShell>}<DesktopShell className="h-full"><div className="gb-stack">
      <div className="toolbar plan-toolbar">
        <ul className="plan-stats" aria-label="This week">
          <li>
            <strong>{stats.lessons}</strong> {stats.lessons === 1 ? 'lesson' : 'lessons'}
          </li>
          <li>
            <span className="sdot sdot-taught" aria-hidden="true" />
            <strong>{stats.taught}</strong> taught
          </li>
          <li>
            <span className="sdot sdot-ready" aria-hidden="true" />
            <strong>{stats.ready}</strong> ready
          </li>
          <li>
            <span className="sdot sdot-draft" aria-hidden="true" />
            <strong>{stats.draft}</strong> drafts
          </li>
        </ul>

        <div className="plan-toolbar-right">
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => {
              setDraft(null);
              setError('');
              setMonday((current) => addDays(current, -7));
            }}
            aria-label="Previous week"
          >
            <ChevronLeft className="ic" aria-hidden="true" />
          </button>
          <span className="plan-week">{rangeLabel(monday)}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            aria-pressed={monday === thisWeek}
            onClick={() => {
              setDraft(null);
              setError('');
              setMonday(thisWeek);
            }}
          >
            This week
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => {
              setDraft(null);
              setError('');
              setMonday((current) => addDays(current, 7));
            }}
            aria-label="Next week"
          >
            <ChevronRight className="ic" aria-hidden="true" />
          </button>
          <label className="visually-hidden" htmlFor="plan-batch">
            Filter by batch
          </label>
          <select
            id="plan-batch"
            className="form-select form-select-sm"
            value={batchFilter}
            onChange={(event) => {
              setDraft(null);
              setError('');
              setBatchFilter(event.target.value);
            }}
          >
            <option value="">All classes</option>
            {batches.map((batch) => (
              <option key={batch.id} value={batch.id}>
                {batch.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {batches.length === 0 ? (
        <section className="card-desk">
          <p className="empty-note">
            No batch yet. A lesson plan belongs to a class, so the board fills once you have one.
          </p>
        </section>
      ) : (
        <div className="board-wrap">
          <div className="board">
            {weekDays.map(({ short, long, date }) => {
              const plans = dayPlans(date);
              const isToday = date === today;
              return (
                <section className={`day-col${isToday ? ' is-today' : ''}`} key={date} aria-label={long}>
                  <header className="day-head">
                    <h2 className="day-name">
                      {long}
                      <span className="day-date">{dayLabel(date)}</span>
                    </h2>
                    {isToday && <span className="today-badge">Today</span>}
                    <span className="day-count">
                      {plans.length} {plans.length === 1 ? 'lesson' : 'lessons'}
                    </span>
                  </header>

                  <div className="day-cards">
                    {plans.map((plan) =>
                      draft?.id === plan.id ? (
                        <React.Fragment key={plan.id}>{planForm(draft)}</React.Fragment>
                      ) : (
                        <article
                          key={plan.id}
                          className={`plan-card status-${plan.status}`}
                          aria-labelledby={`plan-${plan.id}`}
                        >
                          <div className="plan-top">
                            {plan.slot && <span className="plan-period">{plan.slot}</span>}
                            <span className="chip chip-sci">
                              <span className="chip-dot" aria-hidden="true" />
                              {batchName(plan.batchId)}
                            </span>
                          </div>
                          <h3 className="plan-title" id={`plan-${plan.id}`}>
                            {plan.title}
                          </h3>
                          {plan.objectives.length > 0 && (
                            <>
                              <p className="plan-label">Objectives</p>
                              <ul className="plan-obj">
                                {plan.objectives.map((objective, index) => (
                                  <li key={`${plan.id}-obj-${index}`}>{objective}</li>
                                ))}
                              </ul>
                            </>
                          )}
                          {plan.resources.length > 0 && (
                            <>
                              <p className="plan-label">Resources</p>
                              <ul className="plan-res">
                                {plan.resources.map((resource, index) => (
                                  <li key={`${plan.id}-res-${index}`}>{resource}</li>
                                ))}
                              </ul>
                            </>
                          )}
                          <div className="plan-foot">
                            <button
                              type="button"
                              className="plan-edit"
                              aria-label={`Edit ${plan.title}`}
                              onClick={() => {
                                setError('');
                                setDraft(draftFrom(plan));
                              }}
                            >
                              <Pencil className="ic" aria-hidden="true" />
                              Edit
                            </button>
                            {statusPill(plan.status)}
                          </div>
                        </article>
                      ),
                    )}

                    {draft && draft.id === null && draft.date === date
                      ? planForm(draft)
                      : !(draft?.id && plans.some((plan) => plan.id === draft.id)) && (
                          <button
                            type="button"
                            className="plan-add"
                            aria-label={`Add a plan for ${long}`}
                            /* One composer at a time: opening a second day
                               used to replace the first draft and throw away
                               whatever had been typed without a word. */
                            disabled={draft !== null}
                            title={
                              draft ? 'Finish or cancel the open plan first' : undefined
                            }
                            onClick={() => openDraft(date)}
                          >
                            <Plus className="ic" aria-hidden="true" />
                            Add plan
                          </button>
                        )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {draft?.id && (
        <div className="plan-edit-actions">
          <button
            type="button"
            className="btn btn-sm btn-outline"
            aria-label={`Delete ${draft.title}`}
            onClick={() => remove(draft.id as string)}
          >
            <Trash2 className="ic" aria-hidden="true" /> Delete this plan
          </button>
        </div>
      )}

      <p className="visually-hidden" aria-live="polite">
        {stats.lessons} lesson{stats.lessons === 1 ? '' : 's'} planned this week. <CalendarDays className="ic" aria-hidden="true" />
      </p>
    </div></DesktopShell></>);
};

export default TeacherPlans;
