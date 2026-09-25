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
import React from 'react';
import { BarChart3, RefreshCw, Users, FileQuestion, ClipboardList, BookOpen, GraduationCap, Info, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchPlatformAnalytics, purgePlatformTables, type PlatformAnalytics } from '../../services/platformContentService';

export const AdminAnalyticsPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);
  const [data, setData] = React.useState<PlatformAnalytics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [purgeMsg, setPurgeMsg] = React.useState('');
  const [purging, setPurging] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await fetchPlatformAnalytics(me);
    if (res.ok && res.data) setData(res.data.analytics);
    else setError(res.message || 'Analytics load nahi hui.');
    setLoading(false);
  }, [me]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handlePurge = async () => {
    if (!confirm('SARA ka saara fake/sample data delete karna hai?\n\n• questions, tests, marketplace_items, test_attempts delete honge\n• profiles / institution_profile me sirf aapka account bachega\n• Ye action undo nahi hota\n\nConfirm ke liye OK dabao.')) return;
    setPurging(true);
    setPurgeMsg('');
    const res = await purgePlatformTables(['questions','tests','marketplace_items','test_attempts','bookmarks','daily_goals','chat_messages','chat_channels'], me);
    if (res.ok) {
      setPurgeMsg(`✅ Purge ho gaya: ${JSON.stringify((res.data as any)?.results || res.message || {}).slice(0,300)}`);
      load();
    } else {
      setPurgeMsg(`❌ Purge fail: ${res.message}`);
    }
    setPurging(false);
  };

  const Card: React.FC<{ icon: React.ReactNode; label: string; value: React.ReactNode; sub?: string; tone?: string }> = ({ icon, label, value, sub, tone = 'text-slate-100' }) => (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold text-slate-500">
        {icon} {label}
      </div>
      <b className={`block text-xl mt-1 ${tone}`}>{value}</b>
      {sub && <span className="text-[11px] text-slate-500">{sub}</span>}
    </div>
  );

  const examEntries = Object.entries(data?.attemptsByExam || {}).sort((a, b) => b[1] - a[1]);
  const maxExam = examEntries[0]?.[1] || 1;

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-blue-500/10 border border-blue-500/30 p-3 flex gap-2">
        <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-blue-200 leading-relaxed">
          <b>Ye analytics aapke upload se nahi, poore platform ki activity se banta hai.</b><br/>
          Students ke registrations, test attempts, downloads — ye sab users ne kiya hai. Isliye aapne kuch upload nahi kiya to bhi yahan numbers dikhenge. Ye normal hai — platform pehle se active hai.
          <br/>
          <span className="text-[10px] text-blue-300/70 mt-1 block">Agar platform naya hai aur 0 users hain, to yahan 0 dikhega. Agar users hain to counts dikhenge chahe aapne content upload kiya ho ya nahi.</span>
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-100 text-sm">📊 Platform Analytics</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Kaunsa exam chal raha hai, kahan content kam hai — agla content isi se decide karo.<br/>
            <span className="text-[10px] text-slate-500">Fresh deploy = 0. Agar 57/10/8 dikh raha hai to wo purane test rows hain — Purge se zero kar sakte ho.</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button onClick={handlePurge} disabled={purging} className="px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-red-500/30">
            <Trash2 className="w-3.5 h-3.5" /> {purging ? 'Purging...' : 'Purge Fake Data'}
          </button>
        </div>
      </div>

      {purgeMsg && <p className="text-xs text-slate-200 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 whitespace-pre-wrap">{purgeMsg}</p>}
      {error && <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3 py-2">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />)}</div>
      ) : !data ? null : (
        <>
          {/* Users */}
          <section>
            <h4 className="text-xs font-bold text-slate-300 mb-2 inline-flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-blue-400" /> Users — ye aapne upload nahi kiye, users ne khud register kiya hai</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <Card icon={<GraduationCap className="w-3 h-3" />} label="Students" value={data.students} sub={`${data.independentStudents} independent · ${data.connectedStudents} institute se`} />
              <Card icon={<Users className="w-3 h-3" />} label="Teachers" value={data.teachers} />
              <Card icon={<BookOpen className="w-3 h-3" />} label="Institutes" value={data.institutes} />
              <Card icon={<FileQuestion className="w-3 h-3" />} label="Bank size" value={data.questions} sub={`${data.officialItems} official · ${data.teacherItems} teacher items`} />
            </div>
          </section>

          {/* Attempts */}
          <section>
            <h4 className="text-xs font-bold text-slate-300 mb-2 inline-flex items-center gap-1.5"><ClipboardList className="w-3.5 h-3.5 text-emerald-400" /> Test Attempts — students ki activity se</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
              <Card icon={<ClipboardList className="w-3 h-3" />} label="Total" value={data.attempts} />
              <Card icon={<ClipboardList className="w-3 h-3" />} label="Last 30 din" value={data.attempts30} tone="text-emerald-300" />
              <Card icon={<BookOpen className="w-3 h-3" />} label="Downloads" value={data.totalDownloads} sub="marketplace content" />
              <Card icon={<FileQuestion className="w-3 h-3" />} label="Official content" value={data.officialItems} sub="aapne publish kiya" tone="text-indigo-300" />
            </div>
          </section>

          {/* Attempts by exam */}
          <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <h4 className="text-xs font-bold text-slate-300 mb-3">Kaunsa exam sabse zyada chal raha hai → wahi ka content badhao</h4>
            {examEntries.length === 0 ? (
              <p className="text-xs text-slate-500">Abhi koi attempt nahi hua. Iska matlab students ne abhi tak koi test nahi diya — aapne upload nahi kiya isse iska koi lena-dena nahi.</p>
            ) : (
              <div className="space-y-2">
                {examEntries.map(([ex, n]) => (
                  <div key={ex} className="flex items-center gap-2 text-xs">
                    <span className="w-28 truncate text-slate-300">{ex}</span>
                    <div className="flex-1 h-4 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500" style={{ width: `${Math.max(4, (n / maxExam) * 100)}%` }} />
                    </div>
                    <span className="w-10 text-right text-slate-400 font-bold">{n}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Activity buckets + top tests */}
          <div className="grid md:grid-cols-2 gap-3">
            <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <h4 className="text-xs font-bold text-slate-300 mb-2">User activity buckets (paid-plan planning ke liye)</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-slate-800/50 border border-slate-800 p-2.5"><b className="text-slate-200">{data.userActivityBuckets.heavy || 0}</b><span className="block text-slate-500">Heavy (25+ attempts)</span></div>
                <div className="rounded-xl bg-slate-800/50 border border-slate-800 p-2.5"><b className="text-slate-200">{data.userActivityBuckets.active || 0}</b><span className="block text-slate-500">Active (6–25)</span></div>
                <div className="rounded-xl bg-slate-800/50 border border-slate-800 p-2.5"><b className="text-slate-200">{data.userActivityBuckets.light || 0}</b><span className="block text-slate-500">Light (1–5)</span></div>
                <div className="rounded-xl bg-slate-800/50 border border-slate-800 p-2.5"><b className="text-slate-200">{data.userActivityBuckets.zero || 0}</b><span className="block text-slate-500">Bina attempt ke</span></div>
              </div>
              <p className="text-[10px] text-slate-600 mt-2">Aggregates only — kisi user ka naam/email nahi aata. Ye aapke uploads nahi, users ki activity hai.</p>
            </section>
            <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
              <h4 className="text-xs font-bold text-slate-300 mb-2">Top tests (attempts)</h4>
              {data.topTests.length === 0 ? (
                <p className="text-xs text-slate-500">Abhi koi attempt nahi — students ne test dena shuru nahi kiya.</p>
              ) : (
                <div className="space-y-1.5">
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
  );
};
