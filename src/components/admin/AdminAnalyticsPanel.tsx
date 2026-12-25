/**
 * ADMIN CONSOLE → 📊 Platform Analytics.
 *
 * Ab ZERO-FAKE policy: fresh deploy pe sab 0 dikhega. Demo seed kabhi Supabase
 * me nahi jata (AppContext guard). Jo purane 57 students / 8 questions dikh rahe
 * the wo purane test rows the — unhe Purge button se hata sakte ho.
 *
 * Ye analytics platform-wide aggregates hain — users ke registration, attempts
 * se banta hai. Isliye bina upload ke bhi dikhega agar users ne register kiya hai.
 * Naye platform pe 0 hona normal hai.
 */
import { saveCsv, toCsv } from '../../lib/csv';
import React from 'react';
import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileButton, MobileInput, MobileBar, MOBILE_TONES, MobileTap } from '../mobile/MobileLayout';
import { userFacingMessage } from '../../lib/userFacingError';
import { RefreshCw, Users, FileQuestion, ClipboardList, BookOpen, GraduationCap, Info, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AdminExamVerticalChart } from '../mobile/AdminExamVerticalChart';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { fetchPlatformAnalytics, purgePlatformTables, type PlatformAnalytics } from '../../services/platformContentService';
import { MESSAGES } from '../../lib/messages';

/**
 * What the purge can delete, split by whether it can ever be recreated.
 * CONTENT can be re-uploaded from a spreadsheet. USER_DATA cannot: it is the
 * students' own work and history, and no backup exists in this product.
 */
const CONTENT_TABLES = [
  { id: 'questions', label: 'Questions' },
  { id: 'tests', label: 'Tests' },
  { id: 'marketplace_items', label: 'Notes / material' },
] as const;

const USER_DATA_TABLES = [
  { id: 'test_attempts', label: MESSAGES.admin.analytics.studentTestAttemptsLabel },
  { id: 'bookmarks', label: 'Bookmarks' },
  { id: 'daily_goals', label: 'Daily goals' },
  { id: 'chat_messages', label: 'Chat messages' },
  { id: 'chat_channels', label: 'Chat channels' },
] as const;

