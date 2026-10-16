/**
 * Institution Dashboard → "🌐 Public Profile" tab.
 *
 * The ONE screen an institute admin uses to join the student-facing directory.
 * Design rule agreed with the owner: signup stays as light as it is today —
 * the data an institute ALREADY entered (name, type, city, contacts, batches,
 * faculty) is shown here as auto-filled facts, and only five things are new
 * (About, Facilities, Results, Full address, District+State) plus fees/seats
 * per batch and the Go-Live toggle. Nothing goes public until the platform
 * admin approves the listing.
 */
import React from 'react';
import { Globe, Save, Send, ShieldCheck, Clock3, XCircle, ToggleLeft, ToggleRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { facultyCountWithOwner } from '../../lib/faculty';
import type { Batch } from '../../types';
// Shared button vocabulary (usability audit issue 3).
import { Button } from '../ui/Button';

const commaList = (v?: string[]): string => (v || []).join(', ');
const toArray = (v: string): string[] =>
  v.split(',').map((s) => s.trim()).filter(Boolean);

export const PublicProfilePanel: React.FC = () => {
  const { institution, updateInstitution, currentUser } = useApp();
  const status = institution.listingStatus || 'off';
  /**
   * The faculty showcase count.
   *
   * The owner is faculty when they teach — a one-person tuition is NOT
   * "0 teachers" on its own public page.
   */
  const facultyCount = facultyCountWithOwner(institution, currentUser);

  // Editable draft — seeded from whatever the institute already has.
  const [about, setAbout] = React.useState(institution.about || '');
  const [facilities, setFacilities] = React.useState(commaList(institution.facilities));
  const [results, setResults] = React.useState(commaList(institution.results));
  const [fullAddress, setFullAddress] = React.useState(institution.fullAddress || '');
  const [district, setDistrict] = React.useState(institution.district || '');
  const [stateName, setStateName] = React.useState(institution.state || '');
  // Per-batch fees/seats drafts, keyed by batch id.
  const [fees, setFees] = React.useState<Record<string, string>>(() =>
    Object.fromEntries((institution.batches || []).map((b) => [b.id, b.fees || '']))
  );
  const [seats, setSeats] = React.useState<Record<string, string>>(() =>
    Object.fromEntries((institution.batches || []).map((b) => [b.id, b.totalSeats ? String(b.totalSeats) : '']))
  );
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);

  // Re-seed when the underlying record changes identity (account switch).
  React.useEffect(() => {
    setAbout(institution.about || '');
    setFacilities(commaList(institution.facilities));
    setResults(commaList(institution.results));
    setFullAddress(institution.fullAddress || '');
    setDistrict(institution.district || '');
    setStateName(institution.state || '');
    setFees(Object.fromEntries((institution.batches || []).map((b) => [b.id, b.fees || ''])));
    setSeats(Object.fromEntries((institution.batches || []).map((b) => [b.id, b.totalSeats ? String(b.totalSeats) : ''])));
  }, [currentUser.id]);

  const save = (overrides?: Partial<Parameters<typeof updateInstitution>[0]>, note?: string): boolean => {
    if (currentUser.role !== 'institution_admin') return false;
    const nextBatches: Batch[] = (institution.batches || []).map((b) => ({
      ...b,
      fees: fees[b.id]?.trim() || undefined,
      totalSeats: seats[b.id]?.trim() ? Math.max(1, Math.round(Number(seats[b.id]))) : undefined,
    }));
    updateInstitution({
      about: about.trim(),
      facilities: toArray(facilities),
      results: toArray(results),
      fullAddress: fullAddress.trim(),
      district: district.trim(),
      state: stateName.trim(),
      batches: nextBatches,
      ...overrides,
    });
    if (note) setMsg({ ok: true, text: note });
    setTimeout(() => setMsg(null), 4000);
    return true;
  };

  /**
   * Mandatory checklist the directory cannot work without.
   *
   * A SOLO TUITION gets the SHORT form: it runs from a room or a small
   * centre, and it must not be forced to publish a "full address", a district
   * and a state before it can be found. Name, type, city, phone and one batch
   * are enough — the rest is optional for a tuition, mandatory for a school.
   */
  const isSoloTuition = institution.type === 'Tuition Center';
  const missing: string[] = [];
  if (!institution.name?.trim()) missing.push('Institute ka naam');
  if (!institution.type) missing.push('Type (School/Coaching/Tuition)');
  if (!institution.city?.trim()) missing.push('City');
  if (!isSoloTuition) {
    if (!district.trim()) missing.push('District');
    if (!stateName.trim()) missing.push('State');
    if (!fullAddress.trim()) missing.push('Full address');
  }
  if (!institution.contactPhone?.trim()) missing.push('Phone/WhatsApp number');
  if (!(institution.batches || []).length) missing.push('Kam se kam 1 batch');

  const submitForReview = () => {
    if (missing.length) {
      setMsg({ ok: false, text: `Pehle ye bharo: ${missing.join(', ')}` });
      setTimeout(() => setMsg(null), 5000);
      return;
    }
    save(
      { listingStatus: 'pending', listingSubmittedAt: new Date().toISOString(), listingNote: undefined },
      'Request bhej di gayi — platform admin ke review ke baad VERIFIED badge mil jayega. Listing listing live hai.'
    );
  };

  const setStatus = (next: 'off' | 'listed' | 'pending', noteText: string) => {
    save({ listingStatus: next }, noteText);
  };

  const statusChip =
    status === 'listed' ? (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-300 bg-indigo-500/10 border border-indigo-500/40 px-2 py-1 rounded-md">
        <Globe className="w-3.5 h-3.5" /> LISTED — directory me dikhega (verified badge baad me)
      </span>
    ) : status === 'approved' ? (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/40 px-2 py-1 rounded-md">
        <ShieldCheck className="w-3.5 h-3.5" /> LIVE — search me visible + VERIFIED badge
      </span>
    ) : status === 'pending' ? (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/40 px-2 py-1 rounded-md">
        <Clock3 className="w-3.5 h-3.5" /> Review me hai — platform admin dekh raha hai
      </span>
    ) : status === 'rejected' ? (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-300 bg-rose-500/10 border border-rose-500/40 px-2 py-1 rounded-md">
        <XCircle className="w-3.5 h-3.5" /> Reject hui{institution.listingNote ? `: ${institution.listingNote}` : ''}
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 bg-slate-800 border border-slate-700 px-2 py-1 rounded-md">
        <ToggleLeft className="w-3.5 h-3.5" /> Private — sirf aap dekh sakte hain
      </span>
    );

  const autoFacts: Array<[string, string]> = [
    ['Naam', institution.name || '—'],
    ['Type', institution.type || '—'],
    ['School-Connect ID', institution.schoolConnectId || '—'],
    ['City', institution.city || '—'],
    ['Phone/WhatsApp', institution.contactPhone || '—'],
    ['Contact email', institution.contactEmail || '—'],
    ['Established', institution.establishedYear ? String(institution.establishedYear) : '—'],
    ['Batches', `${(institution.batches || []).length} (timing ke saath)`],
    ['Faculty showcase', `${facultyCount} teacher(s)`],
    ['Enrolled students', `${(institution.enrolledStudents || []).length}`],
  ];

  const inputCls =
    'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

  return (
    <div className="space-y-4">
      {/* Status + Go-Live controls */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-bold text-slate-100 text-sm inline-flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-400" /> Public listing
          </h3>
          {statusChip}
        </div>
        <p className="text-xs text-slate-400 mt-2">
          ON karne par aapka page student directory ({' '}<span className="font-mono">?view=institutes</span>) me sabko dikhega — naam, city,
          batches, timings aur aapke dwara bhari jankari. OFF par sirf aap dekh sakte hain.
        </p>
        {missing.length > 0 && (
          <p className="text-xs text-amber-300 mt-2 flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
            Mandatory bache hue: {missing.join(', ')}
          </p>
        )}
        <div className="flex gap-2 mt-3 flex-wrap">
          {/* THREE LEVELS: private → listed → verified.
              A tuition puts ITSELF in the directory ('listed') — it is never
              hidden; the platform's endorsement (the VERIFIED badge) is a
              separate, later step. */}
          {(status === 'off' || status === 'rejected') && (
            <Button
              variant="primary"
              onClick={() => setStatus('listed', 'Directory me live ho gaye — ab students aapko search kar sakte hain.')}
              disabled={busy}
            >
              <Globe className="w-3.5 h-3.5" /> Directory me list karo
            </Button>
          )}
          {status !== 'approved' && status !== 'pending' && (
            <Button variant="secondary" onClick={submitForReview} disabled={busy}>
              <Send className="w-3.5 h-3.5" /> Verified badge ke liye bhejein
            </Button>
          )}
          {status === 'pending' && (
            <Button
              variant="secondary"
              onClick={() => setStatus('listed', 'Verification request wapas li gayi — listing live hai, badge nahi.')}
            >
              Request wapas lo
            </Button>
          )}
          {(status === 'listed' || status === 'approved') && (
            <Button
              variant="secondary"
              onClick={() => save({ listingStatus: 'off' }, 'Listing OFF kar di gayi — ab directory me nahi dikhegi.')}
            >
              <ToggleRight className="w-3.5 h-3.5 text-emerald-400" /> Listing OFF karein
            </Button>
          )}
          {(status === 'approved' || status === 'rejected') && (
            <span className="text-xs text-slate-500 self-center">
              Approved listing turant OFF ho sakti hai; dobara ON ke liye phir review bhejein.
            </span>
          )}
        </div>
        {msg && (
          <p className={`text-xs mt-2 flex items-center gap-1.5 ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
            {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />} {msg.text}
          </p>
        )}
      </div>

      {/* AUTO section — already in the system */}
      <div className="rounded-2xl bg-slate-900 border border-emerald-500/30 p-4">
        <h3 className="font-bold text-slate-100 text-sm mb-1">🟢 Auto-filled — ye system me PEHLE SE hai</h3>
        <p className="text-xs text-slate-500 mb-3">Account, batches, enrollments aur faculty showcase se aata hai. Edit karne ke liye apne tabs use karein.</p>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5">
          {autoFacts.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 border-b border-slate-800/60 py-1">
              <span className="text-xs text-slate-400">{k}</span>
              <span className="text-xs font-semibold text-slate-200 text-right truncate">{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* NEW fields — the only five blocks the admin fills */}
      <div className="rounded-2xl bg-slate-900 border border-amber-500/30 p-4 space-y-3">
        <div>
          <h3 className="font-bold text-slate-100 text-sm">🟡 Aapki taraf se — bas ye bharna hai (ek baar)</h3>
          <p className="text-xs text-slate-500">Save dabate hi draft profile ban jaati hai; directory me sirf approval ke baad.</p>
        </div>
        <label className="block">
          <span className="text-xs text-slate-400">About (2–3 line)</span>
          <textarea
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            rows={3}
            maxLength={800}
            placeholder="Jaise: Chhote batch size, roz doubt session, monthly CBT test…"
            className={`mt-1 ${inputCls}`}
          />
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-slate-400">Facilities (comma se alag)</span>
            <input value={facilities} onChange={(e) => setFacilities(e.target.value)} placeholder="Library, Doubt counter, Transport" className={`mt-1 ${inputCls}`} />
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">Results / achievements (comma se alag)</span>
            <input value={results} onChange={(e) => setResults(e.target.value)} placeholder="JEE Adv 2025: 3 IIT, 41 students 99%ile+" className={`mt-1 ${inputCls}`} />
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">District *</span>
            <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="jaise Kota" className={`mt-1 ${inputCls}`} />
          </label>
          <label className="block">
            <span className="text-xs text-slate-400">State *</span>
            <input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="jaise Rajasthan" className={`mt-1 ${inputCls}`} />
          </label>
        </div>
        <label className="block">
          <span className="text-xs text-slate-400">Full address * (parents ko jagah dikhne ke liye)</span>
          <input value={fullAddress} onChange={(e) => setFullAddress(e.target.value)} placeholder="Talwandi, Kota, Rajasthan — 324005" className={`mt-1 ${inputCls}`} />
        </label>

        <div>
          <span className="text-xs text-slate-400">Har batch ka 💰 fees + 🪑 total seats (optional, par bharne par profile strong dikhti hai)</span>
          <div className="mt-1.5 space-y-1.5">
            {(institution.batches || []).length === 0 && (
              <p className="text-xs text-amber-300">Pehle Active Batches tab se kam se kam ek batch banayein.</p>
            )}
            {(institution.batches || []).map((b) => (
              <div key={b.id} className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-slate-300 flex-1 min-w-[160px] truncate">
                  {b.name} <span className="text-slate-500">· {b.schedule}</span>
                </span>
                <input
                  value={fees[b.id] ?? ''}
                  onChange={(e) => setFees((f) => ({ ...f, [b.id]: e.target.value }))}
                  placeholder="₹4500/mo"
                  maxLength={24}
                  aria-label={`Fees for ${b.name}`}
                  className="w-28 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-indigo-500"
                />
                <input
                  value={seats[b.id] ?? ''}
                  onChange={(e) => setSeats((s) => ({ ...s, [b.id]: e.target.value.replace(/\D/g, '') }))}
                  placeholder="40"
                  inputMode="numeric"
                  maxLength={4}
                  aria-label={`Total seats for ${b.name}`}
                  className="w-16 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-indigo-500"
                />
              </div>
            ))}
          </div>
        </div>

        <Button variant="primary" onClick={() => save(undefined, 'Public-profile draft save ho gayi.')}>
          <Save className="w-3.5 h-3.5" /> Save draft
        </Button>
      </div>
    </div>
  );
};
