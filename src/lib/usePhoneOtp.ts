/**
 * Phone-OTP state machine for the auth forms.
 *
 * Why a hook instead of letting each form juggle flags: this flow has six
 * distinct in-flight states (captcha → SMS → code entry → provider verify →
 * session exchange) and every one of them needs its own spinner, its own
 * "disable the button" rule, and its own recovery path. Getting that wrong is
 * how you end up with a permanently disabled "Send code" button after one
 * expired OTP, or two concurrent `signInWithPhoneNumber` calls (which Firebase
 * rejects with `auth/argument-error` because the reCAPTCHA token is single-use).
 *
 * Guarantees this hook provides:
 *   - one in-flight action at a time (`sending` / `verifying` are mutually exclusive)
 *   - resend cooldown driven by a single interval that is always cleaned up
 *   - `error` is always a human sentence; `rawError` keeps the provider code
 *   - `reset()` clears code + error and drops the provider-side challenge
 */

import { useCallback, useEffect, useRef, useState } from 'react';
// Components import auth through authService, so that is where this hook reads
// them too. `sendPhoneOTP` / `verifyPhoneOTP` are the names on its public
// surface; they re-export the implementations below without wrapping them, so
// there is still exactly one place where a reCAPTCHA verifier is built.
import {
  initRecaptcha,
  resetRecaptcha,
  resolvePhoneProvider,
  sendPhoneOTP,
  verifyPhoneOTP,
  type PhoneOtpProvider,
  type PhoneOtpSendResult,
  type PhoneOtpVerifyResult,
} from '../services/authService';
import { getStorageMode } from './config';
import { normalizePhoneE164 } from './phoneE164';
import { userFacingMessage } from './userFacingError';
import { phoneChallengeCooldownLeft, readPhoneChallenge } from './phoneOtpPending';

export type PhoneOtpStatus = 'idle' | 'sending' | 'sent' | 'verifying' | 'signed-in' | 'error';

export interface UsePhoneOtpOptions {
  /** Pre-fill (e.g. the number on the student's profile). */
  initialPhone?: string;
  defaultCountryCode?: string;
  /** Seconds before a resend is allowed. 30s matches both providers' own limits. */
  resendAfterSec?: number;
  onSuccess?: (result: PhoneOtpVerifyResult) => void | Promise<void>;
}

export interface PhoneOtpController {
  status: PhoneOtpStatus;
  provider: PhoneOtpProvider | null;
  phone: string;
  setPhone: (value: string) => void;
  code: string;
  setCode: (value: string) => void;
  message: string;
  error: string;
  /** The normalised number a code is pending for (display, not the raw input). */
  sentTo: string;
  /**
   * True when the last send failed because NO channel on this deployment can
   * text (provider dead + every fallback dead/unavailable). The form renders
   * the owner setup guide for this state — for everyone else a retry makes
   * sense, so the guide stays hidden.
   */
  sendUnavailable: boolean;
  /** Demo/local mode only: the minted code for the "demo inbox" chip. */
  devOtp: string;
  isBusy: boolean;
  cooldownSec: number;
  canSubmitCode: boolean;
  /** Resolves with the send result (the UI decides what a failure means for it). */
  send: () => Promise<PhoneOtpSendResult>;
  verify: () => Promise<void>;
  reset: () => void;
}

const RESEND_SECONDS = 30;

