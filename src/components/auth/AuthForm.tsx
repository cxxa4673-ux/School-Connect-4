import { ExamTrackPicker } from './ExamTrackPicker';
import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { PhoneOtpForm, SmsOwnerSetup } from './PhoneOtpForm';
import { resolvePhoneProvider } from '../../services/phoneAuthService';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { UserRole } from '../../types';
import { validatePassword, validateLinkedId } from '../../lib/validate';
import {
  requestPasswordReset,
  confirmPasswordReset,
  pendingEmailOtpChallenge,
  requestLoginOtp,
  verifyLoginOtp,
  resendVerificationEmail,
  verifyEmailOtp,
  checkEmailConfirmedStatus,
  checkEmailVerifiedOnServer,
  setRememberMe,
} from '../../services/authService';
import {
  Users,
  Building2,
  Lock,
  Mail,
  ArrowRight,
  Loader2,
  Hash,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowLeft,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Smartphone,
  ExternalLink,
} from 'lucide-react';
import { displayError, NOTICE_OK } from '../../lib/userFacingError';

/**
 * Single shared Login / Sign-up / Password Recovery / OTP Login / Email Verification form.
 *
 * Used by BOTH the full-screen LoginPage and the AuthModal.
 * Supports:
 *   - Create Account (with independent/institution + role selection)
 *   - Sign In (with email & password + brute-force protection)
 *   - Mandatory Email Verification flow (blocks unverified users)
 *   - OTP-based Login Mechanism (via Email or SMS)
 *   - Forgot Password (real 6-digit OTP email generation & recovery)
 *   - Session validation and error states
 */
