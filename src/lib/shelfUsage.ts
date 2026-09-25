/**
 * "Jo button zyada use hota hai wo pehle dikhe."
 *
 * Study/Library ke shelf chips (Books, Guides, Notes, Concept Maps, Formula
 * Sheets, Practice, Revision Papers) sab ke liye ek hi row me hain — lekin har
 * student ka kaam alag hota hai. Ek JEE wala roz "Formula Sheets" kholta hai,
 * dusra "PYQ/Practice". Isliye chip ka apna count yaad rakhte hain aur row ko
 * usi hisaab se sajaate hain.
 *
 * Rules:
 *   • `All` hamesha pehla — wo reset/"sab dikhao" hai, popular hone ka sawal
 *     hi nahi. (Isliye uski ginti se order nahi badalta.)
 *   • Baaki chips: count desc, barabar hone par purana (canonical) order —
 *     isse row baithe-baithe aage-peeche nahi naachti.
 *   • Sab kuch per-account localStorage me (device bhi, account bhi). Kisi
 *     dusre student ka taste yaad nahi rehta.
 */

export const SHELF_USAGE_KEY = 'sc_shelf_usage_v1';

export type ShelfUsage = Record<string, number>;

/** Per-account bucket — bina login (demo/anon) ke liye `anon` bucket. */
export const shelfUsageStorageKey = (userId?: string | null): string =>
  `${SHELF_USAGE_KEY}::${(userId || '').trim() || 'anon'}`;

const canUseStorage = (): boolean => {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch {
    return false;
  }
};

/** Kitni baar koi chip chala — kharab/na-mila data par khali map. */
export const readShelfUsage = (userId?: string | null): ShelfUsage => {
  if (!canUseStorage()) return {};
  try {
    const raw = localStorage.getItem(shelfUsageStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: ShelfUsage = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const n = Number(value);
      if (key && Number.isFinite(n) && n > 0) clean[key] = Math.floor(n);
    }
    return clean;
  } catch {
    return {};
  }
};

/**
 * Ek tap ginti me jod do. Wapas naya map deta hai (state refresh karne ke liye).
 * Storage band ho (private mode) to chup-chaap kuch nahi karta — filter kabhi
 * is wajah se fail nahi hona chahiye.
 */
export const recordShelfUse = (userId: string | null | undefined, shelf: string): ShelfUsage => {
  const current = readShelfUsage(userId);
  if (!shelf) return current;
  const next: ShelfUsage = { ...current, [shelf]: (current[shelf] || 0) + 1 };
  if (canUseStorage()) {
    try {
      localStorage.setItem(shelfUsageStorageKey(userId), JSON.stringify(next));
    } catch {
      /* quota/private mode — chalne do, sirf yaaddasht nahi rahegi */
    }
  }
  return next;
};

/**
 * Canonical list ko usage ke hisaab se saja do. `pin` (default `All`) sabse
 * pehle rehta hai; baaki count desc, tie par canonical order (stable sort).
 */
export const orderShelvesByUsage = <T extends string>(
  shelves: readonly T[],
  usage: ShelfUsage,
  pin: T | null = 'All' as unknown as T,
): T[] => {
  const score = (s: T) => (pin && s === pin ? Number.POSITIVE_INFINITY : usage[s] || 0);
  return shelves
    .map((shelf, index) => ({ shelf, index, score: score(shelf) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.shelf);
};
