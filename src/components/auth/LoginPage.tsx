import React, { useState, useEffect } from 'react';
import { getStorageMode } from '../../lib/config';
import { GraduationCap, Lock, Loader2, ShieldCheck, Sparkles, XCircle, RotateCcw, Sun, Moon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';
import { AuthForm } from './AuthForm';
import { AuthTabs } from './AuthTabs';
// The standalone tabbed card from the spec lives at `src/components/AuthForm.tsx`.
// Aliased on import because this file already has an `AuthForm` — two components of
// that name in one module would be unreadable, not a conflict.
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

/** Reads an OAuth failure the provider returned in the redirect URL. */
function readOAuthErrorFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const raw = `${window.location.search}&${(window.location.hash || '').replace(/^#/, '')}`;
  const params = new URLSearchParams(raw);
  const code = params.get('error_code') || params.get('error') || '';
  if (!code) return '';
  const description = params.get('error_description') || '';
  const friendly: Record<string, string> = {
    access_denied: 'You cancelled the Google sign-in. Nothing was changed.',
    unauthorized_client: 'Google sign-in is not enabled for this app yet.',
    invalid_request: 'Google rejected the sign-in request. Please try again.',
    server_error: 'Google could not complete the sign-in. Please try again.',
    temporarily_unavailable: 'Google is temporarily unavailable. Please try again shortly.',
  };
  return friendly[code] || description || `Google sign-in failed (${code}).`;
}

type OauthPhase = 'idle' | 'processing' | 'error';

/**
 * Full-screen Login / Create-Account page.
 *
 * Shown whenever the user is NOT authenticated (App.tsx gates on isAuthenticated).
 * Includes an explicit visual loading indicator for OAuth handshakes (Google sign-in)
 * so users have crystal-clear feedback while tokens are exchanged.
 */
type AuthLayout = 'tabs' | 'full' | 'standalone';
const LAYOUT_KEY = 'sc_auth_layout';

/** `?auth=tabs|full` wins over the remembered choice, which wins over tabs. */
function readAuthLayout(): AuthLayout {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('auth');
    if (fromUrl === 'full' || fromUrl === 'tabs' || fromUrl === 'standalone') return fromUrl;
    const stored = localStorage.getItem(LAYOUT_KEY);
    if (stored === 'full' || stored === 'tabs' || stored === 'standalone') return stored;
  } catch {
    /* private mode or no window during SSR — the default is fine */
  }
  return 'tabs';
}