export const AdminAnalyticsPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);
  const [data, setData] = React.useState<PlatformAnalytics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [purgeMsg, setPurgeMsg] = React.useState('');
  const [purging, setPurging] = React.useState(false);
  // The old control was a single "Purge Fake Data" button behind one
  // confirm(). It was neither: it deleted REAL student data (attempts,
  // bookmarks, goals, every chat message) and its dialog described a
  // different set of tables than the one it actually sent. Now the admin
  // picks the tables, sees which of them are irreplaceable, and types the
  // phrase.
  const [purgeOpen, setPurgeOpen] = React.useState(false);
  const [picked, setPicked] = React.useState<Set<string>>(new Set(CONTENT_TABLES.map((t) => t.id)));
  const [purgeTyped, setPurgeTyped] = React.useState('');
  const isMobileViewport = useIsMobileViewport();

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPlatformAnalytics(me);
      if (res.ok && res.data) setData(res.data.analytics);
      else setError(res.message || MESSAGES.admin.analytics.loadFailed);
    } catch {
      // A rejected request must not leave the panel on its loading skeleton
      // forever — that reads as "the platform has no data", not "the call died".
      setError(MESSAGES.admin.analytics.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [me]);

  React.useEffect(() => {
    load();
  }, [load]);

  const togglePicked = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setPurgeTyped('');
      return next;
    });

  const userDataPicked = USER_DATA_TABLES.filter((t) => picked.has(t.id));
  const purgePhrase = userDataPicked.length ? 'DELETE USER DATA' : 'PURGE';
  const purgeArmed = picked.size > 0 && purgeTyped.trim().toUpperCase() === purgePhrase;

  const closePurge = () => {
    setPurgeOpen(false);
    setPurgeTyped('');
    setPicked(new Set(CONTENT_TABLES.map((t) => t.id)));
  };

  const handlePurge = async () => {
    if (!purgeArmed) return;
    setPurging(true);
    setPurgeMsg('');
    let res: Awaited<ReturnType<typeof purgePlatformTables>>;
    try {
      res = await purgePlatformTables(
        Array.from(picked),
        { confirmUserData: userDataPicked.length > 0 },
        me,
      );
    } catch (err) {
      /**
       * This is the destructive path: a thrown call left the dialog spinning
       * with no word on whether anything was deleted — the operator has to
       * decide whether to run it again.
       */
      setPurgeMsg(
        `❌ Purge ka jawab nahi mila: ${userFacingMessage(String((err as Error)?.message || err), 'connection check karke admin audit dekhein.')} — dobara chalane se pehle Admin audit me result dekhein.`,
      );
      return;
    } finally {
      setPurging(false);
    }
    if (res.ok) {
      const results = (res.data as any)?.results || {};
      const summary = Object.entries(results)
        .map(([table, r]: [string, any]) => `${table}: ${r?.error ? `error (${r.error})` : `${r?.deleted ?? 0} deleted`}`)
        .join(' · ');
      setPurgeMsg(`✅ ${summary || res.message || 'Purge complete.'}`);
      closePurge();
      load();
    } else {
      setPurgeMsg(`❌ Purge fail: ${res.message}`);
    }
  };

  const Card: React.FC<{ icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string; tone?: string }> = ({ icon, label, value, sub, tone = 'text-slate-100' }) => (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5">
      <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider font-bold text-slate-500">
        {icon} {label}
      </div>
      <b className={`block text-xl mt-1 ${tone}`}>{value}</b>
      {sub && <span className="text-xs text-slate-500">{sub}</span>}
    </div>
  );

  const phoneBuckets: [string, number | null, string, string][] = data ? [
    ['Heavy', data.userActivityBuckets.heavy, 'text-emerald-700 dark:text-emerald-400', 'bg-emerald-500'],
    ['Active', data.userActivityBuckets.active, 'text-cyan-700 dark:text-cyan-400', 'bg-cyan-500'],
    ['Light', data.userActivityBuckets.light, 'text-indigo-700 dark:text-indigo-400', 'bg-indigo-500'],
    ['No attempts', data.userActivityBuckets.zero, MOBILE_TONES.admin.muted, 'bg-slate-500'],
  ] : [];
  const phoneBucketTotal = phoneBuckets.reduce((sum, [, count]) => sum + (count || 0), 0);
  const examEntries = Object.entries(data?.attemptsByExam || {}).sort((a, b) => b[1] - a[1]);
  const maxExam = examEntries[0]?.[1] || 1;

  return (<>{isMobileViewport && (
        <MobileShell tone="admin" className="text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-bold">Platform Analytics</h2>
              <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>Live activity, exam demand &amp; content coverage</p>
            </div>
            {data && <MobileButton tone="admin" variant="soft" className="sc-adm-chip !rounded-lg !px-2.5 !py-1 sc-text-10" onClick={() => saveCsv('platform-analytics.csv', toCsv(['Metric', 'Value'], [
              ['Students', data.students], ['Teachers', data.teachers], ['Institutes', data.institutes], ['Questions', data.questions],
              ['Attempts', data.attempts], ['Attempts, last 30 days', data.attempts30], ['Downloads', data.totalDownloads], ['Official content', data.officialItems],
              ...Object.entries(data.attemptsByExam).map(([exam, count]) => [`Attempts: ${exam}`, count]),
            ]))}>Export CSV</MobileButton>}
          </div>
          {error && <p role="alert" className="sc-text-11 text-rose-600 dark:text-rose-300">{error}</p>}
          {!data && !error && <p className={`py-6 text-center ${MOBILE_TONES.admin.muted}`}>Loading analytics…</p>}
          {data && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ['Total Test Attempts', data.attempts.toLocaleString(), `${data.attempts30.toLocaleString()} in the last 30 days`, 'text-emerald-700 dark:text-emerald-400'],
                  ['Content Coverage', `${data.questions.toLocaleString()} Qs`, `${data.officialItems} official · ${data.teacherItems} teacher items`, 'text-cyan-700 dark:text-cyan-400'],
                  ['Accounts', `${(data.students + data.teachers).toLocaleString()}`, `${data.students} students · ${data.teachers} teachers`, 'text-indigo-700 dark:text-indigo-400'],
                  ['Institutes', data.institutes.toLocaleString(), `${data.totalDownloads.toLocaleString()} downloads`, 'text-violet-700 dark:text-violet-400'],
                ] as const).map(([label, value, sub, color]) => (
                  <MobileCard key={label} tone="admin" className="!p-3">
                    <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{label}</p>
                    <p className={`mt-0.5 text-lg font-bold leading-tight ${color}`}>{value}</p>
                    <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{sub}</p>
                  </MobileCard>
                ))}
              </div>
              <MobileCard tone="admin" className="space-y-2.5">
                <h2 className="text-sm font-bold">User activity buckets</h2>
                <div className={`flex h-3 overflow-hidden !rounded-full ${MOBILE_TONES.admin.cardSoft}`} aria-hidden="true">
                  {phoneBuckets.map(([label, count, , bar]) => <div key={label} className={bar} style={{ width: `${phoneBucketTotal ? ((count || 0) * 100) / phoneBucketTotal : 0}%` }} />)}
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  {phoneBuckets.map(([label, count, ink]) => (
                    <div key={label} className={`px-1 py-2 ${MOBILE_TONES.admin.cardSoft}`}>
                      <p className={`font-bold ${ink}`}>{count === null ? '—' : count.toLocaleString()}</p>
                      <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>{label}</p>
                    </div>
                  ))}
                </div>
                {data.attemptsTruncated && <p className={`sc-text-10 ${MOBILE_TONES.admin.muted}`}>Built from the first {data.attemptsScanned.toLocaleString()} of {data.attempts.toLocaleString()} attempts.</p>}
              </MobileCard>
              <AdminExamVerticalChart phoneTitle="Attempts by exam track" entries={examEntries} />
              <MobileCard tone="admin" className="space-y-2">
                <h2 className="text-sm font-bold">Top tests (attempts)</h2>
                {data.topTests.slice(0, 6).map((test, index) => (
                  <div key={test.id} className={`space-y-1.5 p-2.5 ${MOBILE_TONES.admin.cardSoft}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-semibold">#{index + 1} {test.title}</span>
                      <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 sc-text-10 font-bold text-emerald-700 dark:text-emerald-400">{test.attempts.toLocaleString()}</span>
                    </div>
                    <MobileBar percent={(test.attempts * 100) / Math.max(1, data.topTests[0]?.attempts || 1)} color="#10b981" />
                  </div>
                ))}
                {!data.topTests.length && <p className={`py-2 text-center ${MOBILE_TONES.admin.muted}`}>No attempts yet.</p>}
              </MobileCard>
              <MobileCard tone="admin" className="space-y-2.5 !border-rose-500/30">
                <h2 className="text-sm font-bold text-rose-700 dark:text-rose-300">Select tables to purge (Maintenance)</h2>
                <div className="flex flex-wrap gap-1.5">
                  {[...CONTENT_TABLES, ...USER_DATA_TABLES].map((table) => (
                    <MobileTap key={table.id} type="button" aria-pressed={picked.has(table.id)} onClick={() => togglePicked(table.id)} className={`rounded-lg border px-2.5 py-1 sc-text-10 font-semibold ${picked.has(table.id) ? 'sc-adm-no' : `${MOBILE_TONES.admin.cardSoft} !rounded-lg ${MOBILE_TONES.admin.muted}`}`}>{table.label}</MobileTap>
                  ))}
                </div>
                {picked.size > 0 && <MobileInput tone="admin" aria-label={`Type ${purgePhrase} to confirm`} placeholder={`Type ${purgePhrase} to confirm`} value={purgeTyped} onChange={(e) => setPurgeTyped(e.target.value)} />}
                <MobileButton tone="admin" variant="danger" full disabled={purging || !purgeArmed} onClick={() => void handlePurge()}>{purging ? 'Purging…' : `Purge Selected (${picked.size})`}</MobileButton>
                {purgeMsg && <p role="status" className="sc-text-11">{purgeMsg}</p>}
              </MobileCard>
            </>
          )}
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-4">
      <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 flex gap-2">
        <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-blue-200 leading-relaxed">
          <b>These metrics reflect live platform-wide activity, not only your personal uploads.</b><br/>
          Student registrations, test attempts, and downloads are aggregated across all users.
          <br/>
          <span className="text-xs text-blue-300 mt-1 block">A fresh deployment with zero users shows 0 across all counters.</span>
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-100 text-sm">📊 Platform Analytics</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Track active exam demand and identify where additional content is needed.<br/>
            <span className="text-xs text-slate-500">Fresh deployment starts at 0. Use Purge to clear test rows if needed.</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={load} className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          {/* Label says what it does. "Purge Fake Data" was not true: there
              is no fake data to find, and the button deleted real student
              work. */}
          <Button variant="danger" size="sm" onClick={() => (purgeOpen ? closePurge() : setPurgeOpen(true))}>
            <Trash2 className="w-3.5 h-3.5" /> Platform data purge…
          </Button>
        </div>
      </div>

      {purgeOpen && (
        <div className="rounded-2xl bg-rose-950/40 border border-rose-500/40 p-4 space-y-3">
          <div>
            <h4 className="font-bold text-rose-100 text-sm">Select tables to purge</h4>
            <p className="text-xs text-rose-300 mt-0.5">Permanent deletion — cannot be undone and creates no backup.</p>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-slate-400 mb-1.5">
              Content — can be re-uploaded
            </p>
            <div className="flex gap-1.5 flex-wrap">
              {CONTENT_TABLES.map((t) => (
                <Chip key={t.id} selected={picked.has(t.id)} onClick={() => togglePicked(t.id)}>{t.label}</Chip>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-amber-300 mb-1.5">
              User data — cannot be recovered
            </p>
            <div className="flex gap-1.5 flex-wrap">
              {USER_DATA_TABLES.map((t) => (
                <Chip key={t.id} selected={picked.has(t.id)} onClick={() => togglePicked(t.id)}>{t.label}</Chip>
              ))}
            </div>
          </div>

          {userDataPicked.length > 0 && (
            <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
              {MESSAGES.admin.analytics.purgeUserDataWarning(userDataPicked.map((t) => t.label).join(', '))}
            </p>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <label className="text-xs text-rose-300">
              Type <b className="text-rose-100">{purgePhrase}</b> to confirm:
            </label>
            <input
              value={purgeTyped}
              onChange={(e) => setPurgeTyped(e.target.value)}
              placeholder={purgePhrase}
              aria-label={`Type ${purgePhrase} to confirm`}
              className="px-3 py-1.5 rounded-lg bg-slate-900 border border-rose-500/40 text-rose-100 text-xs font-mono w-44 focus:outline-none focus:border-rose-400"
            />
            <Button variant="danger" size="sm" onClick={handlePurge} disabled={!purgeArmed || purging}>
              {purging ? MESSAGES.admin.analytics.purgeInProgress : MESSAGES.admin.analytics.purgeAction(picked.size)}
            </Button>
            <Button variant="secondary" size="sm" onClick={closePurge}>Cancel</Button>
          </div>
        </div>
      )}

      {purgeMsg && <p className="text-xs text-slate-200 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 whitespace-pre-wrap">{purgeMsg}</p>}
      {error && <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3 py-2">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />)}</div>
      ) : !data ? null : (
        <>
          {/* Users */}
          <section>
            <h4 className="text-xs font-bold text-slate-300 mb-2 inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-blue-400" /> Registered users across the platform</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <Card icon={<GraduationCap className="w-3.5 h-3.5" />} label="Students" value={data.students} sub={`${data.independentStudents} independent · ${data.connectedStudents} institute-linked`} />
              <Card icon={<Users className="w-3.5 h-3.5" />} label="Teachers" value={data.teachers} />
              <Card icon={<BookOpen className="w-3.5 h-3.5" />} label="Institutes" value={data.institutes} />
              <Card icon={<FileQuestion className="w-3.5 h-3.5" />} label="Bank size" value={data.questions} sub={`${data.officialItems} official · ${data.teacherItems} teacher items`} />
            </div>
          </section>

          {/* Attempts */}
          <section>
            <h4 className="text-xs font-bold text-slate-300 mb-2 inline-flex items-center gap-1.5"><ClipboardList className="w-3.5 h-3.5 text-emerald-400" /> Test Attempts — student activity</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <Card icon={<ClipboardList className="w-3.5 h-3.5" />} label="Total" value={data.attempts} />
              <Card icon={<ClipboardList className="w-3.5 h-3.5" />} label="Last 30 days" value={data.attempts30} tone="text-emerald-300" />
              <Card icon={<BookOpen className="w-3.5 h-3.5" />} label="Downloads" value={data.totalDownloads} sub="marketplace content" />
              <Card icon={<FileQuestion className="w-3.5 h-3.5" />} label="Official content" value={data.officialItems} sub="published by admin" tone="text-indigo-300" />
            </div>
          </section>

          {/* Attempts by exam */}
          <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <h4 className="text-xs font-bold text-slate-300 mb-3">Attempts by exam track</h4>
            {examEntries.length === 0 ? (
              <p className="text-xs text-slate-500">{MESSAGES.admin.analytics.noAttemptsYet}</p>
            ) : (
              <div className="contents" data-testid="admin-analytics-exam-columns">
                <AdminExamVerticalChart entries={examEntries} />
              </div>
            )}
          </section>

          {/* Activity buckets + top tests */}
          <div className="grid md:grid-cols-2 gap-3">
            <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <h4 className="text-xs font-bold text-slate-300 mb-2">User activity buckets</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-800/50 border border-slate-800 p-2.5"><b className="text-slate-200">{data.userActivityBuckets.heavy || 0}</b><span className="block text-slate-500">Heavy (25+ attempts)</span></div>
                <div className="rounded-xl bg-slate-800/50 border border-slate-800 p-2.5"><b className="text-slate-200">{data.userActivityBuckets.active || 0}</b><span className="block text-slate-500">Active (6–25)</span></div>
                <div className="rounded-xl bg-slate-800/50 border border-slate-800 p-2.5"><b className="text-slate-200">{data.userActivityBuckets.light || 0}</b><span className="block text-slate-500">Light (1–5)</span></div>
                <div className="rounded-xl bg-slate-800/50 border border-slate-800 p-2.5"><b className="text-slate-200">{data.userActivityBuckets.zero ?? '—'}</b><span className="block text-slate-500">No attempts yet</span></div>
              </div>
              <p className="text-xs text-slate-600 mt-2">Aggregates only — individual user names or emails are not exposed here.</p>
              {data.attemptsTruncated && (
                <p className="text-xs text-amber-300 mt-1">
                  Built from the first {data.attemptsScanned.toLocaleString()} of {data.attempts.toLocaleString()} attempts —
                  the buckets and the top-tests list below describe that scan, not the whole table.
                  {data.userActivityBuckets.zero === null && ' "No attempts yet" cannot be counted until the scan covers every attempt.'}
                </p>
              )}
            </section>
            <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <h4 className="text-xs font-bold text-slate-300 mb-2">Top tests (attempts)</h4>
              {data.topTests.length === 0 ? (
                <p className="text-xs text-slate-500">No test attempts recorded yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {data.attemptsTruncated && (
                    <p className="text-xs text-amber-300 mb-1.5">
                      Counts are from the first {data.attemptsScanned.toLocaleString()} attempts scanned.
                    </p>
                  )}
                  {data.topTests.map((t, i) => (
                    <div key={t.id} className="flex items-center gap-2 text-xs">
                      <span className="text-slate-500 font-mono">#{i + 1}</span>
                      <span className="flex-1 truncate text-slate-300">{t.title}</span>
                      <span className="font-bold text-slate-400">{t.attempts}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  </DesktopShell></>);
};
