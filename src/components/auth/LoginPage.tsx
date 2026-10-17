import { logger } from '../../lib/logger';
import React, { useState, useEffect, useContext } from 'react';
import { BookMarked, ClipboardCheck, GraduationCap, Loader2, RotateCcw, ShieldCheck, Sparkles, Users, XCircle, Copy, ExternalLink, AlertTriangle, CheckCircle } from 'lucide-react';
import { AuthCard } from './AuthCard';
import { GoogleLoginDoctor } from './GoogleLoginDoctor';
import { AppContext } from '../../context/AppContext';
import { isFirebaseConfigured, getSupabaseUrl } from '../../lib/config';
import {
  readOAuthErrorFromUrl,
  shouldAutoFallbackToFirebase,
  supabaseDashboardAuthProvidersUrl,
  isRedirectUriMismatch,
  googleRedirectUriChecklist,
  googleOriginChecklist,
} from '../../lib/oauthErrors';
import {
  clearRememberedBrokenRoute,
  prefetchGoogleLoginCheck,
  rememberedBrokenRoute,
  rememberBrokenGoogleRoute,
} from '../../lib/googleLoginCheck';
import {
  signInWithGoogleViaFirebase,
  clearGoogleRoute,
  googleFallbackAlreadyTried as fallbackAlreadyTried,
  markGoogleFallbackTried as markFallbackTried,
  clearGoogleFallbackTried as clearFallbackTried,
} from '../../services/authService';
import { GOOGLE_UNAVAILABLE, userFacingMessage } from '../../lib/userFacingError';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { DevOnly, NotDev } from './DevOnly';
// The standalone two-tab spec card stays reachable behind an explicit opt-in
// (`?auth=standalone` or a stored choice); everyone else gets the dark card.
import StandaloneAuthForm from '../AuthForm';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { LEGAL_PAGE_ORDER, LEGAL_VIEW_FOR_DOC, type LegalDocId } from '../../data/legalContent';

/** Full titles, as shown in the sign-in footer (the sidebar uses short ones). */
const LOGIN_LEGAL_LABEL: Record<LegalDocId, string> = {
  privacy: 'Privacy Policy',
  // "Terms & Conditions" matches the page's own <h1> and the landing footer —
  // one name for one document everywhere it is linked.
  terms: 'Terms & Conditions',
  contact: 'Contact & Support',
  refund: 'Refund Policy',
};

/**
 * What the left panel of the desktop login says. Copy mirrors the public
 * landing page (`public/landing.html`) and carries no figures, so nothing here
 * can drift from what the product actually does.
 */
const LOGIN_BENEFITS = [
  { icon: ClipboardCheck, title: 'NTA-style CBT mocks', text: 'On-screen timer, question palette and negative marking, like the real exam.' },
  { icon: BookMarked, title: 'A mistake notebook that fills itself', text: 'Every wrong answer is saved by chapter, so you know what to revise next.' },
  { icon: Sparkles, title: 'Connect AI tutor', text: 'Step-by-step explanations, notes and flashcards whenever you ask.' },
  { icon: Users, title: 'Four portals, one platform', text: 'Student, parent, teacher and institute each get their own screen.' },
] as const;

/**
 * Decorative question palette for the hero. One letter per tile, in the four
 * states the NTA exam screen uses: a = answered, x = not answered, m = marked
 * for review, o = not visited. It is an illustration of the product's own mock
 * screen, not data, and is hidden from assistive tech.
 */
const PALETTE_PATTERN = 'aaamaaxaoaamxaaaoaaaxmaaoaoooo';
const PALETTE_STATE: Record<string, 'answered' | 'missed' | 'marked' | 'open'> = {
  a: 'answered',
  x: 'missed',
  m: 'marked',
  o: 'open',
};
const PALETTE_LEGEND = [
  { state: 'answered', label: 'Answered' },
  { state: 'missed', label: 'Not answered' },
  { state: 'marked', label: 'Marked for review' },
  { state: 'open', label: 'Not visited' },
] as const;