export const LoginPage: React.FC = () => {
  const isDemoMode = getStorageMode() === 'local';
  const { theme, toggleTheme } = useTheme();

  const [layout, setLayout] = useState<AuthLayout>(readAuthLayout);
  const chooseLayout = (next: AuthLayout) => {
    setLayout(next);
    try {
      localStorage.setItem(LAYOUT_KEY, next);
    } catch {
      /* remembering the layout is a convenience, not a requirement */
    }
  };

  /**
   * OAuth handshake state machine.
   *
   * This used to be a one-way flag: `isOAuthProcessing` was derived from the URL
   * and never cleared, so whenever the token exchange did not complete the
   * spinner ran forever — the 12s timer only appended a small text link. It is
   * now a real machine: a provider error or a timeout moves it to 'error',
   * which stops the spinner, cleans the URL and offers a retry.
   */
  const [oauthPhase, setOauthPhase] = useState<OauthPhase>(() => {
    if (typeof window === 'undefined') return 'idle';
    const hasHash =
      window.location.hash.includes('access_token=') || window.location.hash.includes('id_token=');
    const hasCode = window.location.search.includes('code=');
    return hasHash || hasCode ? 'processing' : 'idle';
  });
  const [oauthError, setOauthError] = useState('');

  useEffect(() => {
    if (oauthPhase !== 'processing') return;

    // 1) The provider already told us it failed — say so instead of spinning.
    const providerError = readOAuthErrorFromUrl();
    if (providerError) {
      setOauthError(providerError);
      setOauthPhase('error');
      clearOAuthUrl();
      return;
    }

    // 2) Hard timeout. If no session arrives the handshake failed: redirect URL
    //    not allowlisted, Google provider disabled, storage blocked in a
    //    third-party/iframe context, or a stale single-use `?code=` replayed by
    //    a refresh. Stop the spinner and let the user retry.
    const t = setTimeout(() => {
      setOauthError(
        'We could not finish signing you in with Google. The sign-in was interrupted or blocked before it completed. Please try again.'
      );
      setOauthPhase('error');
      clearOAuthUrl();
    }, OAUTH_TIMEOUT_MS);

    return () => clearTimeout(t);
  }, [oauthPhase]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 font-sans relative overflow-hidden">
      {/* Theme toggle (sun/moon) — available even before login */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="absolute top-4 right-4 z-20 flex items-center justify-center w-10 h-10 rounded-full bg-slate-900/80 border border-slate-700 text-slate-200 hover:bg-slate-800 transition"
      >
        <AnimatePresence mode="wait" initial={false}>
          {theme === 'dark' ? (
            <motion.span key="moon" initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
              <Moon className="w-5 h-5 text-indigo-300" />
            </motion.span>
          ) : (
            <motion.span key="sun" initial={{ rotate: 90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: -90, scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
              <Sun className="w-5 h-5 text-amber-500" />
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      {/* Background glow accents */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Visual OAuth Handshake Loading Overlay */}
      {oauthPhase === 'processing' ? (
        <div className="w-full max-w-md bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-2xl p-8 space-y-6 text-center shadow-2xl relative z-10 animate-scaleUp">
          <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <Loader2 className="w-7 h-7 text-white animate-spin" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-white flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              Completing Google Sign-In
            </h2>
            <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
              Validating your Google security handshake and preparing your customized academic dashboard...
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
            <h2 className="text-xl font-bold text-white">Google sign-in did not complete</h2>
            <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">{oauthError}</p>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                // Fresh attempt from a clean URL — a single-use `?code=` can
                // never be replayed, so a reload is the only correct retry.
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
      ) : (
        <div className="w-full max-w-md relative z-10">
          {/* Brand Header */}
          <div className="text-center mb-6">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-cyan-500/30 mb-3">
              <GraduationCap className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">School-Connect</h1>
            <p className="text-sm text-slate-400 mt-1">CBT &amp; AI Academic Ecosystem</p>
            {!isDemoMode && (
              <p className="text-[11px] text-slate-500 mt-2 flex items-center justify-center gap-1.5">
                <Lock className="w-3 h-3 text-emerald-400" />
                <span>Verified Supabase Cloud Authentication</span>
              </p>
            )}
          </div>

          {/* Card with the auth form.
              Three layouts share this page: the tabbed quick form, the full form
              (Google, institution enrolment, password recovery, role onboarding), and
              `standalone` — the two-tab card from the auth spec at
              `src/components/AuthForm.tsx`. That one brings its own card chrome, so it
              is deliberately NOT wrapped in a second bordered box. The choice is
              remembered, so an institute admin who always needs the full form is not
              sent back to the tabs on every visit, and `?auth=standalone` works as a
              shareable link. */}
          {layout === 'standalone' ? (
            <>
              <StandaloneAuthForm />
              <button
                type="button"
                onClick={() => chooseLayout('tabs')}
                className="w-full mt-3 text-[11px] text-slate-500 hover:text-slate-300 transition"
              >
                Back to the app sign-in (Google, institution code, password reset)
              </button>
            </>
          ) : (
            <div className="bg-slate-900/90 backdrop-blur border border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xl">
              {layout === 'tabs' ? (
                <>
                  <AuthTabs onSuccess={() => {}} onMoreOptions={() => chooseLayout('full')} />
                  <button
                    type="button"
                    onClick={() => chooseLayout('full')}
                    className="w-full text-[11px] text-slate-500 hover:text-slate-300 transition"
                  >
                    Institution code, Google sign-in or password reset
                  </button>
                </>
              ) : (
                <>
                  <AuthForm onSuccess={() => {}} />
                  <button
                    type="button"
                    onClick={() => chooseLayout('tabs')}
                    className="w-full text-[11px] text-slate-500 hover:text-slate-300 transition"
                  >
                    Back to the quick email / mobile-OTP form
                  </button>
                </>
              )}
            </div>
          )}

          {/* ✨ Quick demo entry — opens the animated dashboards with sample data.
              Works in dev and on the hosted preview (no real backend/account needed). */}
          <button
            type="button"
            onClick={() => { sessionStorage.setItem('sc_dev_demo', '1'); window.location.href = '/?demo=1'; }}
            className="w-full mt-3 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold border border-blue-400/40 shadow-md shadow-blue-600/20 transition flex items-center justify-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Explore demo dashboards (Student · Parent · Teacher · Admin)
          </button>

          <p className="text-center text-[11px] text-slate-600 mt-4">
            © {new Date().getFullYear()} School-Connect · Secure Academic CBT Platform
          </p>
        </div>
      )}
    </div>
  );
};
