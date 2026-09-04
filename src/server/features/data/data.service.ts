/**
 * SERVICE layer for the `/api/data/:collection` endpoint.
 *
 * Pure business logic (no HTTP): resolves a collection name to a Supabase
 * table, applies clamped pagination + whitelisted sorting, and returns a
 * paginated body. Reads go through a small read-through cache so repeated
 * admin views are instant.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError, type KVStore, parsePagination, parseSort, paginatedResponse, cachedJson } from '../../core';

/** Client-facing collection name → Supabase table (whitelist; never user SQL). */
const ALLOWED_TABLES: Record<string, string> = {
  tests: 'tests',
  questions: 'questions',
  testAttempts: 'test_attempts',
  profiles: 'profiles',
  dailyGoals: 'daily_goals',
  bookmarks: 'bookmarks',
  marketplaceItems: 'marketplace_items',
  exams: 'exam_options',
  classes: 'class_options',
  studentSyllabusRecords: 'student_syllabus_records',
  auditLogs: 'audit_logs',
};

const SORTABLE_COLUMNS = ['created_at', 'updated_at', 'id', 'title', 'name'] as const;

export async function getDataPage(
  deps: { client: SupabaseClient | null; store: KVStore },
  collection: string,
  query: Record<string, unknown>
): Promise<{ body: Record<string, unknown>; cached: boolean }> {
  const table = ALLOWED_TABLES[collection];
  if (!table) {
    throw ApiError.notFound(`Unknown collection "${collection}".`);
  }
  if (!deps.client) {
    throw ApiError.serviceUnavailable('Supabase is not configured for this data endpoint.');
  }

  const page = parsePagination(query, { defaultLimit: 20, maxLimit: 100 });
  const sort = parseSort(query, SORTABLE_COLUMNS, 'created_at');

  const cacheKey = `data:${collection}:${page.page}:${page.limit}:${sort.column}:${sort.order}`;

  const { value, cached } = await cachedJson(
    deps.store,
    cacheKey,
    10_000,
    async () => {
      const { data, count, error } = await deps.client!
        .from(table)
        .select('*', { count: 'exact' })
        .order(sort.column, { ascending: sort.order === 'asc' })
        .range(page.from, page.to);

      if (error) {
        throw new ApiError(502, `Supabase query failed: ${error.message}`, error, 'UPSTREAM_ERROR');
      }

      return { rows: data || [], total: count ?? null };
    }
  );

  return { body: paginatedResponse(value.rows, page, value.total), cached };
}
