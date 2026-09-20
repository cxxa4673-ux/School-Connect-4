/**
 * Institution Dashboard → "Join Requests" tab.
 *
 * Institute Discovery ka second half: jab koi student/parent PUBLIC profile se
 * "Join Request" bhejta hai, wo request yahan aati hai (server se, service-role
 * ke through — RLS cross-account reads allow nahi karta). Approve karte hi the
 * SERVER student ko enrol kar deta hai (profile stamp + campus roster), bilkul
 * waise jaise admin khud SC-INS ID se enrol karta hai. ID wala purana flow
 * isi ke saath chalta rehta hai — ye ek EXTRA darwaza hai, replacement nahi.
 */
import React from 'react';
import { RefreshCw, Check, X, Clock3, UserRound, Inbox } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchIncomingJoinRequests, respondJoinRequest } from '../../services/discoveryService';
import type { InstitutionJoinRequest } from '../../types';

export const JoinRequestsPanel: React.FC = () => {
  const { currentUser } = useApp();
  const [requests, setRequests] = React.useState<InstitutionJoinRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [busyId, setBusyId] = React.useState('');
  const [flash, setFlash] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await fetchIncomingJoinRequests({ id: currentUser.id, email: currentUser.email, role: currentUser.role });
    if (res.ok && res.data) setRequests(res.data.requests);
    else setError(res.message || 'Requests load nahi hui.');
    setLoading(false);
  }, [currentUser.id, currentUser.email, currentUser.role]);

  React.useEffect(() => {
    load();
  }, [load]);

  const respond = async (r: InstitutionJoinRequest, accept: boolean) => {
    setBusyId(r.id);
    setFlash('');
    const res = await respondJoinRequest(r.id, accept, { id: currentUser.id, email: currentUser.email, role: currentUser.role });
    setBusyId('');
    if (res.ok) {
      setFlash(
        accept
          ? `${r.studentName} enrol ho gaya — Enrolled Students me move/move karke batch de sakte hain.`
          : `${r.studentName} ki request reject kar di gayi.`
      );
      load();
    } else {
      setFlash(res.message || 'Action fail hua.');
    }
    setTimeout(() => setFlash(''), 6000);
  };

  const pending = requests.filter((r) => r.status === 'pending');
  const answered = requests.filter((r) => r.status !== 'pending');

  const Row: React.FC<{ r: InstitutionJoinRequest; pendingRow: boolean }> = ({ r, pendingRow }) => (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0">
          <UserRound className="w-5 h-5 text-indigo-300" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <p className="text-sm font-bold text-slate-100">
            {r.studentName}
            <span className="ml-2 text-[10px] font-mono text-slate-500">{r.studentScId}</span>
            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">{r.studentRole}</span>
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            {[r.standardClass, r.targetExam].filter(Boolean).join(' · ') || 'class/exam nahi bataya'}
            {r.createdAt && ` · ${new Date(r.createdAt).toLocaleDateString('en-IN')}`}
          </p>
          {r.message && <p className="text-xs text-slate-300 mt-1.5 bg-slate-800/60 rounded-lg px-2.5 py-1.5">“{r.message}”</p>}
        </div>
        {pendingRow ? (
          <div className="flex gap-2">
            <button
              onClick={() => respond(r, true)}
              disabled={busyId === r.id}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" /> Approve
            </button>
            <button
              onClick={() => respond(r, false)}
              disabled={busyId === r.id}
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 text-xs font-bold inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Reject
            </button>
          </div>
        ) : (
          <span
            className={`text-[10px] font-bold px-2 py-1 rounded-md border ${
              r.status === 'approved'
                ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/40'
                : 'text-rose-300 bg-rose-500/10 border-rose-500/40'
            }`}
          >
            {r.status === 'approved' ? 'APPROVED' : 'REJECTED'}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-100 text-sm">Student join requests</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Public profile par "Join Request" dabane wale students/parents yahan dikhte hain. ID wala purana enrol flow isi ke saath chalta hai.
          </p>
        </div>
        <button
          onClick={load}
          className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {flash && <p className="text-xs text-indigo-200 bg-indigo-500/10 border border-indigo-500/30 rounded-xl px-3 py-2">{flash}</p>}
      {error && <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3 py-2">{error}</p>}

      {loading ? (
        <div className="space-y-2.5">
          {[0, 1].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <Inbox className="w-8 h-8 text-slate-600 mx-auto mb-2" />
          <p className="text-slate-200 font-semibold text-sm">Abhi koi join request nahi</p>
          <p className="text-xs text-slate-500 mt-1">
            Public profile live hone ke baad students yahan request bhej payenge.
          </p>
        </div>
      ) : (
        <>
          <section>
            <h4 className="text-xs font-bold text-slate-300 mb-2 inline-flex items-center gap-1.5">
              <Clock3 className="w-3.5 h-3.5 text-amber-300" /> Pending ({pending.length})
            </h4>
            {pending.length === 0 ? (
              <p className="text-xs text-slate-500 px-1">— koi pending nahi</p>
            ) : (
              <div className="space-y-2.5">
                {pending.map((r) => (
                  <Row key={r.id} r={r} pendingRow />
                ))}
              </div>
            )}
          </section>
          {answered.length > 0 && (
            <section>
              <h4 className="text-xs font-bold text-slate-300 mb-2">Answered ({answered.length})</h4>
              <div className="space-y-2.5">
                {answered.map((r) => (
                  <Row key={r.id} r={r} pendingRow={false} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
