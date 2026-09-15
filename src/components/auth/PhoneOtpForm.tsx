import React from 'react';
import { useApp } from '../../context/AppContext';
import { usePhoneOtp } from '../../lib/usePhoneOtp';
import type { PhoneOtpVerifyResult } from '../../services/phoneAuthService';
import { setPhoneOtpProviderPreference } from '../../services/authService';
import { isServerSmsAvailable } from '../../lib/config';
import { isDevPanelEnabled } from '../../lib/devPanel';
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
import { displayError, SMS_UNAVAILABLE } from '../../lib/userFacingError';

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

const COUNTRY_CODES = ['+91', '+1', '+44', '+61', '+971', '+65'];

/**
 * Two skins: `dark` for the in-app surfaces (AuthForm / AuthModal on slate
 * cards) and `light` for the ivory split-screen login card, whose palette is
 * fixed by the approved auth design and does not follow the theme toggle.
 */
type PhoneOtpVariant = 'dark' | 'light';

function classesFor(variant: PhoneOtpVariant) {
  const light = variant === 'light';
  return {
    input: light
      ? 'w-full bg-slate-50 border border-slate-200 rounded-lg py-2.5 px-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60 transition'
      : 'w-full bg-slate-800 border border-slate-700 rounded-lg py-2.5 px-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/60 transition',
    label: light ? 'block text-slate-500 mb-1 text-xs font-medium' : 'block text-slate-400 mb-1 text-xs',
    chip: light
      ? 'inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-1 rounded bg-slate-100 border border-slate-200 text-slate-600'
      : 'inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-300',
    back: light ? 'text-[11px] text-slate-500 hover:text-slate-700 flex items-center gap-1' : 'text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1',
    strip: light
      ? 'p-2 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 text-xs flex items-center justify-between gap-2'
      : 'p-2 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-300 text-xs flex items-center justify-between gap-2',
    error: light
      ? 'py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-600 text-xs'
      : 'py-2.5 px-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs',
    status: light
      ? 'py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-700 text-xs flex items-center gap-2'
      : 'py-2.5 px-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2',
    hint: light ? 'text-[11px] text-slate-500 mt-1' : 'text-[11px] text-slate-500 mt-1',
    link: light ? 'text-indigo-600 hover:underline text-[11px] shrink-0' : 'text-cyan-400 hover:underline text-[11px] shrink-0',
    select: light
      ? 'bg-slate-50 border border-slate-200 rounded-lg px-2 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40'
      : 'bg-slate-800 border border-slate-700 rounded-lg px-2 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40',
    icon: light ? 'text-slate-400' : 'text-slate-500',
    foot: light ? 'flex items-center justify-between text-[11px] text-slate-500' : 'flex items-center justify-between text-[11px] text-slate-400',
    resend: light
      ? 'flex items-center gap-1 text-indigo-600 hover:underline disabled:text-slate-400 disabled:no-underline'
      : 'flex items-center gap-1 text-cyan-400 hover:underline disabled:text-slate-500 disabled:no-underline',
  };
}

