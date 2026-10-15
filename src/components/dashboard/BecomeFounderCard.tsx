import React, { useState } from 'react';
import { Building2, CircleAlert as AlertCircle, CircleCheck as CheckCircle2, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Institution } from '../../types';
import { isIndependentTeacher } from '../../lib/independentTeacher';
import { Button } from '../ui/Button';

/**
 * "Start your own institute" — the Independent Teacher's next step.
 *
 * A teacher with no institute can teach, but has no students to enrol, no
 * batches to schedule and no listing to publish: everything an institute
 * account can do, they cannot. This card is the ONE action that changes that.
 *
 * It promotes THIS account into the institute they run — the account keeps its
 * identity and its history, and gains the campus console on top of the
 * teaching desk (they become a founder). That is the same thing a person gets
 * by signing up with "Institution → Teacher / Founder", just later, without a
 * second account and without losing the students who already know them.
 */
export const BecomeFounderCard: React.FC = () => {
  const { currentUser, becomeInstituteFounder } = useApp();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<Institution['type']>('Coaching Institute');
  const [city, setCity] = useState(currentUser.city || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Only an independent teacher sees this. A founder is already an institute.
  if (!isIndependentTeacher(currentUser)) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setMsg({ ok: false, text: 'Please enter your institute name.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await becomeInstituteFounder({ name: name.trim(), type, city: city.trim() || undefined });
      setMsg({ ok: res.ok, text: res.message });
    } catch {
      setMsg({ ok: false, text: 'Could not reach the server. Please retry.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="rounded-2xl border border-amber-400/25 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/40 p-4 shadow-sm"
      aria-labelledby="become-founder-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Independent Teacher
          </p>
          <h2 id="become-founder-heading" className="mt-1 text-base font-black tracking-tight text-white">
            Aap apna institute khud chalate hain?
          </h2>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-300">
            Teaching, students, batches, fees aur public listing — sab ek hi jagah.
            Apne account ko apne institute mein badal lijiye: campus console bhi milega
            aur aapki teaching desk bhi, wahi account.
          </p>
        </div>
        {!open && (
          <Button variant="primary" onClick={() => setOpen(true)}>
            <Building2 className="h-4 w-4" aria-hidden="true" />
            Set up my institute
          </Button>
        )}
      </div>

      {open && (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label htmlFor="bf-name" className="block text-xs font-semibold text-slate-400 mb-1">
                Institute name
              </label>
              <input
                id="bf-name"
                type="text"
                maxLength={120}
                placeholder="e.g. Verma Classes"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500"
              />
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="bf-type" className="block text-xs font-semibold text-slate-400 mb-1">
                Type
              </label>
              <select
                id="bf-type"
                value={type}
                onChange={(e) => setType(e.target.value as Institution['type'])}
                className="w-full min-h-10 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500"
              >
                <option value="Coaching Institute">Coaching Institute</option>
                <option value="Tuition Center">Tuition Center</option>
                <option value="School">School</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <label htmlFor="bf-city" className="block text-xs font-semibold text-slate-400 mb-1">
                City (optional)
              </label>
              <input
                id="bf-city"
                type="text"
                maxLength={60}
                placeholder="e.g. Kota"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {msg && (
            <p
              role="status"
              className={`flex items-center gap-1.5 text-xs ${
                msg.ok ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {msg.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{msg.text}</span>
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? 'Setting up…' : 'Create my institute'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Not now
            </Button>
          </div>
        </form>
      )}
    </section>
  );
};

export default BecomeFounderCard;
