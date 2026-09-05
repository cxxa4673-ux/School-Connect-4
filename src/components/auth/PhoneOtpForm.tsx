import React from 'react';
import { useApp } from '../../context/AppContext';
import { usePhoneOtp } from '../../lib/usePhoneOtp';
import type { PhoneOtpVerifyResult } from '../../services/phoneAuthService';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';

/**
 * Mobile number sign-in / sign-up with a one-time SMS code.
 *
 * Mounted by AuthForm for the "Mobile / SMS OTP" channel whenever a phone
 * provider is configured (Supabase Phone or Firebase). Both providers deliver
 * the code themselves, so this panel only ever handles: the number, the code,
 * and the resulting session.
 *
 * Two things the markup must keep:
 *   - `<div id="recaptcha-container">` — Firebase renders its invisible
 *     challenge here. It must exist BEFORE the verifier is constructed, which is
 *     why it lives in this component rather than in index.html (the panel can be
 *     mounted long after first paint).
 *   - `role="alert"` / `role="status"` on the two messages, so a screen reader
 *     announces "code sent" and "wrong code" instead of the button silently
 *     flipping back to enabled.
 */

const inputCls =
  'w-full bg-slate-800 border border-slate-700 rounded-lg py-2.5 px-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/60 transition';

const COUNTRY_CODES = ['+91', '+1', '+44', '+61', '+971', '+65'];

export const PhoneOtpForm: React.FC<{
  /** Called after the session is applied, so the parent can close/redirect. */
  onSuccess?: () => void;
  onBack?: () => void;
  initialPhone?: string;
  compact?: boolean;
}> = ({ onSuccess, onBack, initialPhone, compact }) => {
  const { applyAuthResult } = useApp();

  // The hook owns the state machine; this component only maps it to controls.
  const otp = usePhoneOtp({
    initialPhone,
    onSuccess: async (result: PhoneOtpVerifyResult) => {
      if (result.ok && result.user) {
        // Same entry point a password login uses, so profile hydration,
        // onboarding state and analytics behave identically for phone users.
        applyAuthResult(result);
        onSuccess?.();
      }
    },
  });

  const [country, setCountry] = React.useState('+91');
  const [touched, setTouched] = React.useState(false);

  const stage = otp.status === 'sent' || otp.status === 'signed-in' ? 'code' : 'phone';
  const providerLabel =
    otp.provider === 'supabase'
      ? 'Supabase SMS'
      : otp.provider === 'firebase'
      ? 'Firebase SMS · reCAPTCHA'
      : 'No SMS provider';

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    await otp.send();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    await otp.verify();
  };

  return (
    <div className="space-y-4">
      {/* Invisible reCAPTCHA host — required by firebase/auth RecaptchaVerifier. */}
      <div id="recaptcha-container" aria-hidden="true" className="hidden" />

      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          {providerLabel}
        </span>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Other ways to sign in
          </button>
        )}
      </div>

      {stage === 'phone' ? (
        <form onSubmit={handleSend} className="space-y-3">
          <div>
            <label htmlFor="phone-otp-number" className="block text-slate-400 mb-1 text-xs">
              Mobile number
            </label>
            <div className="flex gap-2">
              <select
                aria-label="Country code"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                {COUNTRY_CODES.map((cc) => (
                  <option key={cc} value={cc}>
                    {cc}
                  </option>
                ))}
              </select>
              <div className="relative flex-1">
                <Smartphone className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="phone-otp-number"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={otp.phone}
                  onChange={(e) => otp.setPhone(e.target.value)}
                  onBlur={() => setTouched(true)}
                  className={`${inputCls} pl-9`}
                  aria-invalid={touched && Boolean(otp.error) ? 'true' : 'false'}
                  aria-describedby={otp.error ? 'phone-otp-error' : undefined}
                  autoFocus={!compact}
                  required
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              We text a 6-digit code. The number is only used to sign you in — an unknown number
              creates an account for it.
            </p>
          </div>

          {otp.error && (
            <div
              id="phone-otp-error"
              role="alert"
              className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs"
            >
              {otp.error}
            </div>
          )}

          <button
            type="submit"
            disabled={otp.isBusy}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {otp.isBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending code…
              </>
            ) : (
              <>
                <span>Send one-time code</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="space-y-3">
          <div className="p-2 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-300 text-xs flex items-center justify-between gap-2">
            <span className="truncate">
              Code sent to <strong>{otp.sentTo || (otp.phone.startsWith('+') ? otp.phone : `${country}${otp.phone.replace(/\D/g, '')}`)}</strong>
            </span>
            <button
              type="button"
              onClick={otp.reset}
              className="text-cyan-400 hover:underline text-[11px] shrink-0"
            >
              Use a different number
            </button>
          </div>

          <div>
            <label htmlFor="phone-otp-code" className="block text-slate-400 mb-1 text-xs">
              6-digit code
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="phone-otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="••••••"
                value={otp.code}
                onChange={(e) => otp.setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${inputCls} pl-9 font-mono tracking-[0.5em] text-center text-base font-bold`}
                aria-describedby={otp.error ? 'phone-otp-code-error' : undefined}
                autoFocus
                required
              />
            </div>
          </div>

          {otp.error && (
            <div
              id="phone-otp-code-error"
              role="alert"
              className="py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs"
            >
              {otp.error}
            </div>
          )}

          {otp.status === 'signed-in' && (
            <div
              role="status"
              className="py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {otp.message}
            </div>
          )}

          <button
            type="submit"
            disabled={!otp.canSubmitCode}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm shadow-md shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {otp.status === 'verifying' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying…
              </>
            ) : (
              <span>Verify &amp; sign in</span>
            )}
          </button>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <button
              type="button"
              onClick={() => void otp.send()}
              disabled={otp.isBusy || otp.cooldownSec > 0}
              className="flex items-center gap-1 text-cyan-400 hover:underline disabled:text-slate-500 disabled:no-underline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {otp.cooldownSec > 0 ? `Resend code in ${otp.cooldownSec}s` : 'Resend code'}
            </button>
            <span>Codes expire in 10 minutes</span>
          </div>
        </form>
      )}

      <AuthErrorNote error={otp.error} />
    </div>
  );
};

/**
 * Turns the provider's raw code into the setting that would fix it, when we know
 * the mapping. A bare `auth/invalid-api-key` is not actionable for whoever is
 * deploying this, so the sentence has to name the env var.
 */
const AuthErrorNote: React.FC<{ error: string }> = ({ error }) => {
  if (!error || !/VITE_FIREBASE|FIREBASE_PROJECT_ID|Providers/i.test(error)) return null;
  return (
    <p className="text-[11px] text-amber-300/90 leading-relaxed">
      This is a configuration gap on this deployment, not a problem with the number. Fix it in
      <code className="px-1 rounded bg-slate-800 text-amber-200">.env</code> (see
      <code className="px-1 ml-1 mr-1 rounded bg-slate-800 text-amber-200">.env.example</code>),
      then restart <code className="px-1 rounded bg-slate-800 text-amber-200">npm run dev</code> —
      Vite only reads env vars at startup.
    </p>
  );
};

export default PhoneOtpForm;
