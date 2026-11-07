import { useMemo } from 'react';
import { PHONE_E164_MAX_DIGITS, PHONE_E164_MIN_DIGITS } from '../../../constants/validation';
import type { AuthIdentifierKind } from '../types';

const PHONE_DIGIT_COUNT_PATTERN = new RegExp(
  `^\\+?\\d{${PHONE_E164_MIN_DIGITS},${PHONE_E164_MAX_DIGITS}}$`,
);

export function detectIdentifierKind(rawIdentifier: string): AuthIdentifierKind {
  const candidate = rawIdentifier.trim();
  if (!candidate) return null;
  if (candidate.includes('@')) return 'email';

  const normalizedDigits = candidate.replace(/[^\d+]/g, '');
  return PHONE_DIGIT_COUNT_PATTERN.test(normalizedDigits) ? 'phone' : null;
}

export const isOAuthRedirectMismatchError = (errorText: string): boolean =>
  /redirect_uri_mismatch/i.test(errorText) ||
  (/redirect_uri/i.test(errorText) && /mismatch|blocked|invalid request/i.test(errorText));

export const isCredentialMismatchError = (errorText: string): boolean =>
  /invalid login credentials|invalid credentials|incorrect email or password|incorrect password/i.test(
    errorText,
  );

export function extractErrorMessage(caughtError: unknown, fallbackMessage: string): string {
  if (caughtError instanceof Error && caughtError.message) return caughtError.message;
  if (typeof caughtError === 'string' && caughtError.trim()) return caughtError;
  return fallbackMessage;
}

export function useAuthIdentifier(identifierInput: string): AuthIdentifierKind {
  return useMemo(() => detectIdentifierKind(identifierInput), [identifierInput]);
}
