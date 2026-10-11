import { canSelectExam } from '../../lib/trackRules';
import { ExamTrackPicker } from './ExamTrackPicker';
import { DEFAULT_CLASS_CATALOG, mergeCatalogWithDefaults } from '../../lib/examCatalog';
import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  User,
  Users,
  Copy,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole, ExamType, SubjectName, Institution } from '../../types';
import { getStorageMode, isFirebaseConfigured, getSupabaseUrl } from '../../lib/config';
import { validatePassword, validateLinkedId } from '../../lib/validate';
import {
  confirmPasswordReset,
  requestLoginOtp,
  requestPasswordReset,
  resendVerificationEmail,
  verifyEmailOtp,
  verifyLoginOtp,
} from '../../services/authService';
import { getExpectedSupabaseCallbackUrl, googleOriginChecklist, googleRedirectUriChecklist } from '../../lib/oauthErrors';
import { GOOGLE_UNAVAILABLE, displayError, userFacingMessage } from '../../lib/userFacingError';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { DevOnly } from './DevOnly';
import { DeploymentNotice } from './DeploymentNotice';
import { GoogleLoginDoctor } from './GoogleLoginDoctor';
import { PhoneOtpForm } from './PhoneOtpForm';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip, ChipChoice } from '../ui/Chip';

/**
 * The auth card (screenshot design): one dark card that handles everything.
 *
 *   - "Continue with Google" (the ONLY social button — no Apple/Facebook).
 *   - Create Account / Sign In toggle.
 *   - Independent / Institution + Your Role + exam (create-account only).
 *   - ONE identifier field that AUTO-DETECTS the method: type an email and the
 *     email+password flow appears; type a mobile number and the flow switches
 *     to SMS OTP (an unknown number becomes an account on verify).
 *   - Email sign-ups stay gated behind the 6-digit confirmation code.
 *
 * Classes ride on the slate scale on purpose, so the app's light theme remap
 * flips this card consistently with every other screen.
 */

type Mode = 'signin' | 'signup';
type View = 'form' | 'forgot' | 'confirm' | 'login-otp';
type Kind = 'email' | 'phone' | null;

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'parent', label: 'Parent' },
  { value: 'teacher', label: 'Teacher' },
];

// Same choices as the onboarding page, so both doors offer identical options.
// The live lists come from the app context (admins can extend them); these are
// the fallbacks when the context lists are empty.
const TEACHER_SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology'];
const INSTITUTION_TYPES: Institution['type'][] = ['School', 'Coaching Institute', 'Tuition Center'];
const DESIGNATIONS = ['Principal', 'Director', 'Coordinator', 'Administrator', 'Owner'];

/** What is the user typing — an email, a mobile number, or not enough yet? */
function detectKind(raw: string): Kind {
  const t = raw.trim();
  if (!t) return null;
  if (t.includes('@')) return 'email';
  const digits = t.replace(/[^\d+]/g, '');
  if (/^\+?\d{10,15}$/.test(digits)) return 'phone';
  return null;
}

const inputCls =
  'w-full bg-slate-800/80 border border-slate-700 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/60 transition';
const labelCls = 'block text-xs font-semibold text-slate-400 mb-1';
const selectCls =
  'w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40';

