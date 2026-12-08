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
import { Button } from '../ui/Button';
import { useIsMobilePortal } from '../layout/studentMobile/useIsMobilePortal';
import { ExploreInstitutesMobile, type InstituteCard } from './ExploreInstitutesMobile';

export const PublicInstitutesView: React.FC = () => {
  const { setCurrentView, isAuthenticated, currentUser } = useApp();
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

  const mobilePortal = useIsMobilePortal();
  if (mobilePortal) {
    const cards: InstituteCard[] = visible.map((l) => {
      const batches = l.batches || [];
      return {
        id: l.id,
        name: l.name,
        sub: locationLine([l.city, l.district, l.state]) || l.type || 'Institute',
        examTags: batches.slice(0, 3).map((b) => b.targetExam || b.name),
        extraExams: Math.max(0, batches.length - 3),
        ratingLine: null,
        fees: feesLine(batches.find((b) => b.fees)?.fees),
        phone: l.contactPhone || null,
        featured: Boolean(l.featured),
        logo: l.logo,
      };
    });
    return (
      <ExploreInstitutesMobile
        cards={cards}
        total={visible.length}
        loading={loading}
        error={error}
        query={query}
        setQuery={setQuery}
        exams={exams}
        examFilter={examFilter}
        setExamFilter={setExamFilter}
        onReload={() => void load()}
        onOpen={(id) => openInstituteProfile(id, setCurrentView as never)}
        isAuthenticated={isAuthenticated}
        onSignIn={() => setCurrentView('dashboard' as never)}
      />
    );
  }

  return (
    <div className="max-w-6xl mx-auto w-full">
      {/* Logged-out visitors get a slim brand bar instead of the app shell. */}
      {!isAuthenticated && (
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2 font-bold text-slate-100">
            <GraduationCap className="w-5 h-5 text-indigo-400" />
            School-Connect
          </div>
          <Button variant="ghost"
            onClick={() => setCurrentView('dashboard' as never)}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            Sign in / Register
          </Button>
        </div>
      )}

      <div className="text-center py-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100">
          {currentUser?.role === 'parent' ? 'Explore Institutes' : <>Apna perfect coaching{' '}<span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">khojein</span></>}
        </h1>
        <p className="text-slate-400 mt-2 text-sm max-w-xl mx-auto">
          City, exam aur batches ke hisaab se verified institutes compare karein — phir seedha Join Request bhejein.
        </p>
        <div className="max-w-xl mx-auto mt-5 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Institute ka naam, subject ya area…"
              aria-label="Search institutes"
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-500"
            />
          </div>
          <Button variant="ghost"
            onClick={load}
            className="px-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        {exams.length > 0 && (
          <div className="flex flex-wrap gap-2 justify-center mt-4">
            <Button variant="ghost"
              onClick={() => setExamFilter('')}
              className={`px-3 py-1 rounded-full text-xs font-medium border ${
                !examFilter ? 'bg-indigo-500/20 border-indigo-500/60 text-indigo-200' : 'bg-slate-900 border-slate-700 text-slate-400'
              }`} stateful>
              Sab exams
            </Button>
            {exams.map((ex) => (
              <Button variant="ghost"
                key={ex}
                onClick={() => setExamFilter(ex)}
                className={`px-3 py-1 rounded-full text-xs font-medium border ${
                  examFilter === ex ? 'bg-indigo-500/20 border-indigo-500/60 text-indigo-200' : 'bg-slate-900 border-slate-700 text-slate-400'
                }`} stateful>
                {ex}
              </Button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 text-sm text-amber-200">
          <p className="font-semibold mb-1">Directory abhi available nahi hai</p>
          <p className="text-amber-200/80">{error}</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
          <p className="text-slate-200 font-semibold">
            {listings.length === 0 ? 'Abhi koi institute listed nahi hai' : 'Is search se koi institute nahi mila'}
          </p>
          <p className="text-slate-400 text-sm mt-1">
            {listings.length === 0
              ? 'Jaise hi koi institute platform-admin se Go-Live approval legi, wo yahan dikhegi.'
              : 'Search ya exam filter badal kar dekhein.'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-slate-500 mb-3 px-1">
            <span>
              {visible.length} institute{visible.length !== 1 ? 's' : ''} · platform-verified + self-listed
            </span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visible.map((l) => (
              <Button variant="ghost"
                key={l.id}
                fullWidth
                wrap
                onClick={() => openInstituteProfile(l.id, setCurrentView as never)}
                // flex-col is not cosmetic: the shared Button is a ROW flex
                // container, so without it the card's rows (logo · batches ·
                // fees) ran side-by-side and spilled across the card border.
                className="flex-col items-stretch rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/70 p-4 transition group"
              >
                  <div className="flex items-start gap-3">
                    {l.logo ? (
                      <img
                        src={l.logo}
                        alt={`${l.name} logo`}
                        width={44}
                        height={44}
                        loading="lazy"
                        className="w-11 h-11 rounded-xl object-contain border border-slate-700"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center font-extrabold text-white text-sm">
                        {(l.name || '?').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                        <span className="truncate">{l.name}</span>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        {l.featured && (
                          <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40 flex-shrink-0">
                            ⭐ FEATURED
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">
                        {locationLine([l.city, l.district, l.state])}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {(l.batches || []).slice(0, 3).map((b) => (
                      <span key={b.id} className="text-xs px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                        {b.targetExam || b.name}
                      </span>
                    ))}
                    {(l.batches || []).length > 3 && (
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400">
                        +{(l.batches || []).length - 3}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-800 mt-3 pt-3">
                    <span className="text-xs text-slate-400">
                      {feesLine((l.batches || []).find((b) => b.fees)?.fees)}
                      {l.contactPhone ? (
                        <span className="inline-flex items-center gap-1 ml-2 text-slate-500">
                          <Phone className="w-3 h-3" /> {l.contactPhone.slice(0, 5)}…
                        </span>
                      ) : null}
                    </span>
                    <span className="text-xs font-semibold text-indigo-300 group-hover:text-indigo-200 inline-flex items-center gap-0.5">
                      Profile <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
