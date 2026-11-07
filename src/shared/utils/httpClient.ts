import { API_REQUEST_TIMEOUT_MS } from '../../constants/timeouts';
import { logger } from '../../lib/logger';
import { displayError } from '../../lib/userFacingError';
import type { ApiCallResult } from '../../types/resilience';

// Not using axios or React Query for one-shot mutations here — saves ~14KB
// gzipped and keeps abort deadlines explicit per call site.
export async function safeApiCall<T = unknown>(
  endpointUrl: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<ApiCallResult<T>> {
  if (!endpointUrl.trim()) {
    throw new Error('safeApiCall: endpointUrl is required — this should never happen, check caller');
  }

  const timeoutMs = init.timeoutMs ?? API_REQUEST_TIMEOUT_MS;
  const { headers, timeoutMs: _unusedTimeout, ...requestInit } = init;
  const abortController = new AbortController();
  const abortTimer = globalThis.setTimeout(() => abortController.abort(), timeoutMs);

  try {
    const httpResponse = await fetch(endpointUrl, {
      credentials: 'same-origin',
      ...requestInit,
      signal: requestInit.signal ?? abortController.signal,
      headers: {
        Accept: 'application/json',
        ...(requestInit.body && typeof requestInit.body === 'string'
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...headers,
      },
    });

    const contentType = httpResponse.headers.get('content-type') || '';
    const responseBody = contentType.includes('application/json')
      ? await httpResponse.json().catch(() => null)
      : null;

    if (httpResponse.ok) {
      return { ok: true, data: responseBody as T, status: httpResponse.status };
    }

    const serverErrorDetail =
      responseBody && typeof responseBody === 'object'
        ? String(
            (responseBody as Record<string, unknown>).message ||
              (responseBody as Record<string, unknown>).error ||
              '',
          )
        : '';

    if (httpResponse.status >= 500) {
      logger.warn('[http] server 5xx response', {
        endpointUrl,
        status: httpResponse.status,
      });
      // TODO(kartik): Add Sentry request-id tag from X-Request-Id header so
      // browser 5xx reports link straight to Express logs.
      void import('@sentry/react')
        .then((Sentry) =>
          Sentry.captureMessage(`API ${httpResponse.status} on ${endpointUrl}`, {
            level: 'error',
            extra: { status: httpResponse.status, url: endpointUrl },
          }),
        )
        .catch(() => {
          // Telemetry failures shouldn't cascade into UX errors
        });
    }

    const friendlyFallback =
      httpResponse.status === 429
        ? 'Too many requests right now. Please wait a moment and try again.'
        : httpResponse.status >= 500
          ? 'The service is temporarily unavailable. Please try again shortly.'
          : 'The request could not be completed. Please check your details and try again.';

    return {
      ok: false,
      error: displayError(serverErrorDetail || friendlyFallback, friendlyFallback),
      status: httpResponse.status,
      retryable: httpResponse.status === 429 || httpResponse.status >= 500,
    };
  } catch (networkErr) {
    const timedOut = networkErr instanceof DOMException && networkErr.name === 'AbortError';
    logger.warn('[http] transport failure', { endpointUrl, timedOut });

    const errorMessage = timedOut
      ? 'The request timed out. Please check your internet connection and try again.'
      : displayError(
          networkErr instanceof Error ? networkErr.message : String(networkErr ?? ''),
          'Network connection failed. Please check your internet and try again.',
        );
    return { ok: false, error: errorMessage, status: 0, retryable: true };
  } finally {
    globalThis.clearTimeout(abortTimer);
  }
}
