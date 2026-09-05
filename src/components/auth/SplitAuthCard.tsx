import React, { useState } from 'react';
import {
  Apple,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Facebook,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RotateCcw,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { getStorageMode } from '../../lib/config';
import { validatePassword } from '../../lib/validate';
import {
  confirmPasswordReset,
  requestPasswordReset,
  resendVerificationEmail,
  setRememberMe,
  verifyEmailOtp,
} from '../../services/authService';
import { PhoneOtpForm } from './PhoneOtpForm';

/**
 * The right-hand ivory card of the approved split-screen login design
 * (DESIGN_MAP.md §6): role pills above the heading, social row, OR divider,
 * labelled Email/Password fields with icons + eye toggle, Remember me +
 * Forgot password, and a full-width Enter button.
 *
 * The card carries its OWN fixed light palette (ivory on indigo) on purpose:
 * the approved auth design is light-styled in both themes, so none of its
 * classes ride on the slate remap that powers the in-app theme toggle.
 *
 * Every sign-in surface of the old tabbed card lives here too — email
 * login, create-account (all four roles), email-confirmation codes, password
 * recovery and mobile OTP — so redesigning the page removes no capability.
 */

type View = 'login' | 'signup' | 'forgot' | 'confirm' | 'phone';

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'institution_admin', label: 'Institution' },
];

const roleLabel = (r: UserRole) => ROLES.find((x) => x.value === r)?.label ?? 'Student';

const inputWrap = 'relative';
const inputCls =
  'w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-10 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/60 transition';
const labelCls = 'block text-xs font-semibold text-slate-600 mb-1';
const linkCls = 'text-indigo-600 hover:text-indigo-500 hover:underline transition';

/** Standard 4-colour Google "G" (brand asset, inline so no network fetch). */
const GoogleG: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.86c2.26-2.09 3.58-5.16 3.58-8.81Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.86-3c-1.08.72-2.45 1.15-4.08 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z" />
    <path fill="#FBBC05" d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56V6.63H1.29a12 12 0 0 0 0 10.74l3.98-3.09Z" />
    <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.23 0 12 0A11.99 11.99 0 0 0 1.29 6.63l3.98 3.09C6.22 6.88 8.87 4.77 12 4.77Z" />
  </svg>
);

