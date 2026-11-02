import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Globe,
  Image,
  Save,
  Send,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { facultyCountWithOwner } from '../../lib/faculty';
import type { Batch } from '../../types';
import { uploadImageFile } from '../../services/uploadService';
import { InstitutionPageHead, Panel } from './InstitutionUi';

const commaList = (v?: string[]): string => (v || []).join(', ');
const toArray = (v: string): string[] => v.split(',').map((s) => s.trim()).filter(Boolean);

/**
 * The ONE screen an institute admin uses to join the student-facing directory —
 * the Registrar skin.
 *
 * The panel this replaces was a dark Tailwind card. The rules below are copied
 * over verbatim, because they are the product decision, not styling:
 *
 *   • signup stays light — everything the institute ALREADY entered (name, type,
 *     city, contacts, batches, faculty) is shown here as auto-filled facts; only
 *     five things are new (About, Facilities, Results, Full address,
 *     District+State) plus fees/seats per batch and the Go-Live toggle;
 *   • nothing goes public until the platform admin approves the listing;
 *   • a SOLO TUITION gets the short form — no full address / district / state
 *     before it can be found;
 *   • three levels, never skipped: private → listed → verified.
 *
 * Copy stays exactly as it was (Hinglish included) — this port changes the
 * surfaces, not the words an admin has learnt.
 */