export const PhoneOtpForm: React.FC<{
  /** Called after the session is applied, so the parent can close/redirect. */
  onSuccess?: () => void;
  onBack?: () => void;
  initialPhone?: string;
  compact?: boolean;
  variant?: PhoneOtpVariant;
}> = ({ onSuccess, onBack, initialPhone, compact, variant = 'dark' }) => {
  const c = classesFor(variant);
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

  /**
   * "SMS nahi aaya" rescue: the pending code went out via the browser-side
   * provider (which may silently not deliver — free-plan blocks, DLT filtering,
   * carrier delays), and the server has its OWN SMS sender configured. Let the
   * user re-send through that channel: the pinning in `sendSmsOtp` routes the
   * next verify against the server too, so the two codes never cross.
   */
  const canResendViaServer =
    (otp.provider === 'firebase' || otp.provider === 'supabase') && isServerSmsAvailable();

  const handleResendViaServer = async () => {
    setPhoneOtpProviderPreference('server');
    const res = await otp.send();
    // The rescue pin is ONE-SHOT: if the server channel also fails, hand the
    // normal provider chain (Firebase → Supabase → server) back to the next
    // retry, instead of leaving the user pinned to a channel that just failed.
    if (!res.ok) setPhoneOtpProviderPreference('auto');
  };

  const stage = otp.status === 'sent' || otp.status === 'signed-in' ? 'code' : 'phone';
  /**
   * The chip beside the heading. A visitor only needs to know the code is real
   * and on its way — WHICH vendor delivers it (and that Firebase's route rides
   * on an invisible reCAPTCHA) is deployment detail, so it stays behind the dev
   * gate and users get plain copy instead.
   */
  const devPanel = isDevPanelEnabled();
  const providerLabel = devPanel
    ? otp.provider === 'supabase'
      ? 'Supabase SMS'
      : otp.provider === 'firebase'
      ? 'Firebase SMS · reCAPTCHA'
      : otp.provider === 'server'
      ? 'Server SMS · OTP'
      : otp.provider === 'local'
      ? 'Demo SMS · local inbox'
      : 'No SMS provider'
    : otp.provider === 'supabase' || otp.provider === 'firebase' || otp.provider === 'server'
    ? 'Secure SMS verification'
    : otp.provider === 'local'
    ? 'Verification code'
    : 'SMS unavailable';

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
        <span className={c.chip}>
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          {providerLabel}
        </span>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className={c.back}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Other ways to sign in
          </button>
        )}
      </div>

      {otp.devOtp && (
        <div
          className={
            variant === 'light'
              ? 'p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs flex items-center justify-between gap-2'
              : 'p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs flex items-center justify-between gap-2'
          }
        >
          <span>
            {devPanel
              ? 'Demo inbox — no real SMS is sent here. Your code:'
              : 'No SMS could be delivered in this session. Your code:'}
          </span>
          <button
            type="button"
            onClick={() => otp.setCode(otp.devOtp)}
            title="Tap to fill the code"
            aria-label={`Fill in the code ${otp.devOtp}`}
            className={`font-mono tracking-[0.3em] text-sm font-bold shrink-0 ${variant === 'light' ? 'hover:text-indigo-900' : 'text-amber-100 hover:text-white'}`}
          >
            {otp.devOtp}
          </button>
        </div>
      )}

      {stage === 'phone' ? (
        <form onSubmit={handleSend} className="space-y-3">
          <div>
            <label htmlFor="phone-otp-number" className={c.label}>
              Mobile number
            </label>
            <div className="flex gap-2">
              <select
                aria-label="Country code"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className={c.select}
              >
                {COUNTRY_CODES.map((cc) => (
                  <option key={cc} value={cc}>
                    {cc}
                  </option>
                ))}
              </select>
              <div className="relative flex-1">
                <Smartphone className={`w-4 h-4 ${c.icon} absolute left-3 top-1/2 -translate-y-1/2`} />
                <input
                  id="phone-otp-number"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={otp.phone}
                  onChange={(e) => otp.setPhone(e.target.value)}
                  onBlur={() => setTouched(true)}
                  className={`${c.input} pl-9`}
                  aria-invalid={touched && Boolean(otp.error) ? 'true' : 'false'}
                  aria-describedby={otp.error ? 'phone-otp-error' : undefined}
                  autoFocus={!compact}
                  required
                />
              </div>
            </div>
            <p className={c.hint}>
              We text a 6-digit code. The number is only used to sign you in — an unknown number
              creates an account for it.
            </p>
          </div>

          {otp.error && (
            <div
              id="phone-otp-error"
              role="alert"
              className={c.error}
            >
              {displayError(otp.error, SMS_UNAVAILABLE)}
            </div>
          )}

          {/* No channel could text anywhere on this deployment → a retry alone
              is a dead end. Visitors still just see the error above; the owner
              gets the exact fix-path in a collapsed panel below.
              NOTE: this is deliberately NOT behind the dev gate — see the
              allowlist entry in devTextHidden.test.tsx. When no SMS channel
              works at all, the person staring at a dead login form on a
              self-hosted deployment IS the owner, and a guide that hides the
              exact env-var names is useless. The visitor-facing sentence above
              stays sanitized and the raw error never renders
              (smsDeadEnd.test.tsx pins both). */}
          {otp.sendUnavailable && <SmsOwnerSetup />}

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
          <div className={c.strip}>
            <span className="truncate">
              Code sent to <strong>{otp.sentTo || (otp.phone.startsWith('+') ? otp.phone : `${country}${otp.phone.replace(/\D/g, '')}`)}</strong>
            </span>
            <button
              type="button"
              onClick={otp.reset}
              className={c.link}
            >
              Use a different number
            </button>
          </div>

          <div>
            <label htmlFor="phone-otp-code" className={c.label}>
              6-digit code
            </label>
            <div className="relative">
              <KeyRound className={`w-4 h-4 ${c.icon} absolute left-3 top-1/2 -translate-y-1/2`} />
              <input
                id="phone-otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="••••••"
                value={otp.code}
                onChange={(e) => otp.setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={`${c.input} pl-9 font-mono tracking-[0.5em] text-center text-base font-bold`}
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
              className={c.error}
            >
              {displayError(otp.error, SMS_UNAVAILABLE)}
            </div>
          )}

          {otp.status === 'signed-in' && (
            <div
              role="status"
              className={c.status}
            >
              <CheckCircle2 className="w-4 h-4" />
              {displayError(otp.message, 'Signed in successfully.')}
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

          <div className={c.foot}>
            <button
              type="button"
              onClick={() => void otp.send()}
              disabled={otp.isBusy || otp.cooldownSec > 0}
              className={c.resend}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {otp.cooldownSec > 0 ? `Resend code in ${otp.cooldownSec}s` : 'Resend code'}
            </button>
            <span>Codes expire in 10 minutes</span>
          </div>

          {/* Code "sent" but nothing on the phone? When the server has its own
              SMS sender, offer it as the second channel (verify follows the
              channel that sent the pending code, so this stays consistent). */}
          {canResendViaServer && (
            <button
              type="button"
              onClick={() => void handleResendViaServer()}
              disabled={otp.isBusy}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {otp.isBusy ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Sending via server SMS…
                </>
              ) : (
                <>SMS nahi aaya? Server SMS se code bhejo</>
              )}
            </button>
          )}

          {/* The rescue above is one attempt. Who is stuck on Google's channel
              (an OTP that arrives by CALL because Firebase lets Google pick) is
              a deployment setting, so the permanent switch is shown to the
              person who can set it — behind the dev gate, never to a student. */}
          {devPanel && canResendViaServer && (
            <p className="text-[11px] leading-relaxed text-slate-400">
              Ye rescue ek baar ke liye hai. Hamesha SMS chahiye to hosting dashboard ke environment
              variable me{' '}
              <code className="rounded bg-slate-800 px-1 text-amber-200">PHONE_OTP_PROVIDER</code> ={' '}
              <code className="rounded bg-slate-800 px-1 text-amber-200">sms</code> set karke redeploy
              karein — tab code seedha server ke SMS sender se jayega, aur call fallback ka moka hi
              nahi bachega.
            </p>
          )}
        </form>
      )}

      <AuthErrorNote error={otp.error} />
    </div>
  );
};

