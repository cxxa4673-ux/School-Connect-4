import { Button } from '../ui/Button';
import React, { useState } from 'react';
import {
  ArrowLeft, CalendarDays, CheckCircle2, Hand, MapPin, MessageCircle, Phone, Share2,
  ShieldCheck, Star, X,
} from 'lucide-react';
import { StudentNavigationPortal } from '../layout/studentMobile/StudentNavigationPortal';
import { formatAppDate } from '../../lib/appDate';

/**
 * Institute Profile — the supplied phone designs
 * (student/mobile/InstituteProfile.tsx + InstituteDetailDark.tsx).
 *
 * InstituteProfile gives the phone shape: an identity card (logo bubble, name,
 * location · code, star rating), a batch/fee card, then Message Desk + Request
 * Batch Join.
 * InstituteDetailDark gives the tab bar: Overview & Batches / Faculty / Reviews.
 *
 * Both are this screen's existing content: `inst`, `batches`, `reviews`, the
 * average rating, the four tabs and the join-request sheet. The join sheet keeps
 * its own state (busy / done / error) so a failed request still says why, and
 * "Message Desk" reuses the WhatsApp enquiry link the desktop already builds.
 * Review capture is verified-only, exactly as before.
 */

export interface InstituteBatchRow {
  id: string;
  name: string;
  targetExam?: string;
  standardClass?: string;
  schedule?: string;
  seatsLeft: number | null;
  fees: string;
}

export interface InstituteReviewRow {
  id: string;
  authorName: string;
  authorRole: string;
  authorClass?: string;
  createdAt?: string;
  rating: number;
  text: string;
}

interface InstituteProfileMobileProps {
  instName: string;
  initials: string;
  banner?: string;
  about?: string;
  location: string;
  contactPhone?: string;
  type: string;
  verified: boolean;
  featured: boolean;
  stats: { avg: number | null; reviews: number; students: number | string; batches: number; experience: string };
  facilities: string[];
  results: string[];
  fullAddress?: string;
  batches: InstituteBatchRow[];
  facultyCount: number;
  reviews: InstituteReviewRow[];
  tab: 'about' | 'faculty' | 'batches' | 'reviews';
  setTab: (tab: 'about' | 'faculty' | 'batches' | 'reviews') => void;
  canJoin: boolean;
  alreadyHere: boolean;
  joinOpen: boolean;
  openJoin: () => void;
  closeJoin: () => void;
  joinMsg: string;
  setJoinMsg: (value: string) => void;
  joinState: { kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string };
  submitJoin: () => void;
  onWhatsApp: () => void;
  onShare: () => void;
  onBack: () => void;
  canReview: boolean;
  myRating: number;
  setMyRating: (value: number) => void;
  myText: string;
  setMyText: (value: string) => void;
  reviewState: { kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string };
  submitReview: () => void;
  isAuthenticated: boolean;
  onSignIn: () => void;
}

const stars = (rating: number) => '★'.repeat(Math.max(0, Math.min(5, rating)));

