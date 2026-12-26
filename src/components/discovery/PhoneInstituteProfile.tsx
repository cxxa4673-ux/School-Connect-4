import React, { useEffect, useState } from 'react';
import { BadgeCheck, MapPin, MessageCircle, Share2 } from 'lucide-react';
import { formatAppDate } from '../../lib/appDate';
import type { InstitutionReview, PublicInstitutionListing } from '../../types';
import { MOBILE_TONES, MobileButton, MobileCard, MobileIconButton, MobilePillStrip, MobileTap, MobileTextArea, type MobileTone } from '../mobile/MobileLayout';
import { MobileSheet } from '../mobile/MobileSheet';
import { averageRating, feesLine, locationLine } from './discoveryHelpers';

type RequestState = { kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string };
type Tab = 'overview' | 'faculty' | 'reviews';

export interface PhoneInstituteProfileProps {
  tone: MobileTone;
  inst: PublicInstitutionListing;
  reviews: InstitutionReview[];
  faculty: Array<{ id: string; name: string; subject: string; experience: string }>;
  onBack: () => void;
  canJoin: boolean;
  enrolled: boolean;
  canReview: boolean;
  onOpenChat?: () => void;
  onShare: () => void;
  shareMessage?: string;
  whatsAppLink?: string;
  joinOpen: boolean;
  setJoinOpen: (open: boolean) => void;
  joinMessage: string;
  setJoinMessage: (value: string) => void;
  joinState: RequestState;
  onJoin: () => void;
  rating: number;
  setRating: (value: number) => void;
  reviewText: string;
  setReviewText: (value: string) => void;
  reviewState: RequestState;
  onReview: () => void;
}

