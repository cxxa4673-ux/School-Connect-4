/** Custom drills are unranked and use server-held answer keys, not client scoring rules. */
export function parsePracticeQuestionIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 200)
    return null;
  if (value.some((v) => typeof v !== "string" || !v.trim() || v.length > 160))
    return null;
  const ids = value as string[];
  return new Set(ids).size === ids.length ? ids : null;
}
