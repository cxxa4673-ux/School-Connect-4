/**
 * PLATFORM ADMIN CONSOLE — `?view=admin-console`.
 *
 * The deployment owner's control room. NOT a fifth user role: the account is
 * an ordinary one, and the platform-admin capability comes from the server
 * matching its email against PLATFORM_ADMIN_EMAIL(S). This view renders for
 * nobody else, and even if someone forged their way in, every endpoint here
 * re-verifies the capability server-side and answers 403.
 *
 * Tabs: 📥 Approvals (Go-Live review queue) · 📚 Question Bank · 🧪 Test
 * Composer · 📖 Notes Publisher · 🏷️ Badges & Featured · 📊 Analytics.
 * Deliberately honest — a missing env var, a missing migration or an empty
 * queue are three different screens, never collapsed into one fake
 * "all clear".
 *
 * IMPORTANT CLARIFICATION FOR "Maine koi data upload nahi kiya fir bhi data dikh raha hai":
 * - Approvals tab: Ye institutes NE KHUD submit kiya hai Go-Live ke liye, aapne upload nahi kiya.
 * - Question Bank / Test Composer / Notes: Bank me pehle se jo hai wo platform-wide hai
 *   (dusre admins, seed, ya purane uploads). Aapka personal upload count alag dikhaya gaya hai.
 * - Analytics: Ye poore platform ke aggregates hain (saare users ke attempts), isliye
 *   bina upload ke bhi dikhega.
 */
import React from 'react';
import { ShieldCheck, RefreshCw, Check, X, MapPin, Phone, CalendarDays, Inbox, BookOpen, FlaskConical, BookMarked, Tags, BarChart3, Info, GraduationCap, UploadCloud } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { fetchAdminListings, reviewAdminListing, type AdminListingRow } from '../../services/discoveryService';
import { AdminQuestionBankPanel } from './AdminQuestionBankPanel';
import { QuestionBankManager } from './QuestionBankManager';
import { AdminTestComposerPanel } from './AdminTestComposerPanel';
import { AdminNotesPublisherPanel } from './AdminNotesPublisherPanel';
import { AdminBadgesPanel } from './AdminBadgesPanel';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { ExamClassManager } from './ExamClassManager';
import { SyllabusStudio } from './SyllabusStudio';
import { BulkContentUpload } from './BulkContentUpload';

type TabId = 'approvals' | 'curriculum' | 'bank' | 'composer' | 'notes' | 'badges' | 'analytics';

const TABS: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'approvals', label: 'Approvals', icon: <Inbox className="w-3.5 h-3.5" /> },
  { id: 'curriculum', label: 'Curriculum', icon: <GraduationCap className="w-3.5 h-3.5" /> },
  { id: 'bank', label: 'Question Bank', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'composer', label: 'Test Composer', icon: <FlaskConical className="w-3.5 h-3.5" /> },
  { id: 'notes', label: 'Notes Publisher', icon: <BookMarked className="w-3.5 h-3.5" /> },
  { id: 'badges', label: 'Badges & Featured', icon: <Tags className="w-3.5 h-3.5" /> },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-3.5 h-3.5" /> },
];

