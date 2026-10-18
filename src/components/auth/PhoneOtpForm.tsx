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
// Shared button vocabulary: five colour variants, one geometry (issue 3).
import { Button } from '../ui/Button';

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
      ? 'w-full bg-[var(--surface-2)] border border-[var(--line-soft)] rounded-lg min-h-12 py-3 px-3 text-base text-[var(--muted)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--brand)] focus:border-[var(--brand)] transition'
      : 'w-full bg-[var(--surface-2)] border border-[var(--line)] rounded-lg min-h-12 py-3 px-3 text-base text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--brand)] focus:border-[var(--brand)] transition',
    label: light ? 'block text-[var(--muted)] mb-1 text-xs font-medium' : 'block text-[var(--ink-2)] mb-1.5 text-sm font-semibold',
    chip: light
      ? 'inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded bg-[var(--surface-2)] border border-[var(--line-soft)] text-[var(--muted)]'
      : 'inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]',
    strip: light
      ? 'p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line-soft)] text-[var(--muted)] text-xs flex items-center justify-between gap-2'
      : 'p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] text-xs flex items-center justify-between gap-2',
    error: light
      ? 'py-2.5 px-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-[var(--danger-ink)] text-xs'
      : 'py-2.5 px-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger)]/40 text-[var(--danger-ink)] text-sm',
    status: light
      ? 'py-2.5 px-3 rounded-lg bg-[var(--brand-soft)] border border-[var(--brand)]/40 text-[var(--brand-ink)] text-xs flex items-center gap-2'
      : 'py-2.5 px-3 rounded-lg bg-[var(--brand-soft)] border border-[var(--brand)]/40 text-[var(--brand-ink)] text-sm flex items-center gap-2',
    hint: light ? 'text-xs text-[var(--muted)] mt-1.5' : 'text-xs leading-relaxed text-[var(--muted)] mt-1.5',
    select: light
      ? 'bg-[var(--surface-2)] border border-[var(--line-soft)] rounded-lg min-h-12 px-2 py-3 text-base text-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-[color:var(--brand)]'
      : 'bg-[var(--surface-2)] border border-[var(--line)] rounded-lg min-h-12 px-2 py-3 text-base text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[color:var(--brand)]',
    icon: light ? 'text-[var(--muted)]' : 'text-[var(--muted)]',
    foot: light ? 'flex items-center justify-between text-xs text-[var(--muted)]' : 'flex items-center justify-between text-xs text-[var(--muted)]',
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
  const [country, setCountry] = React.useState('+91');
  const [touched, setTouched] = React.useState(false);

  // The hook owns the state machine; this component only maps it to controls.
  const otp = usePhoneOtp({
    initialPhone,
    defaultCountryCode: country,
    onSuccess: async (result: PhoneOtpVerifyResult) => {
      if (result.ok && result.user) {
        // Same entry point a password login uses, so profile hydration,
        // onboarding state and analytics behave identically for phone users.
        applyAuthResult(result);
        onSuccess?.();
      }
    },
  });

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
      {/* Firebase needs a real, accessible host for its invisible reCAPTCHA.
          Do not apply display:none/aria-hidden here: some browsers then cannot
          open Google's fallback challenge when the risk check needs it. */}
      <div id="recaptcha-container" />

      <div className="flex items-center justify-between gap-2">
        <span className={c.chip}>
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--brand-ink)]" />
          {providerLabel}
        </span>
        {onBack && (
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="w-3.5 h-3.5" />
            Other ways to sign in
          </Button>
        )}
      </div>

      {otp.devOtp && (
        <div
          className={
            variant === 'light'
              ? 'p-3 rounded-lg bg-[var(--brand-soft)] border border-[var(--brand)] text-[var(--muted)] text-xs flex items-center justify-between gap-2'
              : 'p-3 rounded-lg bg-[var(--warn-soft)] border border-[var(--warn-ink)]/30 text-[var(--warn-ink)] text-xs flex items-center justify-between gap-2'
          }
        >
          <span>
            {devPanel
              ? 'Demo inbox — no real SMS is sent here. Your code:'
              : 'No SMS could be delivered in this session. Your code:'}
          </span>
          <Button variant="ghost" onClick={() => otp.setCode(otp.devOtp)} title="Tap to fill the code" aria-label={`Fill in the code ${otp.devOtp}`}>
            {otp.devOtp}
          </Button>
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

          {/* A failed send on the PHONE step used to leave exactly one control:
              the same button that just failed, wired to the same provider — the
              retry loop behind "number se login nahi ho raha" on deployments
              where Firebase cannot send but the server's own SMS sender works.
              Offer that second channel here, before the code step (the code
              step has its own rescue below). Only rendered when a server sender
              actually exists, so it is never a dead button. */}
          {otp.error && !otp.sendUnavailable && canResendViaServer && (
            <Button variant="secondary" fullWidth onClick={() => void handleResendViaServer()} disabled={otp.isBusy}>
              {otp.isBusy ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Sending via server SMS…
                </>
              ) : (
                <>Code nahi aa raha? Doosre SMS channel se bhejo</>
              )}
            </Button>
          )}

          <Button variant="primary" fullWidth type="submit" disabled={otp.isBusy}>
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
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="space-y-3">
          <div className={c.strip}>
            <span className="truncate">
              Code sent to <strong>{otp.sentTo || (otp.phone.startsWith('+') ? otp.phone : `${country}${otp.phone.replace(/\D/g, '')}`)}</strong>
            </span>
            <Button variant="ghost" onClick={otp.reset}>
              Use a different number
            </Button>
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

          <Button variant="primary" fullWidth type="submit" disabled={!otp.canSubmitCode}>
            {otp.status === 'verifying' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying…
              </>
            ) : (
              <span>Verify &amp; sign in</span>
            )}
          </Button>

          <div className={c.foot}>
            <Button variant="ghost" onClick={() => void otp.send()} disabled={otp.isBusy || otp.cooldownSec> 0}>
              <RotateCcw className="w-3.5 h-3.5" />
              {otp.cooldownSec > 0 ? `Resend code in ${otp.cooldownSec}s` : 'Resend code'}
            </Button>
            <span>Codes expire in 10 minutes</span>
          </div>

          {/* Code "sent" but nothing on the phone? When the server has its own
              SMS sender, offer it as the second channel (verify follows the
              channel that sent the pending code, so this stays consistent). */}
          {canResendViaServer && (
            <Button variant="secondary" fullWidth onClick={() => void handleResendViaServer()} disabled={otp.isBusy}>
              {otp.isBusy ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Sending via server SMS…
                </>
              ) : (
                <>SMS nahi aaya? Server SMS se code bhejo</>
              )}
            </Button>
          )}

          {/* The rescue above is one attempt. Who is stuck on Google's channel
              (an OTP that arrives by CALL because Firebase lets Google pick) is
              a deployment setting, so the permanent switch is shown to the
              person who can set it — behind the dev gate, never to a student. */}
          {devPanel && canResendViaServer && (
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              Ye rescue ek baar ke liye hai. Hamesha SMS chahiye to hosting dashboard ke environment
              variable me{' '}
              <code className="rounded bg-[var(--surface-2)] px-1 text-[var(--warn-ink)]">PHONE_OTP_PROVIDER</code> ={' '}
              <code className="rounded bg-[var(--surface-2)] px-1 text-[var(--warn-ink)]">sms</code> set karke redeploy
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
  <details className="rounded-xl border border-[var(--warn-ink)]/30 bg-[var(--warn-soft)] text-left">
    <summary className="cursor-pointer select-none px-3 py-2.5 text-xs font-semibold text-[var(--warn-ink)]">
      Website ke owner hain? Mobile OTP chalu karne ke 4 steps (~2 minute)
    </summary>
    <ol className="list-decimal space-y-1.5 px-6 pb-3 text-xs leading-relaxed text-[var(--warn-ink)]">
      <li>
        <a
          href="https://2factor.in"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-[var(--warn-ink)]"
        >
          2factor.in
        </a>{' '}
        par free account banayein — card ki zarurat nahi (shuru ke SMS credit free milte hain).
      </li>
      <li>Login ke baad apni SMS API key dashboard se copy kar lein.</li>
      <li>
        Apni site ke hosting dashboard → Settings → Environment Variables me ye do values add
        karein: <code className="rounded bg-[var(--surface-2)] px-1 text-[var(--warn-ink)]">TWOFACTOR_API_KEY</code>{' '}
        = (apni key) aur{' '}
        <code className="rounded bg-[var(--surface-2)] px-1 text-[var(--warn-ink)]">SMS_PROVIDER</code> ={' '}
        <code className="rounded bg-[var(--surface-2)] px-1 text-[var(--warn-ink)]">twofactor</code>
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
      <p className="text-xs text-[var(--warn-ink)] leading-relaxed">
        Mobile OTP is not available on this device right now. Please sign in with your email and
        password instead — that works immediately.
      </p>
    );
  }
  return (
    <p className="text-xs text-[var(--warn-ink)] leading-relaxed">
      This is a configuration gap on this deployment, not a problem with the number. Fix it in
      <code className="px-1 rounded bg-[var(--surface-2)] text-[var(--warn-ink)]">.env</code> (see
      <code className="px-1 ml-1 mr-1 rounded bg-[var(--surface-2)] text-[var(--warn-ink)]">.env.example</code>),
      then restart <code className="px-1 rounded bg-[var(--surface-2)] text-[var(--warn-ink)]">npm run dev</code> —
      Vite only reads env vars at startup.
    </p>
  );
};

export default PhoneOtpForm;
export { SmsOwnerSetup };
