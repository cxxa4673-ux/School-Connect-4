import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  GraduationCap,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { SplitAuthCard } from './SplitAuthCard';
// The standalone two-tab card from the auth spec lives at `src/components/AuthForm.tsx`.
// It stays reachable behind an explicit opt-in (`?auth=standalone` or a stored
// choice) so the spec component and its tests keep running through the real
// app gate — the approved split-screen design below is the default for everyone else.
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
 * Full-screen Login / Create-Account page — the approved split-screen design:
 * a two-column card on a soft indigo canvas. Left: the flat "student at desk"
 * illustration on its purple canvas with the brand line. Right: the ivory
 * auth card (role pills, social row, Email/Password, Remember me, Enter).
 *
 * The page carries a fixed light palette in BOTH themes (that is the approved
 * look), so nothing here rides on the slate remap — no theme bugs by design.
 * Stacks to a single column on mobile, illustration hidden.
 */
/** Explicit opt-in to the old spec card; the split design is the default. */
function readStandaloneOptIn(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('auth') === 'standalone') return true;
    return localStorage.getItem('sc_auth_layout') === 'standalone';
  } catch {
    return false;
  }
}

export const LoginPage: React.FC = () => {
  const [standalone] = useState(readStandaloneOptIn);

  /**
   * OAuth handshake state machine.
   *
   * A provider error or the hard timeout moves it to 'error', which stops the
   * spinner, cleans the URL and offers a retry — a single-use `?code=` can
   * never be replayed by a refresh.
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

    // 2) Hard timeout: redirect URL not allowlisted, provider disabled, storage
    //    blocked in a third-party/iframe context, or a stale single-use code.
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
    <div className="min-h-screen bg-gradient-to-br from-[#eef0fc] via-[#f2f0fd] to-[#e9e7fa] flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
      {oauthPhase === 'processing' ? (
        /* ------------ OAuth handshake overlay (ivory card) ------------ */
        <div className="w-full max-w-md bg-white rounded-3xl p-8 space-y-6 text-center shadow-2xl shadow-indigo-300/40 border border-white/70 animate-scaleUp">
          <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-indigo-500/20 animate-ping" />
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <Loader2 className="w-7 h-7 text-white animate-spin" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-800 flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              Completing Google Sign-In
            </h2>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              Validating your Google security handshake and preparing your customized academic dashboard...
            </p>
          </div>

          <div className="py-2.5 px-4 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Encrypted OAuth 2.0 Handshake Active</span>
          </div>
        </div>
      ) : oauthPhase === 'error' ? (
        /* ---------------- OAuth failure overlay (ivory card) ---------------- */
        <div className="w-full max-w-md bg-white rounded-3xl p-8 space-y-5 text-center shadow-2xl shadow-indigo-300/40 border border-white/70 animate-scaleUp">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center">
            <XCircle className="w-7 h-7 text-rose-500" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-800">Google sign-in did not complete</h2>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">{oauthError}</p>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                clearOAuthUrl();
                window.location.replace(window.location.origin);
              }}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition flex items-center justify-center gap-2"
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
              className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold border border-slate-200 transition"
            >
              Use email &amp; password instead
            </button>
          </div>
        </div>
      ) : standalone ? (
        /* -------- spec card opt-in (?auth=standalone) — dark chrome -------- */
        <div className="w-full max-w-md">
          <StandaloneAuthForm />
        </div>
      ) : (
        /* --------------------- the approved split card --------------------- */
        <div className="w-full max-w-4xl grid lg:grid-cols-[1.05fr_1fr] rounded-3xl overflow-hidden shadow-2xl shadow-indigo-300/50 border border-white/70 bg-white animate-scaleUp">
          {/* Left — illustration panel (hidden on mobile) */}
          <div className="hidden lg:flex flex-col bg-[#443b87] p-8 relative">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-white font-extrabold tracking-tight leading-none">School-Connect</p>
                <p className="text-[11px] text-indigo-200 mt-0.5">CBT &amp; AI Academic Ecosystem</p>
              </div>
            </div>

            <img
              src="/login-illustration.png"
              alt="A student studying at a desk with a laptop, surrounded by books and progress cards"
              className="flex-1 w-full object-contain my-4"
            />

            <div className="space-y-2">
              {[
                { icon: Target, text: 'NTA-standard CBT mock tests & 15,000+ PYQs' },
                { icon: Sparkles, text: 'Connect AI weakness tracker & revision planner' },
                { icon: BookOpen, text: 'Separate Student, Parent, Teacher & Institution portals' },
              ].map(({ icon: Icon, text }) => (
                <div key={text} className="flex items-center gap-2 text-[12px] text-indigo-100">
                  <span className="w-6 h-6 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5 text-amber-300" />
                  </span>
                  {text}
                </div>
              ))}
            </div>
          </div>

          {/* Right — ivory auth card */}
          <div className="bg-white p-6 sm:p-8">
            {/* Mobile-only brand row (the left panel is hidden) */}
            <div className="lg:hidden flex items-center gap-2.5 mb-5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/30">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-slate-800 font-extrabold tracking-tight leading-none">School-Connect</p>
                <p className="text-[11px] text-slate-500 mt-0.5">CBT &amp; AI Academic Ecosystem</p>
              </div>
            </div>

            <SplitAuthCard />
          </div>
        </div>
      )}

      {/* Quiet demo entry for reviewers — no account needed. */}
      <button
        type="button"
        onClick={() => {
          sessionStorage.setItem('sc_dev_demo', '1');
          window.location.href = '/?demo=1';
        }}
        className="mt-4 text-[11px] font-semibold text-indigo-900/50 hover:text-indigo-800 transition inline-flex items-center gap-1.5"
      >
        <Sparkles className="w-3.5 h-3.5" />
        Just exploring? Preview the demo dashboards
      </button>

      <p className="text-center text-[11px] text-indigo-900/40 mt-2">
        © {new Date().getFullYear()} School-Connect · Secure Academic CBT Platform
      </p>
    </div>
  );
};