const InstitutionPublicProfile: React.FC = () => {
  const { institution, updateInstitution, currentUser } = useApp();
  const status = institution.listingStatus || 'off';
  /** The owner is faculty when they teach — a one-person tuition is NOT "0 teachers". */
  const facultyCount = facultyCountWithOwner(institution, currentUser);

  const [banner, setBanner] = useState(institution.banner || '');
  const [mapLink, setMapLink] = useState(institution.mapLink || '');
  const [about, setAbout] = useState(institution.about || '');
  const [facilities, setFacilities] = useState(commaList(institution.facilities));
  const [results, setResults] = useState(commaList(institution.results));
  const [fullAddress, setFullAddress] = useState(institution.fullAddress || '');
  const [district, setDistrict] = useState(institution.district || '');
  const [stateName, setStateName] = useState(institution.state || '');
  const [fees, setFees] = useState<Record<string, string>>(() =>
    Object.fromEntries((institution.batches || []).map((b) => [b.id, b.fees || ''])),
  );
  const [seats, setSeats] = useState<Record<string, string>>(() =>
    Object.fromEntries((institution.batches || []).map((b) => [b.id, b.totalSeats ? String(b.totalSeats) : ''])),
  );
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy] = useState(false);

  // Re-seed when the underlying record changes identity (account switch).
  useEffect(() => {
    setBanner(institution.banner || '');
    setMapLink(institution.mapLink || '');
    setAbout(institution.about || '');
    setFacilities(commaList(institution.facilities));
    setResults(commaList(institution.results));
    setFullAddress(institution.fullAddress || '');
    setDistrict(institution.district || '');
    setStateName(institution.state || '');
    setFees(Object.fromEntries((institution.batches || []).map((b) => [b.id, b.fees || ''])));
    setSeats(Object.fromEntries((institution.batches || []).map((b) => [b.id, b.totalSeats ? String(b.totalSeats) : ''])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  // Banner upload: one image per institute, keeps storage near-zero.
  const [uploadBusy, setUploadBusy] = useState<'logo' | 'banner' | ''>('');
  const [bannerMsg, setBannerMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleBannerUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadBusy('banner');
    setBannerMsg(null);
    try {
      const res = await uploadImageFile(file);
      if (!res.ok || !res.url) {
        setBannerMsg({ ok: false, text: res.error || 'Upload failed.' });
        return;
      }
      setBanner(res.url as string);
      setBannerMsg({ ok: true, text: 'Banner image attached — Save dabakar rakhein.' });
    } catch (err) {
      setBannerMsg({
        ok: false,
        text: 'Upload failed. Please try again.',
      });
    } finally {
      setUploadBusy('');
    }
  };

  const save = (overrides?: Partial<Parameters<typeof updateInstitution>[0]>, note?: string): boolean => {
    if (currentUser.role !== 'institution_admin') return false;
    const nextBatches: Batch[] = (institution.batches || []).map((b) => ({
      ...b,
      fees: fees[b.id]?.trim() || undefined,
      totalSeats: seats[b.id]?.trim() ? Math.max(1, Math.round(Number(seats[b.id]))) : undefined,
    }));
    updateInstitution({
      banner: banner.trim() || undefined,
      mapLink: mapLink.trim() || undefined,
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

  const isSoloTuition = institution.type === 'Tuition Center';

  const missing = useMemo(() => {
    const list: string[] = [];
    if (!institution.name?.trim()) list.push('Institute ka naam');
    if (!institution.type) list.push('Type (School/Coaching/Tuition)');
    if (!institution.city?.trim()) list.push('City');
    if (!isSoloTuition) {
      if (!district.trim()) list.push('District');
      if (!stateName.trim()) list.push('State');
      if (!fullAddress.trim()) list.push('Full address');
    }
    if (!institution.contactPhone?.trim()) list.push('Phone/WhatsApp number');
    if (!(institution.batches || []).length) list.push('Kam se kam 1 batch');
    return list;
  }, [institution, district, stateName, fullAddress, isSoloTuition]);

  const submitForReview = () => {
    if (missing.length) {
      setMsg({ ok: false, text: `Pehle ye bharo: ${missing.join(', ')}` });
      setTimeout(() => setMsg(null), 5000);
      return;
    }
    save(
      { listingStatus: 'pending', listingSubmittedAt: new Date().toISOString(), listingNote: undefined },
      'Request bhej di gayi — platform admin ke review ke baad VERIFIED badge mil jayega. Listing listing live hai.',
    );
  };

  const setStatus = (next: 'off' | 'listed' | 'pending', noteText: string) => {
    save({ listingStatus: next }, noteText);
  };

  const statusChip =
    status === 'listed' ? (
      <span className="badge badge-info">
        <Globe size={13} aria-hidden="true" /> LISTED — directory me dikhega (verified badge baad me)
      </span>
    ) : status === 'approved' ? (
      <span className="badge badge-good">
        <ShieldCheck size={13} aria-hidden="true" /> LIVE — search me visible + VERIFIED badge
      </span>
    ) : status === 'pending' ? (
      <span className="badge badge-warn">
        <Clock3 size={13} aria-hidden="true" /> Review me hai — platform admin dekh raha hai
      </span>
    ) : status === 'rejected' ? (
      <span className="badge badge-bad">
        <XCircle size={13} aria-hidden="true" /> Reject hui{institution.listingNote ? `: ${institution.listingNote}` : ''}
      </span>
    ) : (
      <span className="badge badge-soft">
        <ToggleLeft size={13} aria-hidden="true" /> Private — sirf aap dekh sakte hain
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

  const readOnly = currentUser.role !== 'institution_admin';

  return (
    <div className="inst-stack">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Public profile"
        sub="What a parent sees when they find your campus in the directory."
        actions={statusChip}
      />

      {readOnly ? (
        <div className="notice notice-warn" role="status">
          Sirf institute admin listing badal sakta hai — ye page aapke liye read-only hai.
        </div>
      ) : null}

      <Panel
        title="Public listing"
        id="inst-public-listing-title"
        sub="Private → listed → verified. ON karne par aapka page student directory me sabko dikhega."
        tools={<Globe size={16} aria-hidden="true" />}
      >
        <p className="panel-sub" style={{ marginTop: 0 }}>
          ON karne par aapka page student directory (<span className="font-mono">?view=institutes</span>) me sabko
          dikhega — naam, city, batches, timings aur aapke dwara bhari jankari. OFF par sirf aap dekh sakte hain.
        </p>

        {missing.length > 0 ? (
          <p className="form-note is-bad" role="status" style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
            <AlertCircle size={14} aria-hidden="true" style={{ flex: 'none', marginTop: 2 }} />
            <span>Mandatory bache hue: {missing.join(', ')}</span>
          </p>
        ) : null}

        <div className="inst-toolbar" style={{ marginTop: 12 }}>
          {/* THREE LEVELS: private → listed → verified. */}
          {(status === 'off' || status === 'rejected') && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setStatus('listed', 'Directory me live ho gaye — ab students aapko search kar sakte hain.')}
              disabled={busy || readOnly}
            >
              <Globe size={15} aria-hidden="true" />
              <span>Directory me list karo</span>
            </button>
          )}
          {status !== 'approved' && status !== 'pending' && (
            <button type="button" className="btn btn-outline-secondary" onClick={submitForReview} disabled={busy || readOnly}>
              <Send size={15} aria-hidden="true" />
              <span>Verified badge ke liye bhejein</span>
            </button>
          )}
          {status === 'pending' && (
            <button
              type="button"
              className="btn btn-outline-secondary"
              disabled={readOnly}
              onClick={() => setStatus('listed', 'Verification request wapas li gayi — listing live hai, badge nahi.')}
            >
              Request wapas lo
            </button>
          )}
          {(status === 'listed' || status === 'approved') && (
            <button
              type="button"
              className="btn btn-outline-danger"
              disabled={readOnly}
              onClick={() => save({ listingStatus: 'off' }, 'Listing OFF kar di gayi — ab directory me nahi dikhegi.')}
            >
              <ToggleRight size={15} aria-hidden="true" />
              <span>Listing OFF karein</span>
            </button>
          )}
          {(status === 'approved' || status === 'rejected') && (
            <span className="panel-sub" style={{ margin: 0, alignSelf: 'center' }}>
              Approved listing turant OFF ho sakti hai; dobara ON ke liye phir review bhejein.
            </span>
          )}
        </div>

        {msg ? (
          <p className={`form-note ${msg.ok ? 'is-good' : 'is-bad'}`} role="status">
            {msg.ok ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertCircle size={14} aria-hidden="true" />}
            <span>{msg.text}</span>
          </p>
        ) : null}
      </Panel>

      <div className="inst-split" style={{ alignItems: 'start' }}>
        <Panel
          title="Auto-filled — ye system me PEHLE SE hai"
          id="inst-public-auto-title"
          sub="Account, batches, enrollments aur faculty showcase se aata hai. Edit karne ke liye apne tabs use karein."
        >
          <dl className="inst-fact-list">
            {autoFacts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel
          title="Aapki taraf se — bas ye bharna hai (ek baar)"
          id="inst-public-draft-title"
          sub="Save dabate hi draft profile ban jaati hai; directory me sirf approval ke baad."
        >
          <div className="inst-stack" style={{ gap: 12 }}>
            <div>
              <label className="form-label" htmlFor="inst-public-banner">
                Institute Banner (ek image — profile ke top pe dikhega)
              </label>
              {banner ? (
                <div className="inst-stack" style={{ gap: 6 }}>
                  <img
                    src={banner}
                    alt="Institute banner preview"
                    className="banner-preview"
                    style={{ maxWidth: '100%', height: 'auto', borderRadius: 6 }}
                  />
                </div>
              ) : null}
              <input
                id="inst-public-banner"
                type="file"
                accept="image/*"
                onChange={(e) => handleBannerUpload(e.target.files?.[0])}
                disabled={readOnly || uploadBusy === 'banner'}
                className="form-control"
              />
              {uploadBusy === 'banner' && (
                <p className="form-note is-bad" style={{ fontSize: '.75rem', margin: 0 }}>
                  Banner upload ho raha hai…
                </p>
              )}
              {bannerMsg && (
                <p className={`form-note ${bannerMsg.ok ? 'is-good' : 'is-bad'}`} style={{ fontSize: '.75rem', margin: 0 }}>
                  {bannerMsg.text}
                </p>
              )}
            </div>

            <div>
              <label className="form-label" htmlFor="inst-public-maplink">
                Google Maps link (parents click karke school tak pahuchenge)
              </label>
              <input
                id="inst-public-maplink"
                className="form-control"
                value={mapLink}
                onChange={(e) => setMapLink(e.target.value)}
                placeholder="https://maps.google.com/... (Google Maps link copy-paste karein)"
                disabled={readOnly}
              />
              {mapLink && !mapLink.startsWith('http') && (
                <p className="form-note is-bad" style={{ fontSize: '.75rem', margin: 0 }}>
                  Sahi link daalein (https:// se shuru hone wala).
                </p>
              )}
            </div>

            <div>
              <label className="form-label" htmlFor="inst-public-about">
                About (2–3 line)
              </label>
              <textarea
                id="inst-public-about"
                className="form-control"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                rows={3}
                maxLength={800}
                placeholder="Jaise: Chhote batch size, roz doubt session, monthly CBT test…"
                disabled={readOnly}
              />
            </div>

            <div className="inst-grid-2">
              <div>
                <label className="form-label" htmlFor="inst-public-facilities">
                  Facilities (comma se alag)
                </label>
                <input
                  id="inst-public-facilities"
                  className="form-control"
                  value={facilities}
                  onChange={(e) => setFacilities(e.target.value)}
                  placeholder="Library, Doubt counter, Transport"
                  disabled={readOnly}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="inst-public-results">
                  Results / achievements (comma se alag)
                </label>
                <input
                  id="inst-public-results"
                  className="form-control"
                  value={results}
                  onChange={(e) => setResults(e.target.value)}
                  placeholder="JEE Adv 2025: 3 IIT, 41 students 99%ile+"
                  disabled={readOnly}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="inst-public-district">
                  District *
                </label>
                <input
                  id="inst-public-district"
                  className="form-control"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="jaise Kota"
                  disabled={readOnly}
                />
              </div>
              <div>
                <label className="form-label" htmlFor="inst-public-state">
                  State *
                </label>
                <input
                  id="inst-public-state"
                  className="form-control"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="jaise Rajasthan"
                  disabled={readOnly}
                />
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="inst-public-address">
                Full address * (parents ko jagah dikhne ke liye)
              </label>
              <input
                id="inst-public-address"
                className="form-control"
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                placeholder="Talwandi, Kota, Rajasthan — 324005"
                disabled={readOnly}
              />
            </div>

            <div>
              <p className="form-label" style={{ marginBottom: 6 }}>
                Har batch ka fees + total seats (optional, par bharne par profile strong dikhti hai)
              </p>
              {(institution.batches || []).length === 0 ? (
                <p className="form-note is-bad">Pehle Active Batches tab se kam se kam ek batch banayein.</p>
              ) : (
                <div className="table-scroll">
                  <table className="table-data table-compact">
                    <caption className="visually-hidden">Har batch ka fees aur total seats</caption>
                    <thead>
                      <tr>
                        <th scope="col">Batch</th>
                        <th scope="col">Fees</th>
                        <th scope="col">Total seats</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(institution.batches || []).map((b) => (
                        <tr key={b.id}>
                          <td>
                            <span className="person-name">{b.name}</span>
                            <span className="person-meta">{b.schedule}</span>
                          </td>
                          <td>
                            <input
                              value={fees[b.id] ?? ''}
                              onChange={(e) => setFees((f) => ({ ...f, [b.id]: e.target.value }))}
                              placeholder="₹4500/mo"
                              maxLength={24}
                              aria-label={`Fees for ${b.name}`}
                              className="form-control form-control-sm"
                              disabled={readOnly}
                            />
                          </td>
                          <td>
                            <input
                              value={seats[b.id] ?? ''}
                              onChange={(e) => setSeats((s) => ({ ...s, [b.id]: e.target.value.replace(/\D/g, '') }))}
                              placeholder="40"
                              inputMode="numeric"
                              maxLength={4}
                              aria-label={`Total seats for ${b.name}`}
                              className="form-control form-control-sm"
                              disabled={readOnly}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {!readOnly ? (
              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => save(undefined, 'Public-profile draft save ho gayi.')}
                >
                  <Save size={15} aria-hidden="true" />
                  <span>Save draft</span>
                </button>
              </div>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default InstitutionPublicProfile;
