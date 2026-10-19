import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { Batch } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  newId,
  readTeacherRecords,
  todayKey,
  writeTeacherRecords,
  type LessonPlan,
} from '../../lib/teacherRecords';

/**
 * Lesson plans — the template's week board (`plans.html`).
 *
 * Five day columns, Monday to Friday. A plan is the teacher's own note for a
 * day of a batch: title, optional notes, done or not. There is no period or
 * clock time on purpose — School-Connect has no timetable model, and an
 * invented slot would be a screen full of numbers nobody entered.
 *
 * Records live in the account's classroom bucket (`sc_teacher_records_<uid>`),
 * the same one the register and the marking sheets use, so a second teacher on
 * the device starts empty and deleting the account clears it.
 */

const DAY_LABEL = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const;
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;

/** Monday of the week that contains `date`, as a local date key. */
const mondayOf = (date: Date): string => {
  const day = new Date(date);
  const weekday = day.getDay(); // 0 = Sunday
  const backToMonday = weekday === 0 ? 6 : weekday - 1;
  day.setDate(day.getDate() - backToMonday);
  return todayKey(day);
};

const addDays = (dateKey: string, days: number): string => {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return todayKey(date);
};

const dayLabel = (dateKey: string): string => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  });
};

const rangeLabel = (monday: string): string => {
  const friday = addDays(monday, 4);
  return `${dayLabel(monday)} – ${dayLabel(friday)}`;
};

interface TeacherPlansProps {
  batches: Batch[];
}

interface DraftState {
  date: string;
  title: string;
  notes: string;
  batchId: string;
}

