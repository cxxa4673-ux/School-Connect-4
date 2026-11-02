/**
 * PUBLIC Institute Directory — `?view=institutes`.
 *
 * Who sees this: EVERYONE. A logged-in student/parent/teacher from the sidebar,
 * and a logged-out visitor deep-linking straight from Google (App.tsx renders
 * this view BEFORE the login gate for exactly that case).
 *
 * Data comes from GET /api/institutions/public — ONLY platform-approved
 * institutes, sanitised (no contact email, no student roster). Honest states:
 * a not-configured backend says so, an empty directory says so, and no fake
 * institute is ever invented to make the page look busy.
 */
import React from 'react';
import { Search, Phone, ShieldCheck, ChevronRight, RefreshCw, GraduationCap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchPublicInstitutions } from '../../services/discoveryService';
import { demoInstituteListings } from '../../lib/demoInstitutes';
import type { PublicInstitutionListing } from '../../types';
import { useSEOMeta } from '../../lib/seo';
import {
  openInstituteProfile,
  locationLine,
  feesLine,
  collectExams,
} from './discoveryHelpers';

export const PublicInstitutesView: React.FC = () => {
  const { setCurrentView, isAuthenticated } = useApp();
  const [listings, setListings] = React.useState<PublicInstitutionListing[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [examFilter, setExamFilter] = React.useState('');

  // Discoverability is the whole point of this screen.
  useSEOMeta({
    title: 'Coaching, Schools & Tuition Institutes khojein | School-Connect',
    description:
      'Apne sheher me verified coaching institutes, schools aur tuition centres compare karein — batches, timings, faculty aur fees ke saath. School-Connect Institute Directory.',
    keywords: 'coaching near me, best coaching institute, tuition centre, school directory, JEE NEET coaching, School-Connect',
    ogTitle: 'School-Connect Institute Directory',
    ogDescription: 'Verified coaching institutes, schools aur tuition centres — ek jagah compare karein.',
    ogType: 'website',
    ogUrl: typeof window !== 'undefined' ? window.location.href : undefined,
  });

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    // DEMO: the directory is server-backed (RLS keeps other institutes private),
    // so a demo session — which has no server session — could only show "not
    // available". The demo school builds its own listing in the browser.
    const demo = demoInstituteListings();
    if (demo) {
      setListings(demo);
      setLoading(false);
      return;
    }
    try {
      const res = await fetchPublicInstitutions();
      if (res.ok && res.data) setListings(res.data.institutions);
      else setError(res.message || 'Directory load nahi ho payi.');
    } catch {
      // A public directory must say "could not load" rather than spin forever
      // on a visitor's first impression of the site.
      setError('Directory load nahi ho payi — server se connection nahi bana.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const exams = React.useMemo(() => collectExams(listings), [listings]);
  const q = query.trim().toLowerCase();
  const visible = listings
    .filter((l) => {
      if (examFilter && !(l.batches || []).some((b) => b.targetExam === examFilter)) return false;
      if (!q) return true;
      const hay = `${l.name} ${l.city} ${l.district || ''} ${l.state || ''} ${l.type} ${l.about || ''} ${(l.batches || [])
        .map((b) => `${b.name} ${b.targetExam || ''}`)
        .join(' ')}`.toLowerCase();
      return hay.includes(q);
    })
    // Featured institutes pin to the top (platform admin sets them), then A-Z.
    .sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a.name.localeCompare(b.name));

  return (
    <div className="max-w-6xl mx-auto w-full">
      {/* Logged-out visitors get a slim brand bar instead of the app shell. */}
      {!isAuthenticated && (
        <div className="flex items-center justify-between mb-5">
          <p className="flex items-center gap-2 card-title mb-0">
            <GraduationCap className="ic" aria-hidden="true" />
            School-Connect
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setCurrentView('dashboard' as never)}
          >
            Sign in / Register
          </button>
        </div>
      )}

      <section className="page-head">
        <div className="page-head-text">
          <p className="eyebrow">Explore institutes</p>
          <h1 className="page-title">Apna perfect coaching khojein</h1>
          <p className="lede">
            City, exam aur batches ke hisaab se verified institutes compare karein — phir seedha Join
            Request bhejein.
          </p>
        </div>
      </section>

      <section className="card-desk">
        <div className="toolbar">
          <div className="toolbar-field toolbar-grow" style={{ maxWidth: 520 }}>
            <label className="toolbar-label" htmlFor="inst-search">
              Search institutes
            </label>
            <div className="relative">
              <Search
                className="ic absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
                style={{ position: 'absolute', left: '.75rem', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                id="inst-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Institute ka naam, subject ya area…"
                className="form-control"
                style={{ paddingLeft: '2.1rem' }}
              />
            </div>
          </div>
          <button type="button" className="btn btn-outline" onClick={load} title="Refresh">
            <RefreshCw className={`ic${loading ? ' animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
        {exams.length > 0 && (
          <div className="seg mt-3">
            <button
              type="button"
              className="seg-btn"
              aria-pressed={!examFilter}
              onClick={() => setExamFilter('')}
            >
              Sab exams
            </button>
            {exams.map((ex) => (
              <button
                key={ex}
                type="button"
                className="seg-btn"
                aria-pressed={examFilter === ex}
                onClick={() => setExamFilter(ex)}
              >
                {ex}
              </button>
            ))}
          </div>
        )}
      </section>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 class-card animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <section className="card-desk">
          <p className="card-title">Directory abhi available nahi hai</p>
          <p className="gb-note">{error}</p>
          <button type="button" className="btn btn-outline btn-sm mt-3" onClick={load}>
            <RefreshCw className="ic" aria-hidden="true" />
            Phir try karein
          </button>
        </section>
      ) : visible.length === 0 ? (
        <section className="card-desk">
          <p className="card-title">
            {listings.length === 0
              ? 'Abhi koi institute listed nahi hai'
              : 'Is search se koi institute nahi mila'}
          </p>
          <p className="gb-note">
            {listings.length === 0
              ? 'Jaise hi koi institute platform-admin se Go-Live approval legi, wo yahan dikhegi.'
              : 'Search ya exam filter badal kar dekhein.'}
          </p>
        </section>
      ) : (
        <>
          <p className="gb-note mb-3 px-1">
            {visible.length} institute{visible.length !== 1 ? 's' : ''} · platform-verified +
            self-listed
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visible.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => openInstituteProfile(l.id, setCurrentView as never)}
                className="class-card p-3 text-start"
              >
                <div className="flex items-start gap-3">
                  {l.logo ? (
                    <img
                      src={l.logo}
                      alt={`${l.name} logo`}
                      width={44}
                      height={44}
                      loading="lazy"
                      className="w-11 h-11 rounded-xl object-contain"
                      style={{ border: '1px solid var(--line)' }}
                    />
                  ) : (
                    <span
                      className="w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0"
                      style={{ background: 'var(--brand-soft)', color: 'var(--brand-ink)' }}
                      aria-hidden="true"
                    >
                      {(l.name || '?').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="class-title mb-0 flex items-center gap-1.5">
                      <span className="truncate">{l.name}</span>
                      <ShieldCheck className="ic shrink-0" aria-hidden="true" />
                    </p>
                    <p className="gb-note mb-0 truncate">
                      {locationLine([l.city, l.district, l.state])}
                    </p>
                  </div>
                  {l.featured && <span className="chip chip-chem shrink-0">Featured</span>}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {(l.batches || []).slice(0, 3).map((b) => (
                    <span key={b.id} className="pill">
                      {b.targetExam || b.name}
                    </span>
                  ))}
                  {(l.batches || []).length > 3 && (
                    <span className="pill">+{(l.batches || []).length - 3}</span>
                  )}
                </div>
                <div
                  className="flex items-center justify-between mt-3 pt-3"
                  style={{ borderTop: '1px solid var(--line-soft)' }}
                >
                  <span className="gb-note">
                    {feesLine((l.batches || []).find((b) => b.fees)?.fees)}
                    {l.contactPhone ? (
                      <span className="inline-flex items-center gap-1 ml-2">
                        <Phone className="ic" aria-hidden="true" /> {l.contactPhone.slice(0, 5)}…
                      </span>
                    ) : null}
                  </span>
                  <span className="link-more">
                    Profile <ChevronRight className="ic" aria-hidden="true" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
