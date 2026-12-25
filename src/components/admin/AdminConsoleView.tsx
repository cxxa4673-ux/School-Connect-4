/*
 * Platform owner's workspace. Existing tools remain the same components and
 * keep their existing APIs/actions; this shell only groups them into a shorter,
 * responsive admin navigation.
 */
import React from 'react';
import { userFacingMessage } from '../../lib/userFacingError';
import { formatAppDate } from '../../lib/appDate';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeIndianRupee,
  BarChart3,
  BellRing,
  BookMarked,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  CreditCard,
  FileQuestion,
  FlaskConical,
  GraduationCap,
  Inbox,
  Info,
  LayoutDashboard,
  Link2,
  LockKeyhole,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Moon,
  UserRound,
  Users,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { ROLE_HOME, useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { fetchAdminListings, reviewAdminListing, type AdminListingRow } from '../../services/discoveryService';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileIconButton, MobileInput, MobilePillStrip, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import { RoleMobilePillStrip } from '../mobile/RoleMobilePillStrip';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminMobileHeader } from '../mobile/AdminMobileHeader';
import { AdminBadgesPanel } from './AdminBadgesPanel';
import { AdminCommercePanel } from './AdminCommercePanel';
import { AdminPlanPaymentPanel } from './AdminPlanPaymentPanel';
import { AdminUserDirectory } from './AdminUserDirectory';
import { AdminReviewModerationPanel } from './AdminReviewModerationPanel';
import { AdminAuditPanel } from './AdminAuditPanel';
import { AdminModulePreview } from './AdminModulePreview';
import { AdminNotesPublisherPanel } from './AdminNotesPublisherPanel';
import { AdminNotificationsPanel } from './AdminNotificationsPanel';
import { AdminOverviewPanel } from './AdminOverviewPanel';
import { AdminQuestionBankPanel } from './AdminQuestionBankPanel';
import { AdminSystemHealthPanel } from './AdminSystemHealthPanel';
import { AdminTestComposerPanel } from './AdminTestComposerPanel';
import { BulkContentUpload } from './BulkContentUpload';
import { ExamClassManager } from './ExamClassManager';
import { QuestionBankManager } from './QuestionBankManager';
import { SyllabusStudio } from './SyllabusStudio';
import { SyllabusMappingPanel } from './SyllabusMappingPanel';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { MESSAGES } from '../../lib/messages';

type AdminArea = 'overview' | 'people' | 'learning' | 'communications' | 'operations' | 'insights';
type AdminModule =
  | 'users' | 'institutes' | 'family' | 'approvals'
  | 'curriculum' | 'questions' | 'tests' | 'library'
  | 'notifications'
  | 'plans' | 'commerce' | 'safety' | 'audit'
  | 'analytics' | 'system';
type PreviewModule = Extract<AdminModule, 'family'>;
type Availability = 'connected' | 'preview' | 'server' | 'secure';

interface AreaMeta {
  id: AdminArea;
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
  active: string;
  iconBox: string;
  hero: string;
}

interface ModuleMeta {
  id: AdminModule;
  area: Exclude<AdminArea, 'overview'>;
  label: string;
  description: string;
  icon: LucideIcon;
  availability: Availability;
  color: string;
  tile: string;
}

const AREA_META: Record<AdminArea, AreaMeta> = {
  overview: {
    id: 'overview', label: 'Overview', description: 'Platform status, live activity, and the next admin actions.', icon: LayoutDashboard,
    color: 'text-indigo-300', active: 'border-indigo-400/30 bg-indigo-400/10 text-indigo-100', iconBox: 'border-indigo-400/20 bg-indigo-500/10 text-indigo-300',
    hero: 'from-indigo-500/15 via-slate-900 to-slate-950',
  },
  people: {
    id: 'people', label: 'People', description: 'Account access, institute review, and family connections.', icon: UsersRound,
    color: 'text-cyan-300', active: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-100', iconBox: 'border-cyan-400/20 bg-cyan-500/10 text-cyan-300',
    hero: 'from-cyan-500/15 via-slate-900 to-slate-950',
  },
  learning: {
    id: 'learning', label: 'Learning', description: 'One place for curriculum, question banks, tests, and study notes.', icon: GraduationCap,
    color: 'text-violet-300', active: 'border-violet-400/30 bg-violet-400/10 text-violet-100', iconBox: 'border-violet-400/20 bg-violet-500/10 text-violet-300',
    hero: 'from-violet-500/15 via-slate-900 to-slate-950',
  },
  communications: {
    id: 'communications', label: 'Communications', description: 'App-wide and role-targeted notices.', icon: BellRing,
    color: 'text-amber-300', active: 'border-amber-400/30 bg-amber-400/10 text-amber-100', iconBox: 'border-amber-400/20 bg-amber-500/10 text-amber-300',
    hero: 'from-amber-500/15 via-slate-900 to-slate-950',
  },
  operations: {
    id: 'operations', label: 'Operations', description: 'Commerce, review safety, and access workflows.', icon: ShieldCheck,
    color: 'text-rose-300', active: 'border-rose-400/30 bg-rose-400/10 text-rose-100', iconBox: 'border-rose-400/20 bg-rose-500/10 text-rose-300',
    hero: 'from-rose-500/15 via-slate-900 to-slate-950',
  },
  insights: {
    id: 'insights', label: 'Insights', description: 'Live platform analytics and read-only system diagnostics.', icon: BarChart3,
    color: 'text-emerald-300', active: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-100', iconBox: 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300',
    hero: 'from-emerald-500/15 via-slate-900 to-slate-950',
  },
};

const AREA_MOBILE_LABELS: Record<AdminArea, string> = {
  overview: 'Overview',
  people: 'People',
  learning: 'Learning',
  communications: 'Notices',
  operations: 'Operations',
  insights: 'Insights',
};

const AREA_ORDER: AdminArea[] = ['overview', 'people', 'learning', 'communications', 'operations', 'insights'];