export const AuthCard: React.FC = () => {
  const { loginAccount, registerAccount, loginWithGoogle, applyAuthResult, classes } = useApp();
  // Independent candidates study from Class 6 upwards (same ordering as onboarding).
  // Same class list as onboarding: the curated Class 1–12 catalogue first,
  // then any extra labels the admin configured (Dropper Batch, …).
  const classOptions: string[] = mergeCatalogWithDefaults(classes, DEFAULT_CLASS_CATALOG);

  const [mode, setMode] = useState<Mode>('signup');
  const [view, setView] = useState<View>('form');
  const [entryType, setEntryType] = useState<'independent' | 'institution'>('independent');
  const [role, setRole] = useState<UserRole>('student');
  const [targetExam, setTargetExam] = useState<ExamType>('JEE Main');
  const [standardClass, setStandardClass] = useState<string>('Class 12');
  const [institutionName, setInstitutionName] = useState('');
  const [name, setName] = useState('');
  // Role-specific extras — the same fields the onboarding wizard asks for.
  const [teacherSubject, setTeacherSubject] = useState<SubjectName>('Physics');
  const [teacherQual, setTeacherQual] = useState('');
  const [teacherExp, setTeacherExp] = useState('');
  const [parentChildId, setParentChildId] = useState('');
  const [instType, setInstType] = useState<Institution['type']>('School');
  const [designation, setDesignation] = useState('Principal');
  const [instCity, setInstCity] = useState('');
  const [instYear, setInstYear] = useState('');

  // The single auto-detecting identifier field.
  const [identifier, setIdentifier] = useState('');
  const kind: Kind = detectKind(identifier);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // confirm-email step
  const [confirmCode, setConfirmCode] = useState('');
  const [devCode, setDevCode] = useState('');

  // Passwordless email login. The delivery provider can differ by deployment,
  // but authService remembers which provider sent the code so verification uses
  // the matching backend even after a page re-render.
  const [loginOtpCode, setLoginOtpCode] = useState('');
  const [loginOtpDevCode, setLoginOtpDevCode] = useState('');
  const [loginOtpCooldown, setLoginOtpCooldown] = useState(0);

  // forgot password step
  const [resetSent, setResetSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [busy, setBusy] = useState<'' | 'form' | 'google'>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState('');

  // Landing-page wiring: the marketing page's "Create free account" form
  // redirects to /?signup=1&name=..&email=..&role=..&exam=.. — prefill the
  // sign-up card ONCE (this card is the app's default auth surface) and strip
  // the params so a refresh cannot replay them. The password is never in the
  // URL; it is only ever typed here.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('signup') !== '1') return;
    const pName = params.get('name');
    const pEmail = params.get('email');
    const pRole = params.get('role');
    const pExam = params.get('exam');
    const pInst = params.get('institution');
    if (pName) setName(pName.slice(0, 120));
    if (pEmail) setIdentifier(pEmail.slice(0, 254));
    if (pRole === 'student' || pRole === 'parent' || pRole === 'teacher') setRole(pRole);
    // Institution from landing — maps to entryType=institution + institutionName
    if (pRole === 'institution') {
      setEntryType('institution');
      if (pInst) setInstitutionName(pInst.slice(0, 120));
    }
    if (pExam === 'JEE Main' || pExam === 'JEE Advanced' || pExam === 'NEET UG' || pExam === 'CBSE Class 12') {
      setTargetExam(pExam);
    }
    if (pInst && pRole !== 'institution') {
      // also catch institution name even if role param is something else (defensive)
      setInstitutionName(pInst.slice(0, 120));
    }
    setMode('signup'); // the visitor asked to CREATE an account
    try {
      const url = new URL(window.location.href);
      for (const k of ['signup', 'name', 'email', 'role', 'exam', 'institution']) url.searchParams.delete(k);
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch {
      /* URL rewriting is cosmetic — the prefill already landed */
    }
  }, []);

  // Keep resend polite across rapid taps while the mail provider applies its
  // own per-address rate limit. A fresh page reload still has the backend's
  // authoritative limit; this is only a small in-form affordance.
  useEffect(() => {
    if (view !== 'login-otp' || loginOtpCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setLoginOtpCooldown((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [view, loginOtpCooldown]);

  const strength = validatePassword(password);
  const effectiveRole: UserRole = entryType === 'institution' ? 'institution_admin' : role;

  const clearMessages = () => {
    setError('');
    setNotice('');
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    setView('form');
    setLoginOtpCode('');
    setLoginOtpDevCode('');
    setLoginOtpCooldown(0);
    clearMessages();
  };

  // ---------------------------------------------------------------- login --
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setBusy('form');
    try {
      const res = await loginAccount(identifier.trim(), password);
      if (res.ok) {
        setNotice('Signed in — opening your dashboard…');
        return;
      }
      if (res.needsConfirmation) {
        setNotice('That email is registered but not confirmed yet. Enter the 6-digit code we sent.');
        setDevCode('');
        setView('confirm');
        return;
      }
      setError(res.error || 'Sign in failed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setBusy('');
    }
  };

  const sendEmailLoginCode = async () => {
    const email = identifier.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid email address first.');
      return;
    }

    clearMessages();
    setBusy('form');
    try {
      const res = await requestLoginOtp(email, 'email');
      if (!res.ok) {
        setError(res.error || 'Could not send the login code. Please try again.');
        return;
      }
      setLoginOtpCode('');
      setLoginOtpDevCode(res.devOtp || '');
      setLoginOtpCooldown(45);
      setView('login-otp');
      setNotice(
        displayError(
          res.message || `A 6-digit sign-in code is on its way to ${email}.`,
          'A 6-digit sign-in code is on its way to your email.'
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the login code. Please try again.');
    } finally {
      setBusy('');
    }
  };

  const handleVerifyEmailLoginCode = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    const email = identifier.trim().toLowerCase();
    const code = loginOtpCode.trim();
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the full 6-digit code from your email.');
      return;
    }

    setBusy('form');
    try {
      const res = await verifyLoginOtp(email, code, 'email');
      if (!res.ok) {
        setError(res.error || 'That code was not accepted. Request a new one and try again.');
        return;
      }
      applyAuthResult(res);
      setNotice('Signed in — opening your dashboard…');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify the code. Please try again.');
    } finally {
      setBusy('');
    }
  };

  const handleGoogle = async () => {
    clearMessages();
    setBusy('google');
    try {
      const res = await loginWithGoogle();
      if (!res.ok && res.error) setError(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in could not be completed. Please try again.');
    } finally {
      setBusy('');
    }
  };

  const handleCopy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(text); setTimeout(()=>setCopied(''), 2000);} catch {}
  };

  const isRedirectMismatch = /redirect_uri_mismatch/i.test(error) || /redirect_uri/i.test(error) && /mismatch|blocked|invalid request/i.test(error);
  /**
   * "Gmail se login nahi ho raha" ka sabse common sach: the account is fine, but
   * it was CREATED with Google and therefore has no password at all. Supabase
   * answers that attempt with a flat "Invalid login credentials", which reads
   * like a typo — so the visitor keeps retyping a password that never existed
   * (or concludes the site is broken). The two ways forward belong right here,
   * under the error: use the Google button, or set a password via reset.
   */
  const looksLikeCredentialMismatch =
    /invalid login credentials|invalid credentials|incorrect email or password|incorrect password/i.test(
      error
    );
  const supabaseCallback = getExpectedSupabaseCallbackUrl(getSupabaseUrl() || undefined);
  // Every redirect URI this build can need, and every JavaScript origin that
  // belongs to it — derived from config, never a hardcoded deployment domain.
  const checklist = googleRedirectUriChecklist();
  const originList = googleOriginChecklist();

  // --------------------------------------------------------------- signup --
  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    if (!name.trim()) {
      setError('Enter your full name.');
      return;
    }
    // QA-STU-02: check the policy BEFORE the request. `minLength` only stops a
    // 5-character typo; "abcdefgh" passes both the label and the field, and used
    // to travel to the service and come back as a red error after the spinner.
    if (!strength.valid) {
      setError(strength.message);
      return;
    }
    if (mode === 'signup' && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    const childId = parentChildId.trim().toUpperCase();
    if (effectiveRole === 'parent' && childId) {
      // Format-check only: the link request itself is sent from the Parent
      // dashboard, which pre-fills this ID (same stash the onboarding page uses).
      const idCheck = validateLinkedId(childId, { expected: 'STU' });
      if (!idCheck.valid) {
        setError(idCheck.message);
        return;
      }
    }
    let establishedYear: number | undefined;
    if (entryType === 'institution' && instYear.trim()) {
      const year = Number(instYear.trim());
      if (!Number.isInteger(year) || year < 1800 || year > new Date().getFullYear()) {
        setError(`Established year must be between 1800 and ${new Date().getFullYear()}.`);
        return;
      }
      establishedYear = year;
    }
    setBusy('form');
    const res = await registerAccount({
      name: name.trim(),
      email: identifier.trim(),
      password,
      role: effectiveRole,
      accountType: entryType,
      institutionName: entryType === 'institution' ? institutionName.trim() || undefined : undefined,
      // Class 1–8 has no entrance track — never stamp the picker's default
      // (JEE Main) on a junior student; they work in Boards.
      targetExam:
        effectiveRole === 'student' && !canSelectExam(standardClass) ? 'Boards' : targetExam,
      standardClass: effectiveRole === 'student' ? standardClass : undefined,
      subject: effectiveRole === 'teacher' ? teacherSubject : undefined,
      qualifications: effectiveRole === 'teacher' ? teacherQual.trim() || undefined : undefined,
      experience: effectiveRole === 'teacher' ? teacherExp.trim() || undefined : undefined,
      designation: effectiveRole === 'institution_admin' ? designation : undefined,
      city: effectiveRole === 'institution_admin' ? instCity.trim() || undefined : undefined,
      institutionType: effectiveRole === 'institution_admin' ? instType : undefined,
      establishedYear,
    });
    if (res.ok && effectiveRole === 'parent' && childId) {
      try {
        localStorage.setItem('sc_pending_child_link', childId);
      } catch {
        /* private mode: the parent can retype the ID on the dashboard */
      }
    }
    setBusy('');
    if (res.ok && res.needsConfirmation) {
      // Say what actually happened, instead of the old blanket "enter the
      // 6-digit code" — which is how a student ended up waiting for a mail that
      // no channel had sent (the "Gmail par OTP hi nahi aata" report).
      // `otpMail`: 'server' | 'supabase' = a code mail went out, 'none' = it did
      // not, and the honest next step is Resend / the password sign-in.
      setNotice(
        // A code on screen (local mode, or a preview with no mail provider):
        // no mail is coming, so pointing at the inbox would be a lie.
        res.devOtp
          ? 'Account created. Code neeche screen par diya gaya hai — use karke confirm karein.'
          : res.otpMail === 'none'
            ? 'Account created — but the confirmation email could not be sent just yet. Tap “Send the code again” below.'
            : 'Account created. A 6-digit code is on its way to your email — enter it below to continue.'
      );
      setDevCode(res.devOtp || '');
      setView('confirm');
      return;
    }
    if (res.ok) {
      setNotice('Account created — welcome to School-Connect!');
      return;
    }
    // Already registered: don't leave them on the signup form — drop them on
    // Sign In with the email still filled, so one password entry finishes it.
    if (res.accountExists) {
      setMode('signin');
      setNotice('An account with this email already exists — sign in below.');
      return;
    }
    setError(res.error || 'Could not create the account.');
  };

  // ------------------------------------------------- email confirmation ----
  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setBusy('form');
    const res = await verifyEmailOtp(identifier.trim().toLowerCase(), confirmCode.trim());
    setBusy('');
    if (res.ok) {
      applyAuthResult(res);
      setNotice('Email confirmed! Opening your dashboard…');
      return;
    }
    setError(res.error || 'That code was not accepted.');
  };

  const handleResendConfirmation = async () => {
    setBusy('form');
    const res = await resendVerificationEmail(identifier.trim().toLowerCase());
    setBusy('');
    if (res.ok) {
      if (res.devOtp) setDevCode(res.devOtp);
      setNotice(displayError(res.message || 'Confirmation code sent again.', 'Confirmation code sent again.'));
    } else {
      setError(res.error || 'Could not resend the code.');
    }
  };

  // ----------------------------------------------------- forgot password ---
  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setBusy('form');
    const res = await requestPasswordReset(identifier.trim().toLowerCase());
    setBusy('');
    if (res.ok) {
      setResetSent(true);
      setNotice(
        displayError(
          res.message || 'A 6-digit reset code is on its way to your inbox.',
          'A 6-digit reset code is on its way to your inbox.'
        )
      );
    } else {
      setError(res.error || 'Could not send a reset code.');
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    // QA-STU-03: the reset form promised 6 characters while the server's reset
    // handler enforces validatePassword (8 + letter + digit) — so the promise was
    // a dead end at the last step. One policy, one message.
    const resetCheck = validatePassword(newPassword);
    if (!resetCheck.valid) {
      setError(resetCheck.message);
      return;
    }
    setBusy('form');
    const res = await confirmPasswordReset(identifier.trim().toLowerCase(), resetCode.trim(), newPassword);
    setBusy('');
    if (res.ok) {
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setView('form');
      setMode('signin');
      setNotice('Password updated. Sign in with your new password.');
      return;
    }
    setError(res.error || 'Failed to reset the password.');
  };

  // ----------------------------------------------------------------- UI ----
  return (
    <div className="w-full space-y-4">
      {/* Nothing on this host can send a code (no backend at all) — say it
          before the visitor types an address and waits. Renders only for that
          verdict; a transient network failure never triggers it. */}
      <DeploymentNotice />

      {/* Social row — Google (real OAuth provider). */}
      <Button variant="secondary" fullWidth onClick={handleGoogle} disabled={busy !== ''}>
        {busy === 'google' ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.86c2.26-2.09 3.58-5.16 3.58-8.81Z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.86-3c-1.08.72-2.45 1.15-4.08 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.27 14.28a7.2 7.2 0 0 1 0-4.56V6.63H1.29a12 12 0 0 0 0 10.74l3.98-3.09Z" />
            <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.23 0 12 0A11.99 11.99 0 0 0 1.29 6.63l3.98 3.09C6.22 6.88 8.87 4.77 12 4.77Z" />
          </svg>
        )}
        Continue with Google
      </Button>

      {/* Deployment heads-up + live diagnosis: both are written for whoever is
          deploying this app, so both render only behind the dev gate
          (`?dev=1` or a local dev build). A visitor just gets the button. */}
      <DevOnly>
        {getStorageMode() === 'local' && isFirebaseConfigured() && (
          <p className="text-xs leading-relaxed text-slate-500">
            Google login uses Firebase in this deployment. If the popup does not open, enable
            Google under Firebase Authentication → Sign-in method and add this domain in
            Authorized domains. Email + Password sign-in below is also available.
          </p>
        )}
        {getStorageMode() === 'local' && !isFirebaseConfigured() && (
          <p className="text-xs leading-relaxed text-slate-500">
            Google login turns on once this deployment is connected to Supabase or Firebase
            (set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then enable the Google provider).
            Email + Password sign-in below is also available.
          </p>
        )}
        <GoogleLoginDoctor />
      </DevOnly>

      {/* or divider */}
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-700/70" />
        <span className="text-xs font-semibold text-slate-500">or</span>
        <span className="h-px flex-1 bg-slate-700/70" />
      </div>

      {/* One message strip at a time. */}
      {error && !isRedirectMismatch && (
        <div role="alert" aria-live="assertive" className="p-3 bg-rose-500/10 border border-rose-500/40 text-rose-300 rounded-lg text-xs flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-px text-rose-400" />
          <span className="whitespace-pre-wrap break-words">{displayError(error)}</span>
        </div>
      )}
      {/* The likely cause, in plain words — this is the difference between a
          retry loop and a successful sign-in for every Google-created account
          that tries a password first (the "Gmail se login nahi ho raha" report). */}
      {error && !isRedirectMismatch && looksLikeCredentialMismatch && (
        <p className="text-xs leading-relaxed text-slate-400">
          Created this account with Google? Then it has no password yet — tap{' '}
          <b className="text-slate-200">Continue with Google</b> above, or use{' '}
          <b className="text-slate-200">Forgot password?</b> to set one and sign in here.
        </p>
      )}
      {error && isRedirectMismatch && (
        <div role="alert" aria-live="assertive" className="space-y-3 p-3 bg-rose-500/10 border border-amber-500/40 rounded-xl">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-px text-amber-300" />
            <div className="space-y-2">
              <p className="text-xs font-bold text-amber-200">
                {isDevPanelEnabled() ? 'Error 400: redirect_uri_mismatch' : 'Google sign-in could not be completed'}
              </p>
              <p className="text-xs leading-relaxed text-rose-300 whitespace-pre-wrap">
                {isDevPanelEnabled() ? error : userFacingMessage(error, GOOGLE_UNAVAILABLE)}
              </p>
            </div>
          </div>
          <DevOnly>
          <div className="rounded-lg bg-slate-800/80 border border-slate-700 p-2.5 space-y-2">
            <p className="text-xs font-bold text-slate-200">In URLs ko Google Cloud me add karo:</p>
            {(checklist.length
              ? checklist.map((row) => ({ key: row.route, url: row.url, why: row.why }))
              : [{ key: 'supabase', url: supabaseCallback, why: 'Supabase OAuth callback' }]
            ).map((row) => (
              <div key={row.key} className="space-y-1">
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-xs font-mono text-cyan-300 break-all">{row.url}</code>
                  <Button variant="secondary" onClick={()=>handleCopy(row.url)} aria-label={`Copy ${row.key} redirect URI`}>
                    {copied===row.url ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300"/> : <Copy className="w-3.5 h-3.5"/>}
                  </Button>
                </div>
                <p className="text-xs text-slate-500">{row.why}</p>
              </div>
            ))}
            <p className="text-xs text-slate-500">Google Cloud Console → Credentials → Web OAuth client → Authorized redirect URIs → + ADD URI → paste → SAVE → 5 min wait</p>
            <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:underline">Open Google Cloud Console <ExternalLink className="w-3 h-3"/></a>
          </div>
          <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 p-2.5">
            <p className="text-xs font-bold text-blue-300">Quick check:</p>
            <p className="text-xs leading-relaxed text-blue-100/90">
              Supabase Dashboard → Authentication → Providers → Google me Client ID/Secret sahi hai?
              Authorized JavaScript origins me{originList.length ? ` ${originList.join(', ')}` : ' is site ka domain'} bhi add hona chahiye.
            </p>
          </div>
          </DevOnly>
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2">
            <p className="text-xs leading-relaxed text-emerald-200">
              {isDevPanelEnabled()
                ? 'Jab tak Google sign-in thik nahi hota, email + password se login kar sakte ho.'
                : 'Email + Password se sign in kar sakte ho, ya Google sign-in dobara try karo.'}
            </p>
          </div>
        </div>
      )}
      {!error && notice && (
        <div role="status" aria-live="polite" className="p-3 bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 rounded-lg text-xs flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-px text-emerald-300" />
          <span>{notice}</span>
        </div>
      )}

      {/* ------------------------------------------------------ form view --- */}
      {view === 'form' && kind === 'phone' && (
        <>
          {/* Create Account / Sign In (phone: OTP decides, mode kept for copy) */}
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Sign in or create account">
            <ChipChoice selected={mode === 'signup'} className="flex-1 justify-center" role="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>
              Create Account
            </ChipChoice>
            <ChipChoice selected={mode === 'signin'} className="flex-1 justify-center" role="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>
              Sign In
            </ChipChoice>
          </div>

          {/* Auto-detecting identifier */}
          <div>
            <div className="relative">
              <Smartphone className="w-4 h-4 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Email or mobile number"
                type="text"
                required
                inputMode="tel"
                autoComplete="tel"
                placeholder="Email or mobile number"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  clearMessages();
                }}
                className={inputCls}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'signup'
                ? 'Mobile number detected — verify the SMS code and your student account is created.'
                : 'Mobile number detected — sign in with a one-time SMS code.'}
            </p>
          </div>

          <PhoneOtpForm key={identifier.trim()} variant="dark" initialPhone={identifier.trim()} />
        </>
      )}

      {view === 'form' && kind !== 'phone' && (
        <form onSubmit={mode === 'signup' ? handleSignup : handleLogin} className="space-y-4">
          {/* Create Account / Sign In */}
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Sign in or create account">
            <ChipChoice selected={mode === 'signup'} className="flex-1 justify-center" role="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>
              Create Account
            </ChipChoice>
            <ChipChoice selected={mode === 'signin'} className="flex-1 justify-center" role="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>
              Sign In
            </ChipChoice>
          </div>

          {mode === 'signup' && (
            <>
              {/* Independent / Institution */}
              <div className="grid grid-cols-2 gap-2">
                <Chip selected={entryType === 'independent'} className="flex-col w-full gap-1" onClick={() => setEntryType('independent')}>
                  <Users className={`w-4 h-4 ${entryType === 'independent' ? 'text-blue-400' : 'text-slate-500'}`} />
                  Independent
                </Chip>
                <Chip selected={entryType === 'institution'} className="flex-col w-full gap-1" onClick={() => setEntryType('institution')}>
                  <Building2 className="w-4 h-4 text-amber-300" />
                  Institution
                </Chip>
              </div>

              {/* Your Role */}
              {entryType === 'independent' ? (
                <div>
                  <span className={labelCls}>Your Role</span>
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2" role="radiogroup" aria-label="Your role">
                    {ROLES.map((r) => (
                      <ChipChoice selected={role === r.value} className="w-full" key={r.value} role="radio" aria-checked={role === r.value} onClick={() => setRole(r.value)}>
                        {r.label}
                      </ChipChoice>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label className={labelCls} htmlFor="ac-inst">
                    Institution name
                  </label>
                  <input
                    id="ac-inst"
                    type="text"
                    required
                    placeholder="Sunrise Coaching Academy"
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    className={`${inputCls} pl-3`}
                  />
                </div>
              )}

              {/* Full name */}
              <div>
                <input
                  aria-label="Full Name"
                  type="text"
                  required
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`${inputCls} pl-3`}
                />
              </div>

              {/* Student: exam + class — the same lists as the onboarding page */}
              {entryType === 'independent' && role === 'student' && (
                <div className={canSelectExam(standardClass) ? 'grid grid-cols-2 gap-2' : ''}>
                  {/* Same class gate as onboarding/profile: Class 1–8 has no exam track. */}
                  {canSelectExam(standardClass) && (
                  <div>
                    <label className={labelCls} htmlFor="ac-exam">
                      Target exam
                    </label>
                    <ExamTrackPicker id="ac-exam" value={targetExam} onChange={setTargetExam} className={selectCls} />
                  </div>
                  )}
                  <div>
                    <label className={labelCls} htmlFor="ac-class">
                      Class
                    </label>
                    <select
                      id="ac-class"
                      aria-label="Class"
                      value={standardClass}
                      onChange={(e) => setStandardClass(e.target.value)}
                      className={selectCls}
                    >
                      {classOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Teacher: subject + credentials */}
              {entryType === 'independent' && role === 'teacher' && (
                <div className="space-y-2">
                  <div>
                    <label className={labelCls} htmlFor="ac-subject">
                      Teaching subject
                    </label>
                    <select
                      id="ac-subject"
                      aria-label="Teaching subject"
                      value={teacherSubject}
                      onChange={(e) => setTeacherSubject(e.target.value as SubjectName)}
                      className={selectCls}
                    >
                      {TEACHER_SUBJECTS.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    aria-label="Qualifications"
                    type="text"
                    maxLength={120}
                    placeholder="Qualifications (e.g. M.Sc Physics, B.Ed)"
                    value={teacherQual}
                    onChange={(e) => setTeacherQual(e.target.value)}
                    className={`${inputCls} pl-3`}
                  />
                  <input
                    aria-label="Experience"
                    type="text"
                    maxLength={120}
                    placeholder="Experience (e.g. 6 years teaching JEE)"
                    value={teacherExp}
                    onChange={(e) => setTeacherExp(e.target.value)}
                    className={`${inputCls} pl-3`}
                  />
                </div>
              )}

              {/* Parent: link a child now (optional) */}
              {entryType === 'independent' && role === 'parent' && (
                <div>
                  <input
                    aria-label="Child's School-Connect ID"
                    type="text"
                    maxLength={16}
                    placeholder="Child's School-Connect ID (e.g. SC-STU-4821) — optional"
                    value={parentChildId}
                    onChange={(e) => setParentChildId(e.target.value)}
                    className={`${inputCls} pl-3 uppercase placeholder:normal-case`}
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Saved for now — the link request goes out from your dashboard, and your child appears once they accept.
                  </p>
                </div>
              )}

              {/* Institution: type, your designation, city, year */}
              {entryType === 'institution' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls} htmlFor="ac-inst-type">
                      Type
                    </label>
                    <select
                      id="ac-inst-type"
                      aria-label="Institution type"
                      value={instType}
                      onChange={(e) => setInstType(e.target.value as Institution['type'])}
                      className={selectCls}
                    >
                      {INSTITUTION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls} htmlFor="ac-designation">
                      Your designation
                    </label>
                    <select
                      id="ac-designation"
                      aria-label="Your designation"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className={selectCls}
                    >
                      {DESIGNATIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    aria-label="City"
                    type="text"
                    maxLength={60}
                    placeholder="City (optional)"
                    value={instCity}
                    onChange={(e) => setInstCity(e.target.value)}
                    className={`${inputCls} pl-3`}
                  />
                  <input
                    aria-label="Established year"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Est. year (optional)"
                    value={instYear}
                    onChange={(e) => setInstYear(e.target.value.replace(/\D/g, ''))}
                    className={`${inputCls} pl-3`}
                  />
                </div>
              )}
            </>
          )}

          {/* Auto-detecting identifier */}
          <div>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Email or mobile number"
                type="text"
                required
                inputMode="email"
                autoComplete="username"
                placeholder="Email or mobile number"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  clearMessages();
                }}
                className={inputCls}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {kind === 'email'
                ? 'Email detected — continue with your password.'
                : 'Type your email for password sign-in, or a mobile number for an SMS code.'}
            </p>
          </div>

          {/* Password (both modes) */}
          <div>
            <div className="relative">
              <Lock className="pointer-events-none w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label={mode === 'signup' ? 'Password (min 8 chars, letter + number)' : 'Password'}
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder={mode === 'signup' ? 'Password (min 8 chars, letter + number)' : 'Password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputCls}
              />
            <Button
              variant="ghost"
              type="button"
              data-glyph-cell="password-toggle"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </Button>
            </div>
            {mode === 'signup' && (
              <p className={`text-xs mt-1 ${password && !strength.valid ? 'text-amber-300' : 'text-slate-500'}`}>
                {password
                  ? (strength.valid ? 'Strong enough.' : strength.message)
                  // QA-STU-02: the label said 8 while this hint promised 6 — the
                  // empty-state copy now states the one real policy.
                  : 'At least 8 characters, with a letter and a number.'}
              </p>
            )}
          </div>

          {/* Confirm password (signup) */}
          {mode === 'signup' && (
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Confirm password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Confirm password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputCls}
              />
            </div>
          )}

          {mode === 'signin' && (
            <div className="flex justify-end">
              <Button variant="ghost" onClick={() => {
                  setView('forgot');
                  setResetSent(false);
                  clearMessages();
                }}>
                Forgot password?
              </Button>
            </div>
          )}

          <Button variant="primary" fullWidth type="submit" disabled={busy !== ''}>
            {busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : <User className="w-4 h-4" />}
            {mode === 'signup' ? 'Create Account' : 'Sign In'}
          </Button>
          {mode === 'signin' && kind === 'email' && (
            <Button
              variant="ghost"
              fullWidth
              onClick={() => void sendEmailLoginCode()}
              disabled={busy !== ''}
            >
              <Mail className="w-3.5 h-3.5" />
              Sign in with an email code instead
            </Button>
          )}
        </form>
      )}

      {/* ------------------------------------------------------ email OTP login ----- */}
      {view === 'login-otp' && (
        <>
          {loginOtpDevCode && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-center justify-between gap-2">
              <span>
                {isDevPanelEnabled()
                  ? 'Demo inbox — no real email is sent here. Your code:'
                  : 'No email could be delivered in this session. Your code:'}
              </span>
              <Button
                variant="ghost"
                onClick={() => setLoginOtpCode(loginOtpDevCode)}
                aria-label={`Fill in the code ${loginOtpDevCode}`}
              >
                {loginOtpDevCode}
              </Button>
            </div>
          )}
          <form onSubmit={handleVerifyEmailLoginCode} className="space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-800/80 border border-slate-700/60 p-2 text-xs text-slate-300">
              <span className="truncate">Code sent to <strong>{identifier.trim()}</strong></span>
              <Button
                variant="ghost"
                onClick={() => {
                  setView('form');
                  setLoginOtpCode('');
                  clearMessages();
                }}
              >
                Change
              </Button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Not in your inbox within a minute? Check the <strong>Spam / Junk</strong> folder.
            </p>
            <div>
              <label className={labelCls} htmlFor="ac-login-otp-code">6-digit email sign-in code</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="ac-login-otp-code"
                  aria-label="6-digit email sign-in code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={loginOtpCode}
                  onChange={(e) => setLoginOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`${inputCls} font-mono tracking-[0.4em] text-center font-bold`}
                  required
                />
              </div>
            </div>
            <Button variant="primary" fullWidth type="submit" disabled={busy !== '' || loginOtpCode.length !== 6}>
              {busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Verify code &amp; sign in
            </Button>
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="ghost"
                onClick={() => void sendEmailLoginCode()}
                disabled={busy !== '' || loginOtpCooldown > 0}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {loginOtpCooldown > 0 ? `Resend code in ${loginOtpCooldown}s` : 'Resend code'}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setView('form');
                  setLoginOtpCode('');
                  clearMessages();
                }}
              >
                Use password instead
              </Button>
            </div>
          </form>
        </>
      )}

      {/* ------------------------------------------------------ confirm ----- */}
      {view === 'confirm' && (
        <form onSubmit={handleConfirm} className="space-y-4">
          {/* Shown whenever a code was handed back WITHOUT a mailbox behind it.
              `devCode` is only ever populated in local mode or when the server
              deliberately returned a development code (never production, never
              with a configured mail provider), so a real deployment never sees
              this chip. It matters in Supabase mode too: a preview deployment
              with no EMAIL_API_KEY can confirm a sign-up with it end-to-end. */}
          {devCode && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-center justify-between gap-2">
              <span>
                {isDevPanelEnabled()
                  ? 'Demo inbox — no real email is sent here. Your code:'
                  : 'No email could be delivered in this session. Your code:'}
              </span>
              <Button variant="ghost" onClick={() => setConfirmCode(devCode)} title="Tap to fill the code" aria-label={`Fill in the code ${devCode}`}>
                {devCode}
              </Button>
            </div>
          )}
          <div>
            <label className={labelCls} htmlFor="ac-confirm-code">
              6-digit code for {identifier.trim()}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="ac-confirm-code"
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

          <p className="text-xs text-slate-500 leading-relaxed">
            Not there within 2–3 minutes? Check the <strong>Spam / Junk</strong> folder, then tap
            “Send the code again”. A Gmail address you signed up with Google can also use
            “Continue with Google” — no code needed.
          </p>
          <Button variant="primary" fullWidth type="submit" disabled={busy !== '' || confirmCode.length !== 6}>
            {busy === 'form' ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Confirm &amp; continue
          </Button>

          <Button variant="secondary" fullWidth onClick={handleResendConfirmation} disabled={busy !== ''}>
            <RotateCcw className="w-3.5 h-3.5" />
            Send the code again
          </Button>

          <div className="text-center">
            <Button variant="ghost" onClick={() => setView('form')}>
              Back to sign in
            </Button>
          </div>
        </form>
      )}

      {/* ------------------------------------------------------ forgot ------ */}
      {view === 'forgot' && (
        <>
          {!resetSent ? (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  aria-label="Email"
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="Email address"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className={inputCls}
                />
              </div>
              <Button variant="primary" fullWidth type="submit" disabled={busy !== ''}>
                Send reset code
              </Button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  aria-label="6-digit code"
                  type="text"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className={`${inputCls} font-mono tracking-[0.4em] text-center font-bold`}
                />
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  aria-label="New password (min 8 chars, letter + number)"
                  type="password"
                  required
                  minLength={8}
                  placeholder="New password (min 8 chars, letter + number)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputCls}
                />
              </div>
              <Button variant="primary" fullWidth type="submit" disabled={busy !== ''}>
                Set new password
              </Button>
            </form>
          )}
          <div className="text-center">
            <Button variant="ghost" onClick={() => setView('form')}>
              Back to sign in
            </Button>
          </div>
        </>
      )}
    </div>
  );
};

export default AuthCard;
