import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MOBILE_TONES } from '../mobile/MobileLayout';
import { ArrowRight, ArrowUpRight, BadgeCheck, BellRing, Building2, CheckCircle2, CircleHelp, ClipboardList, Clock3, CreditCard, FileClock, Fingerprint, Globe2, Headphones, Link2, LockKeyhole, MapPin, Search, ShieldAlert, ShieldCheck, UserRound, Users, type LucideIcon } from 'lucide-react';
import { Button } from '../ui/Button';

import AdminFamilyUnlinkForm from './AdminFamilyUnlinkForm';

type PreviewKind = 'users' | 'family' | 'commerce' | 'safety' | 'support' | 'website' | 'audit';

interface PreviewContent {
  eyebrow: string;
  title: string;
  description: string;
  workflows: { label: string; detail: string }[];
  integration: string;
  relatedSection: string;
  relatedLabel: string;
  icon: LucideIcon;
  tone: string;
  heroTone: string;
  glow: string;
}

const PREVIEW_CONTENT: Record<PreviewKind, PreviewContent> = {
  users: {
    eyebrow: 'IDENTITY & ACCESS',
    title: 'Users & roles',
    description: 'School-Connect ID ya email se account lookup karein, role access samjhein, aur sensitive account requests ko review karein.',
    workflows: [
      { label: 'Account lookup', detail: 'Search by verified ID or email; show only the minimum profile fields.' },
      { label: 'Role changes', detail: 'Require a reason, actor identity, and before/after access record.' },
      { label: 'Suspend / restore', detail: 'Use a protected server action with an appeal and recovery path.' },
      { label: 'Privacy requests', detail: 'Review export or deletion requests without exposing passwords or private credentials.' },
    ],
    integration: 'Account lookup (protected search) aur suspend/restore connected hain: suspend Supabase Auth ban lagata hai (sign-in blocked), har change audit-first hai. Export/deletion abhi nahi hai.',
    relatedSection: 'analytics',
    relatedLabel: 'Open platform analytics',
    icon: Users,
    tone: 'text-cyan-200 border-cyan-300/20 bg-cyan-300/[0.07]',
    heroTone: 'from-cyan-500/15 via-slate-900 to-slate-950', glow: 'bg-cyan-300/10',
  },
  family: {
    eyebrow: 'CONSENT & CONNECTIONS',
    title: 'Family & institute links',
    description: 'Parent-child consent links aur student-institute affiliation requests ko privacy-first oversight ke saath review karein.',
    workflows: [
      { label: 'Parent ↔ student link', detail: 'Verify the child’s consent before any connection becomes visible.' },
      { label: 'Revoke or unlink', detail: 'Allow the student or authorized guardian to end a link with a recorded reason.' },
      { label: 'Institute affiliation', detail: 'Review join, transfer, and removal requests with the institution’s authority kept separate.' },
      { label: 'Consent exceptions', detail: 'Route age, identity, and disputed-consent cases to a restricted review path.' },
    ],
    integration: 'Parent unlink is connected: POST /api/platform-admin/family/unlink (Platform Admin only, audit row first, reason required). Baaki parent/institution flows role portals me hi rehte hain; platform-wide link browsing abhi nahi hai.',
    relatedSection: 'approvals',
    relatedLabel: 'Open institute listing approvals',
    icon: Link2,
    tone: 'text-emerald-200 border-emerald-300/20 bg-emerald-300/[0.07]',
    heroTone: 'from-emerald-500/15 via-slate-900 to-slate-950', glow: 'bg-emerald-300/10',
  },
  commerce: {
    eyebrow: 'FINANCE OPERATIONS',
    title: 'Store & payments',
    description: 'Orders, refunds, seller payouts, and reconciliation ko platform-wide ek auditable finance workflow me laayein.',
    workflows: [
      { label: 'Orders & settlement', detail: 'Read verified order state and trace every gateway reference.' },
      { label: 'Payment failures', detail: 'List only provider-confirmed failures; verification timeouts stay pending.' },
      { label: 'Refunds', detail: 'Use a protected action with a reason, race-safe claim, and audit trail.' },
      { label: 'Payouts', detail: 'Read seller requests; do not label a transfer complete without an actual settlement.' },
    ],
    integration: 'Seller-side order flows maujood hain. Central finance actions ke liye protected admin APIs aur immutable payment audit trail banana baaki hai.',
    relatedSection: 'analytics',
    relatedLabel: 'Review current platform analytics',
    icon: CreditCard,
    tone: 'text-teal-200 border-teal-300/20 bg-teal-300/[0.07]',
    heroTone: 'from-teal-500/15 via-slate-900 to-slate-950', glow: 'bg-teal-300/10',
  },
  safety: {
    eyebrow: 'TRUST & SAFETY',
    title: 'Safety & reports',
    description: 'Profiles, community spaces, institutes, aur learning content se aayi reports ko consistent review process me handle karein.',
    workflows: [
      { label: 'Report intake', detail: 'Capture source, category, affected item, and reporter context.' },
      { label: 'Triage & assignment', detail: 'Prioritize by severity and route to a named reviewer.' },
      { label: 'Moderation decision', detail: 'Hide, restore, or restrict only through a reasoned server action.' },
      { label: 'Appeal & evidence', detail: 'Preserve decision history; private messages are not an unrestricted admin feed.' },
    ],
    integration: 'Central report-intake aur moderation queue connected nahi hai. Private messages ko routine admin browsing ke liye expose nahi kiya jayega.',
    relatedSection: 'institutes',
    relatedLabel: 'Open institute controls',
    icon: ShieldAlert,
    tone: 'text-rose-200 border-rose-300/20 bg-rose-300/[0.07]',
    heroTone: 'from-rose-500/15 via-slate-900 to-slate-950', glow: 'bg-rose-300/10',
  },
  support: {
    eyebrow: 'HELP DESK',
    title: 'Support inbox',
    description: 'Login, account, payment, parent-link, aur content queries ko owner, status, aur next step ke saath track karein.',
    workflows: [
      { label: 'Ticket intake', detail: 'Collect category, consented contact route, and linked order or account ID.' },
      { label: 'Owner & priority', detail: 'Assign a staff owner and a transparent priority; never invent an SLA.' },
      { label: 'Response history', detail: 'Keep replies and handoffs attached to the original request.' },
      { label: 'Resolution & reopen', detail: 'Record the actual outcome and let the requester reopen unresolved cases.' },
    ],
    integration: 'Abhi central ticketing backend nahi hai. Isliye yahan fake tickets, response-time numbers, ya empty-as-zero inbox nahi dikhaya jaata.',
    relatedSection: 'system',
    relatedLabel: 'Open system health',
    icon: Headphones,
    tone: 'text-orange-200 border-orange-300/20 bg-orange-300/[0.07]',
    heroTone: 'from-orange-500/15 via-slate-900 to-slate-950', glow: 'bg-orange-300/10',
  },
  website: {
    eyebrow: 'PUBLISHING WORKFLOW',
    title: 'Website & CMS',
    description: 'Homepage banners, notices, FAQs, and approved site copy ko draft se review aur publish tak manage karein.',
    workflows: [
      { label: 'Page & notice drafts', detail: 'Edit approved content types without changing application tabs or role portals.' },
      { label: 'Preview & approval', detail: 'Review the exact responsive page before publication.' },
      { label: 'Publish & rollback', detail: 'Record who published each version and restore a prior version if needed.' },
      { label: 'SEO & accessibility', detail: 'Validate headings, links, image text, and metadata before publishing.' },
    ],
    integration: 'Landing-page aur legal content abhi repository files me maintained hai. CMS ko live karne ke liye content model, preview, permission, aur publish APIs chahiye.',
    relatedSection: 'notifications',
    relatedLabel: 'Open role notification sender',
    icon: Globe2,
    tone: 'text-sky-200 border-sky-300/20 bg-sky-300/[0.07]',
    heroTone: 'from-sky-500/15 via-slate-900 to-slate-950', glow: 'bg-sky-300/10',
  },
  audit: {
    eyebrow: 'SECURITY & GOVERNANCE',
    title: 'Audit & access',
    description: 'Sensitive changes ke actor, timestamp, reason, aur entity ko read-only audit trail me review karein.',
    workflows: [
      { label: 'Actor & capability', detail: 'Identify the account and verified role that performed a privileged action.' },
      { label: 'Change record', detail: 'Keep target, timestamp, reason, and a safe before/after summary.' },
      { label: 'Access review', detail: 'Review admin grants, removals, and service access separately from institution admins.' },
      { label: 'Retention & export', detail: 'Make audit history append-only, filterable, and exportable under policy.' },
    ],
    integration: 'Institution-side audit actions available hain, lekin complete platform-admin event API is module se connected nahi hai.',
    relatedSection: 'system',
    relatedLabel: 'Review system health',
    icon: LockKeyhole,
    tone: 'text-indigo-200 border-indigo-300/20 bg-indigo-300/[0.07]',
    heroTone: 'from-indigo-500/15 via-slate-900 to-slate-950', glow: 'bg-indigo-300/10',
  },
};

