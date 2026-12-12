/**
 * PUBLIC Institute Profile — `?view=institute-profile&ins=<id>`.
 *
 * One approved institute as the world sees it: cover, verified badge, stats,
 * About / Faculty / Batches & Fees / Reviews tabs, and the two actions that
 * make discovery useful — a Join Request (logged-in students/parents; the
 * institute's admin approves it) and a WhatsApp enquiry (anyone, no session).
 *
 * Everything comes from GET /api/institutions/public/detail — an unapproved or
 * unlisted institute 404s here, which is the point.
 */
import React from 'react';
import { formatAppDate } from '../../lib/appDate';
import { useEscapeClose } from '../../lib/useEscapeClose';
import { userFacingMessage } from '../../lib/userFacingError';
import { MapPin, Phone, ShieldCheck, GraduationCap, CalendarDays, ArrowLeft, Share2, Hand, Star, MessageCircle, CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { roleToMobileTone, MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { fetchPublicInstitutionDetail, sendJoinRequest, postInstitutionReview } from '../../services/discoveryService';
import { demoInstituteListings, demoInstituteReviews } from '../../lib/demoInstitutes';
import type { InstitutionReview, PublicInstitutionListing } from '../../types';
import { useSEOMeta } from '../../lib/seo';
import { openInstitutesDirectory, readInstituteParam, locationLine, feesLine, waEnquiryLink, starsOf, averageRating } from './discoveryHelpers';
import { Button } from '../ui/Button';

type TabKey = 'about' | 'faculty' | 'batches' | 'reviews';

export const PublicInstituteProfileView: React.FC = () => {
  const { setCurrentView, isAuthenticated, currentUser } = useApp();
  const insId = readInstituteParam();
  const [inst, setInst] = React.useState<PublicInstitutionListing | null>(null);
  const [reviews, setReviews] = React.useState<InstitutionReview[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [tab, setTab] = React.useState<TabKey>('about');

  // Join-request form state
  const [joinOpen, setJoinOpen] = React.useState(false);
  const [joinMsg, setJoinMsg] = React.useState('');
  const [joinState, setJoinState] = React.useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string }>({ kind: 'idle' });
  // Escape closes the sheet — a keyboard user who opened it had no way out but
  // hunting the Cancel button. Not while the request is in flight.
  useEscapeClose(joinOpen, () => {
    if (joinState.kind !== 'busy') setJoinOpen(false);
  });

  // Review form state
  const [myRating, setMyRating] = React.useState(0);
  const [myText, setMyText] = React.useState('');
  const [reviewState, setReviewState] = React.useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string }>({ kind: 'idle' });
  const isMobileViewport = useIsMobileViewport();
  const tone = roleToMobileTone(isAuthenticated ? currentUser?.role : 'student');

  useSEOMeta(
    inst
      ? {
          title: `${inst.name} — ${inst.city} | School-Connect Institute Profile`,
          description: inst.about || `${inst.name}, ${locationLine([inst.city, inst.district, inst.state])}. Batches, timings aur faculty — School-Connect par verified profile.`,
          keywords: `${inst.name}, coaching ${inst.city}, ${inst.type}, admission ${inst.city}`,
          ogTitle: `${inst.name} · ${inst.city}`,
          ogDescription: inst.about || 'Verified institute profile on School-Connect.',
          ogType: 'website',
          ogUrl: typeof window !== 'undefined' ? window.location.href : undefined,
        }
      : {
          title: 'Institute Profile | School-Connect',
          description: 'Verified institute profile on the School-Connect directory.',
          ogType: 'website',
        }
  );

  const load = React.useCallback(async () => {
    const id = readInstituteParam();
    if (!id) {
      setError('Koi institute chuna nahi gaya — pehle directory se ek profile kholein.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    // DEMO: same rule as the directory — the demo rows live in this browser.
    const demo = demoInstituteListings()?.find((listing) => listing.id === id);
    if (demo) {
      setInst(demo);
      setReviews(demoInstituteReviews(id) || []);
      setLoading(false);
      return;
    }
    try {
      const res = await fetchPublicInstitutionDetail(id);
      if (res.ok && res.data) {
        setInst(res.data.institution);
        setReviews(res.data.reviews);
      } else {
        setError(res.message || 'Profile load nahi hui.');
      }
    } catch {
      setError('Profile load nahi hui — server se connection nahi bana.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const avg = averageRating(reviews.map((r) => r.rating));

  const alreadyHere = Boolean(
    isAuthenticated && inst && (currentUser.institutionId || '').toUpperCase() === (inst.schoolConnectId || '').toUpperCase()
  );
  const canJoin = isAuthenticated && (currentUser.role === 'student' || currentUser.role === 'parent');
  const canReview = alreadyHere && (currentUser.role === 'student' || currentUser.role === 'parent');

  const submitJoin = async () => {
    if (!inst) return;
    setJoinState({ kind: 'busy' });
    let res: Awaited<ReturnType<typeof sendJoinRequest>>;
    try {
      res = await sendJoinRequest(inst.id, joinMsg.trim(), { id: currentUser.id, email: currentUser.email, role: currentUser.role });
    } catch (err) {
      /**
       * A throw left the sheet stuck on "Bhej rahe hain…" for good (and, with the
       * Escape guard keyed on `busy`, trapped the person in it).
       */
      setJoinState({
        kind: 'error',
        msg: userFacingMessage(String((err as Error)?.message || err), 'Request nahi bhej paye — connection check karke dobara try karein.'),
      });
      return;
    }
    if (res.ok) {
      setJoinState({ kind: 'done', msg: res.message || 'Request bhej di gayi — institute approve karega to aap enrol ho jaoge.' });
      setJoinOpen(false);
    } else {
      setJoinState({ kind: 'error', msg: res.message });
    }
  };

  const submitReview = async () => {
    if (!inst || !myRating || myText.trim().length < 10) {
      setReviewState({ kind: 'error', msg: 'Star chunein aur kam se kam 10 akshar likhein.' });
      return;
    }
    setReviewState({ kind: 'busy' });
    let res: Awaited<ReturnType<typeof postInstitutionReview>>;
    try {
      res = await postInstitutionReview(inst.id, myRating, myText.trim(), { id: currentUser.id, email: currentUser.email, role: currentUser.role });
    } catch (err) {
      setReviewState({
        kind: 'error',
        msg: userFacingMessage(String((err as Error)?.message || err), 'Review save nahi hua — connection check karke dobara try karein.'),
      });
      return;
    }
    if (res.ok) {
      setReviewState({ kind: 'done', msg: 'Review save ho gaya. Shukriya!' });
      setMyText('');
      setMyRating(0);
      load();
    } else {
      setReviewState({ kind: 'error', msg: res.message });
    }
  };

  const shareProfile = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) await navigator.share({ title: inst?.name || 'Institute', url });
      else {
        await navigator.clipboard.writeText(url);
        setReviewState({ kind: 'done', msg: 'Link copy ho gaya!' });
      }
    } catch {
      /* user cancelled the sheet — nothing to say */
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto w-full" aria-busy="true">
        <div className="h-40 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
        <div className="h-24 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse mt-4" />
      </div>
    );
  }

  if (error || !inst) {
    return (
      <div className="max-w-2xl mx-auto w-full text-center py-10">
        <XCircle className="w-10 h-10 text-rose-400 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-100">Profile nahi khul saki</h2>
        <p className="text-sm text-slate-400 mt-1">{error}</p>
        <Button variant="ghost"
          onClick={() => openInstitutesDirectory(setCurrentView as never)}
          className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Directory par wapas
        </Button>
      </div>
    );
  }

  const initials = (inst.name || '?').slice(0, 2).toUpperCase();
  const batches = inst.batches || [];

  return (<>
    {isMobileViewport && (
      <MobileShell tone={tone}>
        <MobileCard tone={tone} className="space-y-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold">{inst.name}</h2>
            <MobileBadge tone={tone}>{inst.verified !== false ? 'Verified' : 'Self-listed'}</MobileBadge>
          </div>
          <p className={`sc-text-10 ${MOBILE_TONES[tone].muted}`}>{locationLine([inst.city, inst.district, inst.state])}{inst.contactPhone ? ` · ${inst.contactPhone}` : ''} · {inst.type}</p>
          <div className="flex flex-wrap gap-2">
            {canJoin && !alreadyHere && <MobileButton tone={tone} variant="solid" onClick={() => { setJoinOpen(true); setJoinState({ kind: 'idle' }); }}>Join</MobileButton>}
            {inst.contactPhone && <MobileButton tone={tone} variant="ghost" onClick={() => { window.open(waEnquiryLink(inst.contactPhone, inst.name, isAuthenticated ? currentUser.name : undefined), '_blank', 'noopener'); }}>WhatsApp</MobileButton>}
            <MobileButton tone={tone} variant="ghost" onClick={shareProfile}>Share</MobileButton>
            <MobileButton tone={tone} variant="ghost" onClick={() => openInstitutesDirectory(setCurrentView as never)}>Directory</MobileButton>
          </div>
          {alreadyHere && <p className="sc-text-11 text-emerald-500">Aap isi institute ke enrolled account hain.</p>}
          <p className="sc-text-11">{reviews.length} reviews · {batches.length} batches{inst.establishedYear ? ` · ${new Date().getFullYear() - inst.establishedYear} saal` : ''}</p>
        </MobileCard>
        <MobilePillStrip items={[{ id: 'about', label: 'About', active: tab === 'about' }, { id: 'faculty', label: 'Faculty', active: tab === 'faculty' }, { id: 'batches', label: 'Batches & Fees', active: tab === 'batches' }, { id: 'reviews', label: `Reviews (${reviews.length})`, active: tab === 'reviews' }]} onSelect={(id) => setTab(id as TabKey)} />
        {tab === 'about' && (
          <MobileCard tone={tone}>
            <MobileSectionTitle tone={tone}>About</MobileSectionTitle>
            <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>{inst.about || 'Contact the institute for more information.'}</p>
          </MobileCard>
        )}
        {tab === 'faculty' && (
          <MobileCard tone={tone}>
            <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>Ye institute apne dashboard ke Faculty Showcase me jo teachers add karta hai, wahin yahan publicly dikhte hain.</p>
            <p className="mt-2 sc-text-11">Faculty details is profile par publish nahi ki gayi hain.</p>
          </MobileCard>
        )}
        {tab === 'batches' && (
          <>
            {batches.map((b) => (
              <MobileRowCard key={b.id || b.name} tone={tone} title={b.name} sub={`${b.targetExam || ''} · ${feesLine(b.fees)}`} />
            ))}
          </>
        )}
        {tab === 'reviews' && (
          <>
            {reviews.map((r) => (
              <MobileRowCard key={r.id} tone={tone} title={`${r.rating} ★`} sub={r.text || ''} right={<MobileBadge tone={tone}>{r.authorName || 'Student'} ✔ verified {r.authorRole}</MobileBadge>} />
            ))}
            {canReview ? (
            <MobileCard tone={tone} className="space-y-2">
              <p className="text-sm font-bold">Write a review</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <MobileButton key={n} tone={tone} variant={myRating >= n ? 'solid' : 'ghost'} onClick={() => setMyRating(n)}>{n}★</MobileButton>
                ))}
              </div>
              <textarea value={myText} onChange={(e) => setMyText(e.target.value)} rows={3} placeholder="Share your experience (10+ characters)" className="w-full rounded-xl border border-slate-200 bg-transparent p-2 sc-text-11 dark:border-slate-700" />
              {reviewState.msg && <p className="sc-text-11">{reviewState.msg}</p>}
              <MobileButton tone={tone} variant="solid" onClick={() => void submitReview()} disabled={reviewState.kind === 'busy'}>Submit review</MobileButton>
            </MobileCard>
            ) : (
              <p className={`sc-text-11 ${MOBILE_TONES[tone].muted}`}>Sirf isi institute ke enrolled students/parents hi review de sakte hain — isliye saare reviews verified hote hain.</p>
            )}
          </>
        )}
        {joinOpen && (
          <MobileCard tone={tone} className="space-y-2">
            <p className="text-sm font-bold">Join Request — {inst.name}</p>
            <textarea value={joinMsg} onChange={(e) => setJoinMsg(e.target.value)} rows={3} placeholder="Message for the institute (optional)" className="w-full rounded-xl border border-slate-200 bg-transparent p-2 sc-text-11 dark:border-slate-700" />
            {joinState.msg && <p className="sc-text-11">{joinState.msg}</p>}
            <div className="flex gap-2">
              <MobileButton tone={tone} variant="solid" onClick={() => void submitJoin()} disabled={joinState.kind === 'busy'}>Send request</MobileButton>
              <MobileButton tone={tone} variant="ghost" onClick={() => setJoinOpen(false)}>Cancel</MobileButton>
            </div>
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="max-w-5xl mx-auto w-full">
      <Button variant="ghost"
        onClick={() => openInstitutesDirectory(setCurrentView as never)}
        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 mb-3"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Directory
      </Button>

      {/* Cover */}
      <div className="relative h-36 sm:h-44 rounded-2xl overflow-hidden border border-slate-800 bg-gradient-to-br from-blue-900 via-purple-900 to-pink-900">
        {inst.banner ? (
          <img
            src={inst.banner}
            alt={`${inst.name} campus banner`}
            width={1200}
            height={176}
            className="absolute inset-0 w-full h-full object-cover opacity-60"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-4xl tracking-[0.4em] opacity-40">🏫 📚 🎓</div>
        )}
      </div>

      {/* Head */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-10 px-1 sm:px-4 relative">
        {inst.logo ? (
          <img
            src={inst.logo}
            alt={`${inst.name} logo`}
            width={80}
            height={80}
            className="w-20 h-20 rounded-2xl object-contain border-4 border-slate-950"
          />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 border-4 border-slate-950 flex items-center justify-center text-xl font-extrabold text-white">
            {initials}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-100 flex items-center gap-2 flex-wrap">
            {inst.name}
            {/* The VERIFIED badge is the PLATFORM's endorsement. A tuition that
                listed itself is visible and searchable — it just does not
                carry the badge until the platform admin approves it. */}
            {inst.verified !== false && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/40 px-2 py-0.5 rounded-md">
                <ShieldCheck className="w-3 h-3" /> VERIFIED
              </span>
            )}
            {inst.verified === false && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-300 bg-slate-700/40 border border-slate-600/60 px-2 py-0.5 rounded-md">
                <ShieldCheck className="w-3 h-3" /> LISTED
              </span>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
            <MapPin className="w-3.5 h-3.5" /> {locationLine([inst.city, inst.district, inst.state])}
            {inst.contactPhone && (
              <span className="inline-flex items-center gap-1">
                · <Phone className="w-3.5 h-3.5" /> {inst.contactPhone}
              </span>
            )}
            <span> · {inst.type}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canJoin && !alreadyHere && (
            <Button variant="ghost"
              onClick={() => { setJoinOpen(true); setJoinState({ kind: 'idle' }); }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Hand className="w-4 h-4" /> Join Request
            </Button>
          )}
          {inst.contactPhone && (
            <a
              href={waEnquiryLink(inst.contactPhone, inst.name, isAuthenticated ? currentUser.name : undefined)}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp enquiry
            </a>
          )}
          <Button variant="ghost"
            aria-label="Share institute profile"
            onClick={shareProfile}
            className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Share2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Join feedback lines */}
      {alreadyHere && (
        <p className="mt-3 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2 inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" /> Aap isi institute ke enrolled account hain.
        </p>
      )}
      {joinState.kind === 'done' && (
        <p className="mt-3 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3 py-2">
          {joinState.msg}
        </p>
      )}
      {joinState.kind === 'error' && (
        <p className="mt-3 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">{joinState.msg}</p>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 text-center">
          <b className="text-lg bg-gradient-to-r from-indigo-400 to-pink-400 bg-clip-text text-transparent">
            {avg ? `${avg.toFixed(1)} ★` : 'Naya'}
          </b>
          <span className="block text-xs text-slate-400 mt-0.5">{reviews.length} review{reviews.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 text-center">
          <b className="text-lg bg-gradient-to-r from-indigo-400 to-pink-400 bg-clip-text text-transparent">{inst.totalStudents || batches.reduce((a, b) => a + (b.studentCount || 0), 0) || '—'}</b>
          <span className="block text-xs text-slate-400 mt-0.5">Students</span>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 text-center">
          <b className="text-lg bg-gradient-to-r from-indigo-400 to-pink-400 bg-clip-text text-transparent">{batches.length}</b>
          <span className="block text-xs text-slate-400 mt-0.5">Batches</span>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3 text-center">
          <b className="text-lg bg-gradient-to-r from-indigo-400 to-pink-400 bg-clip-text text-transparent">
            {inst.establishedYear ? `${new Date().getFullYear() - inst.establishedYear} saal` : '—'}
          </b>
          <span className="block text-xs text-slate-400 mt-0.5">Experience</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-800 mt-6 mb-4 overflow-x-auto">
        {([
          ['about', 'About'],
          ['faculty', 'Faculty'],
          ['batches', 'Batches & Fees'],
          ['reviews', `Reviews (${reviews.length})`],
        ] as Array<[TabKey, string]>).map(([key, label]) => (
          <Button variant="ghost"
            key={key}
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 text-sm font-semibold border-b-2 whitespace-nowrap ${
              tab === key ? 'text-white border-indigo-500' : 'text-slate-400 border-transparent hover:text-slate-200'
            }`} stateful>
            {label}
          </Button>
        ))}
      </div>

      {tab === 'about' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5">
          {inst.about ? (
            <p className="text-sm text-slate-300 leading-relaxed">{inst.about}</p>
          ) : (
            <p className="text-sm text-slate-500">Institute ne abhi apne baare me kuch likha nahi hai.</p>
          )}
          {(inst.facilities || []).length > 0 && (
            <>
              <h4 className="text-sm font-bold text-slate-200 mt-4 mb-2">Facilities</h4>
              <div className="flex flex-wrap gap-1.5">
                {inst.facilities!.map((f) => (
                  <span key={f} className="text-xs px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/40 text-indigo-200">
                    {f}
                  </span>
                ))}
              </div>
            </>
          )}
          {(inst.results || []).length > 0 && (
            <>
              <h4 className="text-sm font-bold text-slate-200 mt-4 mb-2">Results</h4>
              <div className="flex flex-wrap gap-1.5">
                {inst.results!.map((r) => (
                  <span key={r} className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-200">
                    🏆 {r}
                  </span>
                ))}
              </div>
            </>
          )}
          {inst.fullAddress && (
            <>
              <h4 className="text-sm font-bold text-slate-200 mt-4 mb-1">Address</h4>
              <p className="text-xs text-slate-400">{inst.fullAddress}</p>
            </>
          )}
        </div>
      )}

      {tab === 'faculty' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 mb-3">
            Ye institute apne dashboard ke Faculty Showcase me jo teachers add karta hai, wahin yahan publicly dikhte hain.
          </p>
          {/* The public listing endpoint deliberately does not publish teacher
              ACCOUNT data; the admin's own Faculty Showcase is the source. When
              the admin has not made faculty public, say so honestly. */}
          <p className="text-sm text-slate-400">Faculty details is profile par publish nahi ki gayi hain.</p>
        </div>
      )}

      {tab === 'batches' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
          {batches.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">Is institute ne abhi koi batch publish nahi ki.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400 border-b border-slate-800">
                  <th className="px-4 py-2.5 font-semibold">Batch</th>
                  <th className="px-4 py-2.5 font-semibold">Timing</th>
                  <th className="px-4 py-2.5 font-semibold">Seats</th>
                  <th className="px-4 py-2.5 font-semibold">Fees</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => {
                  const left = typeof b.totalSeats === 'number' ? b.totalSeats - (b.studentCount || 0) : null;
                  return (
                    <tr key={b.id} className="border-b border-slate-800/60 last:border-0">
                      <td className="px-4 py-3 text-slate-200">
                        {b.name}
                        {b.targetExam && <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300">{b.targetExam}</span>}
                        {b.standardClass && <span className="ml-1 text-xs px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{b.standardClass}</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-400 text-xs whitespace-nowrap">
                        <CalendarDays className="w-3.5 h-3.5 inline mr-1" />
                        {b.schedule || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {left === null ? (
                          <span className="text-slate-500">—</span>
                        ) : left <= 2 ? (
                          <span className="text-amber-300 font-semibold">Sirf {Math.max(0, left)} bachi!</span>
                        ) : (
                          <span className="text-emerald-300">{left} bachi</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-200 whitespace-nowrap">{feesLine(b.fees)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'reviews' && (
        <div>
          {canReview && (
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 mb-3">
              <h4 className="text-sm font-bold text-slate-200 mb-2">Apna review dein (verified student/parent)</h4>
              <div className="flex gap-1 mb-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Button variant="ghost" key={n} onClick={() => setMyRating(n)} title={`${n} star`}>
                    <Star className={`w-6 h-6 ${n <= myRating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
                  </Button>
                ))}
              </div>
              <textarea
                value={myText}
                onChange={(e) => setMyText(e.target.value)}
                rows={3}
                placeholder="Teaching, doubts, tests… apna experience likhein (min 10 akshar)"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-500"
              />
              <div className="flex items-center gap-3 mt-2">
                <Button variant="ghost"
                  onClick={submitReview}
                  disabled={reviewState.kind === 'busy'}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold"
                >
                  {reviewState.kind === 'busy' ? 'Save ho raha…' : 'Review save karein'}
                </Button>
                {reviewState.msg && (
                  <span className={`text-xs ${reviewState.kind === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>{reviewState.msg}</span>
                )}
              </div>
            </div>
          )}
          {reviews.length === 0 ? (
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center">
              <p className="text-sm text-slate-300 font-semibold">Abhi koi review nahi aya</p>
              <p className="text-xs text-slate-500 mt-1">Sirf isi institute ke enrolled students/parents hi review de sakte hain — isliye saare reviews verified hote hain.</p>
            </div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-2xl bg-slate-900 border border-slate-800 p-4 mb-2.5">
                <div className="flex items-center gap-2.5 mb-1.5">
                  <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-indigo-200">
                    {(r.authorName || '?').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-200">
                      {r.authorName} <span className="text-xs font-semibold text-emerald-300">✔ verified {r.authorRole}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {r.authorClass || ''} {r.createdAt ? `· ${formatAppDate(r.createdAt)}` : ''}
                    </p>
                  </div>
                  <span className="ml-auto text-amber-400 text-xs">{starsOf(r.rating)}</span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">{r.text}</p>
              </div>
            ))
          )}
          {!isAuthenticated && (
            <Button variant="ghost"
              onClick={() => setCurrentView('dashboard' as never)}
              className="mt-2 text-xs text-indigo-300 hover:text-indigo-200 inline-flex items-center gap-1"
            >
              <GraduationCap className="w-3.5 h-3.5" /> Review dene ke liye sign in karein
            </Button>
          )}
        </div>
      )}

      {/* Join-request sheet */}
      {joinOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="join-request-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5">
            <h3 id="join-request-title" className="font-bold text-slate-100">Join Request — {inst.name}</h3>
            <p className="text-xs text-slate-400 mt-1">
              Aapki profile ({currentUser.schoolConnectId}) institute admin ko dikhegi. Approve hone par aap automatic enrol ho jaoge — koi ID type karne ki zaroorat nahi.
            </p>
            <textarea
              value={joinMsg}
              onChange={(e) => setJoinMsg(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder="Optional message — jaise 'Class 12 me hoon, JEE batch chahiye'"
              className="w-full mt-3 bg-slate-800 border border-slate-700 rounded-xl p-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-indigo-500"
            />
            <div className="flex gap-2 mt-3">
              <Button variant="ghost"
                onClick={submitJoin}
                disabled={joinState.kind === 'busy'}
                className="flex-1 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white text-sm font-bold disabled:opacity-50"
              >
                {joinState.kind === 'busy' ? 'Bhej rahe hain…' : 'Request bhejein'}
              </Button>
              <Button variant="ghost"
                onClick={() => setJoinOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 text-sm font-semibold"
              >
                Cancel
              </Button>
            </div>
            {joinState.kind === 'error' && <p className="text-xs text-rose-300 mt-2">{joinState.msg}</p>}
          </div>
        </div>
      )}

      <p className="mt-6 text-xs text-slate-600 flex items-center gap-1.5">
        <Clock3 className="w-3 h-3" /> Ye profile School-Connect ke platform-admin ne review karke verify ki hai.
      </p>
    </div>
    </DesktopShell>
  </>);
};