const MODULE_META: Record<AdminModule, ModuleMeta> = {
  users: { id: 'users', area: 'people', label: 'Users & roles', description: 'Protected read-only ID and email lookup', icon: Users, availability: 'secure', color: 'text-cyan-300', tile: 'border-cyan-400/15 bg-cyan-400/[0.04]' },
  institutes: { id: 'institutes', area: 'people', label: 'Institutes', description: 'Badges and directory featuring', icon: Building2, availability: 'connected', color: 'text-sky-300', tile: 'border-sky-400/15 bg-sky-400/[0.04]' },
  family: { id: 'family', area: 'people', label: 'Family & links', description: 'Consent and affiliation oversight', icon: Link2, availability: 'preview', color: 'text-emerald-300', tile: 'border-emerald-400/15 bg-emerald-400/[0.04]' },
  approvals: { id: 'approvals', area: 'people', label: 'Listing approvals', description: 'Review institute go-live requests', icon: Inbox, availability: 'connected', color: 'text-amber-300', tile: 'border-amber-400/15 bg-amber-400/[0.04]' },
  curriculum: { id: 'curriculum', area: 'learning', label: 'Curriculum', description: 'Exams, classes, syllabus, bulk upload', icon: GraduationCap, availability: 'connected', color: 'text-violet-300', tile: 'border-violet-400/15 bg-violet-400/[0.04]' },
  questions: { id: 'questions', area: 'learning', label: 'Question bank', description: 'Install, search, edit, and withdraw', icon: FileQuestion, availability: 'connected', color: 'text-blue-300', tile: 'border-blue-400/15 bg-blue-400/[0.04]' },
  tests: { id: 'tests', area: 'learning', label: 'Test studio', description: 'Compose official practice papers', icon: FlaskConical, availability: 'connected', color: 'text-fuchsia-300', tile: 'border-fuchsia-400/15 bg-fuchsia-400/[0.04]' },
  library: { id: 'library', area: 'learning', label: 'Study library', description: 'Publish verified notes and resources', icon: BookMarked, availability: 'connected', color: 'text-teal-300', tile: 'border-teal-400/15 bg-teal-400/[0.04]' },
  notifications: { id: 'notifications', area: 'communications', label: 'Notices & notifications', description: 'Send to everyone or one role; review history and retract active notices', icon: BellRing, availability: 'server', color: 'text-amber-300', tile: 'border-amber-400/20 bg-amber-400/[0.06]' },
  plans: { id: 'plans', area: 'operations', label: 'Plans & monetization', description: 'Independent & school plans, 24-feature quotas, custom SC-INS builder, and usage X-ray', icon: BadgeIndianRupee, availability: 'connected', color: 'text-amber-300', tile: 'border-amber-400/15 bg-amber-400/[0.04]' },
  commerce: { id: 'commerce', area: 'operations', label: 'Store & payments', description: 'Orders, failures, refunds, support, and payouts', icon: CreditCard, availability: 'secure', color: 'text-emerald-300', tile: 'border-emerald-400/15 bg-emerald-400/[0.04]' },
  safety: { id: 'safety', area: 'operations', label: 'Review moderation', description: 'Moderate public institute reviews; report intake is not connected', icon: ShieldAlert, availability: 'secure', color: 'text-rose-300', tile: 'border-rose-400/15 bg-rose-400/[0.04]' },
  audit: { id: 'audit', area: 'operations', label: 'Action audit', description: 'Commerce, review, and notice events', icon: LockKeyhole, availability: 'secure', color: 'text-slate-300', tile: 'border-slate-600/60 bg-slate-800/30' },
  analytics: { id: 'analytics', area: 'insights', label: 'Platform analytics', description: 'Activity, content coverage, and exam demand', icon: BarChart3, availability: 'connected', color: 'text-emerald-300', tile: 'border-emerald-400/15 bg-emerald-400/[0.04]' },
  system: { id: 'system', area: 'insights', label: 'System health', description: 'API, AI chain, and queue signals', icon: Activity, availability: 'connected', color: 'text-blue-300', tile: 'border-blue-400/15 bg-blue-400/[0.04]' },
};

const AREA_MODULES: Record<Exclude<AdminArea, 'overview'>, AdminModule[]> = {
  people: ['users', 'institutes', 'family', 'approvals'],
  learning: ['curriculum', 'questions', 'tests', 'library'],
  communications: ['notifications'],
  operations: ['plans', 'commerce', 'safety', 'audit'],
  insights: ['analytics', 'system'],
};

/** Phones open an area on its first module, in the design's order; there is no hub page in between. */
const PHONE_MODULES: Record<Exclude<AdminArea, 'overview'>, [AdminModule, string][]> = {
  people: [['approvals', 'Listing Approvals'], ['users', 'Users & Roles'], ['institutes', 'Institutes & Badges'], ['family', 'Family Links']],
  learning: [['curriculum', 'Curriculum'], ['questions', 'Question Bank'], ['tests', 'Test Studio'], ['library', 'Study Library']],
  communications: [['notifications', 'Notices']],
  operations: [['plans', 'Plans & Monetization'], ['commerce', 'Store & Payments'], ['safety', 'Review Moderation'], ['audit', 'Action Audit']],
  insights: [['analytics', 'Platform Analytics'], ['system', 'System Health']],
};
const PHONE_TITLES: Partial<Record<AdminModule, string>> = { institutes: 'Institutes', plans: 'Plans', safety: 'Moderation', analytics: 'Analytics' };
const phoneTitle = (id: AdminModule) => PHONE_TITLES[id] || PHONE_MODULES[MODULE_META[id].area].find(([module]) => module === id)?.[1] || MODULE_META[id].label;
/** Notices sit in the menu, Quick Search and the overview; the bar keeps the design's five tabs. */
const PHONE_BAR: [AdminArea, string][] = [['overview', 'Overview'], ['people', 'People'], ['learning', 'Learning'], ['operations', 'Ops'], ['insights', 'Insights']];

const PREVIEW_KIND: Partial<Record<AdminModule, PreviewModule>> = {
  family: 'family',
};

const ROLE_META: Record<string, { label: string; home: string; icon: LucideIcon }> = {
  student: { label: 'Student', home: 'Dashboard', icon: GraduationCap },
  parent: { label: 'Parent', home: 'Parent home', icon: UsersRound },
  teacher: { label: 'Teacher', home: 'Faculty desk', icon: UserRound },
  institution_admin: { label: 'Institution Admin', home: 'Institute portal', icon: Building2 },
};

