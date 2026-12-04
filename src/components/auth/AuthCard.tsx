import { canSelectExam } from '../../lib/trackRules';
import { copyText } from '../../lib/clipboard';
import { ExamTrackPicker } from './ExamTrackPicker';
import { DEFAULT_CLASS_CATALOG, mergeCatalogWithDefaults } from '../../lib/examCatalog';
import React, { useEffect, useRef, useState } from 'react';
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
import { UserRole, ExamType, SubjectName, Institution, InstituteDesignation } from '../../types';
import {
  DEFAULT_INSTITUTE_DESIGNATION,
  DESIGNATION_OPTIONS,
  DESIGNATION_HINTS,
  designationTeaches,
  designationTitle,
} from '../../lib/designations';
import { getStorageMode, isFirebaseConfigured } from '../../lib/config';
import { validatePassword, validateLinkedId } from '../../lib/validate';
import {
  confirmPasswordReset,
  requestLoginOtp,
  requestPasswordReset,
  resendVerificationEmail,
  verifyEmailOtp,
  verifyLoginOtp,
} from '../../services/authService';
import { googleOriginChecklist, googleRedirectUriChecklist } from '../../lib/oauthErrors';
import { GOOGLE_UNAVAILABLE, displayError, userFacingMessage } from '../../lib/userFacingError';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { DevOnly } from './DevOnly';
import { DeploymentNotice } from './DeploymentNotice';
import { GoogleLoginDoctor } from './GoogleLoginDoctor';
import { PhoneOtpForm } from './PhoneOtpForm';
import {
  AUTH_INSTITUTION_TYPES,
  AUTH_ROLES,
  AUTH_TEACHER_SUBJECTS,
  AuthIdentifierKind,
  detectIdentifierKind,
  isCredentialMismatchError,
  isOAuthRedirectMismatchError,
} from './sharedAuthHelpers';
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';
import { Chip, ChipChoice } from '../ui/Chip';
import { rearmTimer } from '../../lib/dismissTimer';

/**
 * The shared auth card handles sign-in, signup and recovery. LoginPage supplies
 * its presentation skin; the fields and auth actions remain the same everywhere.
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
type Kind = AuthIdentifierKind;

/** Heading + one supporting line for each step of the card, by view and mode. */
const CARD_TITLE: Record<View, Record<Mode, { title: string; sub: string }>> = {
  form: {
    signup: { title: 'Create your free account', sub: 'Takes under a minute. No institute needed.' },
    signin: { title: 'Hello again, future achiever!', sub: 'Your next big breakthrough is waiting for you.' },
  },
  forgot: {
    signup: { title: 'Reset your password', sub: 'We will email you a 6-digit code.' },
    signin: { title: 'Reset your password', sub: 'We will email you a 6-digit code.' },
  },
  confirm: {
    signup: { title: 'Confirm your email', sub: 'Enter the 6-digit code we sent you.' },
    signin: { title: 'Confirm your email', sub: 'Enter the 6-digit code we sent you.' },
  },
  'login-otp': {
    signup: { title: 'Check your email', sub: 'Enter the 6-digit sign-in code.' },
    signin: { title: 'Check your email', sub: 'Enter the 6-digit sign-in code.' },
  },
};

const ROLES = AUTH_ROLES;
const TEACHER_SUBJECTS = AUTH_TEACHER_SUBJECTS;
const INSTITUTION_TYPES = AUTH_INSTITUTION_TYPES;
const detectKind = detectIdentifierKind;

// Fields are 48px tall with 16px text on purpose: iOS Safari zooms the whole
// page when a focused field's font is smaller than 16px, which is how a phone
// visitor ended up pinch-zooming out of the sign-in card after every tap.
const inputCls =
  'w-full min-h-12 bg-slate-800/80 border border-slate-700 rounded-xl pl-10 pr-10 py-3 text-base text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/60 transition';
const labelCls = 'block text-sm font-semibold text-slate-300 mb-1.5';
const selectCls =
  'w-full min-h-12 bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-3 text-base text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40';
/** Helper copy under a field. slate-400 (not 500) so it clears AA contrast on the card. */
const hintCls = 'text-xs leading-relaxed text-slate-400 mt-1.5';

