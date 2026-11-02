/**
 * Shared helpers for the Institute Discovery screens (public directory +
 * institute profile). Kept dependency-free so both the in-app views and the
 * logged-out shell can use them.
 *
 * The profile view is addressed by TWO url params — `?view=institute-profile`
 * (the AppView, synced by viewRoute) and `ins=<institution id>` (which one).
 * `syncViewToUrl` only rewrites the `view` key, so `ins` survives navigation.
 */

/** The `ins` url param, when the address bar actually names a profile. */
export function readInstituteParam(): string {
  if (typeof window === 'undefined') return '';
  return (new URLSearchParams(window.location.search).get('ins') || '').trim();
}

/**
 * Navigate to one institute's public profile: pushes a real history entry with
 * BOTH params set, then moves the app view. Back therefore returns to the
 * directory with the directory's URL intact.
 */
export function openInstituteProfile(id: string, setCurrentView: (v: never) => void): void {
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'institute-profile');
    url.searchParams.set('ins', id);
    window.history.pushState({ view: 'institute-profile' }, '', `${url.pathname}${url.search}${url.hash}`);
  }
  setCurrentView('institute-profile' as never);
}

/** Back to the directory without leaving an `ins` param behind. */
export function openInstitutesDirectory(setCurrentView: (v: never) => void): void {
  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'institutes');
    url.searchParams.delete('ins');
    window.history.pushState({ view: 'institutes' }, '', `${url.pathname}${url.search}${url.hash}`);
  }
  setCurrentView('institutes' as never);
}

/** ★★★★☆ out of 5, half-stars rounded down — plain text, no font needed. */
export function starsOf(rating: number): string {
  const full = Math.max(0, Math.min(5, Math.floor(rating)));
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

/** Average rating across reviews, or null when nobody has reviewed yet. */
export function averageRating(ratings: number[]): number | null {
  if (!ratings.length) return null;
  return ratings.reduce((a, b) => a + b, 0) / ratings.length;
}

/** wa.me deep link with a prefilled enquiry — no API, no key, works everywhere. */
export function waEnquiryLink(phone: string, instituteName: string, viewerName?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const withCc = digits.length === 10 ? `91${digits}` : digits;
  const from = viewerName ? ` (${viewerName})` : '';
  const text = `Namaste! Main ${instituteName} ke baare me janna chahta/chahti hoon — admission, batches aur fees ke bare me bataiye.${from}`;
  return `https://wa.me/${withCc}?text=${encodeURIComponent(text)}`;
}

/** "850m door" style distance is NOT claimed (we have no geo data) — instead a
 * one-line "kahan hai" built from whatever address parts exist. */
export function locationLine(parts: Array<string | undefined>): string {
  return parts.filter(Boolean).join(', ');
}

/** ₹4,500/mo — the fees string the admin typed is shown as-is (never invented). */
/**
 * Batch fees are typed by hand, so the school may have written "₹4,500",
 * "Rs. 4500 / month", "INR 4500" or just "4500 / month". Prefix a single ₹ and
 * drop whatever currency word they already used — printing "₹₹4,500" or
 * "₹Rs. 4500" on a public profile makes the school look careless.
 */
export function feesLine(fees?: string): string {
  const cleaned = (fees || '')
    .trim()
    .replace(/^(?:₹|Rs\.?|INR)\s*/i, '')
    .trim();
  return cleaned ? `₹${cleaned}` : 'Fees publish nahi ki';
}

/** Every exam tag worth filtering on, derived from the listings themselves. */
export function collectExams(listings: Array<{ batches?: Array<{ targetExam?: string }> }>): string[] {
  const set = new Set<string>();
  for (const l of listings) for (const b of l.batches || []) if (b.targetExam) set.add(b.targetExam);
  return Array.from(set).sort();
}
