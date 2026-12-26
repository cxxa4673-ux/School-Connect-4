import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileTextArea, MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileField, MOBILE_TONES, MobileMiniStat } from '../mobile/MobileLayout';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Globe,
  MapPin,
  Phone,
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
import { InstitutionPageHead } from './InstitutionUi';
import './institutionPublicProfile.css';

const commaList = (v?: string[]): string => (v || []).join(', ');
const toArray = (v: string): string[] => v.split(',').map((s) => s.trim()).filter(Boolean);

const STATUS_CLASS: Record<string, string> = {
  off: 'ipp-status--private',
  listed: 'ipp-status--listed',
  approved: 'ipp-status--approved',
  pending: 'ipp-status--pending',
  rejected: 'ipp-status--rejected',
};

const STATUS_LABEL: Record<string, string> = {
  off: 'Private',
  listed: 'Listed',
  approved: 'Verified',
  pending: 'Review',
  rejected: 'Rejected',
};

/**
 * Institute Public Profile — redesigned with student-profile-style layout
 * but keeping the institute theme (--rg-* variables).
 *
 * Layout:
 *   • Hero — banner/logo + name + type + city + listing status badge
 *   • Stats cards — enrolled students, faculty, batches, established
 *   • About — 2–3 line description
 *   • Contact & location — address, phone, email, Google Maps link
 *   • Facilities & results — chips
 *   • Batches — fees + seats table
 *   • Listing controls — Private → Listed → Verified
 *
 * No <Panel> is used — every section is a plain <section> with custom
 * classes so the institute theme is fully controlled and never overridden
 * by .inst-portal .panel specificity.
 */
