import type { Request, Response, NextFunction } from 'express';
import { TURNSTILE_VERIFY_TIMEOUT_MS } from '../constants/timeouts';

const TURNSTILE_SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstileToken(
  secretKey: string,
  challengeToken: string,
  remoteIp?: string,
): Promise<boolean> {
  if (!challengeToken.trim()) return false;

  const abortController = new AbortController();
  const timeoutHandle = setTimeout(() => abortController.abort(), TURNSTILE_VERIFY_TIMEOUT_MS);

  try {
    const verifyForm = new URLSearchParams();
    verifyForm.set('secret', secretKey);
    verifyForm.set('response', challengeToken.trim());
    if (remoteIp) verifyForm.set('remoteip', remoteIp);

    const verificationResponse = await fetch(TURNSTILE_SITEVERIFY_URL, {
      method: 'POST',
      body: verifyForm,
      signal: abortController.signal,
    });
    if (!verificationResponse.ok) return false;

    const verificationJson = (await verificationResponse.json().catch(() => null)) as {
      success?: boolean;
    } | null;
    return Boolean(verificationJson?.success);
  } catch {
    // TODO: Track Cloudflare timeout rate in metrics — if siteverify flaps in
    // AP-South, consider failing open with tighter IP rate limits.
    return false;
  } finally {
    clearTimeout(timeoutHandle);
  }
}

export function createTurnstileMiddleware(
  readSecret: () => string = () => (process.env.TURNSTILE_SECRET_KEY || '').trim(),
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const turnstileSecret = readSecret();
    // Unconfigured deployments (local dev / CI) bypass Turnstile cleanly.
    if (!turnstileSecret) {
      next();
      return;
    }

    const requestBody = (req.body || {}) as Record<string, unknown>;
    const challengeToken = String(
      requestBody.turnstileToken ||
        requestBody['cf-turnstile-response'] ||
        req.headers['cf-turnstile-response'] ||
        '',
    );

    const isHumanVerified = await verifyTurnstileToken(turnstileSecret, challengeToken, req.ip);
    if (!isHumanVerified) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Spam protection check failed. Please refresh the page and try again.',
      });
      return;
    }
    next();
  };
}
