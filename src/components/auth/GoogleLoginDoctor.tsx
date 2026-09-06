import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  HelpCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  fetchGoogleLoginCheck,
  getCachedGoogleLoginCheck,
  clearRememberedBrokenRoute,
} from '../../lib/googleLoginCheck';
import type {
  GoogleLoginCheckReport,
  GoogleRouteCheck,
  GoogleVerdict,
} from '../../lib/googleCheckTypes';

/**
 * "Google login check" — the on-screen half of the server-side doctor
 * (GET /api/auth/google-check, src/server/googleLoginCheck.ts).
 *
 * `Error 400: redirect_uri_mismatch` happens on GOOGLE's page, so the app never
 * sees it and cannot explain it. This panel asks our own server, which asks
 * Google, and then says plainly: which route works, which URL is missing, and
 * where to paste it. It is deliberately a small link under the Google button —
 * it opens itself when the check comes back with a mismatch, and stays out of
 * the way when everything is fine.
 */

const VERDICT_META: Record<GoogleVerdict, { icon: 'ok' | 'bad' | 'warn'; label: string }> = {
  ok: { icon: 'ok', label: 'Google accept kar raha hai' },
  mismatch: { icon: 'bad', label: 'BLOCKED — redirect_uri_mismatch' },
  provider_disabled: { icon: 'bad', label: 'Supabase me Google provider OFF hai' },
  not_configured: { icon: 'warn', label: 'Is build me configured nahi' },
  unknown: { icon: 'warn', label: 'Verify nahi ho paya' },
};

const toneCls = {
  ok: 'text-emerald-300',
  bad: 'text-rose-300',
  warn: 'text-amber-300',
} as const;

export const GoogleLoginDoctor: React.FC = () => {
  const [report, setReport] = useState<GoogleLoginCheckReport | null>(() =>
    getCachedGoogleLoginCheck()
  );
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState('');
  const [failed, setFailed] = useState(false);

  // Warm the cache as soon as the auth screen is on screen: the click handler in
  // authService reads this verdict to pick a route, and it must not have to wait
  // for the network while the browser is still willing to open a popup.
  useEffect(() => {
    let alive = true;
    void fetchGoogleLoginCheck().then((fresh) => {
      if (!alive) return;
      if (fresh) setReport(fresh);
    });
    return () => {
      alive = false;
    };
  }, []);

  const broken = report?.routes?.some(
    (r) => r.verdict === 'mismatch' || r.verdict === 'provider_disabled'
  );

  // A verified problem explains itself; a healthy check should not nag.
  useEffect(() => {
    if (broken) setOpen(true);
  }, [broken]);

  // The console may have been fixed since the failure was remembered — a clean
  // report is the signal to stop avoiding that route.
  useEffect(() => {
    if (report && !broken) clearRememberedBrokenRoute();
  }, [report, broken]);

  const runCheck = useCallback(async () => {
    setBusy(true);
    setFailed(false);
    const fresh = await fetchGoogleLoginCheck({ refresh: true });
    setBusy(false);
    if (fresh) {
      setReport(fresh);
      setOpen(true);
    } else {
      setFailed(true);
      setOpen(true);
    }
  }, []);

  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      /* clipboard blocked — the URL is on screen, it can be selected by hand */
    }
  }, []);

  const routeRow = (row: GoogleRouteCheck) => {
    const meta = VERDICT_META[row.verdict] ?? VERDICT_META.unknown;
    return (
      <div key={row.route} className="rounded-lg bg-slate-800/70 border border-slate-700 p-2.5 space-y-1.5">
        <div className="flex items-start gap-2">
          {meta.icon === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-px text-emerald-400" />
          ) : meta.icon === 'bad' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-px text-rose-400" />
          ) : (
            <HelpCircle className="w-4 h-4 shrink-0 mt-px text-amber-400" />
          )}
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-bold text-slate-200">
              {row.route === 'supabase' ? 'Supabase OAuth route' : 'Firebase popup route'}{' '}
              <span className={`font-semibold ${toneCls[meta.icon]}`}>— {meta.label}</span>
            </p>
            <p className="text-[10px] leading-relaxed text-slate-400 break-words">{row.detail}</p>
            {row.redirectUri ? (
              <div className="flex items-center gap-1.5">
                <code className="flex-1 text-[10px] font-mono text-cyan-300 break-all">
                  {row.redirectUri}
                </code>
                <button
                  type="button"
                  onClick={() => copy(row.redirectUri)}
                  aria-label={`Copy ${row.route} redirect URI`}
                  className="shrink-0 p-1 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-200"
                >
                  {copied === row.redirectUri ? (
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              </div>
            ) : null}
            {row.clientId ? (
              <p className="text-[10px] text-slate-500 break-all">OAuth client: {row.clientId}</p>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-2" data-testid="google-login-doctor">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : void runCheck())}
        className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-400 hover:text-slate-200 transition"
      >
        {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <HelpCircle className="w-3 h-3" />}
        {broken ? 'Google login block ho raha hai — fix dekho' : 'Google login check karo'}
      </button>

      {open ? (
        <div className="rounded-xl bg-slate-900/80 border border-slate-700 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-slate-200">Google login diagnosis</p>
            <button
              type="button"
              onClick={() => void runCheck()}
              disabled={busy}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300 hover:text-cyan-200 disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
              Re-check
            </button>
          </div>

          {failed ? (
            <p className="text-[10px] leading-relaxed text-amber-300">
              Server se verdict nahi mil paya (endpoint unavailable ya network slow). Deployment purani
              ho sakti hai — latest build deploy karo, phir dobara try karo.
            </p>
          ) : null}

          {report ? (
            <>
              <div className="space-y-2">
                {report.routes.map(routeRow)}
              </div>

              {report.prefer ? (
                <p className="text-[10px] text-slate-400">
                  "Continue with Google" abhi <b className="text-slate-200">{report.prefer}</b> route
                  use karega.
                </p>
              ) : null}

              {report.addRedirectUris.length ? (
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5 space-y-1.5">
                  <p className="text-[10px] font-bold text-amber-200">
                    Google Cloud Console → Credentials → OAuth client → Authorized redirect URIs me add karo:
                  </p>
                  {report.addRedirectUris.map((uri) => (
                    <div key={uri} className="flex items-center gap-1.5">
                      <code className="flex-1 text-[10px] font-mono text-amber-100 break-all">{uri}</code>
                      <button
                        type="button"
                        onClick={() => copy(uri)}
                        aria-label="Copy redirect URI"
                        className="shrink-0 p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200"
                      >
                        {copied === uri ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  ))}
                  <p className="text-[10px] text-amber-200/80">
                    SAVE → 5 minute wait (Google propagate hone me time lagta hai) → Re-check dabao.
                  </p>
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300 hover:underline"
                  >
                    Open Google Cloud Console <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ) : null}

              {report.steps.length ? (
                <ol className="space-y-1">
                  {report.steps.map((step) => (
                    <li key={step} className="text-[10px] leading-relaxed text-slate-400 break-words">
                      {step}
                    </li>
                  ))}
                </ol>
              ) : null}

              <p className="text-[10px] text-slate-500">
                Raw verdict: <code className="font-mono">/api/auth/google-check</code>
                {report.checkedAt ? ` · checked ${new Date(report.checkedAt).toLocaleTimeString()}` : ''}
              </p>
            </>
          ) : (
            <p className="text-[10px] leading-relaxed text-slate-400">
              Check chal raha hai… (server Google se pooch raha hai ki kaun sa redirect URI accept ho
              raha hai)
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
};