const InstitutionPublicProfile: React.FC = () => {
  const { institution, updateInstitution, currentUser } = useApp();
  const status = institution.listingStatus || 'off';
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
  /** Dismiss timer for `msg` — re-armed, never stacked. */
  const msgTimer = useRef<number | null>(null);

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
  const [uploadBusy, setUploadBusy] = useState<'banner' | ''>('');
  const [bannerMsg, setBannerMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const isMobileViewport = useIsMobileViewport();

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
      setBannerMsg({ ok: false, text: 'Upload failed. Please try again.' });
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
    // One timer: a second save must not have its confirmation blanked by the
    // first save's tick landing 4s later.
    if (msgTimer.current !== null) window.clearTimeout(msgTimer.current);
    msgTimer.current = window.setTimeout(() => setMsg(null), 4000) as unknown as number;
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
      if (msgTimer.current !== null) window.clearTimeout(msgTimer.current);
      msgTimer.current = window.setTimeout(() => setMsg(null), 5000) as unknown as number;
      return;
    }
    save(
      { listingStatus: 'pending', listingSubmittedAt: new Date().toISOString(), listingNote: undefined },
      'Request bhej di gayi — platform admin ke review ke baad VERIFIED badge mil jayega.',
    );
  };

  const setStatus = (next: 'off' | 'listed' | 'pending', noteText: string) => {
    save({ listingStatus: next }, noteText);
  };

  const readOnly = currentUser.role !== 'institution_admin';

  const t = MOBILE_TONES.institution;
  const ready: [string, boolean][] = [
    ['Full campus address', Boolean(fullAddress.trim())],
    ['District & State', Boolean(district.trim() && stateName.trim())],
    ['Phone / WhatsApp', Boolean(institution.contactPhone?.trim())],
    ['About description', Boolean(about.trim())],
    ['Cover banner image', Boolean(banner.trim())],
    ['Batch fees & seats', Object.values(fees).some((v) => v.trim()) && Object.values(seats).some((v) => v.trim())],
  ];

  const autoFacts = [
    { label: 'Enrolled students', value: String((institution.enrolledStudents || []).length) },
    { label: 'Faculty', value: `${facultyCount} teacher(s)` },
    { label: 'Batches', value: `${(institution.batches || []).length}` },
    { label: 'Established', value: institution.establishedYear ? String(institution.establishedYear) : '—' },
  ];

  return (<>{isMobileViewport && <MobileShell tone="institution">
      {msg && <div role={msg.ok?'status':'alert'} className={`sc-text-11 rounded-xl border p-2 ${msg.ok?'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400':'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400'}`}>{msg.text}</div>}
      <section className={`overflow-hidden ${t.card}`}>
        <div className="space-y-2 bg-cover bg-center p-3.5 text-[#ffffff]" style={{ backgroundColor: '#172554', backgroundImage: banner ? `linear-gradient(rgba(2,6,23,.62),rgba(2,6,23,.78)),url("${banner.replace(/["\\]/g, '')}")` : 'linear-gradient(120deg,#0f172a,#1e3a8a)' }}>
          <div className="flex items-start gap-2.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#ffffff] text-xs font-bold text-[#0f172a]">{(institution.name||'S').split(' ').filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()}</span>
            <div className="min-w-0 flex-1"><h1 className="text-sm font-bold text-[#ffffff]">{institution.name || 'Your campus'}</h1><p className="sc-text-10 text-[#e2e8f0]">{[district || institution.city, stateName].filter(Boolean).join(', ')}{institution.establishedYear ? ` · Est. ${institution.establishedYear}` : ''}</p></div>
            <span className={`shrink-0 rounded-full border px-2 py-0.5 sc-text-10 font-bold uppercase ${status === 'off' || status === 'rejected' ? 'border-[#fcd34d]/50 bg-[#451a03]/80 text-[#fde68a]' : 'border-[#6ee7b7]/50 bg-[#022c22]/80 text-[#a7f3d0]'}`}>● {status === 'approved' ? 'Verified' : status === 'pending' ? 'In review' : status === 'listed' ? 'Live' : status === 'rejected' ? 'Changes asked' : 'Private'}</span>
          </div>
          {about && <p className="line-clamp-2 sc-text-11 text-[#e2e8f0]">{about}</p>}
        </div>
        <div className="grid grid-cols-4 gap-1.5 p-2.5">{autoFacts.map((fact) => <MobileMiniStat key={fact.label} label={fact.label.replace('Enrolled students', 'Students').replace('Established', 'Est. Year')} value={fact.value.replace(' teacher(s)', '')} valueClass={t.accent} />)}</div>
      </section>
      <MobileCard className="space-y-2.5">
        <div className="flex items-start justify-between gap-2"><div><h2 className="text-sm font-bold">Directory Listing &amp; Verification</h2><p className={`sc-text-10 ${t.muted}`}>Students can discover, view fees, and send join requests.</p></div><span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 sc-text-10 font-bold text-emerald-700 dark:text-emerald-400">{ready.filter(([, ok]) => ok).length}/{ready.length} Ready</span></div>
        <div className="grid grid-cols-2 gap-1.5">{ready.map(([label, ok]) => <p key={label} className={`rounded-lg bg-[#edf0f2] px-2 py-1 sc-text-10 dark:bg-[#1d292e] ${ok ? 'text-emerald-700 dark:text-emerald-400' : t.muted}`}>{ok ? '✓' : '○'}&nbsp; {label}</p>)}</div>
        {institution.listingNote && <p className="sc-text-11 text-amber-700 dark:text-amber-400">{institution.listingNote}</p>}
        {!readOnly && <div className="flex gap-1.5">
          {status !== 'pending' && status !== 'approved' && <MobileButton variant="soft" className="flex-1 !py-2" onClick={submitForReview}>Submit for Verified Badge</MobileButton>}
          {status === 'pending' && <MobileButton variant="soft" className="flex-1 !py-2" onClick={() => setStatus('listed', 'Verification request withdrawn. The listing stays live without the badge.')}>Withdraw Request</MobileButton>}
          {status === 'off' || status === 'rejected'
            ? <MobileButton className="flex-1 !py-2" onClick={() => setStatus('listed', 'The campus is live in the directory.')}>Turn Listing ON</MobileButton>
            : <MobileButton variant="danger" className="flex-1 !bg-transparent !py-2" onClick={() => { if (window.confirm('Hide this campus from the student directory?')) setStatus('off', 'The campus is hidden from the directory.'); }}>Turn Listing OFF</MobileButton>}
        </div>}
      </MobileCard>
      {!readOnly && <MobileCard className="space-y-2">
        <h2 className="text-sm font-bold">Cover Image</h2>
        <label className={`block cursor-pointer rounded-xl border border-dashed p-3 text-center ${t.hairline} bg-[#edf0f2] dark:bg-[#1d292e]`}>
          <span className={`block text-xs font-bold ${t.accent}`}>{uploadBusy ? 'Uploading…' : banner ? 'Change cover image' : 'Add a cover image'}</span>
          <span className={`block sc-text-10 ${t.muted}`}>Tap to upload. The hero above shows it before you save.</span>
          <input type="file" accept="image/*" aria-label="Upload cover image" className="sr-only" onChange={e=>handleBannerUpload(e.target.files?.[0])} />
        </label>
        {bannerMsg && <p className={`sc-text-11 ${bannerMsg.ok?'text-emerald-600 dark:text-emerald-400':'text-rose-600 dark:text-rose-400'}`}>{bannerMsg.text}</p>}
      </MobileCard>}
      <MobileCard className="space-y-2">
        <h2 className="text-sm font-bold">About &amp; Identity</h2>
        <MobileField label="About Institute (Teaching style, batch size, tests)"><MobileTextArea aria-label="About the campus" value={about} disabled={readOnly} onChange={e=>setAbout(e.target.value)} rows={3} /></MobileField>
      </MobileCard>
      <MobileCard className="space-y-2">
        <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Contact &amp; Location</h2>{/^https?:\/\//i.test(mapLink.trim()) && <a href={mapLink.trim()} target="_blank" rel="noopener noreferrer" className={`sc-text-10 font-semibold underline ${t.accent}`}>Open Map ↗</a>}</div>
        <MobileField label="Full Campus Address"><MobileInput value={fullAddress} onChange={e=>setFullAddress(e.target.value)} disabled={readOnly} /></MobileField>
        <div className="grid grid-cols-2 gap-2"><MobileField label="District / City"><MobileInput value={district} onChange={e=>setDistrict(e.target.value)} disabled={readOnly} /></MobileField><MobileField label="State"><MobileInput value={stateName} onChange={e=>setStateName(e.target.value)} disabled={readOnly} /></MobileField></div>
        <MobileField label="Google Maps Link"><MobileInput value={mapLink} onChange={e=>setMapLink(e.target.value)} disabled={readOnly} className="w-full font-mono" /></MobileField>
        <p className={`sc-text-10 ${t.muted}`}>Phone {institution.contactPhone || 'not set'} · {institution.contactEmail || 'email not set'}. Change these in Settings.</p>
      </MobileCard>
      <MobileCard className="space-y-2">
        <h2 className="text-sm font-bold">Facilities &amp; Results Highlights</h2>
        <MobileField label="Facilities (comma-separated)"><MobileInput value={facilities} onChange={e=>setFacilities(e.target.value)} disabled={readOnly} /></MobileField>
        <div className="flex flex-wrap gap-1.5">{toArray(facilities).map((item) => <span key={item} className={`px-2 py-0.5 sc-text-10 font-semibold ${t.cardSoft} !rounded-full`}>✓ {item}</span>)}</div>
        <MobileField label="Results / Toppers Achievements (comma-separated)"><MobileInput value={results} onChange={e=>setResults(e.target.value)} disabled={readOnly} /></MobileField>
        <div className="flex flex-wrap gap-1.5">{toArray(results).map((item) => <span key={item} className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 sc-text-10 font-semibold text-amber-700 dark:text-amber-400">{item}</span>)}</div>
      </MobileCard>
      {(institution.batches||[]).length > 0 && <MobileCard className="space-y-2">
        <h2 className="text-sm font-bold">Batch Fees &amp; Seats</h2>
        {(institution.batches||[]).map(b=>(
          <div key={b.id}><p className="truncate sc-text-11 font-semibold">{b.name}</p>
            <div className="mt-1 grid grid-cols-2 gap-2"><MobileInput aria-label={`${b.name} fees`} placeholder="Fees" disabled={readOnly} value={fees[b.id]||''} onChange={e=>setFees({...fees,[b.id]:e.target.value})} /><MobileInput aria-label={`${b.name} seats`} type="number" min={1} placeholder="Seats" disabled={readOnly} value={seats[b.id]||''} onChange={e=>setSeats({...seats,[b.id]:e.target.value})} /></div>
          </div>
        ))}
      </MobileCard>}
      {!readOnly && <MobileButton full onClick={()=>save(undefined,'Public profile saved.')}>Save Public Profile</MobileButton>}
    </MobileShell>}<DesktopShell className="h-full">    <div className="ipp-root">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Public profile"
        sub="What a parent sees when they find your campus in the directory."
      />

      {readOnly ? (
        <div className="ipp-notice ipp-notice--warn" role="status">
          Sirf institute admin listing badal sakta hai — ye page aapke liye read-only hai.
        </div>
      ) : null}

      {/* HERO — banner/logo + identity + status */}
      <header className="ipp-hero">
        {banner ? (
          <img src={banner} alt="Institute banner" className="ipp-banner" />
        ) : null}
        <div className="ipp-logo">
          {institution.logo ? (
            <img src={institution.logo} alt="Institute logo" />
          ) : (
            <Globe size={24} aria-hidden="true" />
          )}
        </div>
        <div className="ipp-identity">
          <div className="ipp-eyebrow">
            <Globe size={13} aria-hidden="true" />
            <span>INSTITUTE PROFILE</span>
          </div>
          <h1>{institution.name || 'Your institute'}</h1>
          <div className="ipp-meta">
            <span>{institution.type || '—'}</span>
            <span>{institution.city || '—'}</span>
          </div>
        </div>
        <div className={`ipp-status ${STATUS_CLASS[status] || STATUS_CLASS.off}`}>
          {STATUS_LABEL[status] || STATUS_LABEL.off}
        </div>
      </header>

      {/* MISSING FIELDS NOTICE */}
      {missing.length > 0 && (
        <div className="ipp-missing">
          <AlertCircle size={14} aria-hidden="true" className="ipp-missing-icon" />
          <span className="ipp-missing-text">
            Mandatory bache hue: {missing.join(', ')}
          </span>
        </div>
      )}

      {/* STATS CARDS */}
      <div className="ipp-stats">
        {autoFacts.map((fact) => (
          <div key={fact.label} className="ipp-stat">
            <span className="ipp-stat-label">{fact.label}</span>
            <span className="ipp-stat-value">{fact.value}</span>
          </div>
        ))}
      </div>

      {/* LISTING CONTROLS */}
      <section className="ipp-section-card ipp-section">
        <div className="ipp-section-head">
          <div className="ipp-section-title">
            <span>Public listing</span>
            <span>Private &rarr; listed &rarr; verified</span>
          </div>
          <Globe size={16} aria-hidden="true" />
        </div>
        <div className="ipp-section-body">
          <p className="ipp-section-sub">
            ON karne par aapka page student directory (<span className="font-mono">?view=institutes</span>) me sabko
            dikhega — naam, city, batches, timings aur aapke dwara bhari jankari. OFF par sirf aap dekh sakte hain.
          </p>

          <div className="ipp-listing-toolbar">
            {(status === 'off' || status === 'rejected') && (
              <button
                type="button"
                className="ipp-btn ipp-btn--primary"
                onClick={() => setStatus('listed', 'Directory me live ho gaye — ab students aapko search kar sakte hain.')}
                disabled={readOnly}
              >
                <Globe size={15} aria-hidden="true" />
                <span>Directory me list karo</span>
              </button>
            )}
            {status !== 'approved' && status !== 'pending' && (
              <button type="button" className="ipp-btn ipp-btn--outline" onClick={submitForReview} disabled={readOnly}>
                <Send size={15} aria-hidden="true" />
                <span>Verified badge ke liye bhejein</span>
              </button>
            )}
            {status === 'pending' && (
              <button
                type="button"
                className="ipp-btn ipp-btn--outline"
                disabled={readOnly}
                onClick={() => setStatus('listed', 'Verification request wapas li gayi — listing live hai, badge nahi.')}
              >
                Request wapas lo
              </button>
            )}
            {(status === 'listed' || status === 'approved') && (
              <button
                type="button"
                className="ipp-btn ipp-btn--danger"
                disabled={readOnly}
                onClick={() => save({ listingStatus: 'off' }, 'Listing OFF kar di gayi — ab directory me nahi dikhegi.')}
              >
                <ToggleRight size={15} aria-hidden="true" />
                <span>Listing OFF karein</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {msg && (
        <div
          className={`ipp-msg ${msg.ok ? 'ipp-msg--ok' : 'ipp-msg--bad'}`}
          role="status"
        >
          {msg.ok ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertCircle size={14} aria-hidden="true" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="ipp-split" style={{ alignItems: 'start' }}>
        {/* LEFT COLUMN — About + Contact + Banner */}
        <div className="ipp-stack" style={{ gap: 16 }}>
          {/* About */}
          <section className="ipp-section-card ipp-section">
            <div className="ipp-section-head">
              <div className="ipp-section-title">
                <span>About</span>
                <span>2–3 line description</span>
              </div>
            </div>
            <div className="ipp-section-body">
              <div>
                <label className="ipp-form-label" htmlFor="ipp-about">
                  About (2–3 line)
                </label>
                <textarea
                  id="ipp-about"
                  className="ipp-form-control ipp-textarea"
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  rows={3}
                  maxLength={800}
                  placeholder="Jaise: Chhote batch size, roz doubt session, monthly CBT test…"
                  disabled={readOnly}
                />
              </div>
              {about && <p className="ipp-about" style={{ marginTop: 10 }}>{about}</p>}
            </div>
          </section>

          {/* Contact & Location */}
          <section className="ipp-section-card ipp-section">
            <div className="ipp-section-head">
              <div className="ipp-section-title">
                <span>Contact & location</span>
                <span>Parents ko jagah dikhne ke liye</span>
              </div>
            </div>
            <div className="ipp-section-body">
              <div className="ipp-detail-row">
                <MapPin size={16} aria-hidden="true" className="ipp-detail-icon" />
                <div className="ipp-detail-content">
                  <span className="ipp-detail-label">Full address</span>
                  <input
                    id="ipp-address"
                    className="ipp-form-control"
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    placeholder="Talwandi, Kota, Rajasthan — 324005"
                    disabled={readOnly}
                  />
                </div>
              </div>
              <div className="ipp-detail-row">
                <Phone size={16} aria-hidden="true" className="ipp-detail-icon" />
                <div className="ipp-detail-content">
                  <span className="ipp-detail-label">Phone/WhatsApp</span>
                  <span className="ipp-detail-value">{institution.contactPhone || '—'}</span>
                </div>
              </div>
              <div className="ipp-detail-row">
                <Globe size={16} aria-hidden="true" className="ipp-detail-icon" />
                <div className="ipp-detail-content">
                  <span className="ipp-detail-label">Google Maps link</span>
                  <input
                    id="ipp-maplink"
                    className="ipp-form-control"
                    value={mapLink}
                    onChange={(e) => setMapLink(e.target.value)}
                    placeholder="https://maps.google.com/... (Google Maps link copy-paste karein)"
                    disabled={readOnly}
                  />
                  {mapLink && !mapLink.startsWith('http') && (
                    <p style={{ fontSize: '11px', color: 'var(--rg-bad)', marginTop: 4 }}>
                      Sahi link daalein (https:// se shuru hone wala).
                    </p>
                  )}
                  {mapLink && mapLink.startsWith('http') && (
                    <a href={mapLink} target="_blank" rel="noopener noreferrer" className="ipp-detail-link">
                      Open in Google Maps ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Banner upload */}
          <section className="ipp-section-card ipp-section">
            <div className="ipp-section-head">
              <div className="ipp-section-title">
                <span>Institute banner</span>
                <span>Ek image — profile ke top pe dikhega</span>
              </div>
            </div>
            <div className="ipp-section-body">
              <div>
                <label className="ipp-form-label" htmlFor="ipp-banner">
                  Institute banner (ek image)
                </label>
                {banner ? (
                  <img src={banner} alt="Institute banner preview" className="ipp-banner-preview" />
                ) : null}
                <input
                  id="ipp-banner"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleBannerUpload(e.target.files?.[0])}
                  disabled={readOnly || uploadBusy === 'banner'}
                  className="ipp-file-input"
                />
                {uploadBusy === 'banner' && (
                  <p style={{ fontSize: '11px', color: 'var(--rg-muted)', marginTop: 6 }}>
                    Banner upload ho raha hai…
                  </p>
                )}
                {bannerMsg && (
                  <p
                    style={{ fontSize: '11px', marginTop: 6 }}
                    className={`ipp-form-note ${bannerMsg.ok ? 'ipp-form-note--ok' : 'ipp-form-note--bad'}`}
                  >
                    {bannerMsg.text}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN — Facilities, Results, Batches, Save */}
        <div className="ipp-stack" style={{ gap: 16 }}>
          {/* Facilities & Results */}
          <section className="ipp-section-card ipp-section">
            <div className="ipp-section-head">
              <div className="ipp-section-title">
                <span>Facilities & results</span>
                <span>Comma se alag likhein</span>
              </div>
            </div>
            <div className="ipp-section-body">
              <div>
                <label className="ipp-form-label" htmlFor="ipp-facilities">
                  Facilities
                </label>
                <input
                  id="ipp-facilities"
                  className="ipp-form-control"
                  value={facilities}
                  onChange={(e) => setFacilities(e.target.value)}
                  placeholder="Library, Doubt counter, Transport"
                  disabled={readOnly}
                />
              </div>
              <div style={{ marginTop: 14 }}>
                <label className="ipp-form-label" htmlFor="ipp-results">
                  Results / achievements
                </label>
                <input
                  id="ipp-results"
                  className="ipp-form-control"
                  value={results}
                  onChange={(e) => setResults(e.target.value)}
                  placeholder="JEE Adv 2025: 3 IIT, 41 students 99%ile+"
                  disabled={readOnly}
                />
              </div>
              {facilities && (
                <div className="ipp-chip-row" style={{ marginTop: 10 }}>
                  {toArray(facilities).map((f) => (
                    <span key={f} className="ipp-chip">
                      {f}
                    </span>
                  ))}
                </div>
              )}
              {results && (
                <div className="ipp-chip-row" style={{ marginTop: 10 }}>
                  {toArray(results).map((r) => (
                    <span key={r} className="ipp-chip">
                      {r}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Batches */}
          {(institution.batches || []).length > 0 && (
            <section className="ipp-section-card ipp-section">
              <div className="ipp-section-head">
                <div className="ipp-section-title">
                  <span>Batches</span>
                  <span>Fees + total seats</span>
                </div>
              </div>
              <div className="ipp-section-body">
                <div className="ipp-table-scroll">
                  <table className="ipp-batch-table">
                    <caption className="visually-hidden">Har batch ka fees aur total seats</caption>
                    <thead>
                      <tr>
                        <th scope="col">Batch</th>
                        <th scope="col">Schedule</th>
                        <th scope="col">Fees</th>
                        <th scope="col">Total seats</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(institution.batches || []).map((b) => (
                        <tr key={b.id}>
                          <td>
                            <span className="ipp-batch-name">{b.name}</span>
                            <span className="ipp-batch-meta">{b.schedule}</span>
                          </td>
                          <td>
                            <input
                              value={fees[b.id] ?? ''}
                              onChange={(e) => setFees((f) => ({ ...f, [b.id]: e.target.value }))}
                              placeholder="₹4500/mo"
                              maxLength={24}
                              aria-label={`Fees for ${b.name}`}
                              className="ipp-form-control"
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
                              className="ipp-form-control"
                              disabled={readOnly}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {readOnly ? null : (
            <div>
              <button
                type="button"
                className="ipp-btn ipp-btn--primary"
                onClick={() => save(undefined, 'Public-profile draft save ho gayi.')}
              >
                <Save size={15} aria-hidden="true" />
                <span>Save draft</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  </DesktopShell></>);
};

export default InstitutionPublicProfile;