/** 📥 Approvals — institute listing review queue (Go-Live gate). */
const AdminApprovalsPanel: React.FC = () => {
  const { currentUser } = useApp();
  const [rows, setRows] = React.useState<AdminListingRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [adminConfigured, setAdminConfigured] = React.useState(true);
  const [busyId, setBusyId] = React.useState('');
  const [noteFor, setNoteFor] = React.useState('');
  const [note, setNote] = React.useState('');
  const [flash, setFlash] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await fetchAdminListings({ id: currentUser.id, email: currentUser.email, role: currentUser.role });
    if (res.ok && res.data) {
      setRows(res.data.listings);
      setAdminConfigured(res.data.pendingConfigured);
    } else {
      setError(res.message || 'Queue load nahi hui.');
    }
    setLoading(false);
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
    const res = await reviewAdminListing(row.id, approve, noteFor === row.id ? note.trim() : '', {
      id: currentUser.id,
      email: currentUser.email,
      role: currentUser.role,
    });
    setBusyId('');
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

  const Row: React.FC<{ row: AdminListingRow; section: 'pending' | 'approved' | 'rejected' }> = ({ row, section }) => (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center font-extrabold text-white text-sm flex-shrink-0">
          {(row.name || '?').slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-[200px]">
          <p className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
            {row.name}
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{row.type}</span>
            <span className="text-[10px] font-mono text-slate-500">{row.schoolConnectId}</span>
          </p>
          <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <MapPin className="w-3 h-3" /> {row.city}
            {row.district ? `, ${row.district}` : ''} {row.state ? `· ${row.state}` : ''}
            {row.fullAddress ? ` · ${row.fullAddress}` : ''}
          </p>
          {row.contactPhone && (
            <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
              <Phone className="w-3 h-3" /> {row.contactPhone}
            </p>
          )}
          <p className="text-xs text-slate-500 mt-0.5">
            {row.batches.length} batch(es) · {row.totalStudents || row.batches.reduce((a, b) => a + (b.studentCount || 0), 0)} students
            {row.listingSubmittedAt && (
              <span className="inline-flex items-center gap-1 ml-2">
                <CalendarDays className="w-3 h-3" /> submitted {new Date(row.listingSubmittedAt).toLocaleDateString('en-IN')}
              </span>
            )}
          </p>
          {section === 'pending' && (
            <p className="text-[11px] mt-1">
              {row.about ? (
                <span className="text-slate-400">About: {row.about.slice(0, 120)}{row.about.length > 120 ? '…' : ''}</span>
              ) : (
                <span className="text-amber-300">⚠ About nahi likha — optional, par likhwana behtar hai</span>
              )}
            </p>
          )}
          {section !== 'pending' && row.listingNote && (
            <p className="text-[11px] text-slate-400 mt-1">Note: {row.listingNote}</p>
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
          <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/40 px-2 py-1 rounded-md">LIVE</span>
        )}
        {section === 'rejected' && (
          <span className="text-[10px] font-bold text-rose-300 bg-rose-500/10 border border-rose-500/40 px-2 py-1 rounded-md">REJECTED</span>
        )}
      </div>
    </div>
  );

  return (
    <div>
      <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 mb-4 flex gap-2">
        <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-blue-200 leading-relaxed">
          <b>Ye data aapne upload nahi kiya — institutes ne khud submit kiya hai.</b><br/>
          Jab koi institute apna Public Profile ON karti hai, uski request yahan review ke liye aati hai. Isliye bina kuch upload kiye bhi yahan listings dikh sakti hain. Ye platform-wide queue hai, sirf aapka personal data nahi.
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-xs text-slate-400">Institute listings review karein — approved hi public directory me jaati hain.</p>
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
          <span className="block text-[11px] text-slate-400">Pending review</span>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-emerald-500/40 p-3 text-center">
          <b className="text-xl text-emerald-300">{approved.length}</b>
          <span className="block text-[11px] text-slate-400">Live</span>
        </div>
        <div className="rounded-2xl bg-slate-900 border border-rose-500/40 p-3 text-center">
          <b className="text-xl text-rose-300">{rejected.length}</b>
          <span className="block text-[11px] text-slate-400">Rejected</span>
        </div>
      </div>

      {flash && <p className="text-xs text-indigo-200 bg-indigo-500/10 border border-indigo-500/30 rounded-xl px-3 py-2 mb-3">{flash}</p>}
      {!adminConfigured && (
        <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3 py-2 mb-3">
          PLATFORM_ADMIN_EMAIL(S) set nahi hai — dashboard tab se aayi requests yahan dikhengi, par approve sirf env set karne ke baad hoga.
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
          <p className="text-slate-200 font-semibold">Koi listing request nahi hai</p>
          <p className="text-xs text-slate-400 mt-1">Jaise hi koi institute apna Public Profile ON karegi, wo review ke liye yahan aayegi. Aapne upload nahi kiya to ye empty rahega — ye normal hai.</p>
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
                <p className="text-xs text-slate-500 px-1">— koi nahi</p>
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
    </div>
  );
};

export const AdminConsoleView: React.FC = () => {
  const { platformAdmin } = useApp();
  const [tab, setTab] = React.useState<TabId>('approvals');
  const [showWhy, setShowWhy] = React.useState(false);

  if (!platformAdmin) {
    return (
      <div className="max-w-lg mx-auto text-center py-12">
        <ShieldCheck className="w-10 h-10 text-slate-600 mx-auto mb-3" />
        <h2 className="font-bold text-slate-200">Ye console sirf platform admin ke liye hai</h2>
        <p className="text-sm text-slate-400 mt-1">
          Is account ke paas platform-admin ki permission nahi hai. Aapka idhar kaam nahi banta.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-slate-100 inline-flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" /> Platform Admin Console
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">Content publish, approvals, badges aur platform analytics — sab ek jagah.</p>
        </div>
      </div>

      {/* "Bina upload ke data kyun?" — ONE line with a toggle, not a wall.
          This used to be a four-paragraph gradient card pinned above the tab
          bar on EVERY tab, so ~140px of the screen explained the console
          before the console appeared. Its Question Bank paragraph also
          repeated, word for word, the "ye kyun?" explainer that now lives
          inside the Question Bank panel itself. Each tab explains itself;
          this keeps only the part that spans tabs, and only on request. */}
      <div className="my-3">
        <Button variant="ghost" onClick={() => setShowWhy((v) => !v)} className="px-0">
          <Info className="w-3.5 h-3.5 text-indigo-400" />
          Bina upload kiye bhi data kyun dikh raha hai?
          <span className="text-indigo-300 underline underline-offset-2">{showWhy ? 'band karein' : 'samjhein'}</span>
        </Button>
        {showWhy && (
          <div className="mt-2 rounded-xl bg-slate-900/80 border border-slate-800 p-3 text-[11px] text-slate-400 leading-relaxed space-y-1">
            <p><b className="text-slate-200">Approvals:</b> Institutes ne khud Go-Live request bheji hai — aapka upload nahi.</p>
            <p><b className="text-slate-200">Bank / Tests / Notes:</b> Data platform-wide hai — sabhi admins ke uploads. Har panel me apna total aur "aapke" count alag dikhta hai.</p>
            <p><b className="text-slate-200">Analytics:</b> Ye users ki activity ke aggregates hain, uploads ke nahi.</p>
          </div>
        )}
      </div>

      {/* Tab bar */}
      <div className="flex gap-1.5 flex-wrap my-4 p-1 rounded-2xl bg-slate-900/80 border border-slate-800">
        {TABS.map((t) => (
          <Button variant="ghost"
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
              tab === t.id ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`} stateful>
            {t.icon} {t.label}
          </Button>
        ))}
      </div>

      {tab === 'approvals' && <AdminApprovalsPanel />}
      {tab === 'curriculum' && (
        <div className="space-y-8">
          <ExamClassManager />
          {/* The curriculum itself: chapters + micro-topics for ANY class and
              ANY exam. Before this, the only studio lived inside a role-gated
              tracker, so the platform owner had no way to publish a syllabus. */}
          <div className="pt-6 border-t border-slate-800">
            <SyllabusStudio />
          </div>
          <div className="pt-6 border-t border-slate-800">
            <BulkContentUpload />
          </div>
        </div>
      )}
      {tab === 'bank' && (
        <div className="space-y-6">
          {/* Bundled question banks (JEE Main PYQ 2002–2025 from ExamGOAL, NEET
              sets): one click installs them as platform content — the same
              installer teachers see, but platform admins land here first. */}
          <QuestionBankManager />
          <AdminQuestionBankPanel />
        </div>
      )}
      {tab === 'composer' && <AdminTestComposerPanel />}
      {tab === 'notes' && <AdminNotesPublisherPanel />}
      {tab === 'badges' && <AdminBadgesPanel />}
      {tab === 'analytics' && <AdminAnalyticsPanel />}
    </div>
  );
};
