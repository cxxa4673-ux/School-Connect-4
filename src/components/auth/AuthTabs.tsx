import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole, ExamType } from '../../types';
import { validatePassword } from '../../lib/validate';
import {
  AuthError,
  loginWithEmailPassword,
  resendVerificationEmail,
  setRememberMe,
  signUpWithEmail,
  verifyEmailOtp,
} from '../../services/authService';
import { isPhoneOtpUsable } from '../../services/phoneAuthService';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  Mail,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Wrench,
} from 'lucide-react';

/**
 * Tabbed sign-in / sign-up / phone-OTP card.
 *
 * Built on the typed helpers in `src/services/authService.ts`
 * (`loginWithEmailPassword`, `signUpWithEmail`, and the phone pair re-exported
 * there), so this component never touches `getSupabase()` directly. Two reasons
 * that matters:
 *   - the helpers are mode-aware, so the same form works with a real Supabase
 *     project and in demo mode (no keys) instead of throwing "not configured";
 *   - the email-confirmation-pending case is decided in ONE place. A signup while
 *     Supabase's "Confirm email" is on returns a user and NO session — treating
 *     that as signed-in is how you get a dashboard for an address nobody owns.
 *
 * The phone tab delegates to `PhoneOtpForm`, which owns the invisible-reCAPTCHA
 * container (`#recaptcha-container`), the number → code step transition, the
 * single-use verifier reset and the resend lock. Those behaviours are duplicated
 * nowhere, because two copies of a reCAPTCHA flow always drift apart and only one
 * of them gets the fix.
 */

type AuthTab = 'signin' | 'signup' | 'phone';

const TABS: { id: AuthTab; label: string; icon: typeof Mail }[] = [
  { id: 'signin', label: 'Sign in', icon: Mail },
  { id: 'signup', label: 'Create account', icon: UserPlus },
  { id: 'phone', label: 'Mobile OTP', icon: Smartphone },
];

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
  { value: 'teacher', label: 'Teacher' },
];

const inputCls =
  'w-full bg-slate-800 border border-slate-700 rounded-lg py-2.5 px-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/60 transition';

const primaryBtn =
  'w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed';