/* 📥 Existing institute-listing review workflow. Its API calls and actions are kept intact. */
/** 📥 Approvals — institute listing review queue (Go-Live gate). */
const AdminApprovalsPanel: React.FC = () => {
  const { currentUser } = useApp();
  const [rows, setRows] = React.useState<AdminListingRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [adminConfigured, setAdminConfigured] = React.useState(true);
  const [busyId, setBusyId] = React.useState('');
  const isMobileViewport = useIsMobileViewport();
  const [noteFor, setNoteFor] = React.useState('');
  const [note, setNote] = React.useState('');
  const [flash, setFlash] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminListings({ id: currentUser.id, email: currentUser.email, role: currentUser.role });
      if (res.ok && res.data) {
        setRows(res.data.listings);
        setAdminConfigured(res.data.pendingConfigured);
      } else {
        setError(res.message || 'Queue load nahi hui.');
      }
    } catch {
      // Was an endless spinner with no rows and no reason.
      setError('Queue load nahi hui — server se connection nahi bana.');
    } finally {
      setLoading(false);
    }
  }, [currentUser.id, currentUser.email, currentUser.role]);

  React.useEffect(() => {
    load();
  }, [load]);

  const decide = async (row: AdminListingRow, approve: boolean) => {
    if (!approve && note.trim().length < 3 && noteFor === row.id) {
      setFlash('Reject karne ke liye reason likhna zaroori hai.');
      return;
    }
    setBusyId(row.id);
    let res: Awaited<ReturnType<typeof reviewAdminListing>>;
    try {
      res = await reviewAdminListing(row.id, approve, noteFor === row.id ? note.trim() : '', {
        id: currentUser.id,
        email: currentUser.email,
        role: currentUser.role,
      });
    } catch (err) {
      // A throw left `busyId` set, so that row's Approve/Reject stayed disabled
      // for the rest of the session and nothing was said about the listing.
      setFlash(
        userFacingMessage(String((err as Error)?.message || err), 'Review save nahi hua — connection check karke dobara try karein.'),
      );
      return;
    } finally {
      setBusyId('');
    }
    if (res.ok) {
      setFlash(approve ? `✅ ${row.name} ab public directory me live hai.` : `✖ ${row.name} reject ho gayi — reason institute ko dikhega.`);
      setNoteFor('');
      setNote('');
      load();
    } else {
      setFlash(res.message || 'Action fail hua.');
    }
  };

  const pending = rows.filter((r) => r.listingStatus === 'pending');
  const approved = rows.filter((r) => r.listingStatus === 'approved');
  const rejected = rows.filter((r) => r.listingStatus === 'rejected');
  const [phoneFilter, setPhoneFilter] = React.useState<'pending' | 'approved' | 'rejected'>('pending');
  const [inspectFor, setInspectFor] = React.useState('');
  const phoneRows = { pending, approved, rejected }[phoneFilter];

  const Row: React.FC<{ row: AdminListingRow; section: 'pending' | 'approved' | 'rejected' }> = ({ row, section }) => (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center font-extrabold text-white text-sm flex-shrink-0">
          {(row.name || '?').slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-[200px]">
          <p className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
            {row.name}
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{row.type}</span>
            <span className="text-xs font-mono text-slate-500">{row.schoolConnectId}</span>
          </p>
          <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <MapPin className="w-3.5 h-3.5" /> {row.city}
            {row.district ? `, ${row.district}` : ''} {row.state ? `· ${row.state}` : ''}
            {row.fullAddress ? ` · ${row.fullAddress}` : ''}
          </p>
          {row.contactPhone && (
            <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" /> {row.contactPhone}
            </p>
          )}
          <p className="text-xs text-slate-500 mt-0.5">
            {row.batches.length} batch(es) · {row.totalStudents || row.batches.reduce((a, b) => a + (b.studentCount || 0), 0)} students
            {row.listingSubmittedAt && (
              <span className="inline-flex items-center gap-1 ml-2">
                <CalendarDays className="w-3.5 h-3.5" /> submitted {formatAppDate(row.listingSubmittedAt)}
              </span>
            )}
          </p>
          {section === 'pending' && (
            <p className="text-xs mt-1">
              {row.about ? (
                <span className="text-slate-400">About: {row.about.slice(0, 120)}{row.about.length > 120 ? '…' : ''}</span>
              ) : (
                <span className="text-amber-300">⚠ About nahi likha — optional, par likhwana behtar hai</span>
              )}
            </p>
          )}
          {section !== 'pending' && row.listingNote && (
            <p className="text-xs text-slate-400 mt-1">Note: {row.listingNote}</p>
          )}
        </div>
        {section === 'pending' && (
          <div className="flex flex-col gap-2 items-stretch min-w-[220px]">
            <div className="flex gap-2">
              <Button variant="ghost"
                onClick={() => decide(row, true)}
                disabled={busyId === row.id}
                className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> Approve
              </Button>
              <Button variant="ghost"
                onClick={() => setNoteFor(noteFor === row.id ? '' : row.id)}
                className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 border ${
                  noteFor === row.id ? 'bg-rose-600 border-rose-500 text-white' : 'bg-slate-800 border-slate-700 text-rose-300 hover:bg-rose-500/10'
                }`} stateful>
                <X className="w-3.5 h-3.5" /> Reject
              </Button>
            </div>
            {noteFor === row.id && (
              <div>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  maxLength={400}
                  placeholder="Reason (institute ko dikhega) — jaise 'Full address missing hai'"
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-rose-500"
                />
                <Button variant="ghost"
                  onClick={() => decide(row, false)}
                  disabled={busyId === row.id}
                  className="mt-1 w-full px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold"
                >
                  Reject with reason
                </Button>
              </div>
            )}
          </div>
        )}
        {section === 'approved' && (
          <span className="text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/40 px-2 py-1 rounded-md">LIVE</span>
        )}
        {section === 'rejected' && (
          <span className="text-xs font-bold text-rose-300 bg-rose-500/10 border border-rose-500/40 px-2 py-1 rounded-md">REJECTED</span>
        )}
      </div>
    </div>
  );

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <MobileCard tone="admin" className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Institute Listing Approvals</h2>
              <MobileIconButton tone="admin" ariaLabel="Refresh listings" onClick={() => void load()} className="!h-7 !w-7 !rounded-lg"><RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" /></MobileIconButton>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([['pending', 'Pending', pending.length], ['approved', 'Approved', approved.length], ['rejected', 'Rejected', rejected.length]] as const).map(([id, label, count]) => (
                <MobileTap key={id} aria-pressed={phoneFilter === id} onClick={() => setPhoneFilter(id)} className={`rounded-xl border py-1.5 text-xs font-semibold ${phoneFilter === id ? 'sc-adm-chip' : `${MOBILE_TONES.admin.cardSoft} ${MOBILE_TONES.admin.muted}`}`}>{label} ({count})</MobileTap>
              ))}
            </div>
            {flash && <p role="status" className="sc-text-11 sc-adm-ink">{flash}</p>}
            {!adminConfigured && <p className={`sc-text-11 ${MOBILE_TONES.admin.amber}`}>PLATFORM_ADMIN_EMAIL(S) is not configured, so approvals will not save yet.</p>}
            {error && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-300">{error}</p>}
            {loading && !rows.length && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>Loading listings…</p>}
            {!loading && !error && phoneRows.length === 0 && <p className={`py-3 text-center ${MOBILE_TONES.admin.muted}`}>No {phoneFilter} institute listings.</p>}
            {phoneRows.map((row) => (
              <div key={row.id} className={`space-y-2 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{row.name}</p>
                    <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{[row.city, row.district, row.state].filter(Boolean).join(', ')} · {row.schoolConnectId}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 sc-text-10 font-semibold ${phoneFilter === 'approved' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : phoneFilter === 'rejected' ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400' : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'}`}>{phoneFilter === 'approved' ? 'Approved' : phoneFilter === 'rejected' ? 'Rejected' : 'Pending'}</span>
                </div>
                {inspectFor === row.id && (
                  <div className={`space-y-0.5 border-t pt-2 sc-text-11 ${MOBILE_TONES.admin.hairline} ${MOBILE_TONES.admin.muted}`}>
                    <p>{row.type}{row.fullAddress ? ` · ${row.fullAddress}` : ''}</p>
                    {row.contactPhone && <p>Phone: {row.contactPhone}</p>}
                    <p>{row.batches.length} batches · {row.totalStudents || row.batches.reduce((a, b) => a + (b.studentCount || 0), 0)} students{row.listingSubmittedAt ? ` · submitted ${formatAppDate(row.listingSubmittedAt)}` : ''}</p>
                    <p>{row.about || 'About section is empty.'}</p>
                  </div>
                )}
                {row.listingNote && phoneFilter !== 'pending' && <p className={`sc-text-11 ${MOBILE_TONES.admin.muted}`}>Note: {row.listingNote}</p>}
                <div className={phoneFilter === 'pending' ? 'grid grid-cols-3 gap-1.5' : ''}>
                  <MobileButton tone="admin" variant="soft" onClick={() => setInspectFor(inspectFor === row.id ? '' : row.id)} className="sc-adm-chip !px-2 sc-text-10">{inspectFor === row.id ? 'Hide details' : 'Inspect'}</MobileButton>
                  {phoneFilter === 'pending' && (
                    <>
                      <MobileButton tone="admin" disabled={busyId === row.id} onClick={() => void decide(row, true)} className="sc-adm-ok !px-2 sc-text-10">Approve</MobileButton>
                      <MobileButton tone="admin" variant="danger" onClick={() => { setNote(''); setNoteFor(noteFor === row.id ? '' : row.id); }} className="!px-2 sc-text-10">Reject</MobileButton>
                    </>
                  )}
                </div>
                {noteFor === row.id && phoneFilter === 'pending' && (
                  <div className="flex gap-1.5">
                    <MobileInput tone="admin" value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} placeholder="Reject reason (institute ko dikhega)" aria-label="Reject reason" />
                    <MobileButton tone="admin" variant="danger" disabled={busyId === row.id || note.trim().length < 3} onClick={() => void decide(row, false)}>Save</MobileButton>
                  </div>
                )}
              </div>
            ))}
          </MobileCard>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div>
      <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 mb-4 flex gap-2">
        <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-blue-200 leading-relaxed">
          <b>These submissions come directly from registered institutes.</b><br/>
          Whenever an institution enables its Public Profile, its listing enters this platform-wide review queue.
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-xs text-slate-400">Review institute listings — only approved profiles appear in the public directory.</p>
        <Button variant="ghost"
          onClick={load}
          className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2.5 my-5">
        <div className="rounded-2xl bg-slate-900 border border-amber-500/40 p-3 text-center">
          <b className="text-xl text-amber-300">{pending.length}</b>
          <span className="block text-xs text-slate-400">Pending review</span>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-emerald-500/40 p-3 text-center">
          <b className="text-xl text-emerald-300">{approved.length}</b>
          <span className="block text-xs text-slate-400">Live</span>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-rose-500/40 p-3 text-center">
          <b className="text-xl text-rose-300">{rejected.length}</b>
          <span className="block text-xs text-slate-400">Rejected</span>
        </div>
      </div>

      {flash && <p className="text-xs text-indigo-200 bg-indigo-500/10 border border-indigo-500/30 rounded-xl px-3 py-2 mb-3">{flash}</p>}
      {!adminConfigured && (
        <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3 py-2 mb-3">
          PLATFORM_ADMIN_EMAIL(S) is not configured — incoming requests are visible here, but approvals require platform admin configuration.
        </p>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 text-sm text-amber-200">{error}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <p className="text-slate-200 font-semibold">No listing requests yet</p>
          <p className="text-xs text-slate-400 mt-1">When an institution enables its Public Profile, its request will appear here for review.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {[
            ['Pending review', pending, 'pending'] as const,
            ['Live listings', approved, 'approved'] as const,
            ['Rejected', rejected, 'rejected'] as const,
          ].map(([label, list, section]) => (
            <section key={label}>
              <h2 className="text-sm font-bold text-slate-300 mb-2">{label} ({list.length})</h2>
              {list.length === 0 ? (
                <p className="text-xs text-slate-500 px-1">— none</p>
              ) : (
                <div className="space-y-2.5">
                  {list.map((row) => (
                    <Row key={row.id} row={row} section={section} />
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div></DesktopShell>
    </>
  );
};

export const AdminConsoleView: React.FC = () => {
  const { platformAdmin, platformAdminPreview, currentUser, setCurrentView, logoutAccount } = useApp();
  const { theme, toggleTheme } = useTheme();
  const [area, setArea] = React.useState<AdminArea>('overview');
  const [openModule, setModule] = React.useState<AdminModule | null>(null);
  const [curriculumTab, setCurriculumTab] = React.useState<'exams' | 'syllabus' | 'mapping' | 'bulk'>('exams');
  const [bankTab, setBankTab] = React.useState<'questions' | 'banks'>('questions');
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [isMobileViewport, setIsMobileViewport] = React.useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth > 0 && window.innerWidth < 768;
  });

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => setIsMobileViewport(window.innerWidth > 0 && window.innerWidth < 768);
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  const module = openModule ?? (isMobileViewport && area !== 'overview' ? PHONE_MODULES[area][0][0] : null);

  if (!platformAdmin && !platformAdminPreview) {
    return (
      <div className="flex h-full min-h-0 items-center justify-center bg-slate-950 p-6">
        <div className="max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="mt-4 text-lg font-bold text-slate-100">{MESSAGES.admin.accessRequiredTitle}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">{MESSAGES.admin.accessRequiredBody}</p>
        </div>
      </div>
    );
  }

  const navRole = ROLE_META[currentUser.role] || ROLE_META.student;
  const RoleIcon = navRole.icon;
  const homeView = ROLE_HOME[currentUser.role];
  const userInitials = (currentUser.name || currentUser.email || 'SC').trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'SC';
  const title = module ? MODULE_META[module].label : AREA_META[area].label;
  const subtitle = module ? MODULE_META[module].description : AREA_META[area].description;

  const goTo = (destination: string) => {
    if (destination in AREA_META) {
      setArea(destination as AdminArea);
      setModule(null);
    } else if (destination in MODULE_META) {
      const next = destination as AdminModule;
      setArea(MODULE_META[next].area);
      setModule(next);
    }
    setMobileNavOpen(false);
  };

  const leaveAdmin = () => setCurrentView(homeView);
  const signOut = () => { void logoutAccount(); };

  const renderModule = (selected: AdminModule) => {
    if (selected === 'approvals') return <AdminApprovalsPanel />;
    if (selected === 'institutes') return <AdminBadgesPanel />;
    if (selected === 'curriculum' && isMobileViewport) {
      return (
        <div className="space-y-2.5">
          <MobilePillStrip
            tone="admin"
            items={([['exams', 'Exams & Classes'], ['syllabus', 'Syllabus Studio'], ['mapping', 'Chapter Mapping'], ['bulk', 'Bulk Upload']] as const).map(([id, label]) => ({ id, label, active: curriculumTab === id }))}
            onSelect={(id) => setCurriculumTab(id as typeof curriculumTab)}
          />
          {curriculumTab === 'exams' ? <ExamClassManager /> : curriculumTab === 'syllabus' ? <SyllabusStudio /> : curriculumTab === 'mapping' ? <SyllabusMappingPanel /> : <BulkContentUpload />}
        </div>
      );
    }
    if (selected === 'questions' && isMobileViewport) {
      return (
        <div className="space-y-2.5">
          <MobilePillStrip tone="admin" items={([['questions', 'Questions'], ['banks', 'Ready-made Banks']] as const).map(([id, label]) => ({ id, label, active: bankTab === id }))} onSelect={(id) => setBankTab(id as typeof bankTab)} />
          {bankTab === 'questions' ? <AdminQuestionBankPanel /> : <QuestionBankManager />}
        </div>
      );
    }
    if (selected === 'curriculum') return <div className="space-y-6"><ExamClassManager /><section className="border-t border-slate-800 pt-6"><SyllabusStudio /></section>{/* Free-text chapter names → canonical rows. Confirmed one at a time. */}<section className="border-t border-slate-800 pt-6"><SyllabusMappingPanel /></section><section className="border-t border-slate-800 pt-6"><BulkContentUpload /></section></div>;
    if (selected === 'questions') return <div className="space-y-5"><QuestionBankManager /><AdminQuestionBankPanel /></div>;
    if (selected === 'tests') return <AdminTestComposerPanel />;
    if (selected === 'library') return <AdminNotesPublisherPanel />;
    if (selected === 'users') return <AdminUserDirectory />;
    if (selected === 'notifications') return <AdminNotificationsPanel />;
    if (selected === 'plans') return <AdminPlanPaymentPanel />;
    if (selected === 'commerce') return <AdminCommercePanel />;
    if (selected === 'safety') return <AdminReviewModerationPanel />;
    if (selected === 'audit') return <AdminAuditPanel />;
    if (selected === 'analytics') return <AdminAnalyticsPanel />;
    if (selected === 'system') return <AdminSystemHealthPanel />;
    const previewKind = PREVIEW_KIND[selected];
    return previewKind ? <AdminModulePreview kind={previewKind} onNavigate={goTo} /> : null;
  };

  const renderHub = () => {
    if (area === 'overview') return <AdminOverviewPanel onNavigate={goTo} />;
    if (area === 'people') return <PeopleHub onNavigate={goTo} />;
    if (area === 'learning') return <LearningHub onNavigate={goTo} />;
    if (area === 'communications') return <CommunicationsHub onNavigate={goTo} />;
    if (area === 'operations') return <OperationsHub onNavigate={goTo} />;
    return <InsightsHub onNavigate={goTo} />;
  };

  const SidebarNavigation = () => (
    <nav className="custom-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin sections">
      <p className="mb-2 px-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-600">Workspace</p>
      {AREA_ORDER.map((id) => <AreaNavButton key={id} area={AREA_META[id]} active={area === id} onClick={() => goTo(id)} />)}
      <p className="px-3 pt-4 text-xs font-bold uppercase tracking-[0.16em] text-slate-600">Role tools stay unchanged</p>
      <p className="px-3 pt-1 text-xs leading-4 text-slate-600">Existing panels open with their same workflows and safeguards.</p>
    </nav>
  );

  return (
    <div className="relative flex h-full min-h-0 w-full overflow-hidden bg-slate-950 text-slate-100" data-testid="platform-admin-workspace">
      {mobileNavOpen && <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden" onClick={() => setMobileNavOpen(false)} />}

      <aside
        className={`${mobileNavOpen ? 'fixed inset-y-0 left-0 z-50 flex w-[min(86vw,19rem)] shadow-2xl shadow-black/50' : 'hidden lg:flex'} shrink-0 flex-col border-r border-slate-800/80 bg-slate-950/95 lg:relative lg:w-[17rem]`}
        aria-label="Platform administration"
      >
        <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-slate-800/80 px-5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-sm font-black text-white shadow-lg shadow-blue-950/40">SC</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-100">School-Connect</p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.16em] text-indigo-300">Platform admin</p>
          </div>
          <Button variant="ghost" onClick={() => setMobileNavOpen(false)} className="lg:hidden" aria-label="Close admin menu"><X className="h-4 w-4" /></Button>
        </div>

        <SidebarNavigation />

        <div className="shrink-0 space-y-2 border-t border-slate-800/80 p-3">
          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white">{userInitials}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-200">{currentUser.name || 'Platform owner'}</p>
              <p className="truncate text-xs text-slate-500">{platformAdminPreview && !platformAdmin ? 'Admin UI preview' : 'Platform Admin'} · {navRole.label}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" fullWidth align="left" onClick={leaveAdmin} className="h-auto min-h-11 justify-start border border-indigo-400/15 bg-indigo-400/[0.06] text-indigo-100 hover:bg-indigo-400/10" aria-label={`Return to ${navRole.label} account`}>
            <RoleIcon className="h-4 w-4 shrink-0 text-indigo-300" />
            <span className="min-w-0 flex-1 text-left"><span className="block text-xs font-semibold">Back to {navRole.label} space</span><span className="block text-xs font-normal text-slate-500">{navRole.home}</span></span>
            <ArrowLeft className="h-3.5 w-3.5 text-slate-500" />
          </Button>
          <div className="flex items-center justify-between gap-2">
            <p className="px-1 text-xs leading-4 text-slate-600">{platformAdminPreview && !platformAdmin ? 'Local preview · protected APIs remain restricted' : 'Server-verified admin access'}</p>
            <Button variant="ghost" size="sm" onClick={signOut} className="shrink-0 text-rose-300" aria-label="Sign out"><LogOut className="h-3.5 w-3.5" />Sign out</Button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {isMobileViewport && (
          <AdminMobileHeader
            title={module ? phoneTitle(module) : 'Admin Console'}
            subtitle={[currentUser?.name, 'Platform Owner', currentUser?.schoolConnectId].filter(Boolean).join(' · ')}
            userName={currentUser?.name}
            onProfile={() => setMobileNavOpen(true)}
            theme={theme === 'light' ? 'light' : 'dark'}
            onToggleTheme={toggleTheme}
            allModules={(Object.keys(MODULE_META) as AdminModule[]).map((id) => ({ id, label: phoneTitle(id) }))}
            onOpenMenu={() => setMobileNavOpen(true)}
            areas={AREA_ORDER.map((id) => ({ id, label: AREA_MOBILE_LABELS[id] }))}
            activeArea={area}
            onSelectArea={goTo}
          />
        )}
        <div className="hidden md:block shrink-0">
        <header className="sc-mob-adm-header z-20 shrink-0 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-xl">
          <div className="sc-mob-adm-topbar flex min-h-[72px] items-center justify-between gap-3 px-4 py-3 sm:px-6 xl:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => setMobileNavOpen(true)} className="grid h-9 w-9 shrink-0 place-items-center p-0 lg:hidden" aria-label="Open admin menu"><Menu className="h-5 w-5" /></Button>
              <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${module ? `border-slate-700 bg-slate-900 ${MODULE_META[module].color}` : AREA_META[area].iconBox}`}>
                {React.createElement(module ? MODULE_META[module].icon : AREA_META[area].icon, { className: 'h-4 w-4' })}
              </div>
              <div className="min-w-0">
                <p className="sc-mob-adm-eyebrow flex items-center gap-1.5 truncate text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">
                  {module ? AREA_META[area].label : 'Platform workspace'}<ChevronRight className="h-3.5 w-3.5 shrink-0" />Platform admin
                </p>
                <h1 className="sc-mob-adm-title truncate text-lg font-bold text-slate-100 sm:text-xl">{title}</h1>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                className="sc-mob-adm-theme"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
                <span className="hidden sm:inline">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </Button>
              <span className={`hidden items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold sm:inline-flex ${platformAdminPreview && !platformAdmin ? 'border-amber-300/20 bg-amber-300/[0.06] text-amber-100' : 'border-emerald-400/15 bg-emerald-400/5 text-emerald-200'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${platformAdminPreview && !platformAdmin ? 'bg-amber-300' : 'bg-emerald-400'}`} />{platformAdminPreview && !platformAdmin ? 'Preview mode' : 'Owner access'}
              </span>
              {module ? (
                <Button variant="secondary" size="sm" onClick={() => setModule(null)} className="hidden sm:inline-flex"><ArrowLeft className="h-3.5 w-3.5" />{AREA_META[area].label}</Button>
              ) : (
                <Button variant="ghost" size="sm" onClick={leaveAdmin} className="hidden sm:inline-flex"><RoleIcon className="h-3.5 w-3.5" />{navRole.label} space</Button>
              )}
            </div>
          </div>

          {isMobileViewport && (
            <nav
              className="sc-mob-only sc-mob-adm-area-strip no-scrollbar"
              aria-label="Admin areas"
            >
              {AREA_ORDER.map((id) => (
                <Chip
                  key={id}
                  selected={area === id}
                  aria-current={area === id && !module ? 'page' : undefined}
                  onClick={() => goTo(id)}
                  className="sc-mob-adm-pill"
                >
                  {AREA_MOBILE_LABELS[id]}
                </Chip>
              ))}
            </nav>
          )}

          {isMobileViewport && area !== 'overview' && (
            <nav
              className="sc-mob-only sc-mob-adm-sub-strip no-scrollbar"
              aria-label={`${AREA_META[area].label} modules`}
            >
              <Chip
                selected={!module}
                aria-current={!module ? 'page' : undefined}
                onClick={() => setModule(null)}
                className="sc-mob-adm-subpill"
              >
                {AREA_MOBILE_LABELS[area]} hub
              </Chip>
              {AREA_MODULES[area].map((modId) => (
                <Chip
                  key={modId}
                  selected={module === modId}
                  aria-current={module === modId ? 'page' : undefined}
                  onClick={() => goTo(modId)}
                  className="sc-mob-adm-subpill"
                >
                  {MODULE_META[modId].label}
                </Chip>
              ))}
            </nav>
          )}
        </header>
        </div>

        {isMobileViewport ? (
          <main data-admin-area={area} className="no-scrollbar min-h-0 flex-1 overflow-y-auto !px-0 !pb-0 !pt-3" aria-label={`${title} admin section`}>
            <MobileShell tone="admin">
              <div className={`flex items-center justify-between gap-2 !rounded-xl px-3 py-2 sc-text-11 ${MOBILE_TONES.admin.accentSoft} border`}>
                <span className="flex min-w-0 items-center gap-1.5 font-semibold"><ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{platformAdminPreview && !platformAdmin ? 'Preview only' : 'Admin Console'} · Attached to {navRole.label}</span></span>
                <MobileTap onClick={leaveAdmin} className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 sc-text-10 font-bold ${MOBILE_TONES.admin.accentSolid}`}>Exit Admin</MobileTap>
              </div>
              {area !== 'overview' && PHONE_MODULES[area].length > 1 && (
                <RoleMobilePillStrip role="admin" label="Modules" tabs={PHONE_MODULES[area].map(([id, label]) => ({ id, label }))} activeTab={module as string} onSelect={goTo} />
              )}
              <div key={`${area}-${module || 'hub'}`} className="animate-fadeIn">{module ? renderModule(module) : renderHub()}</div>
            </MobileShell>
          </main>
        ) : (
        <main className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 xl:px-8" aria-label={`${title} admin section`}>
          <div className="mx-auto max-w-[1500px]">
            {platformAdminPreview && !platformAdmin && (
              <div role="status" className="mb-5 flex gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-amber-100">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">Preview-only access · local development</p>
                  <p className="mt-1 max-w-4xl text-xs leading-5 text-amber-100/70">This local preview exposes the Admin shell only. Protected server data and actions still require a server-authorized Platform Admin account; no sample admin records or successful actions are being injected.</p>
                </div>
              </div>
            )}
            {module && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Button variant="ghost" size="sm" onClick={() => setModule(null)} className="mt-0.5 shrink-0 px-2 sm:hidden" aria-label={`Back to ${AREA_META[area].label}`}><ArrowLeft className="h-4 w-4" /></Button>
                  <p className="max-w-3xl text-xs leading-5 text-slate-400">{subtitle}</p>
                </div>
                <AvailabilityBadge availability={MODULE_META[module].availability} />
              </div>
            )}
            <div key={`${area}-${module || 'hub'}`} className="animate-fadeIn">{module ? renderModule(module) : renderHub()}</div>
          </div>
        </main>
        )}
        {isMobileViewport && (
          <nav
            aria-label="Admin bottom navigation"
            data-mobile-chrome=""
            className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl dark:border-[#1e293b] dark:bg-[#0f172a]/95 md:hidden"
          >
            {PHONE_BAR.map(([id, label]) => {
              const AreaIcon = AREA_META[id].icon;
              const active = area === id;
              return (
                <MobileTap
                  key={id}
                  type="button"
                  onClick={() => goTo(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 sc-text-10 font-medium ${active ? 'bg-[#4f46e5]/10 text-[#4f46e5] dark:bg-[#818cf8]/20 dark:text-[#a5b4fc]' : 'text-slate-500 dark:text-slate-400'}`}
                >
                  <AreaIcon className="h-5 w-5" aria-hidden="true" />
                  <span className="max-w-full truncate">{label}</span>
                </MobileTap>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
};

const AreaNavButton: React.FC<{ area: AreaMeta; active: boolean; onClick: () => void }> = ({ area, active, onClick }) => {
  const Icon = area.icon;
  return (
    <Button
      variant="ghost"
      stateful
      fullWidth
      align="left"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${active ? area.active : 'border-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900/80 hover:text-slate-200'}`}
    >
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border transition ${active ? 'border-white/10 bg-slate-950/25' : `border-transparent ${area.color} group-hover:bg-slate-800/80`}`}><Icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold">{area.label}</span>
        <span className={`mt-0.5 block truncate text-xs ${active ? 'text-white/60' : 'text-slate-600'}`}>{area.description}</span>
      </span>
      {active && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
    </Button>
  );
};

const AvailabilityBadge: React.FC<{ availability: Availability }> = ({ availability }) => {
  if (availability === 'connected') return <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/15 bg-emerald-400/5 px-2.5 py-1.5 text-xs font-medium text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />Connected workflow</span>;
  if (availability === 'server') return <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/15 bg-amber-400/5 px-2.5 py-1.5 text-xs font-medium text-amber-100"><BellRing className="h-3.5 w-3.5" />Protected server delivery</span>;
  if (availability === 'secure') return <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/20 bg-teal-400/[0.07] px-2.5 py-1.5 text-xs font-medium text-teal-100"><ShieldCheck className="h-3.5 w-3.5" />Protected workflow</span>;
  return <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-400"><CircleHelp className="h-3.5 w-3.5 text-amber-300" />Backend integration preview</span>;
};

const HubHero: React.FC<{ area: Exclude<AdminArea, 'overview'>; eyebrow: string; title: string; detail: string; accessory?: React.ReactNode }> = ({ area, eyebrow, title, detail, accessory }) => {
  const meta = AREA_META[area];
  const Icon = meta.icon;
  return (
    <section className={`relative isolate overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br ${meta.hero} p-5 sm:p-7`}>
      <div className="relative flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-2xl">
          <p className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] ${meta.color}`}><Icon className="h-3.5 w-3.5" />{eyebrow}</p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">{title}</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">{detail}</p>
        </div>
        {accessory}
      </div>
    </section>
  );
};

const ModuleTile: React.FC<{ id: AdminModule; onNavigate: (id: string) => void; variant?: 'wide' | 'standard' | 'compact' }> = ({ id, onNavigate, variant = 'standard' }) => {
  const meta = MODULE_META[id];
  const Icon = meta.icon;
  const availabilityLabel = meta.availability === 'connected' ? 'Live tool' : meta.availability === 'server' ? 'Server-backed' : meta.availability === 'secure' ? 'Protected workflow' : 'Needs integration';
  const layout = variant === 'wide' ? 'sm:flex-row sm:items-center sm:gap-5' : 'flex-col';
  return (
    <Button
      variant="ghost"
      stateful
      fullWidth
      align="left"
      wrap
      onClick={() => onNavigate(id)}
      className={`group relative flex h-full min-h-[148px] w-full ${layout} rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-slate-600 hover:bg-slate-900/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 ${meta.tile}`}
      data-admin-module-tile=""
      aria-label={`Open ${meta.label}`}
    >
      <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-700/70 bg-slate-950/65 ${meta.color}`}><Icon className="h-5 w-5" /></div>
      <div className="mt-4 min-w-0 flex-1 sm:mt-0">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-100">{meta.label}</h3>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-600 transition group-hover:text-slate-200" />
        </div>
        <p className="mt-1.5 text-xs leading-5 text-slate-400">{meta.description}</p>
        <span className={`mt-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${meta.availability === 'connected' ? 'text-emerald-300' : meta.availability === 'server' ? 'text-amber-200' : meta.availability === 'secure' ? 'text-teal-200' : 'text-slate-500'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${meta.availability === 'connected' ? 'bg-emerald-400' : meta.availability === 'server' ? 'bg-amber-300' : meta.availability === 'secure' ? 'bg-teal-300' : 'bg-slate-600'}`} />{availabilityLabel}
        </span>
      </div>
    </Button>
  );
};

const PeopleHub: React.FC<{ onNavigate: (id: string) => void }> = ({ onNavigate }) => (
  <div className="space-y-5" data-testid="admin-hub-people">
    <HubHero area="people" eyebrow="Identity & institutions" title="People, access, and institute trust" detail="Four focused workflows, grouped together so review, linking, and access work stay easy to find." accessory={<div className="hidden rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.05] p-4 sm:block"><UsersRound className="h-8 w-8 text-cyan-200" /><p className="mt-3 text-xs font-semibold uppercase tracking-wide text-cyan-100">People workspace</p></div>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {AREA_MODULES.people.map((id) => <ModuleTile key={id} id={id} onNavigate={onNavigate} />)}
    </div>
  </div>
);

const LearningHub: React.FC<{ onNavigate: (id: string) => void }> = ({ onNavigate }) => (
  <div className="space-y-5" data-testid="admin-hub-learning">
    <HubHero area="learning" eyebrow="Academic operations" title="Build the learning journey" detail="Curriculum and authoring tools are collected here. Choose a tool to open its existing workflow; its controls are unchanged." accessory={<div className="hidden w-40 rounded-2xl border border-violet-300/15 bg-slate-950/55 p-3 sm:block"><div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-violet-300" /><span className="text-xs font-semibold text-slate-300">Content studio</span></div><div className="mt-4 space-y-2"><div className="h-1.5 w-full rounded-full bg-slate-800"><div className="h-full w-2/3 rounded-full bg-violet-400/70" /></div><div className="h-1.5 w-3.5/4 rounded-full bg-slate-800" /><div className="h-1.5 w-1/2 rounded-full bg-slate-800" /></div><p className="mt-3 text-xs text-slate-600">Tool selector · no extra metrics</p></div>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {AREA_MODULES.learning.map((id) => <ModuleTile key={id} id={id} onNavigate={onNavigate} />)}
    </div>
  </div>
);

const CommunicationsHub: React.FC<{ onNavigate: (id: string) => void }> = ({ onNavigate }) => (
  <div className="space-y-5" data-testid="admin-hub-communications">
    <HubHero area="communications" eyebrow="Audience messaging" title="Publish a notice, then manage its lifecycle" detail="One protected workflow sends updates to everyone or a specific role, shows their persisted history, and allows an active notice to be retracted with a reason." />
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
      <ModuleTile id="notifications" onNavigate={onNavigate} variant="wide" />
      <div className="max-w-sm rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <p className="text-xs font-semibold text-slate-200">Scope, kept honest</p>
        <p className="mt-2 text-xs leading-5 text-slate-500">This publishes in-app notices, not edits to landing pages, FAQs, or legal copy. Those website files remain repository-managed; closed-app Web Push also needs VAPID subscriptions.</p>
      </div>
    </div>
    <div className="flex flex-wrap items-start gap-3 rounded-2xl border border-amber-300/10 bg-amber-300/[0.035] p-4 text-xs leading-5 text-amber-100/70">
      <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
      <p>Notices are stored for the selected role and delivered to open app sessions. Retraction stops future inbox syncs; it cannot recall an alert already displayed on a user’s device.</p>
    </div>
  </div>
);

const OperationsHub: React.FC<{ onNavigate: (id: string) => void }> = ({ onNavigate }) => (
  <div className="space-y-5" data-testid="admin-hub-operations">
    <HubHero area="operations" eyebrow="Service desk" title="Operations, without the tab overload" detail="Store payments, public review safety, and the scoped action audit are grouped here. Buyer complaints stay inside Store & payments." accessory={<div className="hidden items-center gap-2 rounded-xl border border-rose-300/15 bg-rose-300/[0.05] px-3 py-2 sm:flex"><ShieldAlert className="h-4 w-4 text-rose-300" /><span className="text-xs font-semibold text-rose-100">Protected workflows</span></div>} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {AREA_MODULES.operations.map((id) => <ModuleTile key={id} id={id} onNavigate={onNavigate} />)}
    </div>
  </div>
);

const InsightsHub: React.FC<{ onNavigate: (id: string) => void }> = ({ onNavigate }) => (
  <div className="space-y-5" data-testid="admin-hub-insights">
    <HubHero area="insights" eyebrow="Platform signals" title="Measure activity. Check service health." detail="Analytics uses real platform aggregates; system diagnostics show only what the health endpoint reports." />
    <div className="grid gap-4 lg:grid-cols-2">
      <ModuleTile id="analytics" onNavigate={onNavigate} variant="wide" />
      <ModuleTile id="system" onNavigate={onNavigate} variant="wide" />
    </div>
    <p className="rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3 text-xs leading-5 text-slate-500">Diagnostics report configuration, connectivity, and read-only database or storage probes. They do not perform sign-ins, charges, email sends, or transfers.</p>
  </div>
);
