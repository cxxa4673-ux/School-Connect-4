/**
 * ADMIN CONSOLE → 🏷️ Badges & Featured.
 *
 * Platform admin ka manual control: kisi bhi institute ko VERIFIED dena
 * (request ka wait kiye bina), badge WAPAS lena (revoke), aur directory me
 * sabse upar FEATURED karna. Approvals tab automatic requests handle karta
 * hai; ye tab seedha control hai.
 *
 * Clarification: Ye institutes ki list hai jo platform par registered hain,
 * aapne upload nahi ki. Isliye bina upload ke bhi yahan institutes dikhenge.
 */
import React from 'react';
import { ShieldCheck, Star, RefreshCw, Check, X, MinusCircle, Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { fetchAdminListings, reviewAdminListing, type AdminListingRow } from '../../services/discoveryService';
import { toggleInstituteFeatured } from '../../services/platformContentService';
import { Button } from '../ui/Button';

export const AdminBadgesPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);
  const [rows, setRows] = React.useState<AdminListingRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [busyId, setBusyId] = React.useState('');
  const [flash, setFlash] = React.useState('');

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await fetchAdminListings(me);
    if (res.ok && res.data) setRows(res.data.listings);
    else setError(res.message || 'Listings load nahi hui.');
    setLoading(false);
  }, [me]);

  React.useEffect(() => {
    load();
  }, [load]);

  const act = async (row: AdminListingRow, action: 'approve' | 'reject' | 'revoke' | 'feature' | 'unfeature') => {
    setBusyId(row.id + action);
    setFlash('');
    let res;
    if (action === 'feature' || action === 'unfeature') {
      res = await toggleInstituteFeatured(row.id, action === 'feature', me);
    } else {
      const note = action === 'reject' ? 'Platform admin ne listing reject ki — data review karke dobara bhejein.' : action === 'revoke' ? 'Platform admin ne VERIFIED badge wapas liya.' : '';
      res = await reviewAdminListing(row.id, action === 'approve', note, me, action === 'revoke');
    }
    setBusyId('');
    if (res.ok) {
      setFlash(
        action === 'approve' ? `✅ ${row.name} VERIFIED + live hai.` :
        action === 'revoke' ? `⚠️ ${row.name} ka badge wapas liya — listing private ho gayi.` :
        action === 'reject' ? `✖ ${row.name} reject hui.` :
        action === 'feature' ? `⭐ ${row.name} ab directory me top pe pinned hai.` :
        `⭐ ${row.name} unfeatured ho gayi.`
      );
      load();
    } else setFlash(res.message || 'Action fail hua.');
    setTimeout(() => setFlash(''), 6000);
  };

  const Badge: React.FC<{ status: string }> = ({ status }) => (
    <span className={`text-[10px] font-bold px-2 py-1 rounded-md border ${
      status === 'approved' ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/40'
      : status === 'pending' ? 'text-amber-300 bg-amber-500/10 border-amber-500/40'
      : status === 'rejected' ? 'text-rose-300 bg-rose-500/10 border-rose-500/40'
      : 'text-slate-400 bg-slate-800 border-slate-700'
    }`}>
      {status.toUpperCase()}
    </span>
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-400 leading-relaxed">
          <b className="text-slate-200">Ye institutes aapne upload nahi kiye — unhone khud register kiya hai.</b> Jab koi institute account banata hai aur public profile ON karta hai, wo yahan aata hai. Isliye bina kuch upload kiye bhi yahan list dikhegi. Aap yahan VERIFIED badge de sakte ho ya wapas le sakte ho.
        </div>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-100 text-sm">🏷️ Badges & Featured</h3>
          <p className="text-xs text-slate-400 mt-0.5">VERIFIED badge grant/revoke + directory me featured pinning — sab aapke haath me. Total institutes: {rows.length}</p>
        </div>
        <Button variant="ghost" onClick={load} className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>
      </div>

      {flash && <p className="text-xs text-indigo-200 bg-indigo-500/10 border border-indigo-500/30 rounded-xl px-3 py-2">{flash}</p>}
      {error && <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/40 rounded-xl px-3 py-2">{error}</p>}

      {loading ? (
        <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-16 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />)}</div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <p className="text-slate-200 font-semibold text-sm">Koi institute registered nahi hai</p>
          <p className="text-xs text-slate-500 mt-1">Institute account banate hi yahan aa jayegi. Aapne upload nahi kiya to empty rahega — ye normal hai.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div key={row.id} className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 flex items-center gap-3 flex-wrap">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center font-extrabold text-white text-xs">
                {(row.name || '?').slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-[180px]">
                <p className="text-sm font-bold text-slate-100 inline-flex items-center gap-2 flex-wrap">
                  {row.name}
                  <Badge status={row.listingStatus} />
                  {row.featured && <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/40 px-2 py-1 rounded-md">⭐ FEATURED</span>}
                </p>
                <p className="text-[11px] text-slate-500">{row.city}{row.district ? `, ${row.district}` : ''} · {row.batches.length} batches · {row.schoolConnectId}</p>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {row.listingStatus !== 'approved' && (
                  <Button variant="ghost" onClick={() => act(row, 'approve')} disabled={busyId === row.id + 'approve'} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verify
                  </Button>
                )}
                {row.listingStatus === 'approved' && (
                  <Button variant="ghost" onClick={() => act(row, 'revoke')} disabled={busyId === row.id + 'revoke'} className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 hover:bg-amber-500/10 disabled:opacity-50 text-[11px] font-bold inline-flex items-center gap-1">
                    <MinusCircle className="w-3.5 h-3.5" /> Revoke
                  </Button>
                )}
                {row.listingStatus === 'pending' && (
                  <Button variant="ghost" onClick={() => act(row, 'reject')} disabled={busyId === row.id + 'reject'} className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 text-[11px] font-bold inline-flex items-center gap-1">
                    <X className="w-3.5 h-3.5" /> Reject
                  </Button>
                )}
                {row.listingStatus === 'approved' && (
                  <Button variant="ghost"
                    onClick={() => act(row, row.featured ? 'unfeature' : 'feature')}
                    disabled={busyId === row.id + 'feature' || busyId === row.id + 'unfeature'}
                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50 ${
                      row.featured ? 'bg-amber-500/20 border-amber-500/50 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`} stateful>
                    <Star className={`w-3.5 h-3.5 ${row.featured ? 'fill-amber-300' : ''}`} /> {row.featured ? 'Unfeature' : 'Feature'}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-slate-600 flex items-center gap-1.5">
        <Check className="w-3.5 h-3.5" /> Verify = turant LIVE (request ka wait nahi) · Revoke = badge wapas, listing private · Feature = directory me top pin.
      </p>
    </div>
  );
};
