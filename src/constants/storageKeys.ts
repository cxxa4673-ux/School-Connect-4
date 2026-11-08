export type ScopedStorageKey = `sc_${string}`;

// SECURITY: Anything prefixed `sc_draft_` is wiped on sign-out so shared school
// lab machines don't leak half-typed support tickets to the next student.
export const FORM_DRAFT_KEY_PREFIX = 'sc_draft_' as const;
export const ANALYTICS_CONSENT_STORAGE_KEY: ScopedStorageKey = 'sc_analytics_consent_v1';
export const AUTH_SESSION_STORAGE_KEY: ScopedStorageKey = 'sc_auth_session';
export const SERVER_SESSION_STORAGE_KEY: ScopedStorageKey = 'sc_server_session';
