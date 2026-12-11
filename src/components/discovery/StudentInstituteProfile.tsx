import { TemplateButton } from '../ui/TemplateButton';
import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, Check, GraduationCap, MapPin, Menu, MessageCircle, Share2, Star, UserPlus, Users, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobilePillStrip, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import { formatAppDate } from '../../lib/appDate';
import { demoInstituteFaculty, demoInstituteListings, demoInstituteReviews } from '../../lib/demoInstitutes';
import { useSEOMeta } from '../../lib/seo';
import { userFacingMessage } from '../../lib/userFacingError';
import { fetchPublicInstitutionDetail, postInstitutionReview, sendJoinRequest } from '../../services/discoveryService';
import type { InstitutionReview, PublicInstitutionListing } from '../../types';
import { AccessibleDialog } from '../ui/AccessibleDialog';
import { averageRating, feesLine, locationLine, openInstitutesDirectory, readInstituteParam, waEnquiryLink } from './discoveryHelpers';
import './StudentInstituteProfile.css';
import './SharedInstituteProfile.css';

type Tab = 'overview' | 'faculty' | 'reviews';
export function StudentInstituteProfile({ embedded = false }: { embedded?: boolean }) {
  const { setCurrentView, isAuthenticated, currentUser } = useApp();
  const [inst, setInst] = useState<PublicInstitutionListing | null>(null);
  const [reviews, setReviews] = useState<InstitutionReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('overview');
  const [filter, setFilter] = useState('All Faculty');
  const [expandedBatch, setExpandedBatch] = useState<string | null>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinMsg, setJoinMsg] = useState('');
  const [joinState, setJoinState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string }>({ kind: 'idle' });
  const [reviewOpen, setReviewOpen] = useState(false);
  const [myRating, setMyRating] = useState(0);
  const [myText, setMyText] = useState('');
  const [reviewState, setReviewState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string }>({ kind: 'idle' });
  const [shareMessage, setShareMessage] = useState('');
  const isMobileViewport = useIsMobileViewport();
  const load = useCallback(async () => {
    const id = readInstituteParam();
    if (!id) { setError('No institute was selected. Choose a profile from the directory.'); setLoading(false); return; }
    setLoading(true); setError('');
    const demo = demoInstituteListings()?.find(listing => listing.id === id);
    if (demo) { setInst(demo); setReviews(demoInstituteReviews(id) || []); setLoading(false); return; }
    try {
      const result = await fetchPublicInstitutionDetail(id);
      if (result.ok && result.data) { setInst(result.data.institution); setReviews(result.data.reviews); }
      else setError(result.message || 'The profile could not be loaded.');
    } catch { setError('The profile could not be loaded. Check your connection and try again.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useSEOMeta({ title: inst ? `${inst.name} | School-Connect Institute Profile` : 'Institute Profile | School-Connect', description: inst?.about || 'Explore institute profiles on School-Connect.' });
  const alreadyHere = Boolean(isAuthenticated && inst && currentUser.institutionId && currentUser.institutionId.toUpperCase() === (inst.schoolConnectId || '').toUpperCase());
  const canJoin = isAuthenticated && (currentUser.role === 'student' || currentUser.role === 'parent');
  const canReview = alreadyHere && (currentUser.role === 'student' || currentUser.role === 'parent');
  const submitJoin = async () => {
    if (!inst || joinState.kind === 'busy') return;
    setJoinState({ kind: 'busy' });
    try {
      const res = await sendJoinRequest(inst.id, joinMsg.trim(), { id: currentUser.id, email: currentUser.email, role: currentUser.role });
      if (res.ok) { setJoinState({ kind: 'done', msg: res.message || 'Request sent. The institute will review it.' }); setJoinOpen(false); }
      else setJoinState({ kind: 'error', msg: res.message || 'Could not send the request. Please try again.' });
    } catch (err) { setJoinState({ kind: 'error', msg: userFacingMessage(String((err as Error)?.message || err), 'Could not send the request. Please try again.') }); }
  };
  const submitReview = async () => {
    if (!inst || reviewState.kind === 'busy') return;
    if (!myRating || myText.trim().length < 10) { setReviewState({ kind: 'error', msg: 'Choose a rating and write at least 10 characters.' }); return; }
    setReviewState({ kind: 'busy' });
    try {
      const res = await postInstitutionReview(inst.id, myRating, myText.trim(), { id: currentUser.id, email: currentUser.email, role: currentUser.role });
      if (res.ok) { setReviewState({ kind: 'done', msg: 'Review saved. Thank you!' }); setMyText(''); setMyRating(0); setReviewOpen(false); await load(); }
      else setReviewState({ kind: 'error', msg: res.message || 'Could not save the review. Please try again.' });
    } catch (err) { setReviewState({ kind: 'error', msg: userFacingMessage(String((err as Error)?.message || err), 'Could not save the review. Please try again.') }); }
  };
  const share = async () => {
    setShareMessage('');
    try {
      if (navigator.share) await navigator.share({ title: inst?.name || 'Institute', url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); setShareMessage('Profile link copied.'); }
    } catch { setShareMessage('Could not share the profile. You can copy the address from your browser.'); }
  };
  const back = () => openInstitutesDirectory(setCurrentView as never);
  const faculty = inst ? demoInstituteFaculty(inst.id) || [] : [];
  const isDemoFaculty = faculty.length > 0;
  const avg = averageRating(reviews.map(r => r.rating));
  const batches = inst?.batches || [];
  const subjects = Array.from(new Set(faculty.map(f => f.subject)));
  const visibleFaculty = faculty.filter(f => filter === 'All Faculty' || f.subject === filter);
  const exams = Array.from(new Set(batches.map(b => b.targetExam).filter((x): x is string => Boolean(x))));
  const tabs: Array<[Tab, string]> = [['overview', 'Overview & Batches'], ['faculty', 'Faculty'], ['reviews', `Reviews (${reviews.length})`]];
  return (<>
    {isMobileViewport && (
      <MobileShell tone="student">
        <div className="flex items-center gap-2">
          <MobileButton tone="student" variant="ghost" onClick={back}>Back</MobileButton>
          <MobileSectionTitle tone="student">Institute Profile</MobileSectionTitle>
        </div>
        {loading ? <p className="sc-text-11" role="status">Loading institute profile…</p> : error || !inst ? (
          <MobileCard tone="student"><p className="sc-text-11 text-rose-500">{error || 'No institute was selected.'}</p><MobileButton tone="student" variant="ghost" onClick={back}>Open directory</MobileButton></MobileCard>
        ) : (
          <>
            <MobileCard tone="student" className="space-y-2">
              <div className="flex items-start gap-2">
                {inst.logo ? <img src={inst.logo} alt="" className="h-12 w-12 rounded-xl object-cover" /> : null}
                <div className="min-w-0">
                  <h2 className="text-sm font-bold">{inst.name}</h2>
                  <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{locationLine([inst.city, inst.district, inst.state])}</p>
                  <p className="sc-text-11">{averageRating(reviews.map((r) => r.rating))} ★ · {reviews.length} reviews</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {canJoin && !alreadyHere && <MobileButton tone="student" variant="solid" onClick={() => setJoinOpen(true)} disabled={joinState.kind === 'busy'}>Join institute</MobileButton>}
                {canReview && <MobileButton tone="student" variant="ghost" onClick={() => setReviewOpen(true)}>Write review</MobileButton>}
                <MobileButton tone="student" variant="ghost" onClick={() => void share()}>Share</MobileButton>
                <MobileButton tone="student" variant="ghost" onClick={() => { window.open(waEnquiryLink(inst.contactPhone, inst.name, isAuthenticated ? currentUser.name : undefined), '_blank', 'noopener'); }}>WhatsApp</MobileButton>
              </div>
              {alreadyHere && <p className="sc-text-11">You are enrolled at this institute.</p>}
              {joinState.kind === 'done' && joinState.msg && <p className="sc-text-11 text-emerald-500">{joinState.msg}</p>}
              {shareMessage && <p className="sc-text-11">{shareMessage}</p>}
            </MobileCard>
            <MobilePillStrip items={tabs.map(([id, label]) => ({ id, label, active: tab === id }))} onSelect={(id) => setTab(id as Tab)} />
            {tab === 'overview' && (
              <>
                <MobileSectionTitle tone="student">Active Batches</MobileSectionTitle>
                {batches.map((b) => (
                  <MobileRowCard key={b.id || b.name} tone="student" title={b.name} sub={`${b.targetExam || ''}`} onClick={() => setExpandedBatch(expandedBatch === (b.id || b.name) ? null : (b.id || b.name))}>
                    {expandedBatch === (b.id || b.name) && <p className={`sc-text-10 ${MOBILE_TONES.student.muted}`}>{(b as { description?: string }).description || 'Batch details available at the institute.'}</p>}
                  </MobileRowCard>
                ))}
                <MobileSectionTitle tone="student">About &amp; Key Faculty</MobileSectionTitle>
                <MobileCard tone="student"><p className={`sc-text-11 ${MOBILE_TONES.student.muted}`}>{(inst as { about?: string }).about || 'Contact the institute for more information.'}</p></MobileCard>
              </>
            )}
            {tab === 'faculty' && (
              <>
                <MobilePillStrip items={['All Faculty', ...subjects].map((subName) => ({ id: subName, label: subName, active: filter === subName }))} onSelect={setFilter} />
                {visibleFaculty.map((f) => (
                  <MobileRowCard key={f.name} tone="student" title={f.name} sub={`${f.subject}${(f as { qualification?: string }).qualification ? ` · ${(f as { qualification?: string }).qualification}` : ''}`} />
                ))}
              </>
            )}
            {tab === 'reviews' && (
              <>
                <MobileCard tone="student">
                  <p className="text-sm font-bold">Rating Summary</p>
                  <p className="sc-text-11">{averageRating(reviews.map((r) => r.rating))} ★ · {reviews.length} reviews</p>
                </MobileCard>
                {reviews.map((r) => (
                  <MobileRowCard key={r.id} tone="student" title={`${r.rating} ★`} sub={r.text || (r as { comment?: string }).comment || ''} right={<MobileBadge tone="student">{(r as { userName?: string }).userName || 'Student'}</MobileBadge>} />
                ))}
                {reviewOpen && (
                  <MobileCard tone="student" className="space-y-2">
                    <p className="text-sm font-bold">Write a review</p>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <MobileButton key={n} tone="student" variant={myRating >= n ? 'solid' : 'ghost'} onClick={() => setMyRating(n)}>{n}★</MobileButton>
                      ))}
                    </div>
                    <textarea value={myText} onChange={(e) => setMyText(e.target.value)} rows={3} placeholder="Share your experience (10+ characters)" className="w-full rounded-xl border border-slate-200 bg-transparent p-2 sc-text-11 dark:border-slate-700" />
                    {reviewState.msg && <p className="sc-text-11">{reviewState.msg}</p>}
                    <div className="flex gap-2">
                      <MobileButton tone="student" variant="solid" onClick={() => void submitReview()} disabled={reviewState.kind === 'busy'}>Submit</MobileButton>
                      <MobileButton tone="student" variant="ghost" onClick={() => setReviewOpen(false)}>Cancel</MobileButton>
                    </div>
                  </MobileCard>
                )}
              </>
            )}
            {joinOpen && (
              <MobileCard tone="student" className="space-y-2">
                <p className="text-sm font-bold">Join {inst.name}</p>
                <textarea value={joinMsg} onChange={(e) => setJoinMsg(e.target.value)} rows={3} placeholder="Message for the institute (optional)" className="w-full rounded-xl border border-slate-200 bg-transparent p-2 sc-text-11 dark:border-slate-700" />
                {joinState.msg && <p className="sc-text-11">{joinState.msg}</p>}
                <div className="flex gap-2">
                  <MobileButton tone="student" variant="solid" onClick={() => void submitJoin()} disabled={joinState.kind === 'busy'}>Send request</MobileButton>
                  <MobileButton tone="student" variant="ghost" onClick={() => setJoinOpen(false)}>Cancel</MobileButton>
                </div>
              </MobileCard>
            )}
          </>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <main className={`sip-workspace ${embedded ? `sip-shared sip-role-${currentUser.role}` : ''}`}><div className="sip-container">
    <div className="sip-top">{!embedded && <TemplateButton className="sip-menu" aria-label="Open navigation"><Menu size={22} /></TemplateButton>}<TemplateButton className="sip-back" onClick={back}><ArrowLeft size={15} /> Back to Explore Institutes</TemplateButton></div>
    {loading ? <div className="sip-notice" role="status">Loading institute profile…</div> : error || !inst ? <div className="sip-notice" role="alert"><h1>Could not open this profile</h1><p>{error}</p><TemplateButton onClick={() => void load()}>Try again</TemplateButton></div> : <>
      <section className="sip-hero"><div className="sip-hero-main"><div className="sip-logo">{inst.logo ? <img src={inst.logo} alt={`${inst.name} logo`} /> : <span>{(inst.name || '?').slice(0, 2).toUpperCase()}</span>}</div><div className="sip-hero-info"><div className="sip-name"><h1>{inst.name}</h1>{inst.verified ? <span className="sip-verified"><BadgeCheck size={14} /> Verified</span> : <span className="sip-listed">Self-listed</span>}</div><div className="sip-meta"><span><MapPin size={14} /> {locationLine([inst.city, inst.district && inst.district !== inst.city ? inst.district : undefined, inst.state]) || 'Location not provided'}</span>{inst.establishedYear && <span>Est. {inst.establishedYear}</span>}{embedded && inst.contactPhone && <span>Contact: {inst.contactPhone}</span>}{avg !== null && <span><Star size={14} fill="currentColor" className="sip-star" /> <b>{avg.toFixed(1)}</b> ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})</span>}</div><div className="sip-tags">{exams.map(exam => <span key={exam}>{exam}</span>)}{!exams.length && <span>{inst.type}</span>}</div></div></div>
        <div className="sip-hero-actions">{canJoin && !alreadyHere && <TemplateButton className="sip-primary" disabled={joinState.kind === 'done'} onClick={() => { setJoinState({ kind: 'idle' }); setJoinOpen(true); }}>{joinState.kind === 'done' ? <><Check size={16} /> Request Sent</> : <><UserPlus size={16} /> Request to Join</>}</TemplateButton>}{inst.contactPhone && <a className="sip-secondary" href={waEnquiryLink(inst.contactPhone, inst.name, currentUser.name)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp enquiry</a>}<TemplateButton className="sip-secondary sip-share" onClick={() => void share()} aria-label="Share institute profile"><Share2 size={16} /></TemplateButton></div>
      </section>
      {alreadyHere && <p className="sip-feedback" role="status">You are enrolled at this institute.</p>}{joinState.kind === 'done' && <p className="sip-feedback" role="status">{joinState.msg}</p>}{shareMessage && <p className="sip-feedback" role="status">{shareMessage}</p>}
      <nav className="sip-tabs" aria-label="Institute profile sections">{tabs.map(([id, label]) => <TemplateButton key={id} className={tab === id ? 'active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{label}</TemplateButton>)}</nav>
      {tab === 'overview' && <div className="sip-overview"><section><div className="sip-section-title"><h2>Active Batches</h2><p>Explore the batches published by this institute.</p></div>{batches.length ? <div className="sip-batch-grid">{batches.map((b, index) => { const seats = typeof b.totalSeats === 'number' ? Math.max(0, b.totalSeats - (b.studentCount || 0)) : null; const open = expandedBatch === b.id; return <article className="sip-card sip-batch" key={b.id}><div className="sip-batch-top"><div className={`sip-batch-icon ${index % 2 ? 'green' : ''}`}><GraduationCap size={25} /></div><div className="sip-batch-body"><div className="sip-batch-title"><h3>{b.name}</h3>{b.targetExam && <span>{b.targetExam}</span>}</div><p>{b.schedule && <><CalendarDays size={14} /> {b.schedule}</>}{seats !== null && <><Users size={14} /> {seats} seats left</>}{!b.schedule && seats === null && 'Schedule and seats not provided'}</p></div></div><TemplateButton className="sip-link" aria-expanded={open} onClick={() => setExpandedBatch(open ? null : b.id)}>{open ? 'Hide batch details' : 'View Batch'} <ArrowRight size={15} /></TemplateButton>{open && <div className="sip-batch-details"><p><strong>Class:</strong> {b.standardClass || 'Not provided'}</p><p><strong>Schedule:</strong> {b.schedule || 'Not provided'}</p><p><strong>Seats:</strong> {seats === null ? 'Not provided' : `${seats} available`}</p><p><strong>Fees:</strong> {feesLine(b.fees)}</p></div>}</article>; })}</div> : <div className="sip-card sip-empty">No batches have been published yet.</div>}</section>
        <section><div className="sip-section-title"><h2>About &amp; Key Faculty</h2></div><div className="sip-about-grid"><article className="sip-card"><h3>About {inst.name}</h3><p>{inst.about || 'This institute has not added a description yet.'}</p>{!!inst.facilities?.length && <div className="sip-pills">{inst.facilities.map(f => <span key={f}>{f}</span>)}</div>}{!!inst.results?.length && <><h4>Results</h4><div className="sip-pills">{inst.results.map(r => <span key={r}>{r}</span>)}</div></>}{inst.fullAddress && <><h4>Address</h4><p>{inst.fullAddress}</p></>}</article><article className="sip-card sip-key-faculty"><div><h3>Key Faculty</h3>{isDemoFaculty ? <><p className="sip-demo">Example faculty · Demo only</p>{faculty.slice(0,3).map(f => <div key={f.id} className="sip-faculty-mini"><span className="sip-avatar">{f.name.slice(0,1)}</span><strong>{f.name}</strong><span className="sip-subject">{f.subject}</span></div>)}</> : <p>Faculty details have not been published on this public profile.</p>}</div><TemplateButton className="sip-link" onClick={() => setTab('faculty')}>View Faculty <ArrowRight size={15} /></TemplateButton></article></div></section></div>}
      {tab === 'faculty' && <section><div className="sip-section-title"><h2>Faculty</h2><p>{isDemoFaculty ? 'Example faculty shown for this demo listing only.' : 'Public faculty profiles are not available for this institute.'}</p></div>{isDemoFaculty ? <><div className="sip-filters">{['All Faculty', ...subjects].map(subject => <TemplateButton key={subject} aria-pressed={filter === subject} className={filter === subject ? 'active' : ''} onClick={() => setFilter(subject)}>{subject}</TemplateButton>)}</div><div className="sip-faculty-grid">{visibleFaculty.map(f => <article className="sip-card sip-faculty-card" key={f.id}><div className="sip-faculty-head"><span className="sip-avatar large">{f.name.slice(0,1)}</span><div><h3>{f.name}</h3><span className="sip-subject">{f.subject}</span></div></div><p><Users size={14} /> {f.experience}</p></article>)}</div></> : <div className="sip-card sip-empty">Faculty details have not been published on this public profile.</div>}</section>}
      {tab === 'reviews' && <div className="sip-reviews"><aside className="sip-card sip-summary"><h2>Rating Summary</h2><div className="sip-average"><strong>{avg === null ? '—' : avg.toFixed(1)}</strong><span aria-label={avg === null ? 'No ratings' : `${avg.toFixed(1)} out of 5`}>{'★'.repeat(avg === null ? 0 : Math.round(avg))}{'☆'.repeat(avg === null ? 5 : 5 - Math.round(avg))}</span></div><p>{reviews.length ? `Based on ${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'}` : 'No reviews yet'}</p><div className="sip-bars">{[5,4,3,2,1].map(star => { const percent = reviews.length ? Math.round(reviews.filter(r => r.rating === star).length / reviews.length * 100) : 0; return <div key={star}><span>{star} ★</span><div className="sip-bar"><i style={{ width: `${percent}%` }} /></div><span>{percent}%</span></div>; })}</div>{canReview ? <TemplateButton className="sip-primary sip-write" onClick={() => { setReviewOpen(true); setReviewState({ kind:'idle' }); }}>Write a Review</TemplateButton> : <p className="sip-review-help">Only enrolled students and parents can write a review.</p>}</aside><div className="sip-review-feed">{reviewState.kind === 'done' && <p className="sip-feedback" role="status">{reviewState.msg}</p>}{reviewOpen && canReview && <div className="sip-card sip-review-form"><h3>Write a Review</h3><fieldset><legend>Your rating</legend>{[1,2,3,4,5].map(n => <TemplateButton key={n} type="button" aria-label={`${n} star${n === 1 ? '' : 's'}`} aria-pressed={myRating === n} onClick={() => setMyRating(n)}><Star size={23} fill={n <= myRating ? 'currentColor' : 'none'} /></TemplateButton>)}</fieldset><label htmlFor="sip-review-text">Your experience</label><textarea id="sip-review-text" rows={4} value={myText} onChange={e => setMyText(e.target.value)} placeholder="Share your experience (at least 10 characters)" />{reviewState.kind === 'error' && <p className="sip-error" role="alert">{reviewState.msg}</p>}<div className="sip-form-actions"><TemplateButton className="sip-primary" disabled={reviewState.kind === 'busy'} onClick={() => void submitReview()}>{reviewState.kind === 'busy' ? 'Saving…' : 'Submit review'}</TemplateButton><TemplateButton className="sip-secondary" disabled={reviewState.kind === 'busy'} onClick={() => setReviewOpen(false)}>Cancel</TemplateButton></div></div>}{reviews.length ? reviews.map(r => <article className="sip-card sip-review" key={r.id}><div className="sip-review-head"><span className="sip-avatar">{(r.authorName || '?').slice(0,1).toUpperCase()}</span><div><strong>{r.authorName}</strong><span className="sip-review-meta">{r.authorClass || r.authorRole} · Verified {r.authorRole}</span><span className="sip-review-stars" aria-label={`${r.rating} out of 5`}>{'★'.repeat(Math.max(0,Math.min(5,r.rating)))}{'☆'.repeat(Math.max(0,5-Math.min(5,r.rating)))}</span></div><time>{r.createdAt ? formatAppDate(r.createdAt) : ''}</time></div><p>{r.text}</p></article>) : <div className="sip-card sip-empty">No reviews have been published yet.</div>}</div></div>}
      {joinOpen && <div className="sip-dialog-overlay" onMouseDown={e => { if (e.target === e.currentTarget && joinState.kind !== 'busy') setJoinOpen(false); }}><AccessibleDialog className="sip-dialog" aria-labelledby="sip-join-title" onClose={() => setJoinOpen(false)} dismissible={joinState.kind !== 'busy'}><div className="sip-dialog-title"><h2 id="sip-join-title">Request to Join</h2><TemplateButton aria-label="Close join request" disabled={joinState.kind === 'busy'} onClick={() => setJoinOpen(false)}><X size={20} /></TemplateButton></div><p>Your profile ({currentUser.schoolConnectId}) will be shared with {inst.name}. The institute must approve your request.</p><label htmlFor="sip-join-message">Message <span>(optional)</span></label><textarea id="sip-join-message" rows={3} maxLength={300} value={joinMsg} onChange={e => setJoinMsg(e.target.value)} placeholder="Tell the institute what you're looking for" />{joinState.kind === 'error' && <p className="sip-error" role="alert">{joinState.msg}</p>}<div className="sip-form-actions"><TemplateButton className="sip-primary" disabled={joinState.kind === 'busy'} onClick={() => void submitJoin()}>{joinState.kind === 'busy' ? 'Sending…' : 'Send request'}</TemplateButton><TemplateButton className="sip-secondary" disabled={joinState.kind === 'busy'} onClick={() => setJoinOpen(false)}>Cancel</TemplateButton></div></AccessibleDialog></div>}
    </>}
  </div></main>
    </DesktopShell>
  </>);
}
