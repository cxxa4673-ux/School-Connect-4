export const DEFAULT_PAGE_LIMIT = 25;
export const MAX_PAGE_LIMIT = 100;

export interface CursorPayload {
  sortValue: string | number;
  id: string;
}

export interface ParsedPagination {
  limit: number;
  cursor: CursorPayload | null;
}

export interface CursorPage<T> {
  items: T[];
  pageInfo: {
    limit: number;
    hasNextPage: boolean;
    nextCursor: string | null;
  };
}

export function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify({ s: payload.sortValue, i: payload.id }), 'utf8').toString('base64url');
}

export function decodeCursor(raw: unknown): CursorPayload | null {
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 512) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw.trim(), 'base64url').toString('utf8')) as {
      s?: unknown;
      i?: unknown;
    };
    if (
      (typeof parsed.s === 'string' || typeof parsed.s === 'number') &&
      typeof parsed.i === 'string' &&
      parsed.i.length > 0
    ) {
      return { sortValue: parsed.s, id: parsed.i };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Parses `limit` and `cursor` query parameters with a strict ceiling of 100
 * items per page so no client can request unbounded result sets.
 */
export function parseCursorPagination(
  query: Record<string, unknown>,
  defaults: { defaultLimit?: number; maxLimit?: number } = {},
): ParsedPagination {
  const maxLimit = Math.min(MAX_PAGE_LIMIT, Math.max(1, defaults.maxLimit ?? MAX_PAGE_LIMIT));
  const fallback = Math.min(maxLimit, Math.max(1, defaults.defaultLimit ?? DEFAULT_PAGE_LIMIT));

  const rawLimit = Number(query.limit);
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1
    ? Math.min(maxLimit, Math.floor(rawLimit))
    : fallback;

  return {
    limit,
    cursor: decodeCursor(query.cursor),
  };
}

/**
 * Slices `limit + 1` fetched rows into a cursor page without an extra `COUNT(*)` query.
 */
export function buildCursorPage<T>(
  rowsPlusOne: T[],
  limit: number,
  extractCursor: (row: T) => CursorPayload,
): CursorPage<T> {
  const safeLimit = Math.min(MAX_PAGE_LIMIT, Math.max(1, Math.floor(limit)));
  const hasNextPage = rowsPlusOne.length > safeLimit;
  const items = hasNextPage ? rowsPlusOne.slice(0, safeLimit) : rowsPlusOne;
  const last = items.length > 0 ? items[items.length - 1] : undefined;

  return {
    items,
    pageInfo: {
      limit: safeLimit,
      hasNextPage,
      nextCursor: hasNextPage && last ? encodeCursor(extractCursor(last)) : null,
    },
  };
}
