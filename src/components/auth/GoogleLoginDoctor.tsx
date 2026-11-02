/* @dev-panel-only
 * Ye poora component developer ke liye hai: `isDevPanelEnabled()` false hone par
 * component `null` return karta hai aur /api/auth/diagnostics call hi nahi karta.
 * Isliye andar ki saari copy (provider verdicts, redirect URIs, OAuth client ids,
 * console steps) intentionally dev-facing hai. Static sweep is marker ko padh kar
 * file ko exempt karta hai — marker hataya to test fail hoga.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { formatAppDateTime } from '../../lib/appDate';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  HelpCircle,
  KeyRound,
  Loader2,
  Mail,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { fetchAuthPanel, getCachedAuthPanel, type AuthPanel } from '../../lib/authDiagnostics';
import type { ChannelCheck, ChannelVerdict } from '../../lib/authCheckTypes';
import { clearRememberedBrokenRoute, prefetchGoogleLoginCheck } from '../../lib/googleLoginCheck';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { isBackendMissing } from '../../lib/config';
import type { GoogleRouteCheck } from '../../lib/googleCheckTypes';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { rearmTimer } from '../../lib/dismissTimer';

/**
 * "Login check" — the on-screen half of the server-side diagnostics
 * (GET /api/auth/diagnostics, src/server/authDiagnostics.ts).
 *
 * Four questions a *deployer* cannot answer by eye, and that this app used to
 * answer wrongly:
 *   • Google  — `Error 400: redirect_uri_mismatch` happens on GOOGLE's page, so
 *               the browser never sees it. The server asks Google directly.
 *   • Email   — an API key can be present and still rejected, and a sender that
 *               is not verified with the provider delivers nothing.
 *   • SMS     — Firebase's Phone provider can be switched off (or the project on
 *               the wrong plan) while every env var looks right.
 *   • Session — can the server actually mint a Supabase session for those
 *               sign-ins? Without SUPABASE_SERVICE_ROLE_KEY they all land on a
 *               device-only session (the "apne aap logout ho jaata hai" reports).
 *
 * WHO SEES IT — this is a developer tool, not product UI. It renders only when
 * `isDevPanelEnabled()` (a local dev build, or `?dev=1`); for every normal
 * visitor the component returns `null` and never even calls the endpoint, which
 * otherwise publishes the deployment's email provider, sender address, OAuth
 * client ids and storage mode on the login page.
 *
 * The one piece that is NOT dev-only is the route *decision*: signInWithGoogle()
 * needs the Google verdict to pick a route that Google will accept. That is
 * warmed by `prefetchGoogleLoginCheck()` below, which stays on for everyone and
 * carries no deployment details into the UI.
 */

const VERDICT_META: Record<ChannelVerdict, { icon: 'ok' | 'bad' | 'warn'; label: string }> = {
  ok: { icon: 'ok', label: 'kaam kar raha hai' },
  rejected: { icon: 'bad', label: 'BLOCKED — config provider ne reject ki' },
  'missing-config': { icon: 'bad', label: 'configured nahi hai' },
  unknown: { icon: 'warn', label: 'verify nahi ho paya' },
};