const PalettePreview: React.FC = () => (
  <div aria-hidden="true" className="sc-glass rounded-2xl p-4 sm:p-5 max-w-md">
    <div className="grid grid-cols-10 gap-1.5">
      {PALETTE_PATTERN.split('').map((c, i) => (
        <span
          key={i}
          className="sc-tile"
          data-s={PALETTE_STATE[c]}
          style={{ ['--i' as string]: i } as React.CSSProperties}
        >
          {i + 1}
        </span>
      ))}
    </div>
    <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-400">
      {PALETTE_LEGEND.map(({ state, label }) => (
        <li key={state} className="flex items-center gap-1.5">
          <span className="sc-tile !animate-none !opacity-100 !transform-none !h-3 !w-3 !rounded-[4px]" data-s={state} />
          {label}
        </li>
      ))}
    </ul>
  </div>
);

/** How long we wait for the OAuth handshake before declaring it failed. */
const OAUTH_TIMEOUT_MS = 12000;

/** Strip OAuth params/fragments from the address bar without a reload. */
function clearOAuthUrl() {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    ['code', 'error', 'error_description', 'error_code', 'state', 'scope'].forEach((k) =>
      url.searchParams.delete(k)
    );
    const cleanedHash = (url.hash || '')
      .replace(/^#/, '')
      .split('&')
      .filter(
        (part) =>
          !/^(access_token|refresh_token|id_token|token_type|expires_in|expires_at|type|state|code|error|error_description)=/.test(
            part
          )
      )
      .join('&');
    url.hash = cleanedHash;
    window.history.replaceState({}, '', url.toString());
  } catch {
    /* non-blocking */
  }
}

/**
 * `processing` — a Supabase OAuth handshake is in flight.
 * `switching`  — Supabase failed; the same Google sign-in is being completed
 *                through Firebase instead (the automatic fallback).
 * `error`      — both routes are out, or the user cancelled.
 */
type OauthPhase = 'idle' | 'processing' | 'switching' | 'error';

/** Explicit opt-in to the old spec card; the dark card is the default. */
function readStandaloneOptIn(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('auth') === 'standalone') return true;
    return localStorage.getItem('sc_auth_layout') === 'standalone';
  } catch {
    return false;
  }
}

/**
 * Full-screen Login / Create-Account page — centred brand heading over one
 * dark card (Google → or → Create Account/Sign In → role & entry toggles →
 * auto-detecting email-or-mobile field). Slate-based classes keep it inside
 * the app's light/dark remap like every other screen.
 */
