import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useOptionalApp } from '../context/AppContext';
import { readPhoneChallenge } from '../lib/phoneOtpPending';
import {
  AuthError,
  isPhoneOtpUsable,
  loginWithEmailPassword,
  resendVerificationEmail,
  sendPhoneOTP,
  signUpWithEmail,
  verifyEmailOtp,
  verifyPhoneOTP,
} from '../services/authService';
import { getStorageMode } from '../lib/config';
import { isDevPanelEnabled } from '../lib/devPanel';
import type { UserProfile, UserRole } from '../types';
import { displayError, NOTICE_OK } from '../lib/userFacingError';
import { validatePassword } from '../lib/validate';
import { MESSAGES } from '../lib/messages';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from './ui/Button';
import { Chip, ChipChoice } from './ui/Chip';

/**
 * Standalone tabbed auth card — Email/Password (login + sign-up) and Phone OTP.
 *
 * This is the component from the pasted spec, at the path it asked for
 * (`src/components/AuthForm.tsx`, default export), with the four service calls it
 * named as the real call path. It is NOT the app's main sign-in screen — that is
 * `src/components/auth/LoginPage.tsx` (which also exposes this card; see the
 * `?auth=standalone` note in that file). Keeping the two apart is deliberate: the
 * spec's `App.tsx` snippet replaced the whole application with this one card, and
 * the existing `auth/AuthForm.tsx` carries Google OAuth, institution enrolment,
 * password reset and role onboarding, none of which live here.
 *
 * Where the snippet was corrected rather than copied, each one is load-bearing:
 *
 * 1. A sign-up with no name field can never succeed. `signUpWithEmail` forwards to
 *    the app's `signup()`, which rejects an empty `name`, so "Sign Up" in the
 *    snippet always ended on "Please enter your full name." The field is here now.
 * 2. `sendPhoneOTP` / `verifyPhoneOTP` RETURN `{ ok, error }`; they do not throw.
 *    A `try/catch` around them reports success on a rejected send, which is the
 *    worst possible failure mode for an SMS flow: the user sits waiting for a code
 *    that was never dispatched. Both shapes are handled below.
 * 3. A verified login has to reach app state. The snippet only set a string
 *    ("Logged in successfully!"), so the gate in `App.tsx` stayed shut and the
 *    card kept rendering on top of a logged-out app. `applyAuthResult` is what
 *    every other auth surface here calls, so this card calls it too — through
 *    `useOptionalApp()`, because the spec also mounts this card with no provider
 *    at all, and `useApp()` throws there.
 * 4. `#recaptcha-container` is rendered here, exactly once, and this card is
 *    mutually exclusive with the other phone UI (`PhoneOtpForm` owns the same id).
 *    Two nodes with one id would leave Firebase binding its verifier to the first
 *    and the second never rendering a challenge.
 * 5. Spinners and alerts are `aria-busy` / `role="alert"` + a polite status strip,
 *    and the submit button is disabled while busy so a slow OTP send cannot be
 *    double-fired.
 */

type AuthType = 'email' | 'phone';

const inputCls =
  'mt-1 block w-full px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/60 transition';

const labelCls = 'block text-sm font-medium text-slate-300';

/** The landing-page handoff values carried by /?signup=1&name=..&email=..&role=..&exam=.. */
interface SignupPrefill {
  name: string;
  email: string;
  role: UserRole | null;
  exam: 'JEE Main' | 'JEE Advanced' | 'NEET UG' | 'CBSE Class 12' | null;
}

/**
 * Read the landing-page handoff ONCE, at first render.
 *
 * This must NOT be an effect: the card is lazy-loaded, and an effect that
 * flips `isLogin` paints "Email Login" first and then jumps to the sign-up
 * panel — and when the mount lands outside a flushable update scope the
 * queued flip is dropped entirely, stranding the visitor on the login panel
 * with an emptied form. Initial state cannot be dropped, and there is no
 * visible panel flip. The password is never in the URL; it is only ever
 * typed here.
 */
function readSignupPrefill(): SignupPrefill | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('signup') !== '1') return null;
    const role = params.get('role');
    const exam = params.get('exam');
    return {
      name: (params.get('name') || '').slice(0, 120),
      email: (params.get('email') || '').slice(0, 254),
      role: role === 'student' || role === 'parent' || role === 'teacher' ? role : null,
      exam:
        exam === 'JEE Main' || exam === 'JEE Advanced' || exam === 'NEET UG' || exam === 'CBSE Class 12'
          ? exam
          : null,
    };
  } catch {
    return null;
  }
}