export const AuthForm: React.FC<{
  onSuccess?: () => void;
  compact?: boolean;
}> = ({ onSuccess, compact }) => {
  const { registerAccount, loginAccount, loginWithGoogle, applyAuthResult } = useApp();

  type AuthMode = 'login' | 'signup' | 'forgot' | 'reset' | 'otp_login' | 'verify_email';
  /**
   * A login code may already be on its way for this tab: the visitor reloaded
   * (or came back later) between "send me a code" and typing it. Restoring the
   * step keeps a code they are holding usable instead of showing them the start
   * of the flow again — and a re-request inside the cooldown would just answer
   * "please wait Ns" with no way to use what they already have.
   */
  const [restoredEmailOtp] = useState(() => pendingEmailOtpChallenge());
  const [mode, setMode] = useState<AuthMode>(restoredEmailOtp ? 'otp_login' : 'signup');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [entryType, setEntryType] = useState<'independent' | 'institution'>('independent');
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRemember] = useState(true);
  const [targetExam, setTargetExam] = useState<import('../../types').ExamType>('JEE Main');

  // Password Recovery States
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [successMsg, setSuccessMsg] = useState('');

  // OTP Login States (Email or SMS)
  const [otpChannel, setOtpChannel] = useState<'email' | 'phone'>('email');
  const [otpIdentifier, setOtpIdentifier] = useState(restoredEmailOtp?.email || '');
  const [otpLoginCode, setOtpLoginCode] = useState('');
  const [otpSent, setOtpSent] = useState(Boolean(restoredEmailOtp));
  const [devLoginOtp, setDevLoginOtp] = useState<string | null>(null);
  /**
   * The server answered "no SMS channel exists on this deployment" for the
   * phone channel — the one state where a retry can never succeed and the
   * owner (not the visitor) has to act. PhoneOtpForm renders the same owner
   * setup guide for its own flow; this covers the shared email/phone form.
   */
  const [otpSmsDeadEnd, setOtpSmsDeadEnd] = useState(false);

  // Email Verification States
  const [emailVerifyCode, setEmailVerifyCode] = useState('');
  const [checkingEmailStatus, setCheckingEmailStatus] = useState(false);
  /**
   * Cross-device confirmation watcher. The user often opens the confirmation
   * link on their PHONE while the laptop sits on this screen. Polling the
   * backend (which asks Supabase about the account, not about this device's
   * session) lets the laptop notice and sign itself in automatically.
   */
  const [crossDeviceStatus, setCrossDeviceStatus] = useState<
    'idle' | 'watching' | 'unsupported' | 'timedout' | 'completing'
  >('idle');
  const [crossDeviceSeconds, setCrossDeviceSeconds] = useState(0);
  /** Keeps the sign-up password around so the laptop can finish the login. */
  const pendingCredsRef = useRef<{ email: string; password: string } | null>(null);

  // Role-specific signup fields
  const [teacherSubject, setTeacherSubject] = useState('Physics');
  const [teacherQual, setTeacherQual] = useState('');
  const [teacherExp, setTeacherExp] = useState('');
  const [parentChildId, setParentChildId] = useState('');
  // H14: a parent account without a child is a dead dashboard. Signup used to
  // sail through with the child-ID box silently empty — now it takes an
  // explicit "Skip for now" so nobody drifts past verification unlinked.
  const [childIdSkipped, setChildIdSkipped] = useState(false);
  const [instName, setInstName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Landing page wiring: the marketing page's "Create free account" form
  // redirects to /?signup=1&name=..&email=..&role=..&exam=.. — apply those
  // values ONCE so the visitor lands directly in the real sign-up flow
  // (password + email confirmation included) instead of a decorative form.
  // The params are stripped afterwards so a refresh cannot replay them.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('signup') !== '1') return;
    const pName = params.get('name');
    const pEmail = params.get('email');
    const pRole = params.get('role');
    const pExam = params.get('exam');
    setName((cur) => (pName && !cur ? pName.slice(0, 120) : cur));
    setEmail((cur) => (pEmail && !cur ? pEmail.slice(0, 254) : cur));
    if (pRole === 'student' || pRole === 'parent' || pRole === 'teacher') setSelectedRole(pRole);
    if (pExam === 'JEE Main' || pExam === 'JEE Advanced' || pExam === 'NEET UG' || pExam === 'CBSE Class 12') {
      setTargetExam(pExam);
    }
    try {
      const url = new URL(window.location.href);
      for (const k of ['signup', 'name', 'email', 'role', 'exam']) url.searchParams.delete(k);
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch {
      /* URL rewriting is cosmetic — the prefill already landed */
    }
  }, []);

  // Resend OTP countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  /**
   * The email is confirmed — finish the job on THIS device.
   *
   * Shared by the background watcher and the manual "I've clicked the link"
   * button so both paths behave identically. Uses the credentials captured at
   * sign-up; if they are not available (user arrived from a blocked login) it
   * simply moves them to the sign-in screen — never back to sign-up.
   */
  const finishVerificationOnThisDevice = async () => {
    setCrossDeviceStatus('completing');
    setError('');
    const creds = pendingCredsRef.current;
    if (creds?.email && creds?.password) {
      const res = await loginAccount(creds.email, creds.password);
      if (res.ok) {
        pendingCredsRef.current = null;
        applyAuthResult(res);
        setSuccessMsg('Email confirmed! Opening your dashboard…');
        done();
        return;
      }
    }
    pendingCredsRef.current = null;
    setMode('login');
    setSuccessMsg('Email confirmed! Sign in to continue to your dashboard.');
  };

  /**
   * Cross-device email-confirmation watcher.
   *
   * Scenario this fixes: the user signs up on a laptop, the confirmation email
   * arrives on their phone, they tap the link there. The PHONE gets the session
   * — the laptop has none, so nothing client-side on the laptop can ever notice,
   * and it sat on the verify screen until the user gave up.
   *
   * While this screen is open we ask the backend every 5 s whether the ACCOUNT
   * is confirmed (the backend queries Supabase admin, not this device's
   * session), for up to 3 minutes. As soon as it is, this device signs itself
   * in with the credentials captured at sign-up and lands on the dashboard.
   */
  const watchedEmailRef = useRef<string>('');
  useEffect(() => {
    if (mode !== 'verify_email') return;
    const target = (pendingCredsRef.current?.email || email).trim();
    if (!target) return;
    watchedEmailRef.current = target;

    let cancelled = false;
    let tick = 0;
    const MAX_TICKS = 36; // 36 x 5s = 3 minutes
    setCrossDeviceStatus('watching');
    setCrossDeviceSeconds(0);

    /** Returns false when polling should stop (resolved, or no point continuing). */
    const poll = async (): Promise<boolean> => {
      if (cancelled) return false;
      tick += 1;
      const res = await checkEmailVerifiedOnServer(target);
      if (cancelled) return false;

      if (!res.available) {
        // Backend missing or no service key — the manual button is the fallback.
        // Stop polling: retrying every 5s forever would just spin.
        setCrossDeviceStatus('unsupported');
        return false;
      }
      if (res.verified) {
        await finishVerificationOnThisDevice();
        return false;
      }
      if (tick >= MAX_TICKS) {
        setCrossDeviceStatus('timedout');
        return false;
      }
      return true;
    };

    const id = setInterval(async () => {
      setCrossDeviceSeconds((s) => s + 5);
      const keepGoing = await poll();
      if (!keepGoing) clearInterval(id);
    }, 5000);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Null when neither Supabase Phone nor Firebase is configured, in which case
  // the panel below is not rendered and the server-side demo flow is used.
  // resolvePhoneProvider, not activePhoneProvider: the chip and the panel must
  // describe the channel THIS deployment will use, including a
  // PHONE_OTP_PROVIDER=sms pin that sends it through the server's own sender.
  const phoneProvider = resolvePhoneProvider();

  const inputCls =
    'w-full py-2.5 px-3.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm placeholder-slate-500 focus:outline-none focus:border-blue-500 transition';

  const resetForm = () => {
    setError('');
    setSuccessMsg('');
    setOtpSmsDeadEnd(false);
    setPassword('');
    setConfirm('');
    setOtp('');
    setNewPassword('');
    setConfirmNewPassword('');
    setDevOtp(null);
    setDevLoginOtp(null);
    setOtpSent(false);
    setOtpLoginCode('');
    setEmailVerifyCode('');
  };

  const done = () => {
    resetForm();
    onSuccess?.();
  };

  // 1. Submit Sign-In or Sign-Up
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!email.trim()) return setError('Please enter your email.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) return setError(pwCheck.message);

    if (mode === 'signup') {
      if (!name.trim()) return setError('Please enter your full name.');
      if (password !== confirm) return setError('Passwords do not match.');

      // Role-specific validation
      if (selectedRole === 'teacher') {
        if (!teacherQual.trim()) return setError('Please enter your qualifications.');
        if (!teacherExp.trim()) return setError('Please enter your experience.');
      }
      if (selectedRole === 'parent') {
        if (!parentChildId.trim() && !childIdSkipped) {
          setError("Please enter your child's School-Connect ID — or tap “Skip for now” below the box to link later from your dashboard.");
          return;
        }
        if (parentChildId.trim()) {
          // Format-check only: no signed-in parent account exists yet to send
          // from, so the real request is sent from the Parent Dashboard, which
          // pre-fills this ID (see the sc_pending_child_link stash below).
          const idCheck = validateLinkedId(parentChildId.trim().toUpperCase(), { expected: 'STU' });
          if (!idCheck.valid) { setError(idCheck.message); return; }
        }
      }
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const result = await registerAccount({
          name: name.trim(),
          email: email.trim(),
          password,
          role: entryType === 'institution' ? 'institution_admin' : selectedRole,
          accountType: entryType,
          targetExam,
          institutionName: entryType === 'institution' ? instName.trim() : undefined,
        });

        if (!result.ok) {
          // Already registered: route to the login tab with the message kept,
          // instead of stranding them on signup (no code is ever mailed for an
          // already-confirmed account).
          if (result.accountExists) setMode('login');
          setError(result.error || 'Something went wrong. Please try again.');
          return;
        }

        // Signup worked: stash the child ID (if any) so the Parent Dashboard
        // link box pre-fills it — the request itself needs the fresh account.
        if (selectedRole === 'parent' && parentChildId.trim()) {
          try {
            localStorage.setItem('sc_pending_child_link', parentChildId.trim().toUpperCase());
            // NH8: no setParentMsg here — the signup form unmounts immediately
            // and the confirmation lives on the verify screen above instead.
          } catch { /* private mode: parent can retype the ID */ }
        }

        // Enforce mandatory email verification
        if (result.needsConfirmation) {
          // alreadyPending: this email's FIRST signup is still unconfirmed —
          // keep ITS credentials (the retry's password was never registered,
          // so overwriting would break the auto-sign-in after confirming).
          if (!result.alreadyPending) {
            // Remember the credentials so THIS device can sign itself in the
            // moment the link is confirmed elsewhere (see the polling effect).
            pendingCredsRef.current = { email: email.trim(), password };
          }
          if (result.devOtp) setDevOtp(result.devOtp);
          setMode('verify_email');
          setCrossDeviceStatus('idle');
          setCrossDeviceSeconds(0);
          setResendCooldown(45);
          // Say what actually happened. The flat "check your email" line left a
          // visitor staring at an inbox when NO channel had produced a mail (or
          // when the code was sitting on this very screen).
          setSuccessMsg(
            result.devOtp
              ? 'Account created. Code neeche screen par diya gaya hai — use karke confirm karein.'
              : result.otpMail === 'none'
                ? 'Account created — but the confirmation email could not be sent just yet. Tap "Resend code" below.'
                : result.message || result.error || 'Account created! A 6-digit code is on its way to your email.'
          );
          return;
        }
        done();
      } else {
        setRememberMe(rememberMe);
        const result = await loginAccount(email.trim(), password);

        if (!result.ok) {
          // If sign-in is blocked due to unverified email, transition to verify_email
          if (result.needsConfirmation) {
            pendingCredsRef.current = { email: email.trim(), password };
            if (result.devOtp) setDevOtp(result.devOtp);
            setMode('verify_email');
            setCrossDeviceStatus('idle');
            setCrossDeviceSeconds(0);
            setResendCooldown(45);
            setError(result.error || 'Email verification is mandatory before accessing your dashboard.');
            return;
          }
          setError(result.error || 'Something went wrong. Please try again.');
          return;
        }
        done();
      }
    } finally {
      setLoading(false);
    }
  };

  // 2. Request Password Reset (Send OTP)
  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return setError('Please enter your registered email address.');
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) return setError('Please enter a valid email address.');

    setLoading(true);
    try {
      const res = await requestPasswordReset(cleanEmail);
      if (!res.ok) {
        setError(res.error || 'Could not send reset code.');
        return;
      }

      setSuccessMsg(res.message || `A verification code has been sent to ${cleanEmail}.`);
      if (res.devOtp) {
        setDevOtp(res.devOtp);
      }
      setResendCooldown(45);
      setMode('reset');
    } catch (err: any) {
      setError(err?.message || 'Failed to request password reset.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Confirm Password Reset (Verify OTP & Set New Password)
  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    if (!cleanOtp) return setError('Please enter the 6-digit verification code.');
    if (cleanOtp.length < 6) return setError('The code must be 6 digits.');
    if (!newPassword) return setError('Please enter your new password.');
    // Same single policy the server enforces (validatePassword: 8+ chars with a
    // letter and a digit) — the old `length < 6` check let weak passwords past
    // the form only to be rejected by /api/auth/reset-password.
    const resetPwCheck = validatePassword(newPassword);
    if (!resetPwCheck.valid) return setError(resetPwCheck.message);
    if (newPassword !== confirmNewPassword) return setError('Passwords do not match.');

    setLoading(true);
    try {
      const res = await confirmPasswordReset(cleanEmail, cleanOtp, newPassword);
      if (!res.ok) {
        setError(res.error || 'Failed to reset password.');
        return;
      }

      setSuccessMsg('Your password has been reset successfully! Please sign in with your new password.');
      setPassword(newPassword);
      setTimeout(() => {
        setMode('login');
        setSuccessMsg('Password updated! Sign in with your new password below.');
      }, 1800);
    } catch (err: any) {
      setError(err?.message || 'Failed to complete reset.');
    } finally {
      setLoading(false);
    }
  };

  // 4. Request Login OTP (SMS or Email)
  const handleSendLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setOtpSmsDeadEnd(false);

    const id = otpIdentifier.trim();
    if (!id) {
      return setError(otpChannel === 'email' ? 'Please enter your email address.' : 'Please enter your 10-digit mobile number.');
    }

    setLoading(true);
    try {
      const res = await requestLoginOtp(id, otpChannel);
      if (!res.ok) {
        setOtpSmsDeadEnd(otpChannel === 'phone' && res.smsUnavailable === true);
        setError(res.error || 'Failed to send login code.');
        return;
      }

      setOtpSent(true);
      setResendCooldown(45);
      setSuccessMsg(res.message || 'Login code dispatched successfully.');
      if (res.devOtp) {
        setDevLoginOtp(res.devOtp);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not send login code.');
    } finally {
      setLoading(false);
    }
  };

  // 5. Verify Login OTP and sign in
  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const id = otpIdentifier.trim();
    const code = otpLoginCode.trim();
    if (!code || code.length < 6) {
      return setError('Please enter the full 6-digit login code.');
    }

    setRememberMe(rememberMe);
    setLoading(true);
    try {
      const res = await verifyLoginOtp(id, code, otpChannel);
      if (!res.ok) {
        setError(res.error || 'Invalid or expired login code.');
        return;
      }

      // A3.2/B1: sign in as the account the server matched (not a fresh profile).
      applyAuthResult(res);

      setSuccessMsg('Authentication verified! Loading your dashboard...');
      setTimeout(() => {
        done();
      }, 400);
    } catch (err: any) {
      setError(err?.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  // 6. Verify Email OTP (Mandatory Verification)
  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();
    const code = emailVerifyCode.trim();
    if (!code || code.length < 6) {
      return setError('Please enter the 6-digit confirmation code from your email.');
    }

    setLoading(true);
    try {
      const res = await verifyEmailOtp(cleanEmail, code);
      if (!res.ok) {
        setError(res.error || 'Invalid confirmation code. Please check your email or resend code.');
        return;
      }

      // B1/B3: the verified profile must become the app's current user, otherwise
      // the Welcome screen (and every dashboard) keeps showing the demo identity.
      applyAuthResult(res);

      setSuccessMsg('Email successfully verified! Redirecting to dashboard...');
      setTimeout(() => {
        done();
      }, 600);
    } catch (err: any) {
      setError(err?.message || 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  // Check if email link was clicked
  const handleCheckEmailLinkConfirmed = async () => {
    setCheckingEmailStatus(true);
    setError('');
    try {
      // 1) Same-device case: the link was opened in THIS browser.
      const res = await checkEmailConfirmedStatus(email);
      if (res.confirmed) {
        if (res.user) {
          applyAuthResult({ ok: true, user: res.user });
          setSuccessMsg('Email verified! Opening your dashboard...');
          setTimeout(() => done(), 500);
          return;
        }
        await finishVerificationOnThisDevice();
        return;
      }

      // 2) Cross-device case: the link was opened on another device (phone), so
      //    this browser has no session. Ask the backend about the ACCOUNT.
      const target = (pendingCredsRef.current?.email || email).trim();
      const server = await checkEmailVerifiedOnServer(target);
      if (server.available && server.verified) {
        await finishVerificationOnThisDevice();
        return;
      }

      setError(
        server.available
          ? 'Email not confirmed yet. Open the confirmation link in your email, or enter the 6-digit code below.'
          : 'Could not check automatically. Enter the 6-digit code from your email below.'
      );
    } catch {
      setError('Could not verify status. Please enter the 6-digit code sent to your email.');
    } finally {
      setCheckingEmailStatus(false);
    }
  };

  // Resend verification email
  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setError('');
    setLoading(true);
    try {
      const res = await resendVerificationEmail(email);
      setResendCooldown(45);
      if (res.devOtp) setDevOtp(res.devOtp);
      setSuccessMsg(res.message || `Verification instructions resent to ${email}.`);
    } catch (err: any) {
      setError(err?.message || 'Could not resend email.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setRememberMe(rememberMe);
    setError('');
    setSuccessMsg('');
    try {
      const result = await loginWithGoogle();
      if (!result.ok && result.error) setError(result.error);
      else done();
    } finally {
      setGoogleLoading(false);
    }
  };

  const wrapCls = compact ? 'space-y-3 text-sm' : 'space-y-3 text-sm';

  // =========================================================================
  // VIEW: MANDATORY EMAIL VERIFICATION STEP
  // =========================================================================
  if (mode === 'verify_email') {
    return (
      <div className="space-y-4 animate-fadeIn">
        <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
          <button
            type="button"
            onClick={() => { resetForm(); setMode('login'); }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Back to Sign In"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Verify Your Email
            </h2>
            <p className="text-xs text-slate-400 truncate max-w-[240px]">
              Mandatory security verification for {email}
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-500/30 text-blue-200 text-xs space-y-2">
          <div className="flex items-start gap-2">
            <Mail className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              We dispatched a verification code and link to <strong>{email}</strong>. Please confirm your email address before accessing your {selectedRole === 'parent' ? 'Parent Mirror' : selectedRole === 'teacher' ? 'teacher' : 'student'} portal.
            </p>
          </div>
        </div>

        {/* NH8: the "Child ID saved" confirmation used to be set on the signup
            form a split-second before this screen replaced it, so no parent
            ever saw it. It now lives here — the screen they actually wait on. */}
        {selectedRole === 'parent' && parentChildId.trim() && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs leading-relaxed">
            Child ID <strong className="font-mono">{parentChildId.trim().toUpperCase()}</strong> saved — after
            verifying, press <strong>Link ID</strong> on your Parent Mirror dashboard to send the request.
          </div>
        )}

        {devOtp && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between gap-2">
            <span>
              {isDevPanelEnabled()
                ? 'Demo inbox — no real email is sent here. Your code:'
                : 'No email could be delivered in this session. Your code:'}
            </span>
            <button
              type="button"
              onClick={() => setEmailVerifyCode(devOtp)}
              title="Tap to fill the code"
              className="font-mono tracking-[0.3em] text-sm font-bold text-amber-100 hover:text-white shrink-0"
            >
              {devOtp}
            </button>
          </div>
        )}

        <form onSubmit={handleVerifyEmail} className={wrapCls}>
          <div>
            <label className="block text-slate-400 mb-1 text-xs">Enter 6-Digit Email Code</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input aria-label="6-digit verification code"
                type="text"
                placeholder="123456"
                value={emailVerifyCode}
                maxLength={6}
                onChange={(e) => setEmailVerifyCode(e.target.value.replace(/\D/g, ''))}
                className={inputCls + ' pl-9 font-mono tracking-widest text-center text-base font-bold'}
                autoFocus
                required
              />
            </div>
          </div>

          {error && (
            <div className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
              {displayError(error)}
            </div>
          )}

          {successMsg && (
            <div className="py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{displayError(successMsg, NOTICE_OK)}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm shadow-md shadow-emerald-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying code…
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Verify &amp; Unlock Dashboard</span>
              </>
            )}
          </button>

          {/* Live cross-device watcher status */}
          {crossDeviceStatus === 'watching' && (
            <div className="flex items-center gap-2 rounded-lg bg-blue-950/30 border border-blue-800/40 px-3 py-2.5 text-[11px] text-blue-200">
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-blue-400" />
              <span>
                Waiting for you to confirm on your other device…
                {crossDeviceSeconds > 0 && <span className="text-blue-400"> ({crossDeviceSeconds}s)</span>}
                <br />
                <span className="text-slate-400">
                  This screen will sign you in automatically — no need to come back here.
                </span>
              </span>
            </div>
          )}

          {crossDeviceStatus === 'completing' && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-950/30 border border-emerald-700/40 px-3 py-2.5 text-[11px] text-emerald-200">
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-emerald-400" />
              <span>Email confirmed! Signing you in on this device…</span>
            </div>
          )}

          {crossDeviceStatus === 'timedout' && (
            <div className="flex items-center gap-2 rounded-lg bg-slate-800/60 border border-slate-700 px-3 py-2.5 text-[11px] text-slate-300">
              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span>
                Still waiting on the email link. Use the 6-digit code below, or press the
                button underneath once you have opened the link.
              </span>
            </div>
          )}

          {crossDeviceStatus === 'unsupported' && (
            <div className="flex items-center gap-2 rounded-lg bg-slate-800/60 border border-slate-700 px-3 py-2.5 text-[11px] text-slate-300">
              <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span>
                Automatic detection is unavailable right now — enter the 6-digit code from
                your email, or press the button below after opening the link.
              </span>
            </div>
          )}

          {/* Alternate verification option: Clicked link in email */}
          <button
            type="button"
            disabled={checkingEmailStatus}
            onClick={handleCheckEmailLinkConfirmed}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition flex items-center justify-center gap-1.5"
          >
            {checkingEmailStatus ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                <span>Checking confirmation status…</span>
              </>
            ) : (
              <>
                <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                <span>I've clicked the link in my email</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-xs pt-2">
            <button
              type="button"
              disabled={resendCooldown > 0 || loading}
              onClick={handleResendVerification}
              className="text-slate-400 hover:text-cyan-400 transition flex items-center gap-1 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {resendCooldown > 0 ? `Resend email in ${resendCooldown}s` : 'Resend Verification Email'}
            </button>
            <button
              type="button"
              onClick={() => { resetForm(); setMode('login'); }}
              className="text-blue-400 hover:underline"
            >
              Sign in with another account
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // VIEW: OTP-BASED LOGIN (SMS or Email)
  // =========================================================================
  if (mode === 'otp_login') {
    // A real SMS provider means the provider sends and verifies the code, so the
    // shared (server-generated, dev-code) form below does not apply. PhoneOtpForm
    // owns that flow, including the invisible reCAPTCHA container Firebase needs.
    if (otpChannel === 'phone' && phoneProvider) {
      return (
        <div className="space-y-4 animate-fadeIn">
          <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
            <button
              type="button"
              onClick={() => { resetForm(); setMode('login'); }}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title="Back to Password Sign In"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-cyan-400" />
                Sign In with Mobile OTP
              </h2>
              <p className="text-xs text-slate-400">
                {isDevPanelEnabled()
                  ? `A 6-digit code, sent by ${phoneProvider === 'supabase' ? 'Supabase' : phoneProvider === 'server' ? 'Server SMS' : 'Firebase'} — no password to reset`
                  : 'A 6-digit code, sent to your mobile number — no password needed'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-slate-800 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setOtpChannel('email'); setOtpIdentifier(''); setOtpSmsDeadEnd(false); }}
              className="py-2 rounded-lg flex items-center justify-center gap-1.5 text-slate-400 hover:text-slate-200 transition"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email OTP</span>
            </button>
            <button
              type="button"
              aria-current="true"
              disabled
              className="py-2 rounded-lg flex items-center justify-center gap-1.5 bg-blue-600 text-white font-bold cursor-default"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile / SMS OTP</span>
            </button>
          </div>

          <PhoneOtpForm compact initialPhone={otpIdentifier} onSuccess={() => done()} />
        </div>
      );
    }

    return (
      <div className="space-y-4 animate-fadeIn">
        <div className="flex items-center gap-2 pb-1 border-b border-slate-800">
          <button
            type="button"
            onClick={() => { resetForm(); setMode('login'); }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Back to Password Sign In"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-cyan-400" />
              Sign In with OTP
            </h2>
            <p className="text-xs text-slate-400">Passwordless fast authentication</p>
          </div>
        </div>

        {/* Channel selector (Email vs SMS) */}
        {!otpSent && (
          <div className="grid grid-cols-2 gap-2 bg-slate-800 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setOtpChannel('email'); setOtpIdentifier(''); setOtpSmsDeadEnd(false); }}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                otpChannel === 'email' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email OTP</span>
            </button>
            <button
              type="button"
              onClick={() => { setOtpChannel('phone'); setOtpIdentifier(''); }}
              className={`py-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                otpChannel === 'phone' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile / SMS OTP</span>
            </button>
          </div>
        )}

        {/* Sandbox Dev Code Auto-fill */}
        {devLoginOtp && (
          <div className="p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/40 text-cyan-200 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                Dev OTP: <strong className="font-mono text-sm tracking-widest text-white">{devLoginOtp}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOtpLoginCode(devLoginOtp)}
              className="px-2 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[10px] transition"
            >
              Auto-fill
            </button>
          </div>
        )}

        {!otpSent ? (
          <form onSubmit={handleSendLoginOtp} className={wrapCls}>
            <div>
              <label className="block text-slate-400 mb-1 text-xs">
                {otpChannel === 'email' ? 'Registered Email Address' : '10-Digit Mobile Number'}
              </label>
              <div className="relative">
                {otpChannel === 'email' ? (
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                ) : (
                  <Smartphone className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                )}
                <input
                  aria-label={otpChannel === 'email' ? 'Email for verification' : 'Mobile number for verification'}
                  type={otpChannel === 'email' ? 'email' : 'tel'}
                  placeholder={otpChannel === 'email' ? 'name@school.edu' : '9876543210'}
                  value={otpIdentifier}
                  onChange={(e) => setOtpIdentifier(e.target.value)}
                  className={inputCls + ' pl-9'}
                  autoFocus
                  required
                />
              </div>
            </div>

            {error && (
              <div className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
                {displayError(error)}
              </div>
            )}

            {/* Server's "no SMS channel on this deployment" answer → show the
                owner setup guide; a retry alone would never succeed. */}
            {otpChannel === 'phone' && otpSmsDeadEnd && <SmsOwnerSetup />}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sending login code…
                </>
              ) : (
                <>
                  <span>Send One-Time Code</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => { resetForm(); setMode('login'); }}
                className="text-xs text-slate-400 hover:text-slate-200 transition"
              >
                Prefer password? <span className="text-blue-400 font-semibold">Sign in with password</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerifyLoginOtp} className={wrapCls}>
            <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-300 text-xs flex items-center justify-between">
              <span className="truncate max-w-[220px]">Code sent to <strong>{otpIdentifier}</strong></span>
              <button
                type="button"
                onClick={() => { setOtpSent(false); setOtpLoginCode(''); }}
                className="text-cyan-400 hover:underline text-[11px]"
              >
                Change
              </button>
            </div>

            {otpChannel === 'email' && (
              // Deliverability, said plainly: the code may be sitting in Spam
              // (Supabase's shared sender and a fresh domain both land there),
              // and nobody should be stuck on an inbox that already holds it.
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Not in your inbox within a minute? Check the <strong>Spam / Junk</strong> folder.
                Google sign-in and your password work as well — no code needed.
              </p>
            )}

            <div>
              <label className="block text-slate-400 mb-1 text-xs">6-Digit One-Time Code</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input aria-label="6-digit verification code"
                  type="text"
                  placeholder="123456"
                  value={otpLoginCode}
                  maxLength={6}
                  onChange={(e) => setOtpLoginCode(e.target.value.replace(/\D/g, ''))}
                  className={inputCls + ' pl-9 font-mono tracking-widest text-center text-base font-bold'}
                  autoFocus
                  required
                />
              </div>
            </div>

            {error && (
              <div className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
                {displayError(error)}
              </div>
            )}

            {successMsg && (
              <div className="py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{displayError(successMsg, NOTICE_OK)}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying code…
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verify Code &amp; Sign In</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={handleSendLoginOtp}
                className="text-slate-400 hover:text-cyan-400 transition flex items-center gap-1 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Code'}
              </button>
              <button
                type="button"
                onClick={() => { resetForm(); setMode('login'); }}
                className="text-blue-400 hover:underline"
              >
                Back to Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW: FORGOT PASSWORD (Enter Email)
  // =========================================================================
  if (mode === 'forgot') {
    return (
      <div className="space-y-4 animate-fadeIn">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { resetForm(); setMode('login'); }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Back to Sign In"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-cyan-400" />
              Reset Password
            </h2>
            <p className="text-xs text-slate-400">We'll send a 6-digit verification code to your email</p>
          </div>
        </div>

        <form onSubmit={handleRequestReset} className={wrapCls}>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input aria-label="Enter your registered email"
              type="email"
              placeholder="Enter your registered email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls + ' pl-9'}
              autoFocus
              required
            />
          </div>

          {error && (
            <div className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
              {displayError(error)}
            </div>
          )}

          {successMsg && (
            <div className="py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{displayError(successMsg, NOTICE_OK)}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending verification code…
              </>
            ) : (
              <>
                <span>Send Reset Code</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => { resetForm(); setMode('login'); }}
              className="text-xs text-slate-400 hover:text-slate-200 transition"
            >
              Remember your password? <span className="text-blue-400 font-semibold">Sign In</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // VIEW: VERIFY RESET OTP & SET NEW PASSWORD
  // =========================================================================
  if (mode === 'reset') {
    return (
      <div className="space-y-4 animate-fadeIn">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('forgot')}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title="Change email"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Set New Password
              </h2>
              <p className="text-[11px] text-slate-400 truncate max-w-[220px]">For {email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMode('forgot')}
            className="text-[11px] text-cyan-400 hover:underline"
          >
            Change Email
          </button>
        </div>

        {/* Sandbox Dev OTP Helper — only ever populated when the server has no
            email provider (never in production); the "sandbox" framing stays
            behind the dev gate so a real user just sees their code. */}
        {devOtp && (
          <div className="p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/40 text-cyan-200 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                {isDevPanelEnabled() ? 'Verification Code: ' : 'Your code: '}
                <strong className="font-mono text-sm tracking-widest text-white">{devOtp}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOtp(devOtp)}
              className="px-2 py-1 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[10px] transition"
            >
              Auto-fill
            </button>
          </div>
        )}

        <form onSubmit={handleConfirmReset} className={wrapCls}>
          <div>
            <label className="block text-slate-400 mb-1 text-xs">6-Digit Verification Code</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input aria-label="6-digit verification code"
                type="text"
                placeholder="123456"
                value={otp}
                maxLength={6}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className={inputCls + ' pl-9 font-mono tracking-widest text-center text-base font-bold'}
                autoFocus
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 mb-1 text-xs">New Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input aria-label="New password (min 8 chars, letter + number)"
                type={showPassword ? 'text' : 'password'}
                placeholder="New password (min 8 chars, letter + number)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputCls + ' pl-9 pr-10'}
                required
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="auth-form-field-1" className="block text-slate-400 mb-1 text-xs">Confirm New Password</label>
            <input id="auth-form-field-1"
              type={showPassword ? 'text' : 'password'}
              placeholder="Confirm new password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              className={inputCls}
              required
            />
          </div>

          {error && (
            <div className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
              {displayError(error)}
            </div>
          )}

          {successMsg && (
            <div className="py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{displayError(successMsg, NOTICE_OK)}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm shadow-md shadow-emerald-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Updating password…
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Save New Password &amp; Sign In</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              disabled={resendCooldown > 0 || loading}
              onClick={handleRequestReset}
              className="text-slate-400 hover:text-cyan-400 transition flex items-center gap-1 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Code'}
            </button>
            <button
              type="button"
              onClick={() => { resetForm(); setMode('login'); }}
              className="text-blue-400 hover:underline"
            >
              Back to Sign In
            </button>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // VIEW: MAIN SIGN IN & CREATE ACCOUNT
  // =========================================================================
  return (
    <>
      {/* Continue with Google */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={googleLoading}
        className="w-full py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-sm font-bold flex items-center justify-center gap-2 border border-slate-200 transition disabled:opacity-60 shadow-sm"
      >
        {googleLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Redirecting to Google…
          </>
        ) : (
          <>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
              <path fill="#4CAF50" d="M24 44c5.4 0 10.3-2.2 13.8-5.6l-6.4-5.4c-2.1 1.7-4.8 2.7-7.4 2.7-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.6 39.6 16.2 44 24 44z"/>
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.5l6.4 5.4C37.1 39.6 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
            </svg>
            Continue with Google
          </>
        )}
      </button>

      {/* Divider */}
      <div className="flex items-center gap-3 text-[11px] text-slate-500">
        <span className="flex-1 h-px bg-slate-800" />
        or
        <span className="flex-1 h-px bg-slate-800" />
      </div>

      {/* Login / Sign up toggle */}
      <div className="grid grid-cols-2 gap-2 bg-slate-800 p-1 rounded-xl text-xs font-bold">
        <button
          type="button"
          onClick={() => { setError(''); setSuccessMsg(''); setMode('signup'); }}
          className={`py-2 rounded-lg transition ${mode === 'signup' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Create Account
        </button>
        <button
          type="button"
          onClick={() => { setError(''); setSuccessMsg(''); setMode('login'); }}
          className={`py-2 rounded-lg transition ${mode === 'login' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Sign In
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className={wrapCls}>
        {mode === 'signup' && (
          <>
            {/* Entry type */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEntryType('independent')}
                className={`py-2 rounded-xl border text-xs transition ${
                  entryType === 'independent' ? 'bg-blue-600/20 border-blue-500 text-white font-bold' : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                <Users className="w-4 h-4 mx-auto mb-1 text-blue-400" />
                <span className="block font-bold">Independent</span>
              </button>
              <button
                type="button"
                onClick={() => setEntryType('institution')}
                className={`py-2 rounded-xl border text-xs transition ${
                  entryType === 'institution' ? 'bg-amber-600/20 border-amber-500 text-white font-bold' : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                <Building2 className="w-4 h-4 mx-auto mb-1 text-amber-400" />
                <span className="block font-bold">Institution</span>
              </button>
            </div>

            {entryType === 'independent' ? (
              <div>
                <label className="block text-slate-400 mb-1 text-xs">Your Role</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['student', 'parent', 'teacher'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRole(r)}
                      className={`py-2 rounded-lg border capitalize font-semibold text-xs transition ${
                        selectedRole === r ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <input aria-label="Institution Name (e.g. Delhi Public School)"
                type="text"
                placeholder="Institution Name (e.g. Delhi Public School)"
                value={instName}
                onChange={(e) => setInstName(e.target.value)}
                className={inputCls}
                required
              />
            )}

            {entryType === 'independent' && (
              <input aria-label="Full Name"
                type="text"
                maxLength={80}
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
                autoComplete="name"
                required
              />
            )}

            {/* Student: target exam */}
            {entryType === 'independent' && selectedRole === 'student' && (
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1" htmlFor="af-exam">
                  Target exam
                </label>
                <ExamTrackPicker id="af-exam" value={targetExam} onChange={setTargetExam} />
              </div>
            )}

            {/* Teacher: subject, qualifications, experience */}
            {entryType === 'independent' && selectedRole === 'teacher' && (
              <>
                <select aria-label="Teaching subject" value={teacherSubject} onChange={(e) => setTeacherSubject(e.target.value)} className={inputCls}>
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Biology">Biology</option>
                </select>
                <input aria-label="Qualifications (e.g. M.Sc Physics, B.Ed)" type="text" placeholder="Qualifications (e.g. M.Sc Physics, B.Ed)" value={teacherQual} onChange={(e) => setTeacherQual(e.target.value)} className={inputCls} />
                <input aria-label="Experience (e.g. 6 years teaching JEE)" type="text" placeholder="Experience (e.g. 6 years teaching JEE)" value={teacherExp} onChange={(e) => setTeacherExp(e.target.value)} className={inputCls} />
              </>
            )}

            {/* Parent: add child by unique ID (link request). NH7: entry-type
                independent — institution-entry parents get the same box (the
                validation + dashboard stash below never depended on entryType). */}
            {selectedRole === 'parent' && (
              <div className="space-y-1.5">
                <div className="relative">
                  <Hash className="w-4 h-4 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input aria-label="Add child by ID (e.g. SC-STU-4821)"
                    type="text"
                    placeholder="Add child by ID (e.g. SC-STU-4821)"
                    value={parentChildId}
                    onChange={(e) => { setParentChildId(e.target.value); setChildIdSkipped(false); }}
                    className={inputCls + ' pl-9'}
                  />
                </div>
                <p className="text-[10px] text-slate-500">Saved for now — the request is sent from your dashboard after signup. Your child appears once they accept.</p>
                {!parentChildId.trim() && (
                  childIdSkipped ? (
                    <p className="text-[11px] text-slate-400">Skipped — you can link your child any time from the Parent Mirror dashboard.</p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setChildIdSkipped(true); setError(''); }}
                      className="text-[11px] text-blue-400 hover:text-blue-300 font-semibold"
                    >
                      Skip for now — I’ll link my child later
                    </button>
                  )
                )}
              </div>
            )}
          </>
        )}

        {/* Shared credentials */}
        <div className="relative">
          <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input aria-label="Email address"
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls + ' pl-9'}
            autoComplete="email"
            required
          />
        </div>

        <div className="relative">
          <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input aria-label="Password (min 8 chars, letter + number)"
            type={showPassword ? 'text' : 'password'}
            placeholder="Password (min 8 chars, letter + number)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls + ' pl-9 pr-10'}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            required
          />
          <button
            type="button"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        {/* Action options for Sign-In mode */}
        {mode === 'login' && (
          <label className="flex items-center gap-2 text-xs text-slate-300 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded accent-blue-600"
            />
            Remember me on this device
          </label>
        )}

        {mode === 'login' && (
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => { resetForm(); setMode('otp_login'); }}
              className="text-cyan-400 hover:text-cyan-300 transition font-semibold flex items-center gap-1"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Login with OTP</span>
            </button>
            <button
              type="button"
              onClick={() => { setError(''); setSuccessMsg(''); setMode('forgot'); }}
              className="text-slate-400 hover:text-slate-200 transition font-medium flex items-center gap-1"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Forgot password?</span>
            </button>
          </div>
        )}

        {mode === 'signup' && (
          <input aria-label="Confirm password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Confirm password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputCls}
            autoComplete="new-password"
            required
          />
        )}

        {/* Error */}
        {error && (
          <div className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
            {displayError(error)}
          </div>
        )}

        {/* Success */}
        {successMsg && (
          <div className="py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{displayError(successMsg, NOTICE_OK)}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {mode === 'signup' ? 'Creating account…' : 'Signing in…'}
            </>
          ) : (
            <>
              <span>{mode === 'signup' ? 'Create Account' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {mode === 'login' && (
          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={() => { resetForm(); setMode('otp_login'); }}
              className="text-xs text-slate-400 hover:text-slate-200 transition inline-flex items-center gap-1.5"
            >
              <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
              <span>Don't want to type your password? <strong>Use SMS or Email OTP</strong></span>
            </button>
          </div>
        )}
      </form>
    </>
  );
};