export const LoginPage: React.FC<{ brandHeadingLevel?: 1 | 2; compact?: boolean }> = ({
  brandHeadingLevel = 1,
  compact = false,
}) => {
  const [standalone] = useState(readStandaloneOptIn);

  /**
   * OAuth handshake state machine: a provider error or the hard timeout moves
   * it to 'error', which stops the spinner, cleans the URL and offers a retry
   * — a single-use `?code=` can never be replayed by a refresh.
   */
  const [oauthPhase, setOauthPhase] = useState<OauthPhase>(() => {
    if (typeof window === 'undefined') return 'idle';
    const hash = (window.location.hash || '').replace(/^#/, '');
    const hasHash = hash.includes('access_token=') || hash.includes('id_token=');
    // `has('code')` is exact on purpose: the old `search.includes('code=')` also
    // matched `error_code=`, so whether a failed redirect was noticed at all
    // depended on which error params the provider happened to send.
    const hasCode = new URLSearchParams(window.location.search).has('code');
    const hasError = Boolean(readOAuthErrorFromUrl().code);
    return hasHash || hasCode || hasError ? 'processing' : 'idle';
  });
  const [oauthError, setOauthError] = useState('');
  const [oauthErrorCode, setOauthErrorCode] = useState('');
  const [copied, setCopied] = useState('');

  const app = useContext(AppContext);

  // Warm the public route verdict on page load, never inside the click handler.
  // This lets the button select a healthy route immediately, while a slow or
  // unavailable check cannot block the direct redirect. Clear a remembered
  // failure only when THAT route gets a positive healthy verdict; an unknown
  // check must not send the next attempt back through a known-broken route.
  useEffect(() => {
    let alive = true;
    void prefetchGoogleLoginCheck().then((report) => {
      if (!alive || !report) return;
      const remembered = rememberedBrokenRoute();
      const rememberedCheck = report.routes?.find((route) => route.route === remembered);
      if (remembered && rememberedCheck?.configured && rememberedCheck.verdict === 'ok') clearRememberedBrokenRoute();
    });
    return () => {
      alive = false;
    };
  }, []);

  /**
   * Finish the sign-in through Firebase after Supabase failed.
   *
   * This is the third and last fallback point (the other two live in
   * `signInWithGoogle`): the click already left the site, Supabase bounced the
   * user back with an error, and without this they would be staring at "Google
   * sign-in did not complete" even though Firebase can log them in right now.
   *
   * A popup opened here has no user gesture behind it and browsers may block
   * it — `signInWithGoogleViaFirebase()` already answers that by switching to
   * the redirect flow, which needs no gesture. In that case it resolves with
   * `{ ok: true }` and no user while the browser navigates, so the spinner is
   * deliberately left up.
   */
  const finishWithFirebase = React.useCallback(
    async (why: string) => {
      markFallbackTried();
      clearOAuthUrl();
      setOauthPhase('switching');
      logger.warn(`[auth] Supabase Google failed (${why}) — completing with Firebase.`);

      const result = await signInWithGoogleViaFirebase();
      clearGoogleRoute();

      if (result.ok && result.user) {
        clearFallbackTried();
        app?.applyAuthResult(result);
        setOauthPhase('idle');
        return;
      }
      if (result.ok) return; // redirect flow in progress — keep the marker through return

      clearFallbackTried();
      setOauthError(
        `${why} We also tried Firebase and it could not finish: ${result.error || 'unknown error'}`
      );
      setOauthErrorCode('firebase_fallback_failed');
      setOauthPhase('error');
    },
    [app]
  );

  useEffect(() => {
    if (oauthPhase !== 'processing') return;

    const { code, message, description } = readOAuthErrorFromUrl();
    if (code) {
      // Detect Google's redirect_uri_mismatch - keep code for special UI
      setOauthErrorCode(code);
      if (isRedirectUriMismatch(code, description)) {
        // Google rejected the Supabase callback. Remember it, so the NEXT click
        // goes straight to Firebase instead of landing on this page again —
        // Google raises that error on its own domain, so this bounce is the only
        // chance the app gets to learn from it.
        rememberBrokenGoogleRoute('supabase');
      }
      // A provider/config failure is the deployment's fault, not the visitor's:
      // remember Supabase as unavailable and finish the same Google sign-in via
      // Firebase. A deliberate cancel is never remembered or retried.
      if (shouldAutoFallbackToFirebase(code, description)) {
        rememberBrokenGoogleRoute('supabase');
        if (isFirebaseConfigured() && !fallbackAlreadyTried()) {
          void finishWithFirebase(message);
          return;
        }
      }
      setOauthError(message);
      setOauthPhase('error');
      clearOAuthUrl();
      clearGoogleRoute();
      clearFallbackTried();
      return;
    }

    const t = setTimeout(() => {
      // The handshake never completed (no error came back either). Same rule:
      // try the other provider before giving up on the user.
      if (isFirebaseConfigured() && !fallbackAlreadyTried()) {
        void finishWithFirebase('Supabase did not finish the Google handshake in time.');
        return;
      }
      setOauthError(
        'We could not finish signing you in with Google. The sign-in was interrupted or blocked before it completed. Please try again.'
      );
      setOauthErrorCode('timeout');
      setOauthPhase('error');
      clearOAuthUrl();
      clearFallbackTried();
    }, OAUTH_TIMEOUT_MS);

    return () => clearTimeout(t);
  }, [oauthPhase, finishWithFirebase]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(''), 2000);
    } catch { /* ignore */ }
  };

  const isMismatch = isRedirectUriMismatch(oauthErrorCode, oauthError);
  // Both Google routes this build can take, derived from its own config — the
  // block page never says which one it rejected, so we list the ones that exist.
  const checklist = googleRedirectUriChecklist();
  const originChecklist = googleOriginChecklist();
  const projectProvidersUrl = supabaseDashboardAuthProvidersUrl(getSupabaseUrl());

  // The split layout (brand + benefits on the left, the card on the right) is
  // for the full-page login. `compact` is the card embedded in the public SEO
  // landing, which already carries its own content, so it stays a single column.
  const brandHeadingCls = 'text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight';
  const brandHeading =
    brandHeadingLevel === 2 ? (
      <h2 className={brandHeadingCls}>School-Connect</h2>
    ) : (
      <h1 className={brandHeadingCls}>School-Connect</h1>
    );

  return (
    <div
      className={`${
        // `compact`: the public SEO landing renders its own heading above this
        // card, so claiming the full viewport would push the sign-in form below
        // the fold on a phone. `dvh` (not `vh`) keeps the card clear of the
        // mobile browser's collapsing address bar.
        compact ? 'min-h-[62vh]' : 'min-h-dvh'
      } sc-login text-slate-100 flex flex-col items-center justify-center px-4 sm:px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] font-sans relative overflow-hidden`}
    >
      <div aria-hidden="true" className="sc-login-grid pointer-events-none absolute inset-0" />
      <div
        className={
          compact
            ? 'w-full max-w-md relative z-10'
            : 'w-full max-w-md sm:max-w-lg lg:max-w-5xl relative z-10 lg:grid lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16'
        }
      >
      {/* Brand column. SEO: the public landing that wraps this card owns the
          page's single H1 (see `components/seo/PublicSeoLanding.tsx`), so when it
          is present the lockup steps down to an H2 — otherwise `?view=revise`
          shipped two H1s. There is exactly ONE heading element here; the layout
          moves it, it is never duplicated for a breakpoint. */}
      <div className={compact ? 'text-center mb-6' : 'text-center lg:text-left mb-6 lg:mb-0'}>
        <div className={`flex items-center justify-center gap-3 ${compact ? '' : 'lg:justify-start'}`}>
          <span
            aria-hidden="true"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 shadow-lg shadow-blue-500/40 ring-1 ring-white/25"
          >
            <GraduationCap className="h-6 w-6 text-white" />
          </span>
          {brandHeading}
        </div>
        <p className="text-sm text-slate-400 mt-2">CBT &amp; AI Academic Ecosystem</p>

        {compact ? null : (
          <div className="hidden lg:block mt-10">
            <p className="text-4xl xl:text-5xl font-extrabold leading-[1.08] tracking-tight text-slate-50 text-balance">
              Turn every mistake into marks.
            </p>
            <p className="mt-4 max-w-md text-base leading-relaxed text-slate-300">
              Practise on an exam-style screen, see exactly which chapters cost you marks, and fix them in short revision sessions.
            </p>
            <div className="mt-8">
              <PalettePreview />
            </div>
            <ul className="mt-8 grid max-w-md grid-cols-2 gap-x-6 gap-y-5">
              {LOGIN_BENEFITS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-400/30 bg-slate-500/10"
                  >
                    <Icon className="h-4 w-4 text-cyan-300" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-slate-100">{title}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-8 flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              Free to start. Sign in with Google, email or mobile number.
            </p>
          </div>
        )}
      </div>

      {/* Card column */}
      <div className="w-full">

      {oauthPhase === 'processing' || oauthPhase === 'switching' ? (
        <div className="sc-glass w-full max-w-md rounded-2xl p-8 space-y-6 text-center relative z-10 animate-scaleUp">
          <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <Loader2 className="w-7 h-7 text-white animate-spin" />
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-100 flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-300" />
              {oauthPhase === 'switching' ? 'Finishing Google Sign-In' : 'Completing Google Sign-In'}
            </h2>
            <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
              {oauthPhase === 'switching'
                ? 'That route was unavailable, so we are completing the same Google sign-in through our backup provider. Keep this tab open.'
                : 'Validating your Google security handshake and preparing your customized academic dashboard...'}
            </p>
          </div>
          <div className="py-2.5 px-4 rounded-xl bg-slate-800/60 border border-slate-700/50 flex items-center justify-center gap-2 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            <span>Encrypted OAuth 2.0 Handshake Active</span>
          </div>
        </div>
      ) : oauthPhase === 'error' ? (
        <div className="sc-glass w-full max-w-md rounded-2xl p-6 sm:p-7 space-y-5 relative z-10 animate-scaleUp">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center">
            <XCircle className="w-7 h-7 text-rose-300" />
          </div>
          <div className="space-y-2 text-center">
            <h2 className="text-xl font-bold text-slate-100">
              {isDevPanelEnabled() && isMismatch
                ? 'Google Redirect Error (Fix Required)'
                : 'Google sign-in did not complete'}
            </h2>
            <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
              {isDevPanelEnabled() ? oauthError : userFacingMessage(oauthError, GOOGLE_UNAVAILABLE)}
            </p>
          </div>

          {/* A visitor gets one honest sentence and a way forward. Everything
              below it — the redirect-URI checklist, the console walkthrough, the
              Supabase provider check, the live verdict — is deployment guidance
              and is rendered only behind the dev gate (`?dev=1`). */}
          {isMismatch ? (
            <NotDev>
              <div className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-4 space-y-2 text-left">
                <p className="text-xs leading-relaxed text-slate-300">
                  This is a problem with the Google button on our side, not with your account —
                  nothing you typed was wrong.
                </p>
                <p className="text-xs leading-relaxed text-slate-300">
                  You can sign in right now with <b className="text-slate-100">Email + Password</b>. Tap “Retry Login” to try Google once more.
                </p>
              </div>
            </NotDev>
          ) : null}

          {isMismatch ? (
            <DevOnly>
            <div className="space-y-4 text-left">
              {/* Hindi explanation box */}
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-amber-200">Error 400: redirect_uri_mismatch kya hai?</p>
                    <p className="text-xs leading-relaxed text-amber-100/90">
                      Ye tumhari galti nahi hai — Google Cloud Console me OAuth client me Supabase ka callback URL add nahi hai,
                      isliye Google ne request ko block kar diya. Admin ko ek baar ye URL add karna hoga, phir sabke liye thik ho jayega.
                    </p>
                  </div>
                </div>
              </div>

              {/* Exact URLs to copy — BOTH routes, because Google's block page
                  never says which one it rejected. */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-200 uppercase tracking-wide">Step 1 — Ye URLs copy karo:</p>
                {!checklist.length && (
                  <p className="text-xs text-amber-200">No OAuth project URL is configured. Set VITE_SUPABASE_URL or configure Firebase before copying a redirect URI.</p>
                )}
                {checklist.map((row) => (
                  <div key={row.route} className="space-y-1">
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-800 border border-slate-700">
                      <code className="flex-1 text-xs font-mono text-cyan-300 break-all leading-relaxed">{row.url}</code>
                      <Button variant="secondary" onClick={() => handleCopy(row.url, row.route)} title="Copy URL">
                        {copied === row.route ? <CheckCircle className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                      </Button>
                    </div>
                    <p className="text-xs text-slate-500">{row.why}</p>
                  </div>
                ))}
                <p className="text-xs text-slate-500">Google Cloud Console → Credentials → tumhara Web OAuth client → "Authorized redirect URIs" me paste karo (dono add karna safe hai)</p>
              </div>

              {/* Live verdict from the server: it asks Google which route works. */}
              <GoogleLoginDoctor />

              {/* Step by step Hindi guide */}
              <div className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-4 space-y-2.5">
                <p className="text-xs font-bold text-slate-100">🔧 Thik kaise kare (2 minute):</p>
                <ol className="space-y-1.5 text-xs leading-relaxed text-slate-300 list-decimal list-inside">
                  <li>Google Cloud Console kholo: <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline inline-flex items-center gap-1">console.cloud.google.com/apis/credentials <ExternalLink className="w-3 h-3" /></a></li>
                  <li>Apna project select karo (jisme OAuth client banaya hai)</li>
                  <li>Neeche "OAuth 2.0 Client IDs" me apna <b>Web application</b> client par click karo</li>
                  <li><b>Authorized redirect URIs</b> section me <b>+ ADD URI</b> dabao aur upar wala URL paste karo</li>
                  <li><b>Authorized JavaScript origins</b> me ye add karo (agar nahi hai):</li>
                </ol>
                <div className="space-y-1.5 pt-1">
                  {originChecklist.map((origin) => (
                    <div key={origin} className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-900/60 border border-slate-700/40">
                      <code className="flex-1 text-xs font-mono text-slate-300">{origin}</code>
                      <Button variant="secondary" onClick={() => handleCopy(origin, origin)}>
                        {copied === origin ? <CheckCircle className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      </Button>
                    </div>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-slate-400">6. <b>SAVE</b> dabao → 2-3 minute wait karo (Google ko propagate hone me time lagta hai) → phir "Continue with Google" dobara try karo</p>
              </div>

              {/* Supabase check */}
              <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-3 space-y-2">
                <p className="text-xs font-bold text-blue-300">Supabase me bhi check karo:</p>
                <p className="text-xs leading-relaxed text-blue-100/90">
                  Supabase Dashboard → Authentication → Providers → Google me Client ID aur Client Secret sahi paste hai ya nahi.
                  Wahan se copy karke Google Cloud wala same Client ID use ho raha hai, ye confirm karo.
                </p>
                <a href={projectProvidersUrl || 'https://supabase.com/dashboard/projects'} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-300 hover:underline">
                  {projectProvidersUrl ? 'Supabase Auth Providers kholo' : 'Supabase Dashboard kholo (apna project chuno)'} <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Temporary workaround */}
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 space-y-1.5">
                <p className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5" /> Temporary workaround:
                </p>
                <p className="text-xs leading-relaxed text-emerald-100/90">
                  Jab tak Google route fix nahi hota, tum <b>Email + Password</b> se sign in kar sakte ho.
                  Ya phir Firebase backup se Google try kar sakte ho (agar Firebase me Google enabled hai, to app apne aap wahan se retry karega).
                </p>
              </div>
            </div>
            </DevOnly>
          ) : null}

          <div className="flex flex-col gap-2.5">
            <Button variant="primary" fullWidth onClick={() => {
                clearOAuthUrl();
                window.location.replace(window.location.origin);
              }}>
              <RotateCcw className="w-4 h-4" />
              Retry Login
            </Button>
            <Button variant="secondary" fullWidth onClick={() => {
                setOauthPhase('idle');
                setOauthError('');
                setOauthErrorCode('');
                clearOAuthUrl();
              }}>
              Use email &amp; password instead
            </Button>
            {isMismatch && (
              <Button variant="success" fullWidth onClick={() => {
                  // Try Firebase Google directly as emergency fallback
                  clearOAuthUrl();
                  setOauthPhase('switching');
                  void (async () => {
                    const { signInWithGoogleViaFirebase } = await import('../../services/authService');
                    const r = await signInWithGoogleViaFirebase();
                    if (r.ok && r.user) {
                      app?.applyAuthResult(r);
                      setOauthPhase('idle');
                    } else if (!r.ok) {
                      setOauthError(r.error || 'Firebase Google bhi fail ho gaya. Email/Password se try karo.');
                      setOauthPhase('error');
                    }
                  })();
                }}>
                {isDevPanelEnabled()
                  ? '🔄 Firebase se Google try karo (backup)'
                  : '🔄 Try Google again (alternate route)'}
              </Button>
            )}
          </div>
        </div>
      ) : standalone ? (
        <div className="w-full max-w-md relative z-10">
          <StandaloneAuthForm />
        </div>
      ) : (
        <div className="sc-glass w-full rounded-2xl p-5 sm:p-8 relative z-10 animate-scaleUp">
          {import.meta.env.DEV && app ? (
            <div className="mb-5 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3">
              <div className="mb-2.5 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-300" />
                <div>
                  <p className="text-xs font-bold text-amber-200">Development mock school</p>
                  <p className="text-xs text-amber-200/70">Choose a connected profile to preview. Production me ye panel nahi aata.</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([
                  ['institution_admin', 'Institute'],
                  ['teacher', 'Teacher'],
                  ['parent', 'Parent'],
                  ['student', 'Student'],
                ] as const).map(([role, label]) => (
                  <Button
                    key={role}
                    variant="secondary"
                    fullWidth
                    onClick={() => app.switchRole(role)}
                  >
                    Preview {label}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          <AuthCard />
        </div>
      )}

      {/* Demo mode removed: no "preview the demo dashboards" entry any more.
          Every visitor signs in with a real account (Google, email or mobile). */}

      {/* All four legal/informational pages are reachable before signing in, so a
          visitor can read them without creating an account. The list comes from
          data/legalContent.ts — add a page there and it appears here too. */}
      <div className="text-center mt-5">
        <a
          href="/landing.html"
          className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
        >
          Explore the platform — see how it works
          <span aria-hidden="true">→</span>
        </a>
      </div>
      <nav aria-label="Legal information" className="flex flex-wrap justify-center gap-x-1 gap-y-0 text-xs text-slate-400 mt-1">
        {LEGAL_PAGE_ORDER.map((doc) => (
          <a
            key={doc}
            href={`?view=${LEGAL_VIEW_FOR_DOC[doc]}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center px-2 underline hover:text-white"
          >
            {LOGIN_LEGAL_LABEL[doc]} <span className="sr-only">(opens in a new tab)</span>
          </a>
        ))}
      </nav>
      <p className="text-center text-xs text-slate-400 mt-2">
        © {new Date().getFullYear()} School-Connect · Secure Academic CBT Platform
      </p>
      </div>
      {/* /card column */}
      </div>
      {/* /split grid */}
    </div>
  );
};
