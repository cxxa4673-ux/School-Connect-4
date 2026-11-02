/**
 * "Kaunsi key se jawab aa raha hai?" — one honest badge for the AI chat.
 *
 * The quota engine already decides WHICH key answers a request (the caller's own
 * BYOK key, a community key somebody donated, the campus key the school bought,
 * or the platform's own key inside the plan allowance). Until now that decision
 * was invisible: a student saw the same panel whether their own key was being
 * spent or the school's, and a teacher who had pasted a key could not tell
 * whether it was actually being used. This module turns the quota result into
 * the three things a person can act on — whose key, how much of it is left, and
 * what happens when it runs out.
 *
 * Pure and dependency-free so both assistant components (mobile + desk) can
 * share one answer, and so the mapping is testable without a DOM.
 */

export type AiKeySource = 'own' | 'community' | 'campus' | 'platform';

export interface AiKeyQuotaLike {
  allowed?: boolean;
  usingByok?: boolean;
  byokSource?: 'community' | 'user' | 'campus';
  /** The key the engine selected for this call (needed to retire a dead one). */
  byokKey?: string;
  dailyUsed?: number;
  dailyLimit?: number;
  monthlyUsed?: number;
  monthlyLimit?: number;
  reason?: string;
}

export interface AiKeyBadge {
  /** Whose key will answer the next message. */
  source: AiKeySource;
  /** Short label for the chip. */
  label: string;
  /** Two-or-three word label that fits a narrow header chip. */
  short: string;
  /** One line of detail: the meter, or why nothing can answer. */
  detail: string;
  /** Tooltip: where the key comes from and what happens when it runs out. */
  title: string;
  /** True when this source's own daily allowance is used up. */
  exhausted: boolean;
  /**
   * Amber sentence to show next to the chip when the label had to be corrected
   * (a key was picked but a platform key answered). Absent when all is well.
   */
  warning?: string;
  /** True when the pre-call guess was wrong (kept for tests/telemetry). */
  mismatch?: boolean;
}

const meter = (used: number, limit: number): string => {
  const cap = Math.max(0, Math.round(limit));
  if (!cap) return '';
  return `${Math.max(0, Math.round(used))} / ${cap} today`;
};

/**
 * Map a `checkAndConsumeAiQuota()` result (peek or consumed) onto a badge.
 *
 * Deliberately driven by `byokSource` and not by "does a key exist in storage":
 * a key that exists but whose daily limit is spent is NOT the key answering the
 * request — the engine has already fallen through to the next source — and
 * telling the student "your own key" then would be a lie about whose money is
 * being spent.
 */
export function describeAiKeySource(quota: AiKeyQuotaLike | null | undefined): AiKeyBadge {
  const q = quota || {};
  const used = Number(q.dailyUsed) || 0;
  const limit = Number(q.dailyLimit) || 0;
  const exhausted = limit > 0 && used >= limit;

  if (q.usingByok && q.byokSource === 'user') {
    return {
      source: 'own',
      label: 'Your own key',
      short: 'Own key',
      detail: meter(used, limit) || 'your own AI key',
      title:
        'Answered with the AI key you added. It is private to your account, it has its own daily limit, and it does not use your plan quota.',
      exhausted: false,
    };
  }

  if (q.usingByok && q.byokSource === 'community') {
    return {
      source: 'community',
      label: 'Community key',
      short: 'Community',
      detail: meter(used, limit) || 'shared pool',
      title:
        'Answered with a key another student or teacher chose to share. It is free for you, its daily limit is shared by everyone using the pool, and it does not use your plan quota.',
      exhausted: false,
    };
  }

  if (q.usingByok && q.byokSource === 'campus') {
    return {
      source: 'campus',
      label: 'Campus key',
      short: 'Campus',
      detail: meter(used, limit) || "your school's key",
      title:
        "Answered with the key your institution configured, so nothing is charged to you. Its daily limit is shared by the whole campus.",
      exhausted: false,
    };
  }

  return {
    source: 'platform',
    label: 'Platform AI',
    short: exhausted ? 'Limit used' : 'Platform',
    detail: exhausted ? 'daily limit used up' : meter(used, limit) || 'on your plan',
    title:
      'Answered by the platform’s own AI within your plan allowance. Add your own free key from this panel to keep chatting past the daily limit.',
    exhausted,
  };
}

/**
 * The sentence a student must see when the key they saved did not answer.
 *
 * The quota engine counted the saved key as BYOK and the badge said "Your own
 * key", but the server refused the key's shape and answered with the platform or
 * community key instead. Reporting the badge alone in that case tells them their
 * own quota was spent when it was not — and, worse, hides that their saved key is
 * dead. Say it plainly, next to the badge.
 */
export const BYOK_SKIPPED_NOTICE =
  'Aapki saved AI key server ne accept nahi ki (format purana ya adhoora hai), isliye ye jawab platform/community key se aaya. Panel se key dobara paste karein.';

/**
 * The badge for a run whose BYOK key was refused.
 *
 * `describeAiKeySource({ ...quota, usingByok: false })` answers "who actually
 * paid", and the detail says the saved key was skipped rather than repeating a
 * meter for a key that was never spent.
 */
export function describeSkippedByok(quota: AiKeyQuotaLike | null | undefined): AiKeyBadge {
  const answered = describeAiKeySource({ ...(quota || {}), usingByok: false, byokSource: undefined });
  return {
    ...answered,
    label: `${answered.label} · your key skipped`,
    detail: 'saved key skipped',
    title: BYOK_SKIPPED_NOTICE,
  };
}

/**
 * "Saved key ka status kya hai?" — one line for the key drawer / banner.
 *
 * `undefined` status means the key predates the live check (or was never tested):
 * say so instead of the old unconditional "Active ✓", which is precisely the
 * claim a student could disprove by deleting the key in AI Studio.
 */
export function describeSavedKeyStatus(
  status?: { version?: 2; state: 'valid' | 'invalid'; checkedAt?: string; model?: string; reason?: string } | null,
): { tone: 'valid' | 'invalid' | 'unverified'; label: string; detail: string } | null {
  // A proof from the first version of the check is not evidence: that gate
  // rejected real keys over their prefix and could mark a key "rejected" after a
  // network blip. Showing it as "not tested yet" is the honest reading.
  if (status && status.version !== 2) {
    return {
      tone: 'unverified',
      label: 'Key saved — not tested yet',
      detail: 'Ek baar "Test key" dabayein: hum AI se ek sawal poochh kar dekhenge ki ye key sach me jawab deti hai.',
    };
  }
  if (!status) {
    return {
      tone: 'unverified',
      label: 'Key saved — not tested yet',
      detail: 'Test key dabaiye: hum Google par ek chhoti request chala kar dekhenge ki ye key sach me kaam karti hai.',
    };
  }
  if (status.state === 'valid') {
    return {
      tone: 'valid',
      label: 'Key tested ✓',
      detail: status.model
        ? `${status.model} se asli jawab aaya — ab aapki AI requests isi key se jayengi.`
        : 'Asli jawab aa gaya — ab aapki AI requests isi key se jayengi.',
    };
  }
  return {
    tone: 'invalid',
    label: 'Key rejected',
    detail:
      status.reason ||
      'Google ne ye key accept nahi ki. AI Studio me check karein, nayi key banayein, phir dobara save karein.',
  };
}
