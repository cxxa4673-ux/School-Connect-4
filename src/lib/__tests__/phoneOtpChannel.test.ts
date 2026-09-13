import { describe, expect, it, afterEach } from 'vitest';
import {
  describePhoneOtpChannel,
  getPhoneOtpChannelPreference,
  normalizePhoneOtpChannel,
  resetPhoneOtpChannelPreference,
  setPhoneOtpChannelPreference,
} from '../../lib/phoneOtpChannel';

/**
 * PHONE_OTP_PROVIDER — one parse rule, shared by the server (which reads the
 * env var and answers `/api/public-config`) and the browser (which decides which
 * channel texts the code).
 *
 * The reason this is tested at all is the incident it came out of: "OTP call par
 * aa raha hai, SMS par nahi". The app was routing phone sign-in through Firebase,
 * and Firebase lets GOOGLE pick the delivery channel — where its SMS leg is
 * filtered, which is normal for Indian numbers under TRAI/DLT, the code arrives
 * as a voice call. No Firebase setting and no line of app code can override that
 * choice; the only lever is to send through the server's own SMS sender instead.
 * So the value of this one env var decides whether a user gets a text or a phone
 * call, and a typo in it must degrade to the default order rather than to "no
 * SMS can be sent".
 */

afterEach(() => resetPhoneOtpChannelPreference());

describe('normalizePhoneOtpChannel', () => {
  it('accepts every alias an operator is likely to type for "text me"', () => {
    for (const raw of ['sms', 'SMS', ' server ', 'twilio', '2factor', 'Twofactor', '2fa']) {
      expect(normalizePhoneOtpChannel(raw), raw).toBe('server');
    }
  });

  it('maps the provider names to the channel they own', () => {
    expect(normalizePhoneOtpChannel('firebase')).toBe('firebase');
    expect(normalizePhoneOtpChannel('google')).toBe('firebase');
    expect(normalizePhoneOtpChannel('supabase')).toBe('supabase');
    expect(normalizePhoneOtpChannel('gotrue')).toBe('supabase');
  });

  it('reads auto / empty / junk as "no pin", never as "no SMS"', () => {
    for (const raw of ['auto', 'default', 'off', '', '   ', null, undefined, 'twilio-otp-pls', 'sms-first']) {
      expect(normalizePhoneOtpChannel(raw), String(raw)).toBeNull();
    }
  });
});

describe('the pinned channel store', () => {
  it('starts unpinned (the default order stands)', () => {
    expect(getPhoneOtpChannelPreference()).toBeNull();
  });

  it('stores what it understood and drops what it did not', () => {
    expect(setPhoneOtpChannelPreference('sms')).toBe('server');
    expect(getPhoneOtpChannelPreference()).toBe('server');

    expect(setPhoneOtpChannelPreference('nonsense')).toBeNull();
    expect(getPhoneOtpChannelPreference()).toBeNull();
  });

  it('describes the channels in the words the dev panel shows', () => {
    // The Firebase line has to say out loud that Google, not the app, picks SMS
    // or a call — that is the whole point of showing this in diagnostics.
    expect(describePhoneOtpChannel('firebase')).toMatch(/Google picks SMS or voice call/i);
    expect(describePhoneOtpChannel('server')).toMatch(/real SMS/i);
    expect(describePhoneOtpChannel(null)).toMatch(/Firebase first/i);
  });
});