/** The phone page of one institute: cover, figures, batches, faculty and reviews. */
export function PhoneInstituteProfile(props: PhoneInstituteProfileProps) {
  const { tone, inst, reviews, faculty, enrolled, joinState, reviewState } = props;
  const t = MOBILE_TONES[tone];
  const [tab, setTab] = useState<Tab>('overview');
  const [openBatch, setOpenBatch] = useState<string | null>(null);
  const [subject, setSubject] = useState('All Faculty');
  const [reviewOpen, setReviewOpen] = useState(false);
  const batches = inst.batches || [];
  const average = (averageRating(reviews.map((review) => review.rating)) || 0).toFixed(1);
  const exams = [...new Set(batches.map((batch) => batch.targetExam).filter(Boolean))] as string[];
  const subjects = [...new Set(faculty.map((person) => person.subject))];
  const sent = joinState.kind === 'done';
  // Close the sheet once the review is saved; the button can open it again.
  useEffect(() => { if (reviewState.kind === 'done') setReviewOpen(false); }, [reviewState]);
  const place = locationLine([inst.city, inst.district && inst.district !== inst.city ? inst.district : undefined, inst.state]);
  const facts = [
    ['Established', inst.establishedYear ? String(inst.establishedYear) : 'Not provided'],
    ['Teachers', typeof inst.totalTeachers === 'number' ? String(inst.totalTeachers) : 'Not provided'],
    ['Campus address', inst.fullAddress || place || 'Not provided'],
    ['Contact', inst.contactPhone || 'Not provided'],
  ];
  const openReview = () => setReviewOpen(true);

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <MobileTap onClick={props.onBack} className={`text-xs font-semibold ${t.accent}`}>← Back to Directory</MobileTap>
        {inst.schoolConnectId && <span className={`rounded-full px-2.5 py-0.5 font-mono sc-text-10 ${t.cardSoft} !rounded-full ${t.muted}`}>{inst.schoolConnectId}</span>}
      </div>

      <section className={`overflow-hidden ${t.card}`}>
        <div className="sc-mob-idcard relative flex h-28 flex-col justify-between overflow-hidden p-3.5">
          {inst.banner && <img src={inst.banner} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
          <div className="relative flex items-center justify-between gap-2 sc-text-10 font-bold">
            <span className="sc-mob-idcard-photo rounded-full px-2.5 py-0.5">{inst.type}</span>
            <span className="flex items-center gap-1.5">
              {inst.verified !== false ? <span className="inline-flex items-center gap-1 rounded-full bg-sky-400 px-2 py-0.5 text-slate-900"><BadgeCheck size={12} aria-hidden="true" /> Verified</span> : <span className="sc-mob-idcard-photo rounded-full px-2 py-0.5">Self-listed</span>}
              {inst.featured && <span className="rounded-full bg-amber-400 px-2 py-0.5 text-slate-900">★ Featured</span>}
            </span>
          </div>
          <div className="relative flex items-end gap-3">
            <span className={`grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-sky-400/60 text-sm font-bold ${t.card} !rounded-2xl ${t.accent}`}>
              {inst.logo ? <img src={inst.logo} alt="" className="h-full w-full object-cover" /> : inst.name.slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold">{inst.name}</h1>
              <p className="sc-mob-idcard-sub flex items-center gap-1 truncate sc-text-11"><MapPin size={12} aria-hidden="true" /> {place || 'Location not provided'}</p>
            </div>
          </div>
        </div>
        <div className="space-y-3 p-3.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className={`p-2 ${t.cardSoft}`}><div className={`text-sm font-bold ${t.amber}`}>{reviews.length ? `${average} ★` : '—'}</div><div className={`sc-text-10 ${t.muted}`}>{reviews.length} reviews</div></div>
            <div className={`p-2 ${t.cardSoft}`}><div className="text-sm font-bold">{typeof inst.totalStudents === 'number' ? inst.totalStudents.toLocaleString('en-IN') : '—'}</div><div className={`sc-text-10 ${t.muted}`}>Students</div></div>
            <div className={`p-2 ${t.cardSoft}`}><div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{batches.length}</div><div className={`sc-text-10 ${t.muted}`}>Batches</div></div>
          </div>
          <div className="flex gap-1.5">
            {enrolled && props.onOpenChat ? (
              <MobileButton tone={tone} variant="soft" className="flex-1" onClick={props.onOpenChat}>✓ Enrolled · Open Chat</MobileButton>
            ) : enrolled ? (
              <span className={`flex-1 px-3 py-2 text-center sc-text-11 font-semibold ${t.cardSoft} ${t.muted}`}>Your institute</span>
            ) : props.canJoin ? (
              <MobileButton tone={tone} className="flex-1" disabled={sent || joinState.kind === 'busy'} onClick={() => props.setJoinOpen(true)}>{sent ? 'Request sent' : 'Join Institute'}</MobileButton>
            ) : (
              <span className={`flex-1 px-3 py-2 text-center sc-text-11 font-semibold ${t.cardSoft} ${t.muted}`}>Public directory view</span>
            )}
            {props.canReview && <MobileButton tone={tone} variant="ghost" onClick={openReview}>Review</MobileButton>}
            <MobileIconButton tone={tone} ariaLabel="Share profile" onClick={props.onShare}><Share2 size={16} /></MobileIconButton>
            {props.whatsAppLink && <MobileIconButton tone={tone} ariaLabel="WhatsApp enquiry" className="!border-emerald-500/40 !bg-emerald-500/15 !text-emerald-600 dark:!text-emerald-400" onClick={() => window.open(props.whatsAppLink, '_blank', 'noopener')}><MessageCircle size={16} /></MobileIconButton>}
          </div>
          {(sent || joinState.kind === 'error') && !props.joinOpen && joinState.msg && <p role="status" className={`sc-text-11 ${sent ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>{joinState.msg}</p>}
          {reviewState.kind === 'done' && reviewState.msg && <p role="status" className="sc-text-11 text-emerald-600 dark:text-emerald-400">{reviewState.msg}</p>}
          {props.shareMessage && <p role="status" className={`sc-text-11 ${t.muted}`}>{props.shareMessage}</p>}
        </div>
      </section>

      <MobilePillStrip
        tone={tone}
        items={([['overview', 'Overview & Batches'], ['faculty', faculty.length ? `Faculty (${faculty.length})` : 'Faculty'], ['reviews', `Reviews (${reviews.length})`]] as const).map(([id, label]) => ({ id, label, active: tab === id }))}
        onSelect={(id) => setTab(id as Tab)}
      />

      {tab === 'overview' && (
        <>
          <MobileCard tone={tone} className="space-y-2 text-xs">
            <h2 className="text-sm font-bold">About Campus</h2>
            <p className={`leading-relaxed ${t.muted}`}>{inst.about || 'Contact the institute for more information.'}</p>
            <div className="grid grid-cols-2 gap-2 pt-1 sc-text-11">
              {facts.map(([label, value]) => <div key={label} className={`min-w-0 p-2 ${t.cardSoft} !rounded-lg`}><span className={`block sc-text-10 ${t.muted}`}>{label}</span><strong className="break-words">{value}</strong></div>)}
            </div>
            {([['Target exams & tracks', exams], ['Facilities', inst.facilities || []], ['Results', inst.results || []]] as const).map(([label, list]) => list.length > 0 && (
              <div key={label} className="pt-1">
                <div className={`mb-1.5 sc-text-10 font-bold uppercase ${t.muted}`}>{label}</div>
                <div className="flex flex-wrap gap-1.5">{list.map((item) => <span key={item} className={`rounded-lg border px-2.5 py-1 sc-text-11 font-semibold ${t.accentSoft}`}>{item}</span>)}</div>
              </div>
            ))}
          </MobileCard>
          <h2 className={`text-xs font-bold uppercase tracking-wider ${t.muted}`}>Open Batches &amp; Fee Structure</h2>
          {!batches.length && <MobileCard tone={tone}><p className={`text-center text-xs ${t.muted}`}>No batches published yet.</p></MobileCard>}
          {batches.map((batch) => {
            const key = batch.id || batch.name;
            const open = openBatch === key;
            const left = typeof batch.totalSeats === 'number' && batch.totalSeats > 0 ? Math.max(0, batch.totalSeats - (batch.studentCount || 0)) : null;
            return (
              <MobileCard key={key} tone={tone} className="space-y-2 text-xs">
                <MobileTap aria-expanded={open} onClick={() => setOpenBatch(open ? null : key)} className="flex w-full items-center justify-between gap-2 text-left">
                  <span className="min-w-0"><span className="block font-bold">{batch.name}</span><span className={`mt-0.5 block sc-text-11 ${t.muted}`}>{batch.schedule || 'Timing not published'}</span></span>
                  <span className="shrink-0 text-right"><span className={`block font-bold ${t.accent}`}>{batch.fees ? feesLine(batch.fees) : 'Fees not published'}</span>{left !== null && <span className={`block sc-text-10 ${left ? 'text-emerald-600 dark:text-emerald-400' : t.muted}`}>{left ? `${left} seats left` : 'Full'}</span>}</span>
                </MobileTap>
                {open && (
                  <div className={`space-y-2 border-t pt-2 ${t.hairline}`}>
                    <div className="flex justify-between sc-text-11"><span className={t.muted}>Target exam</span><strong>{batch.targetExam || 'Not provided'}</strong></div>
                    <div className="flex justify-between sc-text-11"><span className={t.muted}>Class</span><strong>{batch.standardClass || 'Not provided'}</strong></div>
                    {props.canJoin && !enrolled && <MobileButton tone={tone} full disabled={sent} onClick={() => { props.setJoinMessage(`I want to join ${batch.name}.`); props.setJoinOpen(true); }}>{sent ? 'Request sent' : 'Apply for this batch'}</MobileButton>}
                  </div>
                )}
              </MobileCard>
            );
          })}
        </>
      )}

      {tab === 'faculty' && (
        <>
          {subjects.length > 1 && <MobilePillStrip tone={tone} items={['All Faculty', ...subjects].map((name) => ({ id: name, label: name, active: subject === name }))} onSelect={setSubject} />}
          {faculty.filter((person) => subject === 'All Faculty' || person.subject === subject).map((person) => (
            <MobileCard key={person.id} tone={tone} className="flex items-start gap-3 text-xs">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border text-sm font-bold ${t.accentSoft}`}>{person.name.split(' ').slice(-2).map((word) => word[0]).join('')}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-bold">{person.name}</span><span className={`shrink-0 px-2 py-0.5 sc-text-10 ${t.cardSoft} !rounded-full`}>{person.subject}</span></div>
                <p className={`mt-0.5 sc-text-11 ${t.muted}`}>{person.experience}</p>
              </div>
            </MobileCard>
          ))}
          {!faculty.length && <MobileCard tone={tone}><p className={`text-center text-xs ${t.muted}`}>Faculty details have not been published for this institute.</p></MobileCard>}
        </>
      )}

      {tab === 'reviews' && (
        <>
          <MobileCard tone={tone} className="flex items-center justify-between gap-2">
            <div><div className={`text-lg font-bold ${t.amber}`}>{reviews.length ? `${average} ★` : '—'}</div><div className={`sc-text-11 ${t.muted}`}>Based on {reviews.length} verified reviews</div></div>
            {props.canReview && <MobileButton tone={tone} onClick={openReview}>+ Write Review</MobileButton>}
          </MobileCard>
          {!props.canReview && <p className={`sc-text-11 ${t.muted}`}>Only enrolled students and parents can write a review.</p>}
          {reviews.map((review) => (
            <MobileCard key={review.id} tone={tone} className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2"><span className="truncate font-bold">{review.authorName}</span><span className={`shrink-0 font-semibold ${t.amber}`} aria-label={`${review.rating} out of 5`}>{'★'.repeat(review.rating)}{'☆'.repeat(Math.max(0, 5 - review.rating))}</span></div>
              <p className={`leading-relaxed ${t.muted}`}>{review.text}</p>
              <p className={`sc-text-10 ${t.muted}`}>{formatAppDate(review.createdAt)} · Verified {review.authorRole}</p>
            </MobileCard>
          ))}
          {!reviews.length && <MobileCard tone={tone}><p className={`text-center text-xs ${t.muted}`}>No reviews yet.</p></MobileCard>}
        </>
      )}

      {props.joinOpen && (
        <MobileSheet tone={tone} title={`Join ${inst.name}`} onClose={() => { if (joinState.kind !== 'busy') props.setJoinOpen(false); }}>
          <div className="space-y-2.5 text-xs">
            <p className={t.muted}>The institute reviews your request. You are enrolled only after it approves.</p>
            <MobileTextArea rows={3} aria-label="Message for the institute" value={props.joinMessage} onChange={(event) => props.setJoinMessage(event.target.value)} placeholder="Message for the institute (optional)" />
            {joinState.kind === 'error' && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-400">{joinState.msg}</p>}
            <MobileButton full disabled={joinState.kind === 'busy'} onClick={props.onJoin}>{joinState.kind === 'busy' ? 'Sending…' : 'Send request'}</MobileButton>
          </div>
        </MobileSheet>
      )}
      {reviewOpen && (
        <MobileSheet tone={tone} title="Write a review" onClose={() => setReviewOpen(false)}>
          <div className="space-y-2.5 text-xs">
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => <MobileTap key={star} aria-label={`${star} star${star > 1 ? 's' : ''}`} aria-pressed={props.rating === star} onClick={() => props.setRating(star)} className={`text-2xl leading-none ${props.rating >= star ? t.amber : t.faint}`}>{props.rating >= star ? '★' : '☆'}</MobileTap>)}
            </div>
            <MobileTextArea rows={3} aria-label="Your review" value={props.reviewText} onChange={(event) => props.setReviewText(event.target.value)} placeholder="Share your experience (10+ characters)" />
            {reviewState.kind === 'error' && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-400">{reviewState.msg}</p>}
            <MobileButton full disabled={reviewState.kind === 'busy'} onClick={props.onReview}>{reviewState.kind === 'busy' ? 'Saving…' : 'Submit review'}</MobileButton>
          </div>
        </MobileSheet>
      )}
    </>
  );
}
