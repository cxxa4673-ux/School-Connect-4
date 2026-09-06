import React, { useState, useEffect, useContext } from 'react';
import { GraduationCap, Loader2, RotateCcw, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import { AuthCard } from './AuthCard';
import { AppContext } from '../../context/AppContext';
import { isFirebaseConfigured } from '../../lib/config';
import { readOAuthErrorFromUrl, shouldAutoFallbackToFirebase } from '../../lib/oauthErrors';
import { signInWithGoogleViaFirebase, clearGoogleRoute } from '../../services/authService';
// The standalone two-tab spec card stays reachable behind an explicit opt-in
// (`?auth=standalone` or a stored choice); everyone else gets the dark card.
import StandaloneAuthForm from '../AuthForm';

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

/** Only ever fall back once per page load, so a broken loop cannot form. */
const FALLBACK_TRIED_KEY = 'sc_google_fb_fallback';

function fallbackAlreadyTried(): boolean {
  try {
    return sessionStorage.getItem(FALLBACK_TRIED_KEY) === '1';
  } catch {
    return false;
  }
}

function markFallbackTried(): void {
  try {
    sessionStorage.setItem(FALLBACK_TRIED_KEY, '1');
  } catch {
    /* ignore */
  }
}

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
export const LoginPage: React.FC = () => {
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

  const app = useContext(AppContext);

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
      console.warn(`[auth] Supabase Google failed (${why}) — completing with Firebase.`);

      const result = await signInWithGoogleViaFirebase();
      clearGoogleRoute();

      if (result.ok && result.user) {
        app?.applyAuthResult(result);
        setOauthPhase('idle');
        return;
      }
      if (result.ok) return; // redirect flow in progress — keep the spinner up

      setOauthError(
        `${why} We also tried Firebase and it could not finish: ${result.error || 'unknown error'}`
      );
      setOauthPhase('error');
    },
    [app]
  );

  useEffect(() => {
    if (oauthPhase !== 'processing') return;

    const { code, message } = readOAuthErrorFromUrl();
    if (code) {
      // A provider/config failure is the deployment's fault, not the visitor's:
      // shift to Firebase instead of showing a dead end. A deliberate cancel is
      // never retried.
      if (shouldAutoFallbackToFirebase(code) && isFirebaseConfigured() && !fallbackAlreadyTried()) {
        void finishWithFirebase(message);
        return;
      }
      setOauthError(message);
      setOauthPhase('error');
      clearOAuthUrl();
      clearGoogleRoute();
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
      setOauthPhase('error');
      clearOAuthUrl();
    }, OAUTH_TIMEOUT_MS);

    return () => clearTimeout(t);
  }, [oauthPhase, finishWithFirebase]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 font-sans relative overflow-hidden">
      {/* Background glow accents */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Brand header */}
      <div className="text-center mb-6 relative z-10">
        <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">School-Connect</h1>
        <p className="text-sm text-slate-400 mt-1.5">CBT &amp; AI Academic Ecosystem</p>
      </div>

      {oauthPhase === 'processing' || oauthPhase === 'switching' ? (
        <div className="w-full max-w-md bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-2xl p-8 space-y-6 text-center shadow-2xl relative z-10 animate-scaleUp">
          <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <Loader2 className="w-7 h-7 text-white animate-spin" />
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-100 flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              {oauthPhase === 'switching' ? 'Finishing Google Sign-In' : 'Completing Google Sign-In'}
            </h2>
            <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
              {oauthPhase === 'switching'
                ? 'That route was unavailable, so we are completing the same Google sign-in through our backup provider. Keep this tab open.'
                : 'Validating your Google security handshake and preparing your customized academic dashboard...'}
            </p>
          </div>
          <div className="py-2.5 px-4 rounded-xl bg-slate-800/60 border border-slate-700/50 flex items-center justify-center gap-2 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Encrypted OAuth 2.0 Handshake Active</span>
          </div>
        </div>
      ) : oauthPhase === 'error' ? (
        <div className="w-full max-w-md bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-2xl p-8 space-y-5 text-center shadow-2xl relative z-10 animate-scaleUp">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center">
            <XCircle className="w-7 h-7 text-red-400" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-100">Google sign-in did not complete</h2>
            <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">{oauthError}</p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                clearOAuthUrl();
                window.location.replace(window.location.origin);
              }}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm transition flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Retry Login
            </button>
            <button
              type="button"
              onClick={() => {
                setOauthPhase('idle');
                setOauthError('');
                clearOAuthUrl();
              }}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            >
              Use email &amp; password instead
            </button>
          </div>
        </div>
      ) : standalone ? (
        <div className="w-full max-w-md relative z-10">
          <StandaloneAuthForm />
        </div>
      ) : (
        <div className="w-full max-w-md bg-slate-900/90 backdrop-blur border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-2xl relative z-10 animate-scaleUp">
          <div className="flex items-center justify-center gap-2 mb-4 lg:hidden">
            <GraduationCap className="w-5 h-5 text-blue-400" />
          </div>
          <AuthCard />
        </div>
      )}

      {/* Demo mode removed: no "preview the demo dashboards" entry any more.
          Every visitor signs in with a real account (Google, email or mobile). */}

      <p className="text-center text-[11px] text-slate-600 mt-4 relative z-10">
        © {new Date().getFullYear()} School-Connect · Secure Academic CBT Platform
      </p>
    </div>
  );
};
