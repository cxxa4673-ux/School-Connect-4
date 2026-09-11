/**
 * GET /api/chat/health's verdict logic.
 *
 * The point of these tests is the ONE property that matters for
 * "mera message dost tak jayega?": a check that could not be made is never
 * reported as a pass. Every case asserts `ok` plus the exact remediation the
 * operator needs.
 */
import { describe, expect, it, vi } from 'vitest';
import { runChatDeliveryHealth } from '../chatDeliveryHealth';

const URL = 'https://proj.supabase.co';
const KEY = 'anon-key';

interface FakeRow {
  ok?: boolean;
  status?: number;
  body?: unknown;
  errorText?: string;
}

/** `routes`: URL fragment → what PostgREST would answer for it. */
function fakeFetch(routes: Record<string, FakeRow | ((url: string) => FakeRow)>, opts: { throwOn?: RegExp } = {}) {
  const seen: string[] = [];
  const fn = vi.fn(async (raw: any) => {
    const url = String(raw);
    seen.push(url);
    if (opts.throwOn && opts.throwOn.test(url)) throw new Error('fetch failed');
    for (const [fragment, value] of Object.entries(routes)) {
      if (url.includes(fragment)) {
        const row = typeof value === 'function' ? value(url) : value;
        const status = row.status ?? (row.ok === false ? 400 : 200);
        return {
          ok: row.ok ?? status < 400,
          status,
          text: async () => row.errorText ?? JSON.stringify(row.body ?? ''),
          json: async () => row.body,
        } as unknown as Response;
      }
    }
    // Anything not modelled: 200 with an empty array (a clean schema).
    return { ok: true, status: 200, text: async () => '[]', json: async () => [] } as unknown as Response;
  });
  return { fn, seen };
}

const healthyChecks = {
  table_chat_channels: true,
  table_chat_messages: true,
  col_chat_channels_last_read_at: true,
  col_chat_messages_sent_at_iso: true,
  col_chat_messages_is_edited: true,
  col_chat_messages_is_deleted: true,
  published_chat_channels: true,
  published_chat_messages: true,
  rls_chat_channels: true,
  rls_chat_messages: true,
  policy_channel_member_insert: true,
  policy_message_insert: true,
  fn_toggle_message_reaction: true,
  unique_school_connect_id: true,
};

describe('runChatDeliveryHealth', () => {
  it('says the truth when the build has no backend at all', async () => {
    const { fn, seen } = fakeFetch({});
    const report = await runChatDeliveryHealth({ supabaseUrl: '', supabaseAnonKey: '', fetchImpl: fn as never });

    expect(report.storageMode).toBe('local');
    expect(report.ok).toBe(false);
    expect(report.checks.backendConfigured).toBe(false);
    expect(report.fixes[0]).toMatch(/SUPABASE_URL/);
    // And it must not touch the network when there is nothing to ask.
    expect(seen).toHaveLength(0);
  });

  it('passes a project with the columns, the publication and the policies', async () => {
    const { fn } = fakeFetch({
      'rpc/chat_delivery_health': { body: { ok: true, checks: healthyChecks, fixes: [] } },
    });
    const report = await runChatDeliveryHealth({ supabaseUrl: URL, supabaseAnonKey: KEY, fetchImpl: fn as never });

    expect(report.ok).toBe(true);
    expect(report.checks.published_chat_messages).toBe(true);
    expect(report.fixes).toEqual([]);
  });

  it('names migration 023 when the new chat columns are absent', async () => {
    const { fn } = fakeFetch({
      'sent_at_iso': { ok: false, status: 400, errorText: "Could not find the 'sent_at_iso' column of 'chat_messages' in the schema cache" },
      'is_edited': { ok: false, status: 400, errorText: "Could not find the 'is_edited' column of 'chat_messages' in the schema cache" },
      'last_read_at': { ok: false, status: 400, errorText: "Could not find the 'last_read_at' column of 'chat_channels' in the schema cache" },
      'rpc/chat_delivery_health': { ok: false, status: 404, errorText: 'schema cache: function chat_delivery_health does not exist' },
    });
    const report = await runChatDeliveryHealth({ supabaseUrl: URL, supabaseAnonKey: KEY, fetchImpl: fn as never });

    expect(report.checks.col_chat_messages_sent_at_iso).toBe(false);
    expect(report.checks.col_chat_channels_last_read_at).toBe(false);
    expect(report.ok).toBe(false);
    expect(report.fixes[0]).toMatch(/023_chat_delivery_guard\.sql/);
    // The 404 is understood as "023 not installed", not as "chat is broken".
    expect(report.healthFunctionMissing).toBe(true);
    expect(report.notes.join(' ')).toMatch(/SQL Editor/);
  });

  it('still tells the operator about live delivery when only the publication is missing', async () => {
    const { fn } = fakeFetch({
      'rpc/chat_delivery_health': {
        body: {
          ok: false,
          checks: { ...healthyChecks, published_chat_messages: false, published_chat_channels: false },
          fixes: ['Realtime publication…'],
        },
      },
    });
    const report = await runChatDeliveryHealth({ supabaseUrl: URL, supabaseAnonKey: KEY, fetchImpl: fn as never });

    expect(report.ok).toBe(false);
    expect(report.checks.published_chat_messages).toBe(false);
    expect(report.fixes.some((f) => /supabase_realtime/.test(f))).toBe(true);
    // The columns are fine, so nobody should be told to add them.
    expect(report.fixes.join(' ')).not.toMatch(/sent_at_iso/);
  });

  it('reports a dead network as unknown, never as healthy', async () => {
    const { fn } = fakeFetch({}, { throwOn: /.*/ });
    const report = await runChatDeliveryHealth({ supabaseUrl: URL, supabaseAnonKey: KEY, fetchImpl: fn as never });

    expect(report.checks.reachable).toBeNull();
    expect(report.checks.col_chat_messages_sent_at_iso).toBeNull();
    expect(report.ok).toBe(false);
    expect(report.fixes[0]).toMatch(/did not answer/);
  });

  it('treats a missing table as a hard failure', async () => {
    const { fn } = fakeFetch({
      'chat_messages?select=id': { ok: false, status: 404, errorText: 'Could not find the table public.chat_messages in the schema cache' },
      'chat_channels?select=id': { ok: false, status: 404, errorText: 'Could not find the table public.chat_channels in the schema cache' },
      'rpc/chat_delivery_health': { ok: false, status: 404, errorText: 'not found' },
    });
    const report = await runChatDeliveryHealth({ supabaseUrl: URL, supabaseAnonKey: KEY, fetchImpl: fn as never });

    expect(report.checks.table_chat_messages).toBe(false);
    expect(report.ok).toBe(false);
    expect(report.fixes[0]).toMatch(/20260826112805_create_school_connect_tables\.sql/);
  });
});
