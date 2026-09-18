/**
 * The time and size budgets for every AI feature — one place for the numbers,
 * because the bug they exist to prevent is TWO places disagreeing.
 *
 * "Mera AI tool bade question ke liye kaam nahi kar raha" ka teen hissa tha:
 *
 *  1. the browser gave up at 120s while the server's chain could take ~90s and
 *     the Vercel function (maxDuration 60) was killed at 60s — so a big question
 *     produced a dead spinner in normal use, and the three numbers never agreed
 *     on who stops first;
 *  2. nothing bounded the chain as a whole: `AI_TIMEOUT_MS` (45s) applied to
 *     EVERY provider, so "three chances" was really "one killed request";
 *  3. the topic was clipped to 1200 characters, so the last parts of a pasted
 *     multi-part question never reached the model.
 *
 * The order below is the contract: the server must finish inside the browser's
 * patience, and BOTH must finish inside the platform's function limit with room
 * to spare, so the failure the student sees is our honest sentence rather than a
 * platform kill.
 */

/**
 * How long the server may spend on upstream providers for one study request.
 * This is the number the browser sends as an absolute deadline, and the server
 * splits it across provider attempts (`src/server/aiProvider.ts`).
 */
export const STUDY_BUDGET_MS = 45_000;

/**
 * How long the browser waits before giving up. Longer than the server budget on
 * purpose: the server's own "I could not finish" answer should win the race, so
 * the student reads a sentence that explains the problem instead of a bare
 * timeout.
 */
export const STUDY_BROWSER_WAIT_MS = 55_000;

/**
 * The deadline the server imposes when a client sends none (direct API call, or
 * a stale cached bundle) — the same value as the browser's patience, since one
 * of the two may be missing but the other must still bound the request.
 */
export const STUDY_SERVER_FALLBACK_MS = STUDY_BROWSER_WAIT_MS;

/**
 * Topic ceiling, shared by the textarea (`maxLength`), the client request and the
 * server's sanitiser. A five-part question with LaTeX is routinely 1.5-3k
 * characters; the old 1200 sliced it.
 */
export const STUDY_TOPIC_MAX_CHARS = 4000;

/**
 * Jitter SUBTRACTED from the server's fallback deadline, so a slow provider does
 * not cut off every request at the same instant (and so a request that hit a
 * slow provider still leaves room for the retry on the next one).
 *
 * It is subtracted, never added: the deadline has to stay inside the platform's
 * function limit, and "a bit later than the maximum" is exactly the platform
 * kill this whole module exists to avoid.
 */
export const STUDY_DEADLINE_JITTER_MS = 10_000;

// ---------------------------------------------------------------------------
// Chat (`POST /api/ai/chat`) and the explain-question route
// ---------------------------------------------------------------------------

/**
 * Provider time for one chat turn — including a five-part maths question.
 *
 * Same failure as the study tools, same cause: every provider attempt used to
 * get the full `AI_TIMEOUT_MS` (45s), so on a serverless function (killed at 60s)
 * the first slow provider consumed the whole window and the answer never
 * arrived — while the browser waited 60s for it (DEFAULT_AI_TIMEOUT_MS). Now the
 * chain walks inside one budget and, when it is spent, says so.
 */
export const CHAT_BUDGET_MS = 50_000;

/** Long-JSON routes (explain-question) reason over one question and five fields. */
export const EXPLAIN_BUDGET_MS = 45_000;
