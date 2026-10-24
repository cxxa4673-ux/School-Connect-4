/**
 * Shared quota/rate-limit error detection.
 * Used by both AIStudyTools and the AI chat assistant so the same
 * "add your own key" CTA appears wherever AI quota is exhausted.
 */

export const QUOTA_ERROR_PATTERNS: RegExp[] = [
  /used\s+\d[\d,]*\s+of\s+the\s+\d[\d,]*\s+AI tokens/i,
  /AI request rate limit reached/i,
  /rate limit exceeded/i,
  /quota/i,
  /limit reached/i,
  /limit exceeded/i,
  /daily limit/i,
  /daily quota/i,
  /usage limit/i,
  /too many requests/i,
  /cooldown/i,
  /exhausted/i,
  /paused until midnight/i,
  /budget.*exceeded/i,
  /Bahut saare requests/i,
];

export function isQuotaExhaustionError(message: string): boolean {
  return QUOTA_ERROR_PATTERNS.some((re) => re.test(message));
}
