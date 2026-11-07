export const API_REQUEST_TIMEOUT_MS = 20_000;

// NOTE: Don't lower AI_GENERATION_TIMEOUT_MS below 20s — Groq/Gemini sometimes
// take 15-18s to first token on multi-step JEE physics derivations.
export const AI_GENERATION_TIMEOUT_MS = 60_000;

export const TURNSTILE_VERIFY_TIMEOUT_MS = 4_000;
export const HEALTH_PROBE_TIMEOUT_MS = 5_000;

// Refresh GoTrue tokens slightly before clock-skewed edge gateways reject them.
export const SUPABASE_TOKEN_EXPIRY_BUFFER_MS = 5_000;

export const SEARCH_DEBOUNCE_MS = 250;
export const SESSION_IDLE_TIMEOUT_MS = 30 * 60_000;
