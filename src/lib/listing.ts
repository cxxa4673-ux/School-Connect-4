/**
 * THE PUBLIC LISTING — private → listed → verified.
 *
 * A tuition used to be invisible until a platform admin approved it, which is
 * the wrong default for a one-person tuition: the owner knows their students,
 * and a student who has the School-Connect code must be able to find it.
 *
 * Three levels now:
 *
 *   off      → PRIVATE. Not in the public directory — but never hidden: the
 *              institute's own students see it, and the SC code finds it.
 *   listed   → LISTED. The owner put it in the directory themselves. It is in
 *              search, it has a page, it takes join requests — it simply does
 *              not carry the VERIFIED badge, because the platform has not
 *              endorsed it yet.
 *   pending  → UNDER REVIEW. The owner asked for the verified badge.
 *   approved → VERIFIED. The platform admin approved it; the badge shows.
 *   rejected → sent back with a note; the owner fixes it and re-requests.
 *
 * The server and the client both ask these two functions, so "is this
 * institute in the directory?" has ONE answer.
 */

export const LISTING_STATUSES = [
  'off',
  'listed',
  'pending',
  'approved',
  'rejected',
] as const;

export type ListingStatus = (typeof LISTING_STATUSES)[number];

/** True when the institute appears in the public directory. */
export function isPubliclyListed(status: string | null | undefined): boolean {
  return status === 'listed' || status === 'approved';
}

/**
 * True when the platform has endorsed the institute.
 *
 * This is the VERIFIED badge — the one thing a self-listed institute does not
 * have.
 */
export function isVerifiedListing(status: string | null | undefined): boolean {
  return status === 'approved';
}

/** True when the owner is waiting for the platform's verdict. */
export function isUnderReview(status: string | null | undefined): boolean {
  return status === 'pending';
}