export const AuthTabs: React.FC<{
  /** Called once the session is applied, so a modal host can close itself. */
  onSuccess?: () => void;
  initialTab?: AuthTab;
  /** Hand the user to the full form (Google, institution codes, password reset). */
  onMoreOptions?: () => void;
}> = ({ onSuccess, initialTab = 'signin', onMoreOptions }) => {
  const { applyAuthResult } = useApp();

  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // --- email + password ---
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMeState] = useState(true);

  // --- create account ---
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [confirmFor, setConfirmFor] = useState<string | null>(null);
  const [confirmCode, setConfirmCode] = useState('');

  const tablistRef = useRef<HTMLDivElement | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const setState = useCallback(<T,>(setter: (v: T) => void, value: T) => {
    // Every await below can resolve after the modal was closed; writing state
    // then is a leak, not a crash, but it also means the spinner never stopped
    // for the next mount. Guarding makes the two facts the same line of code.
    if (mounted.current) setter(value);
  }, []);

  const strength = useMemo(() => validatePassword(password), [password]);
  const phoneAvailable = isPhoneOtpUsable();

  /** Clear the message strip when the user switches context, so a stale error
   *  is never read as a verdict on the new tab. */
  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError('');
    setNotice('');
  };

  const finish = (profile: Parameters<typeof applyAuthResult>[0]['user']) => {
    if (profile) applyAuthResult({ ok: true, user: profile });
    setState(setNotice, 'Signed in — opening your dashboard…');
    onSuccess?.();
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setRememberMe(rememberMe);
    setBusy(true);
    try {
      const data = await loginWithEmailPassword(email, password);
      if (!data.session && !data.profile) {
        // Should not happen, but do not render a "welcome" for a non-session.
        throw new AuthError('Sign in succeeded but returned no session.', { code: 'auth/no-session' });
      }
      finish(data.profile);
    } catch (err) {
      if (err instanceof AuthError && err.needsConfirmation) {
        setState(setConfirmFor, email.trim().toLowerCase());
        setState(setNotice, 'That email is registered but not confirmed yet. Enter the 6-digit code we sent.');
        switchTab('signin');
      } else {
        setState(setError, err instanceof Error ? err.message : 'Sign in failed.');
      }
    } finally {
      setState(setBusy, false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!name.trim()) return setState(setError, 'Enter your full name.');
    setBusy(true);
    try {
      const data = await signUpWithEmail(email, password, {
        name: name.trim(),
        role,
        accountType: 'independent',
        targetExam: 'JEE Main' as ExamType,
      });
      if (data.needsEmailConfirmation) {
        setState(setConfirmFor, email.trim().toLowerCase());
        setState(setNotice, 'Account created. Confirm the email to continue — enter the 6-digit code.');
        return;
      }
      finish(data.profile);
    } catch (err) {
      setState(setError, err instanceof Error ? err.message : 'Could not create the account.');
    } finally {
      setState(setBusy, false);
    }
  };

  const handleConfirmEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmFor) return;
    setError('');
    setBusy(true);
    try {
      const res = await verifyEmailOtp(confirmFor, confirmCode.trim());
      if (!res.ok) throw new AuthError(res.error || 'That code was not accepted.', { code: 'auth/bad-code' });
      finish(res.user);
    } catch (err) {
      setState(setError, err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setState(setBusy, false);
    }
  };

  const handleResend = async () => {
    if (!confirmFor) return;
    setBusy(true);
    const res = await resendVerificationEmail(confirmFor);
    setState(setBusy, false);
    setState(
      res.ok ? setNotice : setError,
      res.ok ? res.message || 'Confirmation email sent again.' : res.error || 'Could not resend the email.'
    );
  };

  // Left/Right arrows move between tabs — the tablist is a single tab stop, so
  // without this a keyboard user tabs through each tab button individually.
  const onTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const ids = TABS.map((t) => t.id);
    const at = ids.indexOf(tab);
    const next = ids[(at + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
    switchTab(next);
    const node = tablistRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`);
    node?.focus();
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <div className="mx-auto w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-cyan-500/20 mb-2">
          <GraduationCap className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-base font-bold text-white">School-Connect access</h2>
        <p className="text-[11px] text-slate-400">Email &amp; password, or a one-time SMS code</p>
      </div>

      <div
        ref={tablistRef}
        role="tablist"
        aria-label="Sign-in method"
        onKeyDown={onTabKeyDown}
        className="grid grid-cols-3 gap-1 bg-slate-800 p-1 rounded-xl text-xs font-semibold"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          const disabled = id === 'phone' && !phoneAvailable;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              data-tab={id}
              id={`auth-tab-${id}`}
              aria-selected={active}
              aria-controls={`auth-panel-${id}`}
              aria-disabled={disabled || undefined}
              title={disabled ? 'Enable Supabase Phone or Firebase in .env to text a code' : undefined}
              onClick={() => !disabled && switchTab(id)}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                active
                  ? 'bg-blue-600 text-white font-bold'
                  : disabled
                  ? 'text-slate-600 cursor-not-allowed'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* One message strip for the whole card: an alert for failures, a status
          line for "check your inbox"-type information. */}
      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-2"
        >
          <ShieldCheck className="w-4 h-4 shrink-0 mt-px text-rose-400" />
          <span>{error}</span>
        </div>
      )}
      {!error && notice && (
        <div
          role="status"
          aria-live="polite"
          className="py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-px text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {tab === 'signin' && !confirmFor && (
        <form role="tabpanel" id="auth-panel-signin" aria-labelledby="auth-tab-signin" onSubmit={handleSignIn} className="space-y-3">
          <div>
            <label htmlFor="tabs-email" className="block text-slate-400 mb-1 text-xs">
              Email
            </label>
            <input
              id="tabs-email"
              type="email"
              autoComplete="username"
              placeholder="name@school.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              required
            />
          </div>

          <div>
            <label htmlFor="tabs-password" className="block text-slate-400 mb-1 text-xs">
              Password
            </label>
            <div className="relative">
              <input
                id="tabs-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputCls} pr-10`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-700/60 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-slate-400 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMeState(e.target.checked)}
              className="rounded border-slate-600 bg-slate-800"
            />
            Keep me signed in on this device
          </label>

          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing in…
              </>
            ) : (
              <>
                <span>Sign in</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-[11px]">
            <button type="button" onClick={() => switchTab('phone')} className="text-cyan-400 hover:underline">
              Use a mobile number instead
            </button>
            {onMoreOptions && (
              <button type="button" onClick={onMoreOptions} className="text-slate-400 hover:text-slate-200 flex items-center gap-1">
                <Wrench className="w-3 h-3" />
                Forgot password / Google
              </button>
            )}
          </div>
        </form>
      )}

      {tab === 'signup' && !confirmFor && (
        <form role="tabpanel" id="auth-panel-signup" aria-labelledby="auth-tab-signup" onSubmit={handleSignUp} className="space-y-3">
          <div>
            <label htmlFor="tabs-name" className="block text-slate-400 mb-1 text-xs">
              Full name
            </label>
            <input
              id="tabs-name"
              type="text"
              autoComplete="name"
              placeholder="Your name as it should appear to teachers"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputCls}
              required
            />
          </div>

          <div>
            <span className="block text-slate-400 mb-1 text-xs">I am a</span>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Account role">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={role === r.value}
                  onClick={() => setRole(r.value)}
                  className={`py-2 rounded-lg text-xs font-semibold border transition ${
                    role === r.value
                      ? 'bg-blue-600/20 border-blue-500/60 text-blue-200'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="tabs-signup-email" className="block text-slate-400 mb-1 text-xs">
              Email
            </label>
            <input
              id="tabs-signup-email"
              type="email"
              autoComplete="email"
              placeholder="name@school.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              required
            />
          </div>

          <div>
            <label htmlFor="tabs-signup-password" className="block text-slate-400 mb-1 text-xs">
              Password
            </label>
            <input
              id="tabs-signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
              aria-describedby="tabs-pw-hint"
              required
            />
            <p id="tabs-pw-hint" className={`text-[11px] mt-1 ${password && !strength.valid ? 'text-amber-300' : 'text-slate-500'}`}>
              {password ? (strength.valid ? 'Strong enough.' : strength.message) : 'Mix letters, digits and a symbol — this protects exam data, not just a login.'}
            </p>
          </div>

          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Creating your account…
              </>
            ) : (
              <span>Create account</span>
            )}
          </button>

          {onMoreOptions && (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Joining a school or institute account, or signing up as an admin?{' '}
              <button type="button" onClick={onMoreOptions} className="text-cyan-400 hover:underline">
                Use the full form
              </button>{' '}
              — it asks for the institution code and the teacher fields.
            </p>
          )}
        </form>
      )}

      {confirmFor && (
        <form onSubmit={handleConfirmEmail} className="space-y-3">
          <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-300 text-xs flex items-center justify-between gap-2">
            <span className="truncate">
              Confirm <strong>{confirmFor}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setConfirmFor(null);
                setNotice('');
              }}
              className="text-cyan-400 hover:underline text-[11px] shrink-0"
            >
              Back
            </button>
          </div>

          <div>
            <label htmlFor="tabs-confirm-code" className="block text-slate-400 mb-1 text-xs">
              6-digit code from your email
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="tabs-confirm-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${inputCls} pl-9 font-mono tracking-[0.4em] text-center font-bold`}
                required
              />
            </div>
          </div>

          <button type="submit" disabled={busy || confirmCode.length !== 6} className={primaryBtn}>
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking…
              </>
            ) : (
              <span>Confirm &amp; continue</span>
            )}
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={busy}
            className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Send the code again
          </button>
        </form>
      )}

      {tab === 'phone' && (
        <div role="tabpanel" id="auth-panel-phone" aria-labelledby="auth-tab-phone">
          {/* PhoneOtpForm renders #recaptcha-container, the number step, the
              conditional 6-digit step, the resend lock and its own alerts. */}
          <PhoneOtpSlot />
        </div>
      )}
    </div>
  );
};

/**
 * Lazy host for the phone panel.
 *
 * `firebase` (~200 kB of SDK) is imported dynamically inside the phone service,
 * and this split keeps that chunk off the critical path: it is fetched when the
 * user opens the OTP tab, not when the login card first paints.
 */
const PhoneOtpSlot: React.FC = () => {
  const [Panel, setPanel] = useState<React.ComponentType | null>(null);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    let alive = true;
    import('./PhoneOtpForm')
      .then((m) => {
        if (alive) setPanel(() => m.PhoneOtpForm);
      })
      .catch((err: unknown) => {
        if (alive) setFailed(err instanceof Error ? err.message : 'The mobile sign-in panel could not load.');
      });
    return () => {
      alive = false;
    };
  }, []);

  if (failed) {
    return (
      <div role="alert" className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
        {failed}
      </div>
    );
  }
  if (!Panel) {
    return (
      <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading mobile sign-in…
      </div>
    );
  }
  return <Panel />;
};

export default AuthTabs;
