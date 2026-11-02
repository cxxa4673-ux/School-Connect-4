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
import {
  MapPin, Phone, ShieldCheck, GraduationCap, CalendarDays,
  ArrowLeft, Share2, Hand, Star, MessageCircle, CheckCircle2, Clock3, XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchPublicInstitutionDetail, sendJoinRequest, postInstitutionReview } from '../../services/discoveryService';
import { demoInstituteListings, demoInstituteReviews } from '../../lib/demoInstitutes';
import type { InstitutionReview, PublicInstitutionListing } from '../../types';
import { useSEOMeta } from '../../lib/seo';
import { openInstitutesDirectory, readInstituteParam, locationLine, feesLine, waEnquiryLink, starsOf, averageRating } from './discoveryHelpers';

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
        <div className="h-36 class-card animate-pulse" />
        <div className="h-24 class-card animate-pulse mt-4" />
      </div>
    );
  }

  if (error || !inst) {
    return (
      <div className="max-w-2xl mx-auto w-full">
        <section className="card-desk text-center">
          <XCircle className="ic mx-auto mb-2" aria-hidden="true" style={{ color: 'var(--accent)' }} />
          <h1 className="card-title">Profile nahi khul saki</h1>
          <p className="gb-note mb-0">{error}</p>
          <button
            type="button"
            className="btn btn-primary mt-3"
            onClick={() => openInstitutesDirectory(setCurrentView as never)}
          >
            <ArrowLeft className="ic" aria-hidden="true" /> Directory par wapas
          </button>
        </section>
      </div>
    );
  }

  const initials = (inst.name || '?').slice(0, 2).toUpperCase();
  const batches = inst.batches || [];
  const statCount = inst.totalStudents || batches.reduce((a, b) => a + (b.studentCount || 0), 0);
  const seatsLeft = (b: { totalSeats?: number; studentCount?: number }) =>
    typeof b.totalSeats === 'number' ? b.totalSeats - (b.studentCount || 0) : null;

  return (
    <div className="max-w-5xl mx-auto w-full">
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

      <button
        type="button"
        className="link-more mb-3"
        onClick={() => openInstitutesDirectory(setCurrentView as never)}
      >
        <ArrowLeft className="ic" aria-hidden="true" /> Directory
      </button>

      <section className="card-desk" style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            height: 128,
            position: 'relative',
            background: 'linear-gradient(120deg, var(--brand) 0%, var(--brand-fill) 62%, var(--brand-soft) 100%)',
          }}
        >
          {inst.banner ? (
            <img
              src={inst.banner}
              alt={`${inst.name} campus banner`}
              width={1200}
              height={176}
              className="absolute inset-0 w-full h-full object-cover"
              style={{ opacity: 0.55 }}
            />
          ) : (
            <span
              className="absolute inset-0 flex items-center justify-center text-4xl tracking-[0.4em]"
              style={{ opacity: 0.35, color: 'var(--on-brand)' }}
              aria-hidden="true"
            >
              🏫 📚 🎓
            </span>
          )}
        </div>

        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-end gap-4" style={{ marginTop: -34 }}>
          {inst.logo ? (
            <img
              src={inst.logo}
              alt={`${inst.name} logo`}
              width={80}
              height={80}
              className="w-20 h-20 rounded-2xl object-contain shrink-0"
              style={{ border: '3px solid var(--surface)', boxShadow: 'var(--shadow-md)' }}
            />
          ) : (
            <span
              className="w-20 h-20 rounded-2xl flex items-center justify-center text-xl font-extrabold shrink-0"
              style={{
                background: 'var(--brand-soft)',
                color: 'var(--brand-ink)',
                border: '3px solid var(--surface)',
                boxShadow: 'var(--shadow-md)',
              }}
              aria-hidden="true"
            >
              {initials}
            </span>
          )}

          <div className="flex-1 min-w-0">
            <h1 className="page-title" style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
              {inst.name}
            </h1>
            <p className="gb-note mb-0 flex items-center gap-1.5 flex-wrap mt-1">
              <MapPin className="ic" aria-hidden="true" />{' '}
              {locationLine([inst.city, inst.district, inst.state])}
              {inst.contactPhone && (
                <span className="inline-flex items-center gap-1">
                  · <Phone className="ic" aria-hidden="true" /> {inst.contactPhone}
                </span>
              )}
              <span> · {inst.type}</span>
              {/* The VERIFIED badge is the PLATFORM's endorsement. A tuition that
                  listed itself is visible and searchable — it just does not
                  carry the badge until the platform admin approves it. */}
              {inst.verified !== false ? (
                <span className="chip chip-emerald">
                  <ShieldCheck className="ic" aria-hidden="true" /> Verified
                </span>
              ) : (
                <span className="chip chip-quiet">
                  <ShieldCheck className="ic" aria-hidden="true" /> Listed
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 sm:justify-end">
            {canJoin && !alreadyHere && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setJoinOpen(true);
                  setJoinState({ kind: 'idle' });
                }}
              >
                <Hand className="ic" aria-hidden="true" /> Join request
              </button>
            )}
            {inst.contactPhone && (
              <a
                href={waEnquiryLink(
                  inst.contactPhone,
                  inst.name,
                  isAuthenticated ? currentUser.name : undefined,
                )}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline"
              >
                <MessageCircle className="ic" aria-hidden="true" /> WhatsApp enquiry
              </a>
            )}
            <button
              type="button"
              className="btn btn-quiet"
              aria-label="Share institute profile"
              onClick={shareProfile}
            >
              <Share2 className="ic" aria-hidden="true" /> Share
            </button>
          </div>
        </div>

        {(alreadyHere || joinState.kind === 'done' || joinState.kind === 'error') && (
          <div className="px-4 sm:px-5 pb-4">
            {alreadyHere && (
              <p className="form-success mb-0 flex items-center gap-1.5">
                <CheckCircle2 className="ic" aria-hidden="true" /> Aap isi institute ke enrolled
                account hain.
              </p>
            )}
            {joinState.kind === 'done' && <p className="form-success mb-0">{joinState.msg}</p>}
            {joinState.kind === 'error' && <p className="form-warn mb-0">{joinState.msg}</p>}
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3" aria-label="Institute at a glance">
        {[
          { label: 'Rating', value: avg ? `${avg.toFixed(1)} ★` : 'Naya', note: `${reviews.length} review${reviews.length !== 1 ? 's' : ''}` },
          { label: 'Students', value: statCount || '—', note: 'enrolled' },
          { label: 'Batches', value: batches.length, note: 'published' },
          {
            label: 'Experience',
            value: inst.establishedYear ? `${new Date().getFullYear() - inst.establishedYear} saal` : '—',
            note: 'since 2016',
          },
        ].map((stat) => (
          <div key={stat.label} className="card-desk text-center" style={{ padding: '.85rem .6rem' }}>
            <p className="card-eyebrow mb-1">{stat.label}</p>
            <p className="class-avg-value" style={{ fontSize: '1.3rem' }}>{stat.value}</p>
            <p className="gb-note mb-0">{stat.note}</p>
          </div>
        ))}
      </section>

      <div className="seg mt-4 mb-4" aria-label="Institute detail">
        {([
          ['about', 'About'],
          ['faculty', 'Faculty'],
          ['batches', 'Batches & fees'],
          ['reviews', `Reviews (${reviews.length})`],
        ] as Array<[TabKey, string]>).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            className="seg-btn"
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'about' && (
        <section className="card-desk">
          {inst.about ? (
            <p className="mb-0" style={{ lineHeight: 1.6 }}>{inst.about}</p>
          ) : (
            <p className="gb-note mb-0">Institute ne abhi apne baare me kuch likha nahi hai.</p>
          )}
          {(inst.facilities || []).length > 0 && (
            <>
              <hr className="rule" />
              <h2 className="card-title" style={{ fontSize: '1rem' }}>Facilities</h2>
              <div className="flex flex-wrap gap-1.5">
                {inst.facilities!.map((f) => (
                  <span key={f} className="pill">{f}</span>
                ))}
              </div>
            </>
          )}
          {(inst.results || []).length > 0 && (
            <>
              <hr className="rule" />
              <h2 className="card-title" style={{ fontSize: '1rem' }}>Results</h2>
              <div className="flex flex-wrap gap-1.5">
                {inst.results!.map((r) => (
                  <span key={r} className="chip chip-emerald">🏆 {r}</span>
                ))}
              </div>
            </>
          )}
          {inst.fullAddress && (
            <>
              <hr className="rule" />
              <h2 className="card-title" style={{ fontSize: '1rem' }}>Address</h2>
              <p className="gb-note mb-0 flex items-start gap-1.5">
                <MapPin className="ic shrink-0" aria-hidden="true" /> {inst.fullAddress}
              </p>
            </>
          )}
        </section>
      )}

      {tab === 'faculty' && (
        <section className="card-desk">
          <p className="gb-note">
            Ye institute apne dashboard ke Faculty Showcase me jo teachers add karta hai, wahin
            yahan publicly dikhte hain.
          </p>
          {/* The public listing endpoint deliberately does not publish teacher
              ACCOUNT data; the admin's own Faculty Showcase is the source. When
              the admin has not made faculty public, say so honestly. */}
          <p className="mb-0">Faculty details is profile par publish nahi ki gayi hain.</p>
        </section>
      )}

      {tab === 'batches' && (
        <section className="card-desk">
          {batches.length === 0 ? (
            <p className="gb-note mb-0">Is institute ne abhi koi batch publish nahi ki.</p>
          ) : (
            <ul className="space-y-2 mb-0" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {batches.map((b) => {
                const left = seatsLeft(b);
                return (
                  <li
                    key={b.id}
                    className="inset-panel p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="class-title mb-0">{b.name}</p>
                      <p className="gb-note mb-0 flex items-center gap-1 mt-0.5">
                        <CalendarDays className="ic" aria-hidden="true" /> {b.schedule || '—'}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {b.targetExam && <span className="chip chip-sci">{b.targetExam}</span>}
                        {b.standardClass && <span className="pill">{b.standardClass}</span>}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="card-eyebrow mb-1">Seats</p>
                      {left === null ? (
                        <p className="gb-note mb-1">—</p>
                      ) : left <= 2 ? (
                        <p className="chip chip-marking mb-1">Sirf {Math.max(0, left)} bachi!</p>
                      ) : (
                        <p className="gb-note mb-1">{left} bachi</p>
                      )}
                      <p className="mb-0" style={{ fontWeight: 600 }}>{feesLine(b.fees)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'reviews' && (
        <div>
          {canReview && (
            <section className="card-desk">
              <h2 className="card-title" style={{ fontSize: '1rem' }}>
                Apna review dein (verified student/parent)
              </h2>
              <div className="flex gap-1 mb-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    className="btn btn-quiet"
                    onClick={() => setMyRating(n)}
                    title={`${n} star`}
                    aria-label={`${n} star`}
                    aria-pressed={n <= myRating}
                    style={{ padding: '.15rem .25rem' }}
                  >
                    <Star
                      className="ic"
                      aria-hidden="true"
                      style={{
                        color: n <= myRating ? 'var(--warn-ink)' : 'var(--line-2)',
                        fill: n <= myRating ? 'currentColor' : 'none',
                      }}
                    />
                  </button>
                ))}
              </div>
              <textarea
                value={myText}
                onChange={(e) => setMyText(e.target.value)}
                rows={3}
                placeholder="Teaching, doubts, tests… apna experience likhein (min 10 akshar)"
                className="form-control"
                aria-label="Apna review"
              />
              <div className="flex items-center gap-3 mt-2">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={submitReview}
                  disabled={reviewState.kind === 'busy'}
                >
                  {reviewState.kind === 'busy' ? 'Save ho raha…' : 'Review save karein'}
                </button>
                {reviewState.msg && (
                  <span className={reviewState.kind === 'error' ? 'form-warn mb-0' : 'form-success mb-0'}>
                    {reviewState.msg}
                  </span>
                )}
              </div>
            </section>
          )}

          {reviews.length === 0 ? (
            <section className="card-desk text-center">
              <p className="card-title">Abhi koi review nahi aya</p>
              <p className="gb-note mb-0">
                Sirf isi institute ke enrolled students/parents hi review de sakte hain — isliye
                saare reviews verified hote hain.
              </p>
            </section>
          ) : (
            <ul className="space-y-2.5" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {reviews.map((r) => (
                <li key={r.id} className="card-desk">
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <span className={`avatar av-${(r.authorName || '?').charCodeAt(0) % 6}`} aria-hidden="true">
                      {(r.authorName || '?').slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="mb-0" style={{ fontWeight: 600 }}>
                        {r.authorName}{' '}
                        <span className="chip chip-emerald">✔ verified {r.authorRole}</span>
                      </p>
                      <p className="gb-note mb-0">
                        {r.authorClass || ''}{' '}
                        {r.createdAt ? `· ${formatAppDate(r.createdAt)}` : ''}
                      </p>
                    </div>
                    <span className="ml-auto text-xs" style={{ color: 'var(--warn-ink)' }}>
                      {starsOf(r.rating)}
                    </span>
                  </div>
                  <p className="mb-0" style={{ lineHeight: 1.55 }}>{r.text}</p>
                </li>
              ))}
            </ul>
          )}

          {!isAuthenticated && (
            <button
              type="button"
              className="link-more mt-3"
              onClick={() => setCurrentView('dashboard' as never)}
            >
              <GraduationCap className="ic" aria-hidden="true" /> Review dene ke liye sign in karein
            </button>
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
          <div className="card-desk w-full max-w-md">
            <h2 className="card-title" id="join-request-title">Join request — {inst.name}</h2>
            <p className="gb-note">
              Aapki profile ({currentUser.schoolConnectId}) institute admin ko dikhegi. Approve hone
              par aap automatic enrol ho jaoge — koi ID type karne ki zaroorat nahi.
            </p>
            <textarea
              value={joinMsg}
              onChange={(e) => setJoinMsg(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder="Optional message — jaise 'Class 12 me hoon, JEE batch chahiye'"
              className="form-control mt-2"
              aria-label="Join request message"
            />
            <div className="flex gap-2 mt-3">
              <button
                type="button"
                className="btn btn-primary flex-1"
                onClick={submitJoin}
                disabled={joinState.kind === 'busy'}
              >
                {joinState.kind === 'busy' ? 'Bhej rahe hain…' : 'Request bhejein'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setJoinOpen(false)}>
                Cancel
              </button>
            </div>
            {joinState.kind === 'error' && <p className="form-warn mt-2 mb-0">{joinState.msg}</p>}
          </div>
        </div>
      )}

      <p className="mt-6 gb-note flex items-center gap-1.5">
        <Clock3 className="ic" aria-hidden="true" /> Ye profile School-Connect ke platform-admin ne
        review karke verify ki hai.
      </p>
    </div>
  );
};
