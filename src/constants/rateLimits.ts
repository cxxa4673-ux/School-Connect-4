// Capped at 5/min because legitimate students almost always switch to OTP or
// password reset after 2-3 typos; anything higher is credential stuffing.
export const MAX_LOGIN_ATTEMPTS_PER_MINUTE = 5;
export const MAX_PUBLIC_FORM_REQUESTS_PER_MINUTE = 5;

// Hard per-user AI ceiling so a runaway retry loop or browser extension can't
// burn our monthly provider budget overnight.
export const MAX_AI_CALLS_PER_MINUTE = 10;
export const MAX_AI_CALLS_PER_DAY = 100;

export const RATE_LIMIT_MINUTE_WINDOW_MS = 60_000;
export const RATE_LIMIT_DAY_WINDOW_MS = 86_400_000;

export const DEFAULT_AUTH_RATE_LIMIT_PER_MIN = MAX_LOGIN_ATTEMPTS_PER_MINUTE;
export const DEFAULT_PUBLIC_FORM_LIMIT_PER_MIN = MAX_PUBLIC_FORM_REQUESTS_PER_MINUTE;
export const DEFAULT_AI_USER_CALLS_PER_MIN = MAX_AI_CALLS_PER_MINUTE;
export const DEFAULT_AI_USER_CALLS_PER_DAY = MAX_AI_CALLS_PER_DAY;