const PreviewVisual: React.FC<{ kind: PreviewKind }> = ({ kind }) => {
  if (kind === 'users') {
    return (
      <div className="rounded-2xl border border-cyan-300/10 bg-slate-950/55 p-4" data-testid="preview-visual-users">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-200">Directory controls</p>
          <Search className="h-4 w-4 text-cyan-300" />
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-xs text-slate-600"><Search className="h-3.5 w-3.5" /> Search ID / email</div>
        <div className="mt-3 flex flex-wrap gap-1.5">{['Student', 'Parent', 'Teacher', 'Institute'].map((role) => <span key={role} className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-1 text-xs text-slate-500">{role}</span>)}</div>
        <p className="mt-3 text-xs text-slate-600">Filters only · no user records loaded</p>
      </div>
    );
  }
  if (kind === 'family') {
    return (
      <div className="rounded-2xl border border-emerald-300/10 bg-slate-950/55 p-4" data-testid="preview-visual-family">
        <p className="text-xs font-semibold text-slate-200">Connection review path</p>
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-2">
          {[{ icon: Users, label: 'Parent', color: 'text-emerald-300' }, { icon: UserRound, label: 'Student', color: 'text-cyan-300' }, { icon: Building2, label: 'Institute', color: 'text-amber-300' }].map((item, index) => {
            const Icon = item.icon;
            return <React.Fragment key={item.label}>{index > 0 && <span className="h-px w-4 bg-slate-700" />}<div className="flex flex-col items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-2"><Icon className={`h-4 w-4 ${item.color}`} /><span className="text-xs text-slate-500">{item.label}</span></div></React.Fragment>;
          })}
        </div>
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-emerald-300"><ShieldCheck className="h-3.5 w-3.5" />Consent stays the gate</p>
      </div>
    );
  }
  if (kind === 'commerce') {
    return (
      <div className="overflow-hidden rounded-2xl border border-teal-300/10 bg-slate-950/55" data-testid="preview-visual-commerce">
        <div className="grid grid-cols-[1.2fr_0.8fr_0.8fr] gap-2 border-b border-slate-800 px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-600"><span>Order</span><span>Payment</span><span>Settlement</span></div>
        <div className="grid min-h-24 place-items-center px-4 py-5 text-center"><div><CreditCard className="mx-auto h-5 w-5 text-teal-300" /><p className="mt-2 text-xs font-semibold text-slate-400">Finance feed not connected</p><p className="mt-1 text-xs text-slate-600">No sample orders or amounts</p></div></div>
      </div>
    );
  }
  if (kind === 'safety') {
    return (
      <div className="rounded-2xl border border-rose-300/10 bg-slate-950/55 p-4" data-testid="preview-visual-safety">
        <p className="text-xs font-semibold text-slate-200">Moderation flow</p>
        <div className="mt-3 grid grid-cols-3 gap-2">{[{ label: 'Intake', icon: ClipboardList }, { label: 'Investigate', icon: Search }, { label: 'Decision', icon: CheckCircle2 }].map((step, index) => { const Icon = step.icon; return <div key={step.label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5"><Icon className={`h-4 w-4 ${index === 2 ? 'text-emerald-300' : 'text-rose-300'}`} /><p className="mt-2 text-xs font-medium text-slate-400">{step.label}</p></div>; })}</div>
        <p className="mt-3 text-xs text-slate-600">Workflow preview · no reports loaded</p>
      </div>
    );
  }
  if (kind === 'support') {
    return (
      <div className="rounded-2xl border border-orange-300/10 bg-slate-950/55 p-4" data-testid="preview-visual-support">
        <p className="text-xs font-semibold text-slate-200">Resolution lifecycle</p>
        <div className="mt-3 space-y-2">{[{ title: 'New request', icon: BellRing }, { title: 'Assigned owner', icon: UserRound }, { title: 'Resolved with reply', icon: CheckCircle2 }].map((step, index) => { const Icon = step.icon; return <div key={step.title} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/65 px-3 py-2"><span className={`grid h-7 w-7 place-items-center rounded-lg ${index === 2 ? 'bg-emerald-400/10 text-emerald-300' : 'bg-orange-300/10 text-orange-200'}`}><Icon className="h-3.5 w-3.5" /></span><span className="text-xs text-slate-400">{step.title}</span></div>; })}</div>
      </div>
    );
  }
  if (kind === 'website') {
    return (
      <div className="rounded-2xl border border-sky-300/10 bg-slate-950/55 p-4" data-testid="preview-visual-website">
        <div className="mb-3 flex items-center justify-between"><p className="text-xs font-semibold text-slate-200">Editorial stages</p><Globe2 className="h-4 w-4 text-sky-300" /></div>
        <div className="grid grid-cols-3 gap-2">{[{ label: 'Draft', tone: 'text-slate-400' }, { label: 'Review', tone: 'text-amber-300' }, { label: 'Publish', tone: 'text-sky-300' }].map((stage, index) => <div key={stage.label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5"><span className={`text-xs font-semibold ${stage.tone}`}>{stage.label}</span><div className={`mt-2 h-1 rounded-full ${index === 0 ? 'bg-slate-700' : index === 1 ? 'bg-amber-400/40' : 'bg-sky-400/25'}`} /></div>)}</div>
        <p className="mt-3 text-xs text-slate-600">CMS path only · no live page edits</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-indigo-300/10 bg-slate-950/55 p-4" data-testid="preview-visual-audit">
      <div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold text-slate-200">Audit trail structure</p><Fingerprint className="h-4 w-4 text-indigo-300" /></div>
      <div className="mt-3 grid grid-cols-[0.8fr_1.1fr_1fr] gap-2 border-y border-slate-800 py-2 text-xs font-bold uppercase tracking-wide text-slate-600"><span>Actor</span><span>Action</span><span>Timestamp</span></div>
      <div className="grid min-h-14 place-items-center text-xs text-slate-600">No platform audit records connected</div>
    </div>
  );
};

// Workflows with a real protected backend behind them. Everything else stays
// labelled "Not connected" — the preview must not fake a backend.
const CONNECTED_WORKFLOWS: Partial<Record<PreviewKind, string[]>> = {
  users: ['Account lookup', 'Suspend / restore'],
  family: ['Revoke or unlink'],
};

export const AdminModulePreview: React.FC<{
  kind: PreviewKind;
  onNavigate: (section: string) => void;
}> = ({ kind, onNavigate }) => {
  const content = PREVIEW_CONTENT[kind];
  const isMobileViewport = useIsMobileViewport();
  const Icon = content.icon;
  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileCard tone="admin" className="space-y-2.5 text-xs">
            <h2 className="text-sm font-bold">{content.title}</h2>
            <p className={MOBILE_TONES.admin.muted}>{content.integration}</p>
            {content.workflows.map((workflow) => (
              <div key={workflow.label} className={`flex items-center justify-between gap-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                <div className="min-w-0"><p className="font-semibold">{workflow.label}</p><p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{workflow.detail}</p></div>
                {(CONNECTED_WORKFLOWS[kind] || []).includes(workflow.label) ? (
                  <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 sc-text-10 font-semibold text-emerald-700 dark:text-emerald-300">Connected</span>
                ) : (
                  <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 sc-text-10 font-semibold text-amber-700 dark:text-amber-300">Not connected</span>
                )}
              </div>
            ))}
            {kind === 'family' && <AdminFamilyUnlinkForm />}
            <MobileButton tone="admin" full onClick={() => onNavigate(content.relatedSection)}>{content.relatedLabel}</MobileButton>
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-5" data-testid={`admin-preview-${kind}`}>
      <section className={`relative isolate overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br ${content.heroTone} p-5 sm:p-7`}>
        <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.75fr)] lg:items-center">
          <div className="max-w-3xl">
            <p className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] ${content.tone.split(' ')[0]}`}><Icon className="h-3.5 w-3.5" />{content.eyebrow}</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">{content.title}</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">{content.description}</p>
            {kind === 'family' ? (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-semibold text-emerald-100"><ShieldCheck className="h-3.5 w-3.5" />Parent unlink connected · audit recorded</div>
            ) : (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold text-amber-100"><CircleHelp className="h-3.5 w-3.5" />Backend integration required</div>
            )}
          </div>
          <PreviewVisual kind={kind} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${content.tone}`}><Icon className="h-4 w-4" /></span>
            <div><h3 className="text-sm font-bold text-slate-100">How this area should work</h3><p className="mt-1 text-xs text-slate-500">Designed around the actual workflow, not placeholder totals.</p></div>
          </div>
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-start gap-3"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" /><p className="text-xs leading-5 text-slate-400">{content.integration}</p></div>
            {kind === 'family' && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-emerald-300"><BadgeCheck className="h-3.5 w-3.5" />Consent is required before linkage data is exposed.</p>}
            {kind === 'family' && <AdminFamilyUnlinkForm />}
            {kind === 'audit' && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-indigo-300"><FileClock className="h-3.5 w-3.5" />Audit records should be append-only and read-only here.</p>}
            {kind === 'commerce' && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-teal-300"><ShieldCheck className="h-3.5 w-3.5" />Refund and payout writes need explicit confirmation and immutable logs.</p>}
            {kind === 'safety' && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-rose-300"><ShieldAlert className="h-3.5 w-3.5" />Private conversations are not a default moderation data source.</p>}
            {kind === 'website' && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-sky-300"><MapPin className="h-3.5 w-3.5" />Draft changes must be previewed before they affect the public site.</p>}
            {kind === 'support' && <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-orange-300"><Clock3 className="h-3.5 w-3.5" />Ticket details should be visible only to assigned support staff.</p>}
          </div>
        </section>

        <section className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:p-5">
          <div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg border border-slate-700 bg-slate-950 text-slate-300"><ClipboardList className="h-4 w-4" /></span><h3 className="text-sm font-bold text-slate-100">Related live workflow</h3></div>
          <p className="mt-2 text-xs leading-5 text-slate-500">A connected area you can use today while this module waits for its protected backend.</p>
          <div className="mt-4 space-y-2" data-testid={`admin-workflow-map-${kind}`}>
            {content.workflows.map((workflow) => (
              <div key={workflow.label} className="rounded-xl border border-slate-800 bg-slate-950/55 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-200">{workflow.label}</p>
                  {(CONNECTED_WORKFLOWS[kind] || []).includes(workflow.label) ? (
                    <span className="rounded-full border border-emerald-400/20 bg-emerald-400/[0.08] px-2 py-0.5 text-xs font-semibold text-emerald-200">Connected</span>
                  ) : (
                    <span className="rounded-full border border-amber-400/15 bg-amber-400/[0.05] px-2 py-0.5 text-xs font-semibold text-amber-200">Not connected</span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-4 text-slate-500">{workflow.detail}</p>
              </div>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={() => onNavigate(content.relatedSection)} className="mt-4 self-start">{content.relatedLabel}<ArrowRight className="h-3.5 w-3.5" /></Button>
          <p className="mt-4 border-t border-slate-800 pt-3 text-xs leading-4 text-slate-600"><ArrowUpRight className="mr-1 inline h-3.5 w-3.5" />No records or metrics are displayed in this view.</p>
        </section>
      </div>
    </div>
      </DesktopShell>
    </>
  );
};