export function InstituteProfileMobile({
  instName, initials, banner, about, location, contactPhone, type, verified, stats,
  facilities, results, fullAddress, batches, facultyCount, reviews, tab, setTab, canJoin,
  alreadyHere, joinOpen, openJoin, closeJoin, joinMsg, setJoinMsg, joinState, submitJoin,
  onWhatsApp, onShare, onBack, canReview, myRating, setMyRating, myText, setMyText,
  reviewState, submitReview, isAuthenticated, onSignIn,
}: InstituteProfileMobileProps) {
  const [tabState, setTabState] = useState(tab);
  const activeTab = tabState;
  const changeTab = (next: typeof activeTab) => { setTabState(next); setTab(next); };

  return (
    <StudentNavigationPortal title="Institute profile" active="institute-profile">
      <div className="smp-page">
        <div className="smp-stack flex flex-col">
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Back to directory" onClick={onBack}>
              <ArrowLeft size={15} aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-smp-ink">Institute profile</h1>
              <p className="truncate text-xs text-smp-ink3">{instName}</p>
            </div>
            <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline ml-auto" aria-label="Share institute profile" onClick={onShare}>
              <Share2 size={14} aria-hidden="true" />
            </Button>
          </div>

          <section className="smp-card smp-card--pad" aria-label={instName}>
            {banner && <img src={banner} alt="" className="mb-2 h-24 w-full rounded-xl object-cover opacity-90" loading="lazy" />}
            <div className="flex items-start gap-2.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-smp-brand-tint text-sm font-extrabold text-smp-brand">
                {initials}
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-bold leading-snug text-smp-ink">{instName}</h2>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-smp-ink3">
                  <MapPin size={10} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{location} · {type}</span>
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-smp-ink">
                  {stats.avg !== null ? (
                    <span className="inline-flex items-center gap-1">
                      <Star size={11} className="fill-smp-amber text-smp-amber" aria-hidden="true" />
                      {stats.avg.toFixed(1)} ({stats.reviews} review{stats.reviews === 1 ? '' : 's'})
                    </span>
                  ) : (
                    <span className="text-smp-ink4">Naya · abhi koi review nahi</span>
                  )}
                  {verified ? (
                    <span className="smp-pill smp-pill--emerald"><ShieldCheck size={9} aria-hidden="true" /> Verified</span>
                  ) : (
                    <span className="smp-pill smp-pill--muted">Listed</span>
                  )}
                </p>
              </div>
            </div>

            <dl className="mt-2.5 grid grid-cols-4 gap-1.5 text-center">
              {[
                ['Students', stats.students],
                ['Batches', stats.batches],
                ['Faculty', facultyCount],
                ['Experience', stats.experience],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-lg bg-smp-card2 p-1.5">
                  <dd className="text-xs font-bold text-smp-ink">{value}</dd>
                  <dt className="text-xs text-smp-ink4">{label}</dt>
                </div>
              ))}
            </dl>
          </section>

          {alreadyHere && (
            <p className="smp-note text-smp-emerald">
              <CheckCircle2 size={11} className="inline" aria-hidden="true" /> Aap isi institute ke enrolled account hain.
            </p>
          )}
          {joinState.kind === 'done' && <p className="smp-note text-smp-emerald">{joinState.msg}</p>}
          {joinState.kind === 'error' && <p className="smp-note text-smp-red">{joinState.msg}</p>}

          <div className="smp-tabs overflow-x-auto" aria-label="Institute sections">
            {([
              ['about', 'Overview'],
              ['batches', `Batches (${batches.length})`],
              ['faculty', `Faculty (${facultyCount})`],
              ['reviews', `Reviews (${reviews.length})`],
            ] as const).map(([key, label]) => (
              <Button
                key={key} type="button" variant="ghost" className="smp-tab shrink-0"
                aria-pressed={activeTab === key} onClick={() => changeTab(key)}
              >
                {label}
              </Button>
            ))}
          </div>

          {activeTab === 'about' && (
            <section className="smp-card smp-card--pad">
              <p className="text-xs leading-relaxed text-smp-ink2">
                {about || 'Institute ne abhi apne baare me kuch likha nahi hai.'}
              </p>
              {facilities.length > 0 && (
                <>
                  <h3 className="mt-2.5 text-xs font-bold text-smp-ink">Facilities</h3>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {facilities.map((item) => (
                      <span key={item} className="smp-pill smp-pill--brand">{item}</span>
                    ))}
                  </div>
                </>
              )}
              {results.length > 0 && (
                <>
                  <h3 className="mt-2.5 text-xs font-bold text-smp-ink">Results</h3>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {results.map((item) => (
                      <span key={item} className="smp-pill smp-pill--emerald">🏆 {item}</span>
                    ))}
                  </div>
                </>
              )}
              {fullAddress && (
                <>
                  <h3 className="mt-2.5 text-xs font-bold text-smp-ink">Address</h3>
                  <p className="mt-0.5 text-xs text-smp-ink3">{fullAddress}</p>
                </>
              )}
              {contactPhone && (
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-smp-ink3">
                  <Phone size={10} aria-hidden="true" /> {contactPhone}
                </p>
              )}
            </section>
          )}

          {activeTab === 'batches' && (
            batches.length === 0 ? (
              <p className="smp-card smp-card--pad text-xs text-smp-ink3">Is institute ne abhi koi batch publish nahi ki.</p>
            ) : (
              <ul className="space-y-2">
                {batches.map((batch) => (
                  <li key={batch.id} className="smp-card smp-card--pad">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold leading-snug text-smp-ink">{batch.name}</h3>
                      <span className="smp-pill smp-pill--brand shrink-0">{batch.fees}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-smp-ink3">
                      {[batch.targetExam, batch.standardClass].filter(Boolean).join(' · ') || 'Batch'}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-smp-ink4">
                      <CalendarDays size={10} aria-hidden="true" /> {batch.schedule || 'Timing soon'}
                      {batch.seatsLeft !== null && (
                        <span className={batch.seatsLeft <= 2 ? 'ml-auto font-semibold text-smp-amber' : 'ml-auto text-smp-emerald'}>
                          {batch.seatsLeft <= 0 ? 'Full' : batch.seatsLeft <= 2 ? `Sirf ${batch.seatsLeft} bachi!` : `${batch.seatsLeft} bachi`}
                        </span>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            )
          )}

          {activeTab === 'faculty' && (
            <section className="smp-card smp-card--pad">
              <p className="text-xs leading-relaxed text-smp-ink3">
                Faculty details is profile par publish nahi ki gayi hain.
              </p>
              <p className="mt-1 text-xs text-smp-ink4">
                Ye institute apne dashboard ke Faculty Showcase me jo teachers add karta hai, wahin yahan publicly dikhte hain.
              </p>
            </section>
          )}

          {activeTab === 'reviews' && (
            <>
              {canReview && (
                <section className="smp-card smp-card--pad" aria-label="Write a review">
                  <h3 className="text-xs font-bold text-smp-ink">Apna review dein (verified student/parent)</h3>
                  <div className="mt-1 flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Button key={n} type="button" variant="ghost" className="smp-iconbtn" aria-label={`${n} star`} onClick={() => setMyRating(n)}>
                        <Star size={18} className={n <= myRating ? 'fill-smp-amber text-smp-amber' : 'text-smp-ink4'} aria-hidden="true" />
                      </Button>
                    ))}
                  </div>
                  <textarea
                    className="smp-input mt-1.5 w-full"
                    rows={3}
                    placeholder="Teaching, doubts, tests… apna experience likhein (min 10 akshar)"
                    value={myText}
                    onChange={(event) => setMyText(event.target.value)}
                  />
                  <Button
                    type="button" variant="primary" className="smp-btn smp-btn--primary smp-btn--block mt-1.5"
                    disabled={reviewState.kind === 'busy'} onClick={submitReview}
                  >
                    {reviewState.kind === 'busy' ? 'Save ho raha…' : 'Review save karein'}
                  </Button>
                  {reviewState.msg && (
                    <p className={`mt-1 text-xs ${reviewState.kind === 'error' ? 'text-smp-red' : 'text-smp-emerald'}`}>{reviewState.msg}</p>
                  )}
                </section>
              )}
              {reviews.length === 0 ? (
                <div className="smp-card smp-card--pad smp-empty">
                  <strong className="block text-sm font-bold text-smp-ink">Abhi koi review nahi aya</strong>
                  <p className="mt-1">Sirf isi institute ke enrolled students/parents hi review de sakte hain — isliye saare reviews verified hote hain.</p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {reviews.map((review) => (
                    <li key={review.id} className="smp-card smp-card--pad">
                      <div className="flex items-center gap-2">
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-smp-card2 text-xs font-bold text-smp-brand">
                          {(review.authorName || '?').slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-smp-ink">
                            {review.authorName}
                            <span className="ml-1 font-semibold text-smp-emerald">✔ {review.authorRole}</span>
                          </p>
                          <p className="truncate text-xs text-smp-ink4">
                            {review.authorClass || ''}{review.createdAt ? ` · ${formatAppDate(review.createdAt)}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs text-smp-amber">{stars(review.rating)}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-smp-ink2">{review.text}</p>
                    </li>
                  ))}
                </ul>
              )}
              {!isAuthenticated && (
                <Button type="button" variant="ghost" className="smp-btn smp-btn--sm self-start text-smp-brand" onClick={onSignIn}>
                  Review dene ke liye sign in karein
                </Button>
              )}
            </>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={onWhatsApp}>
              <MessageCircle size={13} aria-hidden="true" /> Message desk
            </Button>
            {canJoin && !alreadyHere ? (
              <Button type="button" variant="primary" className="smp-btn smp-btn--primary" onClick={openJoin}>
                <Hand size={13} aria-hidden="true" /> Request batch join
              </Button>
            ) : (
              <Button type="button" variant="primary" className="smp-btn smp-btn--primary" disabled>
                {alreadyHere ? 'Already enrolled' : 'Join unavailable'}
              </Button>
            )}
          </div>

          {joinOpen && (
            <div className="fixed inset-0 z-50 flex items-end bg-black/50" role="presentation" onClick={closeJoin}>
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Join request — ${instName}`}
                className="max-h-[88vh] w-full overflow-y-auto rounded-t-3xl border border-smp-line bg-smp-card p-4"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-smp-brand">Request to join</p>
                    <h2 className="mt-0.5 text-base font-bold leading-snug text-smp-ink">{instName}</h2>
                  </div>
                  <Button type="button" variant="ghost" className="smp-iconbtn smp-iconbtn--outline" aria-label="Close" onClick={closeJoin}>
                    <X size={15} aria-hidden="true" />
                  </Button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-smp-ink3">
                  Aapki profile institute admin ko dikhegi. Approve hone par aap automatic enrol ho jaoge — koi ID type karne ki zaroorat nahi.
                </p>
                <textarea
                  className="smp-input mt-2 w-full"
                  rows={3}
                  maxLength={300}
                  placeholder="Optional message — jaise 'Class 12 me hoon, JEE batch chahiye'"
                  value={joinMsg}
                  onChange={(event) => setJoinMsg(event.target.value)}
                />
                <div className="mt-3 flex gap-2">
                  <Button
                    type="button" variant="primary" className="smp-btn smp-btn--primary flex-1"
                    disabled={joinState.kind === 'busy'} onClick={submitJoin}
                  >
                    {joinState.kind === 'busy' ? 'Bhej rahe hain…' : 'Request bhejein'}
                  </Button>
                  <Button type="button" variant="secondary" className="smp-btn smp-btn--outline" onClick={closeJoin}>
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </StudentNavigationPortal>
  );
}

export default InstituteProfileMobile;
