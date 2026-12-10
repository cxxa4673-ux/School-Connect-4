import React, { useMemo, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileRowCard, MobileBadge, MOBILE_TONES } from '../mobile/MobileLayout';
import { GraduationCap, Search, Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { facultyRosterWithOwner } from '../../lib/faculty';
import { hasCampusCap } from '../../lib/designations';
import { useClientPage } from '../../lib/useClientPage';
import { PAGE_SIZE } from '../../lib/pageSizes';
import {
  ClientPager,
  EmptyState,
  InstitutionPageHead,
  Panel,
  RosterAvatar,
} from './InstitutionUi';

/**
 * The staff room.
 *
 * The roster is `enrolledTeachers` with the owner derived in — the same helper
 * every other surface uses, so the count here, the count on the public page and
 * the class-teacher picker can never disagree. Adding is by School-Connect ID
 * (a verified profile), removing is a roster delete; the owner's own row has
 * neither button, because a school cannot fire its founder from their own app.
 */
const InstitutionFaculty: React.FC<{ onOpenBatches: () => void }> = ({ onOpenBatches }) => {
  const {
    institution,
    currentUser,
    addTeacherToInstitution,
    removeTeacherFromInstitution,
    openDirectChat,
  } = useApp();
  const [query, setQuery] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const isMobileViewport = useIsMobileViewport();

  const canHire = hasCampusCap(currentUser, 'C4');

  const roster = useMemo(
    () => facultyRosterWithOwner(institution, currentUser),
    [institution, currentUser],
  );

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return roster;
    return roster.filter(
      (entry) =>
        entry.name.toLowerCase().includes(needle) ||
        entry.id.toLowerCase().includes(needle) ||
        entry.subject.toLowerCase().includes(needle),
    );
  }, [roster, query]);

  const staffPages = useClientPage(visible, PAGE_SIZE.staff, query);
  const paged = staffPages.visible;

  const batchLoad = useMemo(() => {
    const load = new Map<string, number>();
    for (const batch of institution.batches || []) {
      const key = String(batch.teacherId || '');
      if (!key) continue;
      load.set(key, (load.get(key) || 0) + 1);
    }
    return load;
  }, [institution.batches]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const id = teacherId.trim().toUpperCase();
    if (!id) {
      setMessage({ ok: false, text: 'Enter the faculty member’s School-Connect ID.' });
      return;
    }
    if (!id.startsWith('SC-TCH-')) {
      setMessage({ ok: false, text: 'A faculty ID looks like SC-TCH-4412.' });
      return;
    }
    setBusy(true);
    let result: Awaited<ReturnType<typeof addTeacherToInstitution>>;
    try {
      result = await addTeacherToInstitution(id);
    } catch {
      setMessage({ ok: false, text: 'The roster did not answer. Retry the add.' });
      return;
    } finally {
      setBusy(false);
    }
    setMessage({ ok: result.ok, text: result.message });
    if (result.ok) setTeacherId('');
  };

  const remove = async (id: string) => {
    setBusy(true);
    let result: Awaited<ReturnType<typeof removeTeacherFromInstitution>>;
    try {
      result = await removeTeacherFromInstitution(id);
    } catch {
      setMessage({ ok: false, text: 'The roster did not answer. Retry the removal.' });
      return;
    } finally {
      setBusy(false);
    }
    setMessage({ ok: result.ok, text: result.message });
  };

  return (<>{isMobileViewport && <MobileShell tone="institution">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold">Faculty</h1>
          <p className={`text-xs ${MOBILE_TONES.institution.muted}`}>Onboard teachers by School-Connect ID</p>
        </div>
        <MobileButton tone="institution" variant="ghost" onClick={onOpenBatches}>Batches</MobileButton>
      </header>
      {message && <div role={message.ok?'status':'alert'} className={`sc-text-11 rounded-xl border p-2 ${message.ok?'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400':'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400'}`}>{message.text}</div>}
      <MobileInput aria-label="Search faculty" placeholder="Search faculty" value={query} onChange={e=>setQuery(e.target.value)} />
      <MobileCard tone="institution">
        <h2 className="text-sm font-bold">Add faculty</h2>
        <form className="mt-2 space-y-2" onSubmit={submit}>
          <input id="faculty-id" aria-label="Teacher School-Connect ID" placeholder="SC-TCH-XXXXXX" value={teacherId} onChange={e=>setTeacherId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#131c20]" />
          <MobileButton tone="institution" full type="submit" disabled={busy}>{busy?'Adding…':'Add SC-TCH'}</MobileButton>
        </form>
      </MobileCard>
      <div className="space-y-2.5">
        {paged.map(entry=>(
          <MobileCard key={entry.id} tone="institution" className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-500/15 font-bold text-teal-600 dark:text-teal-400">{(entry.name||'T').slice(0,1).toUpperCase()}</div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5"><h2 className="truncate text-sm font-bold">{entry.name}</h2>{entry.isOwner&&<MobileBadge tone="institution">owner</MobileBadge>}</div>
              <div className={`sc-text-10 ${MOBILE_TONES.institution.muted}`}>{entry.id} · {entry.subject||'—'} · {batchLoad.get(entry.id)||0} batches</div>
            </div>
            <MobileButton tone="institution" variant="ghost" onClick={()=>remove(entry.id)}>Remove</MobileButton>
          </MobileCard>
        ))}
        {!paged.length && <MobileCard tone="institution"><p className={`text-center text-xs ${MOBILE_TONES.institution.muted}`}>No faculty match these filters.</p></MobileCard>}
      </div>
    </MobileShell>}<DesktopShell className="h-full"><div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Faculty"
        sub={`${roster.length} on the staff roster, ${batchLoad.size} carrying batch${batchLoad.size === 1 ? '' : 'es'}.`}
        actions={
          <button type="button" className="btn btn-outline-secondary" onClick={onOpenBatches}>
            <GraduationCap size={16} aria-hidden="true" />
            <span>Assign batches</span>
          </button>
        }
      />

      {canHire ? (
        <Panel title="Add faculty" id="inst-faculty-add-title" sub="Onboard by the teacher's School-Connect ID.">
          <form onSubmit={submit} className="inst-toolbar" style={{ marginBottom: 0 }}>
            <div className="inst-toolbar-grow">
              <label className="form-label" htmlFor="faculty-id">
                School-Connect ID
              </label>
              <input
                id="faculty-id"
                className="form-control"
                placeholder="SC-TCH-4412"
                value={teacherId}
                onChange={(event) => setTeacherId(event.target.value)}
                autoComplete="off"
                disabled={busy}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <UserPlus size={16} aria-hidden="true" />
              <span>{busy ? 'Adding…' : 'Add to roster'}</span>
            </button>
            {message ? (
              <p className={`form-note ${message.ok ? 'is-ok' : 'is-bad'}`} role="status">
                {message.text}
              </p>
            ) : null}
          </form>
        </Panel>
      ) : null}

      <Panel
        title="Staff roster"
        id="inst-faculty-title"
        tools={
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              aria-hidden="true"
              style={{ position: 'absolute', left: 10, top: 10, color: 'var(--rg-muted)' }}
            />
            <input
              type="search"
              className="form-control form-control-sm"
              style={{ paddingLeft: 30, minWidth: 200 }}
              placeholder="Search staff"
              aria-label="Search staff"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        }
      >
        {roster.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No faculty yet"
            text="Add a teacher by their School-Connect ID and they appear here, ready to be given a batch."
          />
        ) : visible.length === 0 ? (
          <EmptyState icon={Search} title="Nobody matches" text="Try a name, a subject or the whole ID." />
        ) : (
          <div className="table-scroll sc-mob-card-table">
            <table className="table-data">
              <caption className="visually-hidden">Faculty roster</caption>
              <thead>
                <tr>
                  <th scope="col">Faculty</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Batches</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((entry) => (
                  <tr key={entry.id}>
                    <td data-label="Faculty" className="sc-mob-td-primary">
                      <span className="person">
                        <RosterAvatar name={entry.name} src={entry.avatar || undefined} />
                        <span>
                          <span className="person-name">
                            {entry.name}
                            {entry.isOwner ? <span className="badge badge-soft"> owner</span> : null}
                          </span>
                          <span className="person-meta">{entry.id}</span>
                        </span>
                      </span>
                    </td>
                    <td data-label="Subject">{entry.subject}</td>
                    <td data-label="Batches" className="num">{batchLoad.get(entry.id) || 0}</td>
                    <td data-label="Actions" className="cell-actions sc-mob-td-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => openDirectChat(entry.id)}
                      >
                        Message
                      </button>
                      {canHire && !entry.isOwner ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => remove(entry.id)}
                          disabled={busy}
                          aria-label={`Remove ${entry.name} from the roster`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {visible.length > 0 ? <ClientPager p={staffPages} label="staff" /> : null}
      </Panel>
    </div></DesktopShell></>);
};

export default InstitutionFaculty;