export function usePhoneOtp(opts: UsePhoneOtpOptions = {}): PhoneOtpController {
  const resendAfter = opts.resendAfterSec ?? RESEND_SECONDS;
  const defaultCountryCode = opts.defaultCountryCode || '+91';
  const configuredProvider =
    resolvePhoneProvider() ?? (getStorageMode() === 'local' ? 'local' : null);

  // A code may already be on its way for THIS tab (see lib/phoneOtpPending):
  // on a phone the visitor leaves the browser to read the SMS, Android reclaims
  // the tab, and coming back must NOT mean "type your number again and wait for
  // a second SMS" while the first code is still valid. Restore only when the
  // remembered number is the one this form is signing in with.
  const [restored] = useState(() => {
    const found = readPhoneChallenge();
    if (!found) return null;
    const typed = String(opts.initialPhone || '').trim();
    if (typed) {
      const wanted = normalizePhoneE164(typed, defaultCountryCode);
      if (wanted.ok && wanted.value !== found.phone) return null;
    }
    return found;
  });

  const [status, setStatus] = useState<PhoneOtpStatus>(restored ? 'sent' : 'idle');
  const [phone, setPhoneState] = useState(String(restored?.phone || opts.initialPhone || ''));
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(
    restored ? `Code sent to ${restored.phone} — enter the 6-digit code below.` : ''
  );
  const [error, setError] = useState('');
  const [cooldownSec, setCooldownSec] = useState(() =>
    restored ? phoneChallengeCooldownLeft(restored, resendAfter) : 0
  );
  const [sentTo, setSentTo] = useState(restored?.phone || '');
  const [sendUnavailable, setSendUnavailable] = useState(false);
  const [devOtp, setDevOtp] = useState('');
  // The configured provider is only a prediction before Send. A send can fall
  // through (Firebase → Supabase/server), so keep the provider that actually
  // delivered the current code for the chip and rescue controls.
  const [provider, setProvider] = useState<PhoneOtpProvider | null>(
    restored?.provider ?? configuredProvider
  );
  const busy = status === 'sending' || status === 'verifying';

  // Latest values for callbacks that outlive a render (the interval, the
  // promise continuation). Never read state from a closure you keep alive.
  const phoneRef = useRef(phone);
  const codeRef = useRef(code);
  const statusRef = useRef(status);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);
  phoneRef.current = phone;
  codeRef.current = code;
  statusRef.current = status;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Keep the latest callback in a ref: `verify` must not be recreated whenever
  // the parent passes a new inline `onSuccess`, which would otherwise churn the
  // memoised callback identity on every keystroke.
  const onSuccessRef = useRef(opts.onSuccess);
  onSuccessRef.current = opts.onSuccess;

  // The invisible reCAPTCHA element must exist before Firebase will send, and
  // constructing it is cheap; do it once when a Firebase provider is in play.
  useEffect(() => {
    if (provider !== 'firebase') return;
    void (async () => {
      try {
        await initRecaptcha();
      } catch {
        /* surfaced on Send, where the user can act on it */
      }
    })();
  }, [provider]);

  // A single interval for the cooldown, cleared on unmount so a StrictMode
  // remount cannot leave two timers decrementing the same counter.
  useEffect(() => {
    if (cooldownSec <= 0) return;
    timerRef.current = setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [cooldownSec]);

  // An abandoned attempt must not leave a live challenge behind.
  useEffect(() => () => resetRecaptcha(), []);

  const safeSet = useCallback(<T,>(setter: (value: T) => void, value: T) => {
    if (mountedRef.current) setter(value);
  }, []);

  const setPhone = useCallback((value: string) => {
    // Accept what is typed, digits and '+' only — the display keeps the
    // separators readable, the normaliser strips them at send time.
    const cleaned = value.replace(/[^\d+\s-]/g, '');
    safeSet(setPhoneState, cleaned);
    // A changed number invalidates any code already on its way.
    if (statusRef.current === 'sent') {
      safeSet(setStatus, 'idle');
      safeSet(setMessage, '');
    }
  }, [safeSet]);

  const send = useCallback(async () => {
    // Concurrent guard: the button is disabled while a request is in flight.
    if (statusRef.current === 'sending') return { ok: false, error: 'A send is already in progress.' };
    setError('');
    setMessage('');
    safeSet(setSendUnavailable, false);

    // Apply the country selector before the provider sees the number. Previously
    // the dropdown changed only the displayed label while bare numbers always
    // normalised as +91, which sent international OTPs to the wrong country.
    const normalized = normalizePhoneE164(phoneRef.current, defaultCountryCode);
    if (!normalized.ok) {
      safeSet(setStatus, 'error');
      safeSet(setError, normalized.error);
      safeSet(setDevOtp, '');
      safeSet(setCooldownSec, 0);
      return { ok: false, error: normalized.error };
    }

    safeSet(setStatus, 'sending');
    let res: PhoneOtpSendResult;
    try {
      res = await sendPhoneOTP(normalized.value);
    } catch (err) {
      res = {
        ok: false,
        error: userFacingMessage(
          err instanceof Error ? err.message : '',
          'Could not send the code. Please try again.',
        ),
      };
    }
    if (res.ok) {
      safeSet(setStatus, 'sent');
      safeSet(setMessage, res.message || 'Code sent.');
      // Echo the number and provider actually used, not the raw input or the
      // deployment's original provider if the send chain fell through.
      safeSet(setSentTo, res.sentTo || normalized.value);
      if (res.provider) safeSet(setProvider, res.provider);
      safeSet(setDevOtp, res.devOtp || '');
      safeSet(setCooldownSec, resendAfter);
      return res;
    }
    safeSet(setStatus, 'error');
    safeSet(setError, res.error || 'Could not send the code.');
    // No channel exists on this deployment → a retry alone is a dead end; the
    // form shows the owner setup guide alongside the error for this state.
    safeSet(setSendUnavailable, res.providerUnavailable === true);
    safeSet(setDevOtp, '');
    safeSet(setCooldownSec, 0);
    return res;
  }, [defaultCountryCode, resendAfter, safeSet]);

  const verify = useCallback(async () => {
    if (statusRef.current === 'verifying') return;
    setError('');
    safeSet(setStatus, 'verifying');
    let res: Awaited<ReturnType<typeof verifyPhoneOTP>>;
    try {
      res = await verifyPhoneOTP(codeRef.current);
    } catch (err) {
      /**
       * A throw used to leave the status on 'verifying': the Verify button stayed
       * disabled on its spinner and the code could never be retried — the person
       * had to reload the page. Back to 'sent' so a retry is possible.
       */
      safeSet(setStatus, 'sent');
      safeSet(
        setError,
        userFacingMessage(
          err instanceof Error ? err.message : '',
          'Verification ka jawab nahi mila — connection check karke dobara try karein.',
        ),
      );
      return;
    }
    if (res.ok) {
      safeSet(setStatus, 'signed-in');
      safeSet(setMessage, res.user ? `Welcome back, ${res.user.name || 'there'}.` : 'Phone number verified.');
      try {
        await onSuccessRef.current?.(res);
      } catch {
        /* signed in already — a failing follow-up must not undo that */
      }
      return;
    }
    // A wrong code keeps the challenge alive (the provider allows a retry);
    // anything else drops the user back to the phone step.
    safeSet(setStatus, res.error && /full 6-digit|expired|pending/i.test(res.error) ? 'sent' : 'error');
    safeSet(setError, res.error || 'Verification failed.');
  }, [safeSet]);

  const reset = useCallback(() => {
    resetRecaptcha();
    safeSet(setStatus, 'idle');
    safeSet(setCode, '');
    safeSet(setMessage, '');
    safeSet(setError, '');
    safeSet(setSentTo, '');
    safeSet(setSendUnavailable, false);
    safeSet(setDevOtp, '');
    safeSet(setProvider, configuredProvider);
    safeSet(setCooldownSec, 0);
  }, [configuredProvider, safeSet]);

  return {
    status,
    provider,
    phone,
    setPhone,
    code,
    setCode,
    message,
    error,
    sentTo,
    sendUnavailable,
    devOtp,
    isBusy: busy,
    cooldownSec,
    canSubmitCode: code.replace(/\D/g, '').length === 6 && !busy,
    send,
    verify,
    reset,
  };
}