const TeacherPlans: React.FC<TeacherPlansProps> = ({ batches }) => {
  const { currentUser } = useApp();
  const [records, setRecords] = useState(() => readTeacherRecords(currentUser.id));
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const [batchFilter, setBatchFilter] = useState('');
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [error, setError] = useState('');

  const batchName = (id: string) => batches.find((batch) => batch.id === id)?.name || 'Batch removed';
  const defaultBatch = batchFilter || batches[0]?.id || '';

  const persist = (plans: LessonPlan[]) => {
    const next = { ...records, plans };
    setRecords(next);
    writeTeacherRecords(currentUser.id, next);
  };

  const weekDays = useMemo(
    () => DAY_LABEL.map((label, index) => ({ label, date: addDays(monday, index) })),
    [monday],
  );

  const weekPlans = records.plans.filter(
    (plan) => plan.date >= monday && plan.date <= addDays(monday, 4),
  );
  const visiblePlans = batchFilter
    ? weekPlans.filter((plan) => plan.batchId === batchFilter)
    : weekPlans;
  const dayPlans = (date: string) => visiblePlans.filter((plan) => plan.date === date);
  const doneCount = visiblePlans.filter((plan) => plan.done).length;

  const openDraft = (date: string) => {
    setError('');
    setDraft({ date, title: '', notes: '', batchId: defaultBatch });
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
    persist([
      ...records.plans,
      {
        id: newId('plan'),
        batchId: draft.batchId,
        date: draft.date,
        title,
        notes: draft.notes.trim(),
        done: false,
        createdAt: new Date().toISOString(),
      },
    ]);
    setDraft(null);
    setError('');
  };

  const toggleDone = (id: string) =>
    persist(records.plans.map((plan) => (plan.id === id ? { ...plan, done: !plan.done } : plan)));

  const remove = (id: string) => persist(records.plans.filter((plan) => plan.id !== id));

  const thisWeek = mondayOf(new Date());
  const atThisWeek = monday === thisWeek;

  return (
    <div className="row g-4 align-items-start">
      <div className="col-12">
        <section className="card-desk" aria-labelledby="plans-title">
          <header className="card-desk-head">
            <div>
              <p className="card-eyebrow">Week board</p>
              <h2 id="plans-title" className="card-title">
                Lesson plans
              </h2>
              <p className="page-sub">
                {rangeLabel(monday)} · {visiblePlans.length} planned · {doneCount} done
              </p>
            </div>
            <div className="toolbar-actions">
              <label className="visually-hidden" htmlFor="plan-batch">
                Filter by batch
              </label>
              <select
                id="plan-batch"
                className="form-select form-select-sm"
                value={batchFilter}
                onChange={(event) => setBatchFilter(event.target.value)}
              >
                <option value="">All batches</option>
                {batches.map((batch) => (
                  <option key={batch.id} value={batch.id}>
                    {batch.name}
                  </option>
                ))}
              </select>
            </div>
          </header>

          <div className="toolbar toolbar-inset">
            <div className="seg seg-sm" role="group" aria-label="Change week">
              <button
                type="button"
                className="seg-btn"
                onClick={() => setMonday((current) => addDays(current, -7))}
                aria-label="Previous week"
              >
                <ChevronLeft className="ic" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="seg-btn"
                aria-pressed={atThisWeek}
                onClick={() => setMonday(thisWeek)}
              >
                This week
              </button>
              <button
                type="button"
                className="seg-btn"
                onClick={() => setMonday((current) => addDays(current, 7))}
                aria-label="Next week"
              >
                <ChevronRight className="ic" aria-hidden="true" />
              </button>
            </div>
          </div>

          {batches.length === 0 ? (
            <p className="empty-note">
              No batch yet. A lesson plan belongs to a class, so the board fills once you have one.
            </p>
          ) : (
            <div className="row g-3">
              {weekDays.map(({ label, date }, index) => {
                const plans = dayPlans(date);
                const isToday = date === todayKey();
                return (
                  <div className="col-12 col-md-6 col-xl" key={date}>
                    <article
                      className={`card-desk h-100${isToday ? ' is-today' : ''}`}
                      aria-labelledby={`day-${date}`}
                    >
                      <header className="card-desk-head">
                        <div>
                          <p className="card-eyebrow">
                            <CalendarDays className="ic" aria-hidden="true" /> {dayLabel(date)}
                            {isToday ? ' · today' : ''}
                          </p>
                          <h3 id={`day-${date}`} className="card-title">
                            <abbr title={DAY_LONG[index]}>{label}</abbr>
                          </h3>
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Add a plan for ${DAY_LONG[index]}`}
                          onClick={() => openDraft(date)}
                        >
                          <Plus className="ic" aria-hidden="true" />
                        </button>
                      </header>

                      {plans.length === 0 && draft?.date !== date && (
                        <p className="empty-note">Nothing planned.</p>
                      )}

                      {plans.length > 0 && (
                        <ul className="assign-list">
                          {plans.map((plan) => (
                            <li key={plan.id} className="assign-item">
                              <div className="assign-main">
                                <p className="assign-kicker">
                                  <span className={`chip${plan.done ? ' chip-chem' : ''}`}>
                                    {batchName(plan.batchId)}
                                  </span>
                                  {plan.done && (
                                    <span className="pill pill-returned">Done</span>
                                  )}
                                </p>
                                <p className="assign-title">{plan.title}</p>
                                {plan.notes && <p className="assign-sub">{plan.notes}</p>}
                              </div>
                              <div className="toolbar-actions">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-secondary"
                                  aria-pressed={plan.done}
                                  aria-label={`Mark ${plan.title} ${plan.done ? 'not done' : 'done'}`}
                                  onClick={() => toggleDone(plan.id)}
                                >
                                  {plan.done ? (
                                    <Undo2 className="ic" aria-hidden="true" />
                                  ) : (
                                    <Check className="ic" aria-hidden="true" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-secondary"
                                  aria-label={`Delete ${plan.title}`}
                                  onClick={() => remove(plan.id)}
                                >
                                  <Trash2 className="ic" aria-hidden="true" />
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}

                      {draft?.date === date && (
                        <div className="mt-2">
                          <label className="visually-hidden" htmlFor={`plan-title-${date}`}>
                            Plan title
                          </label>
                          <input
                            id={`plan-title-${date}`}
                            className="form-control form-control-sm"
                            placeholder="e.g. Kinematics — problem set 3"
                            autoComplete="off"
                            value={draft.title}
                            onChange={(event) =>
                              setDraft({ ...draft, title: event.target.value })
                            }
                          />
                          <label className="visually-hidden" htmlFor={`plan-notes-${date}`}>
                            Notes
                          </label>
                          <textarea
                            id={`plan-notes-${date}`}
                            className="form-control form-control-sm mt-2"
                            rows={2}
                            placeholder="Optional notes"
                            value={draft.notes}
                            onChange={(event) =>
                              setDraft({ ...draft, notes: event.target.value })
                            }
                          />
                          <label className="visually-hidden" htmlFor={`plan-batch-${date}`}>
                            Batch for this plan
                          </label>
                          <select
                            id={`plan-batch-${date}`}
                            className="form-select form-select-sm mt-2"
                            value={draft.batchId}
                            onChange={(event) =>
                              setDraft({ ...draft, batchId: event.target.value })
                            }
                          >
                            <option value="">Choose a batch</option>
                            {batches.map((batch) => (
                              <option key={batch.id} value={batch.id}>
                                {batch.name}
                              </option>
                            ))}
                          </select>
                          {error && (
                            <p className="text-danger small mt-2" role="alert">
                              {error}
                            </p>
                          )}
                          <div className="toolbar-actions mt-2">
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={saveDraft}
                            >
                              Save plan
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => {
                                setDraft(null);
                                setError('');
                              }}
                            >
                              <X className="ic" aria-hidden="true" /> Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default TeacherPlans;