/** Per-route Google verdicts use a slightly different vocabulary. */
const GOOGLE_ROUTE_META: Record<string, { icon: 'ok' | 'bad' | 'warn'; label: string }> = {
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

const CHANNEL_ICON = {
  google: HelpCircle,
  email: Mail,
  sms: MessageSquare,
  // The session bridge is about credentials, so it gets the key.
  session: KeyRound,
} as const;

export const GoogleLoginDoctor: React.FC = () => {
  /** False for every normal visitor → the whole panel (and its fetch) is skipped. */
  const devPanel = isDevPanelEnabled();

  const [panel, setPanel] = useState<AuthPanel | null>(() => getCachedAuthPanel());
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState('');
  const copiedTimer = React.useRef<number | null>(null);
  const [failed, setFailed] = useState(false);

  // Warm the route cache as soon as the auth screen is on screen:
  // signInWithGoogle() reads the Google verdict from it to pick a route, and it
  // must not wait on the network while the browser is still willing to open a
  // popup. This runs for EVERY visitor — it is what keeps Google login working —
  // and it asks only /api/auth/google-check, which returns routing, not config.
  useEffect(() => {
    let alive = true;
    void prefetchGoogleLoginCheck().then((route) => {
      if (!alive || !route) return;
      // The console may have been fixed since a failure was remembered, and a
      // normal visitor never opens the panel below — so the "stop avoiding that
      // route" decision has to be taken here, from the routing report itself.
      const stillBad = route.routes?.some(
        (r) => r.verdict === 'mismatch' || r.verdict === 'provider_disabled'
      );
      if (!stillBad) clearRememberedBrokenRoute();
    });
    return () => {
      alive = false;
    };
  }, []);

  // The full diagnostics panel is developer-only: no fetch, no state, no render.
  useEffect(() => {
    if (!devPanel) return;
    let alive = true;
    void fetchAuthPanel().then((fresh) => {
      if (alive && fresh) setPanel(fresh);
    });
    return () => {
      alive = false;
    };
  }, [devPanel]);

  const report = panel?.google ?? null;
  const channels = panel?.channels ?? [];

  // A missing backend (404 on public-config) outranks every channel verdict:
  // without a server none of the channels can work, so the panel opens for it
  // even before any fetch result arrives.
  const backendMissing = isBackendMissing();

  const broken =
    backendMissing ||
    channels.some((c) => c.verdict === 'rejected' || c.verdict === 'missing-config') ||
    Boolean(
      report?.routes?.some((r) => r.verdict === 'mismatch' || r.verdict === 'provider_disabled')
    );

  // A verified problem explains itself; a healthy check should not nag.
  useEffect(() => {
    if (broken) setOpen(true);
  }, [broken]);

  // The console may have been fixed since a failure was remembered — a clean
  // report is the signal to stop avoiding that route.
  useEffect(() => {
    if (panel && !broken) clearRememberedBrokenRoute();
  }, [panel, broken]);

  const runCheck = useCallback(async () => {
    if (!devPanel) return;
    setBusy(true);
    setFailed(false);
    let fresh: Awaited<ReturnType<typeof fetchAuthPanel>>;
    try {
      fresh = await fetchAuthPanel({ refresh: true });
    } catch {
      // A throw used to skip setBusy(false) and leave the Check button stuck on
      // "Checking…" with no report, which is indistinguishable from a hung probe.
      fresh = null;
    } finally {
      setBusy(false);
    }
    if (fresh) {
      setPanel(fresh);
      setOpen(true);
    } else {
      setFailed(true);
      setOpen(true);
    }
  }, [devPanel]);

  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      rearmTimer(copiedTimer, () => setCopied(''), 2000);
    } catch {
      /* clipboard blocked — the text is on screen and can be selected by hand */
    }
  }, []);

  const copyRow = (url: string, label: string) => (
    <div key={url} className="flex items-center gap-1.5">
      <code className="flex-1 text-xs font-mono text-cyan-300 break-all">{url}</code>
      <Button variant="secondary" onClick={() => copy(url)} aria-label={label}>
        {copied === url ? <CheckCircle2 className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
      </Button>
    </div>
  );

  const channelRow = (row: ChannelCheck) => {
    const meta = VERDICT_META[row.verdict] ?? VERDICT_META.unknown;
    const Icon = CHANNEL_ICON[row.channel] ?? HelpCircle;
    return (
      <div
        key={row.channel}
        className="rounded-lg bg-slate-800/70 border border-slate-700 p-2.5"
        data-testid={`channel-${row.channel}`}
      >
        <div className="flex items-start gap-2">
          <Icon className={`w-4 h-4 shrink-0 mt-px ${toneCls[meta.icon]}`} />
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-bold text-slate-200">
              {row.label}{' '}
              <span className={`font-semibold ${toneCls[meta.icon]}`}>— {meta.label}</span>
              {row.provider && row.provider !== 'none' ? (
                <span className="ml-1 font-normal text-slate-500">({row.provider})</span>
              ) : null}
            </p>
            <p className="text-xs leading-relaxed text-slate-400 break-words">{row.detail}</p>
            {row.fix.length ? (
              <ul className="space-y-0.5 pt-0.5">
                {row.fix.map((step) => (
                  <li key={step} className="text-xs leading-relaxed text-slate-400 break-words">
                    • {step}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  const googleRouteRow = (row: GoogleRouteCheck) => {
    const meta = GOOGLE_ROUTE_META[row.verdict] ?? GOOGLE_ROUTE_META.unknown;
    return (
      <div key={row.route} className="rounded-lg bg-slate-800/70 border border-slate-700 p-2.5 space-y-1.5">
        <div className="flex items-start gap-2">
          {meta.icon === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-px text-emerald-300" />
          ) : meta.icon === 'bad' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-px text-rose-400" />
          ) : (
            <HelpCircle className="w-4 h-4 shrink-0 mt-px text-amber-300" />
          )}
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-bold text-slate-200">
              {row.route === 'supabase' ? 'Supabase OAuth route' : 'Firebase popup route'}{' '}
              <span className={`font-semibold ${toneCls[meta.icon]}`}>— {meta.label}</span>
            </p>
            <p className="text-xs leading-relaxed text-slate-400 break-words">{row.detail}</p>
            {row.redirectUri ? copyRow(row.redirectUri, `Copy ${row.route} redirect URI`) : null}
            {row.clientId ? (
              <p className="text-xs text-slate-500 break-all">OAuth client: {row.clientId}</p>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  // Nothing at all for a normal visitor — not even the little link.
  if (!devPanel) return null;

  return (
    <div className="space-y-2" data-testid="google-login-doctor">
      <Button variant="ghost" onClick={() => (open ? setOpen(false) : void runCheck())}>
        {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <HelpCircle className="w-3 h-3" />}
        {broken ? 'Login channels me problem hai — fix dekho' : 'Login check karo (Google / Email / SMS)'}
      </Button>

      {open ? (
        <div className="rounded-xl bg-slate-900/80 border border-slate-700 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-200">Login diagnosis</p>
            <Button variant="ghost" onClick={() => void runCheck()} disabled={busy}>
              {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
              Re-check
            </Button>
          </div>

          {/* The 2026-09-12 incident, made un-missable: /api/public-config 404ing
              means this deployment has no backend at all, so NO email or SMS OTP
              can ever leave this site — regardless of every provider key below. */}
          {isBackendMissing() ? (
            <div
              className="rounded-lg bg-rose-500/10 border border-rose-500/40 p-2.5 space-y-1"
              data-testid="backend-missing"
            >
              <p className="text-xs font-bold text-rose-300">
                BACKEND MISSING (404) — is page serve karne wala Vercel project is repo se connected nahi hai
              </p>
              <p className="text-xs leading-relaxed text-rose-300/85">
                <code className="font-mono">/api/public-config</code> 404 deta hai, matlab yahan koi backend function
                deploy hi nahi hai — isliye EMAIL aur SMS OTP dono yahin se kabhi nahi jayenge (provider keys sahi ho
                ya nahi). Asli deployment jahan ye repo deploy hota hai:{' '}
                <code className="font-mono">school-connect-4-bvtv.vercel.app</code> (Vercel team{' '}
                <code className="font-mono">scoll-connect-4</code> → project <code className="font-mono">school-connect-4-bvtv</code>).
                Usi URL par login try karo — ya Vercel dashboard me ye project rename/domain-swap kar lo. Env vars
                (SUPABASE_*, VITE_SUPABASE_*, VITE_FIREBASE_*, EMAIL_*, TWILIO_*, REDIS_URL) us project me bhi hone
                chahiye, phir Redeploy karo.
              </p>
            </div>
          ) : null}

          {failed ? (
            <p className="text-xs leading-relaxed text-amber-300">
              Server se verdict nahi mil paya (endpoint unavailable ya network slow). Deployment purani
              ho sakti hai — latest build deploy karo, phir dobara try karo.
            </p>
          ) : null}

          {panel ? (
            <>
              {channels.length ? <div className="space-y-2">{channels.map(channelRow)}</div> : null}

              {report?.routes?.length ? (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Google routes (detail)
                  </p>
                  {report.routes.map(googleRouteRow)}
                </div>
              ) : null}

              {report?.addRedirectUris?.length ? (
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2.5 space-y-1.5">
                  <p className="text-xs font-bold text-amber-200">
                    Google Cloud Console → Credentials → OAuth client → Authorized redirect URIs me add karo:
                  </p>
                  {report.addRedirectUris.map((uri) => copyRow(uri, 'Copy redirect URI'))}
                  <p className="text-xs text-amber-200/80">
                    SAVE → 5 minute wait (Google propagate hone me time lagta hai) → Re-check dabao.
                  </p>
                  <a
                    href="https://console.cloud.google.com/apis/credentials"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
                  >
                    Open Google Cloud Console <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ) : null}

              {panel.client?.storageMode ? (
                <p className="text-xs leading-relaxed text-slate-500">
                  Is browser ka build:{' '}
                  <b className="text-slate-300">
                    {panel.client.storageMode === 'supabase' ? 'Supabase mode' : 'LOCAL mode (Supabase connect nahi)'}
                  </b>
                  {panel.client.storageMode === 'supabase'
                    ? ' — accounts database me bante hain.'
                    : ' — accounts sirf isi browser me rehte hain. App boot par /api/public-config se config maangti hai; server ke paas bhi Supabase credentials nahi hain. Vercel me SUPABASE_URL + SUPABASE_ANON_KEY (ya VITE_SUPABASE_*) daal kar Redeploy karo.'}
                </p>
              ) : null}

              <p className="text-xs text-slate-500">
                Raw verdict: <code className="font-mono">/api/auth/diagnostics</code>
                {panel.checkedAt ? ` · checked ${formatAppDateTime(panel.checkedAt)}` : ''}
              </p>
            </>
          ) : (
            <p className="text-xs leading-relaxed text-slate-400">
              Check chal raha hai… (server Google, email provider aur Firebase Phone se pooch raha hai —
              koi mail ya SMS nahi bhejta)
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
};