/**
 * The dead-end fix-path, written for the one person who can actually act on it:
 * the site's OWNER. It renders ONLY when a send failed with "no channel can
 * text anywhere" (otp.sendUnavailable) — never on a healthy deployment — and it
 * is collapsed by default, so a student just sees the plain error above.
 *
 * Words are chosen deliberately: the exact names the owner must paste
 * (TWOFACTOR_API_KEY, SMS_PROVIDER) are allowed because without them the guide
 * is useless, while everything else stays plain ("hosting dashboard", not a
 * vendor name). The static-sweep allowlist in devTextHidden.test.tsx covers
 * exactly these strings, with the reason on record.
 */
const SmsOwnerSetup: React.FC = () => (
  <details className="rounded-xl border border-amber-500/30 bg-amber-500/5 text-left">
    <summary className="cursor-pointer select-none px-3 py-2.5 text-[11px] font-semibold text-amber-200">
      Website ke owner hain? Mobile OTP chalu karne ke 4 steps (~2 minute)
    </summary>
    <ol className="list-decimal space-y-1.5 px-6 pb-3 text-[11px] leading-relaxed text-amber-100/90">
      <li>
        <a
          href="https://2factor.in"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-amber-50"
        >
          2factor.in
        </a>{' '}
        par free account banayein — card ki zarurat nahi (shuru ke SMS credit free milte hain).
      </li>
      <li>Login ke baad apni SMS API key dashboard se copy kar lein.</li>
      <li>
        Apni site ke hosting dashboard → Settings → Environment Variables me ye do values add
        karein: <code className="rounded bg-slate-800 px-1 text-amber-200">TWOFACTOR_API_KEY</code>{' '}
        = (apni key) aur{' '}
        <code className="rounded bg-slate-800 px-1 text-amber-200">SMS_PROVIDER</code> ={' '}
        <code className="rounded bg-slate-800 px-1 text-amber-200">twofactor</code>
      </li>
      <li>Save karke site dobara deploy karein — 2-3 minute me number par OTP aana shuru ho jayega.</li>
    </ol>
  </details>
);

/**
 * Turns the provider's raw code into the setting that would fix it, when we know
 * the mapping. A bare `auth/invalid-api-key` is not actionable for whoever is
 * deploying this, so the sentence has to name the env var.
 *
 * Deployer-only by definition: it prints `.env`, `.env.example` and `npm run dev`
 * on the login screen. Behind the dev gate it stays; for a visitor the plain
 * "SMS is not available right now" line is shown instead, which is the only part
 * of that sentence that was ever about them.
 */
const AuthErrorNote: React.FC<{ error: string }> = ({ error }) => {
  if (!error || !/VITE_FIREBASE|FIREBASE_PROJECT_ID|Providers/i.test(error)) return null;
  if (!isDevPanelEnabled()) {
    return (
      <p className="text-[11px] text-amber-300/90 leading-relaxed">
        Mobile OTP is not available on this device right now. Please sign in with your email and
        password instead — that works immediately.
      </p>
    );
  }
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
export { SmsOwnerSetup };