export const SplitAuthCard: React.FC = () => {
  const { loginAccount, registerAccount, loginWithGoogle, applyAuthResult } = useApp();

  const [view, setView] = useState<View>('login');
  const [role, setRole] = useState<UserRole>('student');

  // shared credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMeState] = useState(true);

  // signup extras
  const [name, setName] = useState('');
  const [institutionName, setInstitutionName] = useState('');

  // confirm-email step
  const [confirmCode, setConfirmCode] = useState('');
  /** Demo inbox: the issued code, shown only in local mode (no real mailbox). */
  const [devCode, setDevCode] = useState('');

  // forgot password step
  const [resetSent, setResetSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [busy, setBusy] = useState<'' | 'form' | 'google'>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const strength = validatePassword(password);

  const switchView = (next: View) => {
    setView(next);
    setError('');
    setNotice('');
    setResetSent(false);
    setConfirmCode('');
  };

  const finish = (message: string) => {
    setNotice(message);
  };

  // ---------------------------------------------------------------- login --
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setRememberMe(rememberMe);
    setBusy('form');
    const res = await loginAccount(email, password);
    setBusy('');
    if (res.ok) {
      finish('Signed in — opening your dashboard…');
      return;
    }
    if (res.needsConfirmation) {
      setNotice('That email is registered but not confirmed yet. Enter the 6-digit code we sent.');
      setView('confirm');
      return;
    }
    setError(res.error || 'Sign in failed.');
  };

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setBusy('google');
    const res = await loginWithGoogle();
    setBusy('');
    if (!res.ok && res.error) setError(res.error);
  };

  // --------------------------------------------------------------- signup --
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!name.trim()) {
      setError('Enter your full name.');
      return;
    }
    setBusy('form');
    const res = await registerAccount({
      name: name.trim(),
      email: email.trim(),
      password,
      role,
      accountType: role === 'institution_admin' ? 'institution' : 'independent',
      institutionName: role === 'institution_admin' ? institutionName.trim() || undefined : undefined,
      targetExam: 'JEE Main',
    });
    setBusy('');
    if (res.ok && res.needsConfirmation) {
      setNotice('Account created. Confirm your email to continue — enter the 6-digit code.');
      setDevCode(res.devOtp || '');
      setView('confirm');
      return;
    }
    if (res.ok) {
      finish('Account created — welcome to School-Connect!');
      return;
    }
    setError(res.error || 'Could not create the account.');
  };

  // ------------------------------------------------- email confirmation ----
  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy('form');
    const res = await verifyEmailOtp(email.trim().toLowerCase(), confirmCode.trim());
    setBusy('');
    if (res.ok) {
      applyAuthResult(res);
      finish('Email confirmed! Opening your dashboard…');
      return;
    }
    setError(res.error || 'That code was not accepted.');
  };

  const handleResendConfirmation = async () => {
    setBusy('form');
    const res = await resendVerificationEmail(email.trim().toLowerCase());
    setBusy('');
    if (res.ok) {
      if (res.devOtp) setDevCode(res.devOtp);
      setNotice(res.message || 'Confirmation email sent again.');
    } else {
      setError(res.error || 'Could not resend the email.');
    }
  };

  // ----------------------------------------------------- forgot password ---
  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy('form');
    const res = await requestPasswordReset(email.trim().toLowerCase());
    setBusy('');
    if (res.ok) {
      setResetSent(true);
      setNotice(res.message || 'A 6-digit reset code is on its way to your inbox.');
    } else {
      setError(res.error || 'Could not send a reset code.');
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('The new password needs at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy('form');
    const res = await confirmPasswordReset(email.trim().toLowerCase(), resetCode.trim(), newPassword);
    setBusy('');
    if (res.ok) {
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setConfirmPassword('');
      setView('login');
      setNotice('Password updated. Sign in with your new password.');
      return;
    }
    setError(res.error || 'Failed to reset the password.');
  };

  // ----------------------------------------------------------------- UI ----
  return (
    <div className="w-full">
      {/* Role selector — small pills above the heading (approved design). */}
      <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl" role="tablist" aria-label="Account role">
        {ROLES.map((r) => (
          <button
            key={r.value}
            type="button"
            role="tab"
            aria-selected={role === r.value}
            onClick={() => setRole(r.value)}
            className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
              role === r.value ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-white'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Heading */}
      <div className="mt-5">
        <h2 className="text-2xl font-extrabold tracking-tight text-indigo-700">
          {view === 'signup' ? 'Create account' : view === 'forgot' ? 'Reset password' : view === 'confirm' ? 'Confirm your email' : view === 'phone' ? 'Mobile sign-in' : `${roleLabel(role)} Login`}
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          {view === 'signup'
            ? 'Hey, a few details and you are in.'
            : view === 'forgot'
            ? 'We will text a 6-digit code to your inbox.'
            : view === 'confirm'
            ? `Enter the code we sent to ${email.trim() || 'your email'}.`
            : view === 'phone'
            ? 'Sign in with a one-time SMS code.'
            : 'Hey, enter your details to sign in'}
        </p>
      </div>

      {/* One message strip at a time. */}
      {error && (
        <div role="alert" aria-live="assertive" className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-lg text-xs flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-px" />
          <span>{error}</span>
        </div>
      )}
      {!error && notice && (
        <div role="status" aria-live="polite" className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-px" />
          <span>{notice}</span>
        </div>
      )}

      {/* ------------------------------------------------------------ login */}
      {view === 'login' && (
        <>
          {/* Social row */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy !== ''}
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              {busy === 'google' ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleG className="w-4 h-4" />}
              Google
            </button>
            <button
              type="button"
              disabled
              title="Apple sign-in arrives once the Apple OAuth app is registered"
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 text-xs font-semibold opacity-60 cursor-not-allowed"
            >
              <Apple className="w-4 h-4" />
              Apple
            </button>
            <button
              type="button"
              disabled
              title="Facebook sign-in arrives once the Facebook OAuth app is registered"
              className="flex items-center justify-center gap-2 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 text-xs font-semibold opacity-60 cursor-not-allowed"
            >
              <Facebook className="w-4 h-4" />
              Facebook
            </button>
          </div>

          {/* OR divider */}
          <div className="mt-5 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-semibold text-slate-400">OR</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label htmlFor="split-email" className={labelCls}>
                Email
              </label>
              <div className={inputWrap}>
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="split-email"
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="you@school.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label htmlFor="split-password" className={labelCls}>
                Password
              </label>
              <div className={inputWrap}>
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="split-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-slate-500 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMeState(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Remember me
              </label>
              <button type="button" onClick={() => switchView('forgot')} className={linkCls}>
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={busy !== ''}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Enter
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            <button type="button" onClick={() => switchView('signup')} className={linkCls}>
              New here? Create account
            </button>
            <button type="button" onClick={() => switchView('phone')} className="text-slate-500 hover:text-slate-700 hover:underline transition flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5" />
              Mobile OTP
            </button>
          </div>
        </>
      )}

      {/* ----------------------------------------------------------- signup */}
      {view === 'signup' && (
        <form onSubmit={handleSignup} className="mt-5 space-y-4">
          <div>
            <label htmlFor="split-name" className={labelCls}>
              Full name
            </label>
            <div>
              <input
                id="split-name"
                type="text"
                required
                autoComplete="name"
                placeholder="Isha Verma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`${inputCls} pl-3`}
              />
            </div>
          </div>

          {role === 'institution_admin' && (
            <div>
              <label htmlFor="split-inst" className={labelCls}>
                Institution name
              </label>
              <input
                id="split-inst"
                type="text"
                required
                placeholder="Sunrise Coaching Academy"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                className={`${inputCls} pl-3`}
              />
            </div>
          )}

          <div>
            <label htmlFor="split-signup-email" className={labelCls}>
              Email
            </label>
            <div className={inputWrap}>
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="split-signup-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="split-signup-password" className={labelCls}>
              Password
            </label>
            <div className={inputWrap}>
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="split-signup-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
                aria-describedby="split-pw-hint"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p id="split-pw-hint" className={`text-[11px] mt-1 ${password && !strength.valid ? 'text-amber-600' : 'text-slate-400'}`}>
              {password ? (strength.valid ? 'Strong enough.' : strength.message) : 'Mix letters, digits and a symbol.'}
            </p>
          </div>

          <button
            type="submit"
            disabled={busy !== ''}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Create account
          </button>

          <div className="text-center text-xs">
            <button type="button" onClick={() => switchView('login')} className={linkCls}>
              Already have an account? Sign in
            </button>
          </div>
        </form>
      )}

      {/* ---------------------------------------------------------- confirm */}
      {view === 'confirm' && (
        <form onSubmit={handleConfirm} className="mt-5 space-y-4">
          {devCode && getStorageMode() === 'local' && (
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs flex items-center justify-between gap-2">
              <span>Demo inbox — no real email is sent here. Your confirmation code:</span>
              <strong className="font-mono tracking-[0.3em] text-sm shrink-0">{devCode}</strong>
            </div>
          )}
          <div>
            <label htmlFor="split-confirm-code" className={labelCls}>
              6-digit code
            </label>
            <div className={inputWrap}>
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="split-confirm-code"
                type="text"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${inputCls} font-mono tracking-[0.4em] text-center font-bold`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy !== '' || confirmCode.length !== 6}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Confirm &amp; continue
          </button>

          <button
            type="button"
            onClick={handleResendConfirmation}
            disabled={busy !== ''}
            className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-600 text-[11px] font-semibold transition disabled:opacity-60 flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Send the code again
          </button>

          <div className="text-center text-xs">
            <button type="button" onClick={() => switchView('login')} className={linkCls}>
              Back to sign in
            </button>
          </div>
        </form>
      )}

      {/* ----------------------------------------------------------- forgot */}
      {view === 'forgot' && (
        <>
          {!resetSent ? (
            <form onSubmit={handleRequestReset} className="mt-5 space-y-4">
              <div>
                <label htmlFor="split-forgot-email" className={labelCls}>
                  Email
                </label>
                <div className={inputWrap}>
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="split-forgot-email"
                    type="email"
                    required
                    autoComplete="username"
                    placeholder="you@school.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy !== ''}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Send reset code
              </button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-5 space-y-4">
              <div>
                <label htmlFor="split-reset-code" className={labelCls}>
                  6-digit code
                </label>
                <div className={inputWrap}>
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="split-reset-code"
                    type="text"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="123456"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className={`${inputCls} font-mono tracking-[0.4em] text-center font-bold`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="split-new-password" className={labelCls}>
                  New password
                </label>
                <div className={inputWrap}>
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="split-new-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="split-confirm-password" className={labelCls}>
                  Confirm password
                </label>
                <div className={inputWrap}>
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="split-confirm-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Repeat the new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy !== ''}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/30 transition disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Set new password
              </button>
            </form>
          )}
          <div className="mt-4 text-center text-xs">
            <button type="button" onClick={() => switchView('login')} className="text-slate-500 hover:text-slate-700 hover:underline transition inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to sign in
            </button>
          </div>
        </>
      )}

      {/* ------------------------------------------------------------ phone */}
      {view === 'phone' && (
        <div className="mt-5">
          <PhoneOtpForm variant="light" onBack={() => switchView('login')} />
        </div>
      )}
    </div>
  );
};

export default SplitAuthCard;