export const AuthCard: React.FC<{ defaultMode?: Mode }> = ({ defaultMode = 'signup' }) => {
  const { loginAccount, registerAccount, loginWithGoogle, applyAuthResult, classes } = useApp();
  // Independent candidates study from Class 6 upwards (same ordering as onboarding).
  // Same class list as onboarding: the curated Class 1–12 catalogue first,
  // then any extra labels the admin configured (Dropper Batch, …).
  const classOptions: string[] = mergeCatalogWithDefaults(classes, DEFAULT_CLASS_CATALOG);

  const [mode, setMode] = useState<Mode>(() => {
    if (typeof window === 'undefined') return defaultMode;
    const params = new URLSearchParams(window.location.search);
    if (params.get('signup') === '1') return 'signup';
    const requestedMode = (params.get('mode') || '').toLowerCase();
    if (requestedMode === 'signin' || requestedMode === 'login') return 'signin';
    if (requestedMode === 'signup') return 'signup';
    return defaultMode;
  });
  const [view, setView] = useState<View>('form');
  const [entryType, setEntryType] = useState<'independent' | 'institution'>('independent');
  const [role, setRole] = useState<UserRole>('student');
  // '' = "only my school / class" (see UserProfile.enrolledExams). Exam prep is
  // optional: leaving this pre-answered as JEE Main is how a Class 12
  // school-only student ended up on a competitive-exam track they never chose.
  const [targetExam, setTargetExam] = useState<ExamType | ''>('');
  const [standardClass, setStandardClass] = useState<string>('Class 12');
  const [institutionName, setInstitutionName] = useState('');
  const [name, setName] = useState('');
  // Role-specific extras — the same fields the onboarding wizard asks for.
  const [teacherSubject, setTeacherSubject] = useState<SubjectName>('Physics');
  const [teacherQual, setTeacherQual] = useState('');
  const [teacherExp, setTeacherExp] = useState('');
  const [parentChildId, setParentChildId] = useState('');
  const [instType, setInstType] = useState<Institution['type']>('School');
  /**
   * Institute-side role: 'admin' runs the campus, 'teacher' is a founder who
   * teaches there AND runs it. Asked at sign-up because it decides which
   * portal this account lands in — the campus console, the teaching desk, or
   * both. See `src/lib/designations.ts`.
   *
   * This ONE control answers "what are you in this institute". The profile
   * title ("Owner", "Principal", …) FOLLOWS it — see `designationTitle()`.
   */
  const [instituteDesignation, setInstituteDesignation] = useState<InstituteDesignation>(DEFAULT_INSTITUTE_DESIGNATION);
  const [instCity, setInstCity] = useState('');
  const [instYear, setInstYear] = useState('');

  // The single auto-detecting identifier field.
  const [identifier, setIdentifier] = useState('');
  const kind: Kind = detectKind(identifier);

  // The identifier field is rendered by two different branches (email form vs.
  // SMS form). Typing the 10th digit of a mobile number flips `kind`, React
  // mounts the other branch's input, and the one the visitor was typing in is
  // gone — on a phone that dismisses the keyboard mid-number. Hand focus (and
  // the caret) to the new input whenever the branch changes under their hands.
  const identifierRef = useRef<HTMLInputElement>(null);
  const wasPhoneRef = useRef(kind === 'phone');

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
  /** True for a few seconds when the clipboard refused the copy. */
  const [copyFailed, setCopyFailed] = useState(false);
  // One timer per flag: two quick copies used to leave the first timer running,
  // which cleared the second copy's tick (or its refusal) almost immediately.
  const copiedTimer = React.useRef<number | null>(null);
  const copyFailedTimer = React.useRef<number | null>(null);

  // Landing-page wiring: the marketing page's "Create free account" form
  // redirects to /?signup=1&name=..&email=..&role=..&exam=.. — prefill the
  // sign-up card ONCE (this card is the app's default auth surface) and strip
  // the params so a refresh cannot replay them. The password is never in the
  // URL; it is only ever typed here.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hasSignup = params.get('signup') === '1';
    const requestedMode = (params.get('mode') || '').toLowerCase();
    if (!hasSignup && !requestedMode) return;

    if (hasSignup) {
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
    } else if (requestedMode === 'signin' || requestedMode === 'login') {
      setMode('signin');
    } else if (requestedMode === 'signup') {
      setMode('signup');
    }

    try {
      const url = new URL(window.location.href);
      for (const k of ['signup', 'mode', 'name', 'email', 'role', 'exam', 'institution']) url.searchParams.delete(k);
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

  useEffect(() => {
    const isPhone = kind === 'phone';
    if (wasPhoneRef.current === isPhone) return;
    wasPhoneRef.current = isPhone;
    if (view !== 'form') return;
    const el = identifierRef.current;
    if (!el) return;
    el.focus();
    try {
      el.setSelectionRange(el.value.length, el.value.length);
    } catch {
      /* some input types do not support selection ranges */
    }
  }, [kind, view]);

  const strength = validatePassword(password);
  const effectiveRole: UserRole = entryType === 'institution' ? 'institution_admin' : role;
  /**
   * The founder: an institute account that also teaches. Its role string is
   * still 'institution_admin' — that is what owns the institute row — and the
   * institute role is what adds the teaching desk on top of the campus.
   */
  const isFounder =
    effectiveRole === 'institution_admin' && designationTeaches(instituteDesignation);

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
      setError(displayError(err instanceof Error ? err.message : '', 'Sign in failed. Please try again.'));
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
      setError(displayError(err instanceof Error ? err.message : '', 'Could not send the login code. Please try again.'));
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
      setError(displayError(err instanceof Error ? err.message : '', 'Could not verify the code. Please try again.'));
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
      setError(displayError(err instanceof Error ? err.message : '', 'Google sign-in could not be completed. Please try again.'));
    } finally {
      setBusy('');
    }
  };

  /**
   * Copy with a real result. `navigator.clipboard.writeText` rejects (or does
   * not exist) outside a secure context, and the old `catch {}` left the button
   * showing a copy icon with nothing on the clipboard — the developer pasted an
   * empty URI list into Google Cloud.
   */
  const handleCopy = async (text: string) => {
    const ok = await copyText(text);
    if (!ok) {
      setCopyFailed(true);
      rearmTimer(copyFailedTimer, () => setCopyFailed(false), 3000);
      return;
    }
    setCopied(text);
    rearmTimer(copiedTimer, () => setCopied(''), 2000);
  };

  const isRedirectMismatch = isOAuthRedirectMismatchError(error);
  const looksLikeCredentialMismatch = isCredentialMismatchError(error);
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
    let res: Awaited<ReturnType<typeof registerAccount>>;
    try {
      res = await registerAccount({
      name: name.trim(),
      email: identifier.trim(),
      password,
      role: effectiveRole,
      accountType: entryType,
      institutionName: entryType === 'institution' ? institutionName.trim() || undefined : undefined,
      // Class 1–8 has no entrance track — never stamp an entrance exam on a
      // junior student; they work in Boards. `''` (no exam) is a real answer.
      targetExam:
        effectiveRole === 'student'
          ? canSelectExam(standardClass) && targetExam
            ? targetExam
            : 'Boards'
          : targetExam || undefined,
      enrolledExams:
        effectiveRole === 'student'
          ? canSelectExam(standardClass) && targetExam
            ? [targetExam]
            : []
          : undefined,
      standardClass: effectiveRole === 'student' ? standardClass : undefined,
      subject: effectiveRole === 'teacher' || isFounder ? teacherSubject : undefined,
      qualifications:
        effectiveRole === 'teacher' || isFounder ? teacherQual.trim() || undefined : undefined,
      experience:
        effectiveRole === 'teacher' || isFounder ? teacherExp.trim() || undefined : undefined,
      // The title follows the role — one question, one answer. A second
      // dropdown that could disagree with the role above only produced
      // accounts whose displayed title contradicted their actual powers.
      designation:
        effectiveRole === 'institution_admin'
          ? designationTitle(instituteDesignation)
          : undefined,
      // The founder shape: an institute account that also teaches. The role
      // string stays 'institution_admin' (that is what owns the institute row
      // in the data layer) and this flag adds the teaching desk on top.
      instituteDesignation:
        effectiveRole === 'institution_admin' ? instituteDesignation : undefined,
      city: effectiveRole === 'institution_admin' ? instCity.trim() || undefined : undefined,
        institutionType: effectiveRole === 'institution_admin' ? instType : undefined,
        establishedYear,
      });
    } catch (err) {
      /**
       * No failure path at all: a rejected signup left the Create-account button
       * spinning with no word — on the very first screen a new user ever sees.
       */
      setError(displayError(err instanceof Error ? err.message : '', 'Could not create the account. Please try again.'));
      return;
    } finally {
      setBusy('');
    }
    if (res.ok && effectiveRole === 'parent' && childId) {
      try {
        localStorage.setItem('sc_pending_child_link', childId);
      } catch {
        /* private mode: the parent can retype the ID on the dashboard */
      }
    }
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
    let res: Awaited<ReturnType<typeof verifyEmailOtp>>;
    try {
      res = await verifyEmailOtp(identifier.trim().toLowerCase(), confirmCode.trim());
    } catch (err) {
      setError(displayError(err instanceof Error ? err.message : '', 'Could not confirm the code. Please try again.'));
      return;
    } finally {
      setBusy('');
    }
    if (res.ok) {
      applyAuthResult(res);
      setNotice('Email confirmed! Opening your dashboard…');
      return;
    }
    setError(res.error || 'That code was not accepted.');
  };

  const handleResendConfirmation = async () => {
    setBusy('form');
    let res: Awaited<ReturnType<typeof resendVerificationEmail>>;
    try {
      res = await resendVerificationEmail(identifier.trim().toLowerCase());
    } catch (err) {
      setError(displayError(err instanceof Error ? err.message : '', 'Could not resend the code. Please try again.'));
      return;
    } finally {
      setBusy('');
    }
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
    let res: Awaited<ReturnType<typeof requestPasswordReset>>;
    try {
      res = await requestPasswordReset(identifier.trim().toLowerCase());
    } catch (err) {
      setError(displayError(err instanceof Error ? err.message : '', 'Could not send a reset code. Please try again.'));
      return;
    } finally {
      setBusy('');
    }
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
    let res: Awaited<ReturnType<typeof confirmPasswordReset>>;
    try {
      res = await confirmPasswordReset(identifier.trim().toLowerCase(), resetCode.trim(), newPassword);
    } catch (err) {
      setError(displayError(err instanceof Error ? err.message : '', 'Failed to reset the password. Please try again.'));
      return;
    } finally {
      setBusy('');
    }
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
    <div className="school-login-authcard w-full space-y-4">
      {/* Nothing on this host can send a code (no backend at all) — say it
          before the visitor types an address and waits. Renders only for that
          verdict; a transient network failure never triggers it. */}
      <DeploymentNotice />

      {/* What this step is, in one line. A styled paragraph rather than a heading:
          the page's outline (one H1, H2 per section) is pinned for SEO, and this
          card is embedded in pages that already own those levels. */}
      <div>
        <p className="text-xl font-bold tracking-tight text-slate-50">{CARD_TITLE[view][mode].title}</p>
        <p className="mt-1 text-sm text-slate-400">{CARD_TITLE[view][mode].sub}</p>
      </div>

      {/* Social row — Google (real OAuth provider). */}
      <Button variant="secondary" fullWidth className="min-h-12!" onClick={handleGoogle} disabled={busy !== ''}>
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
        <div role="alert" aria-live="assertive" className="p-3 bg-rose-500/10 border border-rose-500/40 text-rose-300 rounded-xl text-sm flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-px text-rose-400" />
          <span className="whitespace-pre-wrap break-words">{displayError(error)}</span>
        </div>
      )}
      {/* The likely cause, in plain words — this is the difference between a
          retry loop and a successful sign-in for every Google-created account
          that tries a password first (the "Gmail se login nahi ho raha" report). */}
      {error && !isRedirectMismatch && looksLikeCredentialMismatch && (
        <p className="text-sm leading-relaxed text-slate-400">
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
            {!checklist.length && (
              <p className="text-xs text-amber-200">No OAuth project URL is configured. Set VITE_SUPABASE_URL or configure Firebase first.</p>
            )}
            {checklist.map((row) => (
              <div key={row.route} className="space-y-1">
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-xs font-mono text-cyan-300 break-all">{row.url}</code>
                  <Button variant="secondary" onClick={()=>handleCopy(row.url)} aria-label={`Copy ${row.route} redirect URI`}>
                    {copied===row.url ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300"/> : <Copy className="w-3.5 h-3.5"/>}
                  </Button>
                </div>
                <p className="text-xs text-slate-500">{row.why}</p>
              </div>
            ))}
            {copyFailed && (
              <p role="alert" className="text-xs text-amber-300">
                The browser blocked the clipboard — select the URI above and copy it by hand.
              </p>
            )}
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
        <div role="status" aria-live="polite" className="p-3 bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 rounded-xl text-sm flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-px text-emerald-300" />
          <span>{notice}</span>
        </div>
      )}

      {/* ------------------------------------------------------ form view --- */}
      {view === 'form' && kind === 'phone' && (
        <>
          {/* Create Account / Sign In (phone: OTP decides, mode kept for copy) */}
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Sign in or create account">
            <ChipChoice selected={mode === 'signup'} className="flex-1 justify-center min-h-11!" role="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>
              Create Account
            </ChipChoice>
            <ChipChoice selected={mode === 'signin'} className="flex-1 justify-center min-h-11!" role="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>
              Sign In
            </ChipChoice>
          </div>

          {/* Auto-detecting identifier */}
          <div>
            <div className="relative">
              <Smartphone className="w-4 h-4 text-cyan-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={identifierRef}
                aria-label="Email or mobile number"
                name="username"
                type="text"
                required
                inputMode="tel"
                autoComplete="tel"
                enterKeyHint="next"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Email or mobile number"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  clearMessages();
                }}
                className={inputCls}
              />
            </div>
            <p className={hintCls}>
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
            <ChipChoice selected={mode === 'signup'} className="flex-1 justify-center min-h-11!" role="tab" aria-selected={mode === 'signup'} onClick={() => switchMode('signup')}>
              Create Account
            </ChipChoice>
            <ChipChoice selected={mode === 'signin'} className="flex-1 justify-center min-h-11!" role="tab" aria-selected={mode === 'signin'} onClick={() => switchMode('signin')}>
              Sign In
            </ChipChoice>
          </div>

          {mode === 'signup' && (
            <>
              {/* Independent / Institution */}
              <span className={labelCls} id="ac-entry-label">Joining as</span>
              <div className="grid grid-cols-2 gap-2 -mt-2" role="group" aria-labelledby="ac-entry-label">
                {/* Icon colour must ride the chip's own state: the login skin
                    repaints the selected chip coral (#d9482d), and a fixed
                    blue-400 glyph on that fill is all but invisible (the bug
                    this replaces). White reads on every selected fill — coral
                    on the login skin, blue on the unskinned card. */}
                <Chip selected={entryType === 'independent'} className="flex-col w-full gap-1 min-h-14!" onClick={() => setEntryType('independent')}>
                  <Users className={`w-4 h-4 ${entryType === 'independent' ? 'text-white' : 'text-slate-500'}`} />
                  Independent
                </Chip>
                <Chip selected={entryType === 'institution'} className="flex-col w-full gap-1 min-h-14!" onClick={() => setEntryType('institution')}>
                  <Building2 className={`w-4 h-4 ${entryType === 'institution' ? 'text-white' : 'text-amber-300'}`} />
                  Institution
                </Chip>
              </div>

              {/* Your Role */}
              {entryType === 'independent' ? (
                <div>
                  <span className={labelCls}>Your Role</span>
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2" role="radiogroup" aria-label="Your role">
                    {ROLES.map((r) => (
                      <ChipChoice selected={role === r.value} className="w-full min-h-11!" key={r.value} role="radio" aria-checked={role === r.value} onClick={() => setRole(r.value)}>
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
                  name="name"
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
                    <ExamTrackPicker id="ac-exam" value={targetExam} onChange={setTargetExam} allowNone className={selectCls} />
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
                  <p className={hintCls}>
                    Saved for now — the link request goes out from your dashboard, and your child appears once they accept.
                  </p>
                </div>
              )}

              {/* Institution: role in this institute, type, city, year */}
              {entryType === 'institution' && (
                <div className="space-y-3">
                  {/* The question the whole feature hangs on: "which role is
                      this account for?" A tuition owner who teaches their own
                      batch must not have to lie in a designation dropdown —
                      they pick Teacher / Founder here and get BOTH portals. */}
                  <div>
                    <label className={labelCls} htmlFor="ac-inst-role">
                      Your role in this institute
                    </label>
                    <select
                      id="ac-inst-role"
                      aria-label="Your role in this institute"
                      value={instituteDesignation}
                      onChange={(e) =>
                        setInstituteDesignation(e.target.value as InstituteDesignation)
                      }
                      className={selectCls}
                    >
                      {DESIGNATION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className={hintCls}>{DESIGNATION_HINTS[instituteDesignation]}</p>
                    {/* One question, one answer: the title on the profile
                        follows the role picked above, so the account can never
                        be "Coordinator by role, Director by title". */}
                    <p className={hintCls}>
                      You are signing up as the{' '}
                      <span
                        className="font-semibold text-slate-300"
                        data-designation-title=""
                      >
                        {designationTitle(instituteDesignation)}
                      </span>
                      . This decides which screens you get — change it above any
                      time.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls} htmlFor="ac-inst-type">
                        Institute type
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
                      <label className={labelCls} htmlFor="ac-inst-city">
                        City
                      </label>
                      <input
                        id="ac-inst-city"
                        aria-label="City"
                        type="text"
                        maxLength={60}
                        placeholder="City (optional)"
                        value={instCity}
                        onChange={(e) => setInstCity(e.target.value)}
                        className={`${inputCls} pl-3`}
                      />
                    </div>
                    <div>
                      <label className={labelCls} htmlFor="ac-inst-year">
                        Est. year
                      </label>
                      <input
                        id="ac-inst-year"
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
                  </div>

                  {/* A founder teaches: the same subject / qualification
                      fields the teacher sign-up asks for, so the teaching desk
                      knows what they teach from day one. */}
                  {designationTeaches(instituteDesignation) && (
                    <div className="space-y-2">
                      <div>
                        <label className={labelCls} htmlFor="ac-inst-subject">
                          Teaching subject
                        </label>
                        <select
                          id="ac-inst-subject"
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
                        placeholder="Qualifications (e.g. M.Sc Physics, B.Ed) — optional"
                        value={teacherQual}
                        onChange={(e) => setTeacherQual(e.target.value)}
                        className={`${inputCls} pl-3`}
                      />
                      <input
                        aria-label="Experience"
                        type="text"
                        maxLength={120}
                        placeholder="Experience (e.g. 6 years teaching JEE) — optional"
                        value={teacherExp}
                        onChange={(e) => setTeacherExp(e.target.value)}
                        className={`${inputCls} pl-3`}
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* Auto-detecting identifier */}
          <div>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={identifierRef}
                aria-label="Email or mobile number"
                name="username"
                type="text"
                required
                inputMode="email"
                autoComplete="username"
                enterKeyHint="next"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Email or mobile number"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  clearMessages();
                }}
                className={inputCls}
              />
            </div>
            <p className={hintCls}>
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
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder={mode === 'signup' ? 'Password (min 8 chars, letter + number)' : 'Password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputCls} pr-12`}
              />
            <Button
              variant="ghost"
              type="button"
              data-glyph-cell="password-toggle"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-10 w-10 rounded-lg text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </Button>
            </div>
            {mode === 'signup' && (
              <p className={`text-xs leading-relaxed mt-1.5 ${password && !strength.valid ? 'text-amber-300' : 'text-slate-400'}`}>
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

          <Button variant="primary" fullWidth type="submit" className="min-h-12!" disabled={busy !== ''}>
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
            <p className="text-xs text-slate-400 leading-relaxed">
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

          <p className="text-xs text-slate-400 leading-relaxed">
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
