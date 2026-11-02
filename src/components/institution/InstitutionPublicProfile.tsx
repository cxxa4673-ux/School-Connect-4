import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Globe,
  Image,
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
import { InstitutionPageHead, Panel } from './InstitutionUi';
import './institutionPublicProfile.css';

const commaList = (v?: string[]): string => (v || []).join(', ');
const toArray = (v: string): string[] => v.split(',').map((s) => s.trim()).filter(Boolean);

const STATUS_CLASS: Record<string, string> = {
  off: 'institute-public-status--private',
  listed: 'institute-public-status--listed',
  approved: 'institute-public-status--approved',
  pending: 'institute-public-status--pending',
  rejected: 'institute-public-status--rejected',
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
      'Request bhej di gayi — platform admin ke review ke baad VERIFIED badge mil jayega.',
    );
  };

  const setStatus = (next: 'off' | 'listed' | 'pending', noteText: string) => {
    save({ listingStatus: next }, noteText);
  };

  const readOnly = currentUser.role !== 'institution_admin';

  const autoFacts = [
    { label: 'Enrolled students', value: String((institution.enrolledStudents || []).length) },
    { label: 'Faculty', value: `${facultyCount} teacher(s)` },
    { label: 'Batches', value: `${(institution.batches || []).length}` },
    { label: 'Established', value: institution.establishedYear ? String(institution.establishedYear) : '—' },
  ];

  return (
    <div className="institute-public-profile">
      <InstitutionPageHead
        eyebrow="Campus · School office"
        title="Public profile"
        sub="What a parent sees when they find your campus in the directory."
      />

      {readOnly ? (
        <div className="notice notice-warn" role="status">
          Sirf institute admin listing badal sakta hai — ye page aapke liye read-only hai.
        </div>
      ) : null}

      {/* HERO — banner/logo + identity + status */}
      <div className="institute-public-hero">
        {banner ? (
          <img src={banner} alt="Institute banner" className="institute-public-banner" />
        ) : null}
        <div className="institute-public-logo">
          {institution.logo ? (
            <img src={institution.logo} alt="Institute logo" />
          ) : (
            <Globe size={24} aria-hidden="true" />
          )}
        </div>
        <div className="institute-public-identity">
          <div className="institute-public-eyebrow">
            <Globe size={13} aria-hidden="true" />
            <span>INSTITUTE PROFILE</span>
          </div>
          <h1>{institution.name || 'Your institute'}</h1>
          <div className="institute-public-meta">
            <span>{institution.type || '—'}</span>
            <span>{institution.city || '—'}</span>
          </div>
        </div>
        <div className={`institute-public-status ${STATUS_CLASS[status] || STATUS_CLASS.off}`}>
          {STATUS_LABEL[status] || STATUS_LABEL.off}
        </div>
      </div>

      {/* MISSING FIELDS NOTICE */}
      {missing.length > 0 && (
        <div className="institute-public-missing">
          <AlertCircle size={14} aria-hidden="true" className="institute-public-missing-icon" />
          <span className="institute-public-missing-text">
            Mandatory bache hue: {missing.join(', ')}
          </span>
        </div>
      )}

      {/* STATS CARDS */}
      <div className="institute-public-stats">
        {autoFacts.map((fact) => (
          <div key={fact.label} className="institute-public-stat">
            <span className="institute-public-stat-label">{fact.label}</span>
            <span className="institute-public-stat-value">{fact.value}</span>
          </div>
        ))}
      </div>

      {/* LISTING CONTROLS */}
      <Panel
        title="Public listing"
        id="inst-public-listing-title"
        sub="Private → listed → verified. ON karne par aapka page student directory me sabko dikhega."
        tools={<Globe size={16} aria-hidden="true" />}
        className="institute-public-section-card"
      >
        <div className="panel-sub" style={{ margin: 0 }}>
          ON karne par aapka page student directory (<span className="font-mono">?view=institutes</span>) me sabko
          dikhega — naam, city, batches, timings aur aapke dwara bhari jankari. OFF par sirf aap dekh sakte hain.
        </div>

        <div className="institute-public-listing-toolbar">
          {(status === 'off' || status === 'rejected') && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setStatus('listed', 'Directory me live ho gaye — ab students aapko search kar sakte hain.')}
              disabled={readOnly}
            >
              <Globe size={15} aria-hidden="true" />
              <span>Directory me list karo</span>
            </button>
          )}
          {status !== 'approved' && status !== 'pending' && (
            <button type="button" className="btn btn-outline-secondary" onClick={submitForReview} disabled={readOnly}>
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
        </div>
      </Panel>

      {msg && (
        <div
          className={`institute-public-msg ${msg.ok ? 'institute-public-msg--ok' : 'institute-public-msg--bad'}`}
          role="status"
        >
          {msg.ok ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertCircle size={14} aria-hidden="true" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="inst-split" style={{ alignItems: 'start' }}>
        {/* LEFT COLUMN — About + Contact */}
        <div className="inst-stack" style={{ gap: 16 }}>
          {/* About */}
          <section className="institute-public-section-card institute-public-section">
            <div className="institute-public-section-head">
              <div className="institute-public-section-title">
                <span>About</span>
                <span>2–3 line description</span>
              </div>
            </div>
            <div className="institute-public-section-body">
              <div>
                <label className="institute-public-form-label" htmlFor="inst-public-about">
                  About (2–3 line)
                </label>
                <textarea
                  id="inst-public-about"
                  className="institute-public-form-control institute-public-textarea"
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  rows={3}
                  maxLength={800}
                  placeholder="Jaise: Chhote batch size, roz doubt session, monthly CBT test…"
                  disabled={readOnly}
                />
              </div>
              {about && <p className="institute-public-about" style={{ marginTop: 10 }}>{about}</p>}
            </div>
          </section>

          {/* Contact & Location */}
          <section className="institute-public-section-card institute-public-section">
            <div className="institute-public-section-head">
              <div className="institute-public-section-title">
                <span>Contact & location</span>
                <span>Parents ko jagah dikhne ke liye</span>
              </div>
            </div>
            <div className="institute-public-section-body">
              <div className="institute-public-detail-row">
                <MapPin size={16} aria-hidden="true" className="institute-public-detail-icon" />
                <div className="institute-public-detail-content">
                  <span className="institute-public-detail-label">Full address</span>
                  <input
                    id="inst-public-address"
                    className="institute-public-form-control"
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    placeholder="Talwandi, Kota, Rajasthan — 324005"
                    disabled={readOnly}
                  />
                </div>
              </div>
              <div className="institute-public-detail-row">
                <Phone size={16} aria-hidden="true" className="institute-public-detail-icon" />
                <div className="institute-public-detail-content">
                  <span className="institute-public-detail-label">Phone/WhatsApp</span>
                  <span className="institute-public-detail-value">{institution.contactPhone || '—'}</span>
                </div>
              </div>
              <div className="institute-public-detail-row">
                <Globe size={16} aria-hidden="true" className="institute-public-detail-icon" />
                <div className="institute-public-detail-content">
                  <span className="institute-public-detail-label">Google Maps link</span>
                  <input
                    id="inst-public-maplink"
                    className="institute-public-form-control"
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
                    <a href={mapLink} target="_blank" rel="noopener noreferrer" className="institute-public-detail-value">
                      Open in Google Maps ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Banner upload */}
          <section className="institute-public-section-card institute-public-section">
            <div className="institute-public-section-head">
              <div className="institute-public-section-title">
                <span>Institute banner</span>
                <span>Ek image — profile ke top pe dikhega</span>
              </div>
            </div>
            <div className="institute-public-section-body">
              <div>
                <label className="institute-public-form-label" htmlFor="inst-public-banner">
                  Institute banner (ek image)
                </label>
                {banner ? (
                  <img src={banner} alt="Institute banner preview" className="institute-public-banner-preview" />
                ) : null}
                <input
                  id="inst-public-banner"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleBannerUpload(e.target.files?.[0])}
                  disabled={readOnly || uploadBusy === 'banner'}
                  className="institute-public-file-input"
                />
                {uploadBusy === 'banner' && (
                  <p style={{ fontSize: '11px', color: 'var(--rg-muted)', marginTop: 6 }}>
                    Banner upload ho raha hai…
                  </p>
                )}
                {bannerMsg && (
                  <p
                    style={{ fontSize: '11px', marginTop: 6 }}
                    className={`form-note ${bannerMsg.ok ? 'is-good' : 'is-bad'}`}
                  >
                    {bannerMsg.text}
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN — Facilities, Results, Batches */}
        <div className="inst-stack" style={{ gap: 16 }}>
          {/* Facilities & Results */}
          <section className="institute-public-section-card institute-public-section">
            <div className="institute-public-section-head">
              <div className="institute-public-section-title">
                <span>Facilities & results</span>
                <span>Comma se alag likhein</span>
              </div>
            </div>
            <div className="institute-public-section-body">
              <div>
                <label className="institute-public-form-label" htmlFor="inst-public-facilities">
                  Facilities
                </label>
                <input
                  id="inst-public-facilities"
                  className="institute-public-form-control"
                  value={facilities}
                  onChange={(e) => setFacilities(e.target.value)}
                  placeholder="Library, Doubt counter, Transport"
                  disabled={readOnly}
                />
              </div>
              <div style={{ marginTop: 14 }}>
                <label className="institute-public-form-label" htmlFor="inst-public-results">
                  Results / achievements
                </label>
                <input
                  id="inst-public-results"
                  className="institute-public-form-control"
                  value={results}
                  onChange={(e) => setResults(e.target.value)}
                  placeholder="JEE Adv 2025: 3 IIT, 41 students 99%ile+"
                  disabled={readOnly}
                />
              </div>
              {facilities && (
                <div className="institute-public-chip-row" style={{ marginTop: 10 }}>
                  {toArray(facilities).map((f) => (
                    <span key={f} className="institute-public-chip">
                      {f}
                    </span>
                  ))}
                </div>
              )}
              {results && (
                <div className="institute-public-chip-row" style={{ marginTop: 10 }}>
                  {toArray(results).map((r) => (
                    <span key={r} className="institute-public-chip">
                      {r}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Batches */}
          {(institution.batches || []).length > 0 && (
            <section className="institute-public-section-card institute-public-section">
              <div className="institute-public-section-head">
                <div className="institute-public-section-title">
                  <span>Batches</span>
                  <span>Fees + total seats</span>
                </div>
              </div>
              <div className="institute-public-section-body">
                <div className="table-scroll">
                  <table className="institute-public-batch-table">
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
                            <span className="institute-public-batch-name">{b.name}</span>
                            <span className="institute-public-batch-meta">{b.schedule}</span>
                          </td>
                          <td>
                            <input
                              value={fees[b.id] ?? ''}
                              onChange={(e) => setFees((f) => ({ ...f, [b.id]: e.target.value }))}
                              placeholder="₹4500/mo"
                              maxLength={24}
                              aria-label={`Fees for ${b.name}`}
                              className="institute-public-form-control"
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
                              className="institute-public-form-control"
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
                className="btn btn-primary"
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
  );
};

export default InstitutionPublicProfile;