export interface StandaloneAuthFormProps {
  /** Called once a session has been applied, so a host (modal, page) can close. */
  onSuccess?: (user: UserProfile | undefined) => void;
  /** Start on the phone tab. */
  defaultAuthType?: AuthType;
}

export default function AuthForm({ onSuccess, defaultAuthType = 'email' }: StandaloneAuthFormProps = {}) {
  // Optional on purpose: the spec mounts this inside a bare `App`, where there is
  // no AppProvider. In the app itself (see `auth/LoginPage.tsx`) the context is
  // present and a successful sign-in is applied to it.
  const app = useOptionalApp();

  // The landing handoff (?signup=1&…) decides the panel on the FIRST render —
  // see readSignupPrefill for why this cannot be an effect.
  const [prefill] = useState(readSignupPrefill);

  const [authType, setAuthType] = useState<AuthType>(defaultAuthType);
  const [isLogin, setIsLogin] = useState<boolean>(!prefill);

  // Form state
  const [email, setEmail] = useState(prefill?.email ?? '');
  const [password, setPassword] = useState('');
  // The other two auth forms (auth/AuthCard, auth/AuthForm) already let a
  // visitor see what they typed; this one did not, so a mistyped password only
  // surfaced as an error after the submit.
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState(prefill?.name ?? '');
  const [signupRole, setSignupRole] = useState<UserRole>(prefill?.role ?? 'student');
  const [signupExam, setSignupExam] = useState<'JEE Main' | 'JEE Advanced' | 'NEET UG' | 'CBSE Class 12'>(
    prefill?.exam ?? 'JEE Main'
  );
  // A code may already be on its way in this tab (see lib/phoneOtpPending): the
  // visitor left the browser to read the SMS and the page reloaded under them.
  // Coming back must not mean "type your number again and wait for a second SMS"
  // while the first code is still valid.
  const [restoredChallenge] = useState(() => readPhoneChallenge());
  const [phoneNumber, setPhoneNumber] = useState(restoredChallenge?.phone || '');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(Boolean(restoredChallenge));
  const [sentTo, setSentTo] = useState(restoredChallenge?.phone || '');

  // Email confirmation step (mandatory before any session exists)
  const [confirmFor, setConfirmFor] = useState<string | null>(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [devCode, setDevCode] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Landing-page wiring, part 2: the prefill itself already landed in the
  // initial state above; all that is left is to strip the one-shot params so
  // a refresh cannot replay them (and so the address bar does not advertise
  // the visitor's name/email).
  useEffect(() => {
    if (!prefill) return;
    try {
      const url = new URL(window.location.href);
      for (const k of ['signup', 'name', 'email', 'role', 'exam']) url.searchParams.delete(k);
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch {
      /* URL rewriting is cosmetic — the prefill already landed */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Every handler awaits; writing state after unmount is a leak, so guard it. */
  const write = useCallback(<T,>(setter: (value: T) => void, value: T) => {
    if (mounted.current) setter(value);
  }, []);

  const phoneUsable = useMemo(() => isPhoneOtpUsable(), []);

  const switchType = (next: AuthType) => {
    setAuthType(next);
    // A message about one flow is never a verdict on the other.
    setError(null);
    setSuccessMsg(null);
  };

  const finish = (user: UserProfile | undefined, fallbackMessage: string) => {
    if (user) app?.applyAuthResult({ ok: true, user });
    // Only promise a dashboard when something can open it. Mounted bare (no
    // provider), the honest message is the one the caller can act on via onSuccess.
    write(setSuccessMsg, user && app ? 'Signed in — opening your dashboard…' : fallbackMessage);
    onSuccess?.(user);
  };

  // -------------------------------------------------------------------------
  // Email / password
  // -------------------------------------------------------------------------
  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      if (isLogin) {
        const data = await loginWithEmailPassword(email, password);
        if (!data.session && !data.profile) {
          throw new AuthError('Sign in succeeded but returned no session.', { code: 'auth/no-session' });
        }
        finish(data.profile, 'Logged in successfully!');
      } else {
        if (!name.trim()) throw new AuthError('Enter your full name.', { code: 'auth/missing-name' });
        // QA-STU-02: this form used to promise "At least 6 characters." while the
        // service behind it enforces validatePassword (8 + letter + digit) — so a
        // 6-char password only failed after the button was pressed. Check the same
        // single policy here, before the request.
        {
          const pw = validatePassword(password);
          if (!pw.valid) throw new AuthError(pw.message, { code: 'auth/weak-password' });
        }
        // The role the visitor picked (landing page prefill or the pills below)
        // rides along so the account is created as the right role — a parent
        // who chose "Parent" must not end up with a student account.
        const data = await signUpWithEmail(email, password, {
          name: name.trim(),
          role: signupRole,
          targetExam: signupRole === 'student' ? signupExam : undefined,
        });
        if (data.needsEmailConfirmation) {
          // Not signed in: the mailbox has the code/link and there is no session
          // yet. Saying "success" here would put a dashboard in front of an
          // unverified address — move to the confirmation step instead.
          write(setConfirmFor, email.trim().toLowerCase());
          write(setDevCode, data.devOtp || '');
          // Say what actually happened: a code mail went out, a code is on
          // screen (no mailbox in this session), or nothing could be sent at all
          // — the old flat "enter the 6-digit code" left people waiting for a
          // mail no channel had produced.
          write(
            setSuccessMsg,
            data.devOtp
              ? MESSAGES.auth.accountCreatedOnScreenCode
              : data.otpMail === 'none'
                ? MESSAGES.auth.accountCreatedEmailCouldNotSend
                : MESSAGES.auth.accountCreatedCodeOnWay
          );
        } else {
          // Reached only when the account is live straight away (confirmation
          // disabled): telling the visitor to look for a confirmation link they
          // do not need sent them looking for a mail that does not exist.
          finish(data.profile, 'Signup successful — welcome to School-Connect!');
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : isLogin ? 'Sign in failed.' : 'Sign up failed.';
      if (err instanceof AuthError && err.code === 'auth/already-pending') {
        // Not a failure: the FIRST signup for this email is still unconfirmed.
        // Show the guidance as info (one email = one account) and move to the
        // confirmation step so the user can finish the original signup.
        write(setError, null);
        write(setConfirmFor, email.trim().toLowerCase());
        write(setSuccessMsg, message);
      } else {
        write(setError, message);
        if (err instanceof AuthError && err.needsConfirmation) {
          write(setConfirmFor, email.trim().toLowerCase());
          write(setSuccessMsg, 'That address is registered but not confirmed yet. Enter the 6-digit code to unlock it.');
        }
      }
    } finally {
      write(setLoading, false);
    }
  }

  // -------------------------------------------------------------------------
  // Email confirmation — mandatory before a session exists
  // -------------------------------------------------------------------------
  async function handleConfirmEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmFor) return;
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await verifyEmailOtp(confirmFor, confirmCode.trim());
      if (!res.ok) {
        write(setError, res.error || 'That code was not accepted.');
        return;
      }
      write(setConfirmFor, null);
      finish(res.user, 'Email confirmed and logged in successfully!');
    } catch (err) {
      write(setError, err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      write(setLoading, false);
    }
  }

  async function handleResendConfirmation() {
    if (!confirmFor) return;
    setLoading(true);
    setError(null);
    try {
      const res = await resendVerificationEmail(confirmFor);
      if (res.ok) {
        if (res.devOtp) write(setDevCode, res.devOtp);
        write(setSuccessMsg, res.message || 'Confirmation code sent again.');
      } else {
        write(setError, res.error || 'Could not resend the code.');
      }
    } catch (err) {
      // A provider crash reaches here, not the `else` above: without this the
      // button re-enabled itself and nothing was said, so "resend" looked like
      // it had worked while no code was ever sent.
      write(setError, err instanceof Error ? err.message : 'Could not resend the code.');
    } finally {
      write(setLoading, false);
    }
  }

  // -------------------------------------------------------------------------
  // Phone OTP — send, then verify
  // -------------------------------------------------------------------------
  async function handleSendOTP(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      // `sendPhoneOTP` resolves with a result object; only a thrown provider
      // crash reaches the catch below.
      const res = await sendPhoneOTP(phoneNumber);
      if (!res.ok) {
        throw new AuthError(
          res.error || 'The code could not be sent. Check the number and try again.',
          { code: res.providerUnavailable ? 'auth/phone-provider-unavailable' : 'auth/otp-send-failed' }
        );
      }
      write(setOtpSent, true);
      write(setSentTo, res.sentTo || phoneNumber.trim());
      write(setSuccessMsg, res.message || `Code sent to ${res.sentTo || phoneNumber.trim()}.`);
    } catch (err) {
      write(setError, err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      write(setLoading, false);
    }
  }

  async function handleVerifyOTP(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await verifyPhoneOTP(otpCode);
      if (!res.ok) throw new AuthError(res.error || 'Invalid OTP code.', { code: 'auth/otp-verify-failed' });
      finish(res.user, 'Phone verified and logged in successfully!');
    } catch (err) {
      write(setError, err instanceof Error ? err.message : 'Invalid OTP code');
    } finally {
      write(setLoading, false);
    }
  }

  const resetPhoneStep = () => {
    setOtpSent(false);
    setOtpCode('');
    setSentTo('');
    setError(null);
    setSuccessMsg(null);
  };

  return (
    <div className="max-w-md mx-auto mt-10 p-6 bg-slate-900/90 backdrop-blur rounded-2xl shadow-2xl border border-slate-800 text-slate-100">
      <h2 className="text-2xl font-bold text-center mb-6 text-white">
        {authType === 'email' ? (isLogin ? 'Email Login' : 'Email Sign Up') : 'Phone OTP Authentication'}
      </h2>

      {/* Error & Success Alerts — one strip at a time, so a screen reader is not
          reading a verdict and a correction in the same breath. `role=alert` is
          announced immediately, `role=status` only politely. */}
      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-4 p-3 bg-rose-500/10 border border-rose-500/40 text-rose-300 rounded-lg text-sm flex items-start gap-2"
        >
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{displayError(error)}</span>
        </div>
      )}
      {!error && successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 rounded-lg text-sm flex items-start gap-2"
        >
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
          <span>{displayError(successMsg, NOTICE_OK)}</span>
        </div>
      )}

      {/* Top Switcher Tabs */}
      <div className="flex mb-6 border-b border-slate-800" role="tablist" aria-label="Sign-in method">
        {(['email', 'phone'] as const).map((type) => {
          const Icon = type === 'email' ? Mail : Smartphone;
          const active = authType === type;
          return (
            <ChipChoice selected={active} className="flex-1 justify-center" key={type} role="tab" id={`auth-tab-${type}`} aria-selected={active} aria-controls={`auth-panel-${type}`} onClick={() => switchType(type)}>
              <Icon className="w-4 h-4" />
              {type === 'email' ? 'Email / Password' : 'Phone OTP'}
            </ChipChoice>
          );
        })}
      </div>

      {/* Email confirmation step — the gate between "account created" and a session */}
      {authType === 'email' && confirmFor && (
        <form onSubmit={handleConfirmEmail} className="space-y-4">
          {/* Shown whenever a code was handed back WITHOUT a mailbox behind it.
              The old gate (`getStorageMode() === 'local'`) hid the code on a
              Supabase-mode deployment whose mail provider is down — the server
              still answers with a development code there, so the notice above
              said "code neeche screen par diya gaya hai" while the chip that
              SHOWS it stayed invisible. Same rule as AuthCard: the presence of
              the code decides, never the storage mode. `devCode` is empty on
              every real deployment (the server never returns one in
              production), so this cannot leak a code to a visitor. */}
          {devCode && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-center justify-between gap-2">
              <span>
                {isDevPanelEnabled()
                  ? 'Demo inbox — no real email is sent here. Your code:'
                  : 'No email could be delivered in this session. Your code:'}
              </span>
              <Button variant="ghost" onClick={() => setConfirmCode(devCode)} title="Tap to fill the code">
                {devCode}
              </Button>
            </div>
          )}
          <div>
            <label className={labelCls} htmlFor="auth-confirm-code">
              6-digit code for {confirmFor}
            </label>
            <input
              id="auth-confirm-code"
              type="text"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className={`${inputCls} tracking-widest text-center text-lg font-mono`}
              placeholder="123456"
            />
          </div>
          <Button variant="primary" fullWidth type="submit" disabled={loading || confirmCode.length !== 6} aria-busy={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking…
              </>
            ) : (
              'Confirm & continue'
            )}
          </Button>
          <Button variant="ghost" fullWidth onClick={handleResendConfirmation} disabled={loading}>
            <RotateCcw className="w-3.5 h-3.5" />
            Send the code again
          </Button>
          <div className="text-center">
            <Button variant="ghost" onClick={() => {
                setConfirmFor(null);
                setConfirmCode('');
                setError(null);
                setSuccessMsg(null);
              }}>
              Back to sign in
            </Button>
          </div>
        </form>
      )}

      {/* Email / Password Form */}
      {authType === 'email' && !confirmFor && (
        <form onSubmit={handleEmailAuth} role="tabpanel" id="auth-panel-email" aria-labelledby="auth-tab-email" className="space-y-4">
          {!isLogin && (
            <div>
              <label className={labelCls} htmlFor="auth-name">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
                placeholder="Isha Verma"
              />
            </div>
          )}
          {!isLogin && (
            <fieldset>
              <legend className={labelCls}>I am a</legend>
              <div className="mt-1.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Select your role">
                {(['student', 'parent', 'teacher'] as const).map((role) => (
                  <Chip selected={signupRole === role} className="w-full" key={role} aria-pressed={signupRole === role} onClick={() => setSignupRole(role)}>
                    {role}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          {!isLogin && signupRole === 'student' && (
            <div>
              <label className={labelCls} htmlFor="auth-exam">
                Target exam
              </label>
              <select
                id="auth-exam"
                value={signupExam}
                onChange={(e) => setSignupExam(e.target.value as typeof signupExam)}
                className={`${inputCls} capitalize`}
              >
                <option>JEE Main</option>
                <option>JEE Advanced</option>
                <option>NEET UG</option>
                <option>CBSE Class 12</option>
              </select>
            </div>
          )}
          <div>
            <label className={labelCls} htmlFor="auth-email">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className={labelCls} htmlFor="auth-password">
              Password
            </label>
            <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              className={inputCls + ' pr-10'}
              required
              // Login has no floor on purpose: an older account may legally hold a
              // shorter password, and blocking the keystroke would lock the owner
              // out of their own sign-in form.
              minLength={isLogin ? undefined : 8}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
              <Button
                variant="ghost"
                type="button"
                data-glyph-cell="password-toggle"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </Button>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              {isLogin ? 'Your password.' : 'At least 8 characters, including a letter and a number.'}
            </p>
          </div>
          <Button variant="primary" fullWidth type="submit" disabled={loading} aria-busy={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isLogin ? 'Signing in…' : 'Creating your account…'}
              </>
            ) : (
              <>
                {isLogin ? 'Login' : 'Sign Up'}
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>

          <div className="text-center mt-4">
            <Button variant="ghost" onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
                setSuccessMsg(null);
              }}>
              {isLogin ? "Don't have an account? Sign Up" : 'Already have an account? Login'}
            </Button>
          </div>
        </form>
      )}

      {/* Phone OTP Form */}
      {authType === 'phone' && (
        <div role="tabpanel" id="auth-panel-phone" aria-labelledby="auth-tab-phone">
          {!phoneUsable && (
            <p className="mb-4 text-xs leading-relaxed text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5">
              {isDevPanelEnabled() ? (
                <>
                  No SMS provider is enabled on this deployment yet. Sending will report exactly that instead of
                  pretending a code is on its way — set the Supabase Phone provider or the Firebase keys in{' '}
                  <code className="text-amber-200">.env</code> to switch this on.
                </>
              ) : (
                <>
                  Mobile OTP is not available right now. Please use Email + Password instead — it works
                  immediately.
                </>
              )}
            </p>
          )}

          {!otpSent ? (
            <form onSubmit={handleSendOTP} className="space-y-4">
              <div>
                <label className={labelCls} htmlFor="auth-phone">
                  Phone Number (with Country Code)
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className={inputCls}
                  placeholder="+919876543210"
                />
              </div>
              <Button variant="primary" fullWidth type="submit" disabled={loading} aria-busy={loading}>
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending OTP…
                  </>
                ) : (
                  'Send OTP'
                )}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOTP} className="space-y-4">
              <div>
                <label className={labelCls} htmlFor="auth-otp">
                  Enter 6-Digit OTP
                </label>
                <input
                  id="auth-otp"
                  type="text"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`${inputCls} tracking-widest text-center text-lg`}
                  placeholder="123456"
                />
                <p className="text-xs text-slate-500 mt-1.5">
                  Sent to <span className="text-slate-300">{sentTo}</span>. Codes expire in ~5 minutes —{' '}
                  if you already have one, enter it here.
                </p>
              </div>
              <Button variant="primary" fullWidth type="submit" disabled={loading || otpCode.length !== 6} aria-busy={loading}>
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying…
                  </>
                ) : (
                  'Verify & Login'
                )}
              </Button>
              <Button variant="ghost" fullWidth onClick={resetPhoneStep}>
                Wrong number? Start over
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Required invisible reCAPTCHA container for Firebase Phone Auth.
          Single owner while this card is on screen — see the header comment. */}
      <div id="recaptcha-container" />
    </div>
  );
}
