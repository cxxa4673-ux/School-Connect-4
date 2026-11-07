import { logger } from '../../../lib/logger';

export function formatAiTransportError(httpStatus: number): string {
  if (httpStatus === 413) {
    return 'That attachment was too large for the server (HTTP 413). Attachments are sent base64-encoded, so images need to stay under ~7 MB — try a smaller screenshot.';
  }
  if (httpStatus === 429) {
    return 'Too many requests just now. Please wait a minute and try again.';
  }
  if (httpStatus === 503 || httpStatus === 502 || httpStatus === 504) {
    return 'The AI service is unreachable right now (the server could not complete the request). Please try again in a moment.';
  }
  if (httpStatus >= 500) {
    return 'The server hit an unexpected error while answering. Please try again.';
  }
  return `The request was rejected (HTTP ${httpStatus}). Please try again or ask your teacher.`;
}

// SECURITY: Log only endpoint path, HTTP status, and wall-clock latency —
// never include prompt bodies or student doubt screenshots.
export function recordAiEndpointLatency(
  endpointPath: string,
  startedAtMs: number,
  httpStatus: number,
): void {
  const latencyMs = Math.max(0, Date.now() - startedAtMs);
  logger.debug('[ai-tutor] request settled', {
    endpoint: endpointPath,
    status: httpStatus,
    latencyMs,
  });
}
