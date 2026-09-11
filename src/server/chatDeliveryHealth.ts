/**
 * @dev-panel-only
 * ye module sirf developer-only `/api/chat/health` panel ka PAYLOAD banata hai (endpoint production me `devDiagnosticsGate` ke peeche 404 deta hai).
 *
 * Isliye andar ki saari copy (provider names, env-var naam, console steps,
 * sender address) intentionally dev-facing hai — visitor tak ye pahunchta hi
 * nahi. Static sweep (devTextHidden.test.tsx) is marker ko padh kar file ko
 * exempt karta hai; marker hataya to test fail hoga.
 */
/**
 * Chat delivery health: can a message typed on one device reach another?
 *
 * "Mera msg dost tak jayega?" cannot be answered by reading the code — it is a
 * property of the DEPLOYMENT, and it breaks on three separate things:
 *
 *   1. the build must have a Supabase project at all (no `VITE_SUPABASE_URL` →
 *      the app runs on localStorage and nothing can leave the browser),
 *   2. the schema must carry the columns the client writes
 *      (`chat_messages.sent_at_iso / is_edited / is_deleted`,
 *      `chat_channels.last_read_at` — migration 20260908120000), and
 *   3. those tables must be in the `supabase_realtime` publication, or an open
 *      device hears nothing live and only the fallback poll delivers.
 *
 * So each item is ASKED, not assumed:
 *
 *   backend configured → resolved from the server's own env (values are never
 *                        echoed back),
 *   columns            → one `?limit=0` read per column against PostgREST, which
 *                        answers even on a project where migration 023 has not
 *                        been run,
 *   everything else    → `public.chat_delivery_health()` (added by
 *                        supabase/migrations/023_chat_delivery_guard.sql), a
 *                        SECURITY DEFINER function that returns structural
 *                        booleans only.
 *
 * SECURITY: returns booleans, column names and remediation hints. No row data,
 * no counts, no keys.
 */

const MISSING_COLUMN = /does not exist|could not find the|relation .* does not exist|schema cache/i;
const NO_SUCH_FUNCTION = /chat_delivery_health.*(does not exist|not found)|could not find the function|check that your query specifies a column|function public\.chat_delivery_health/i;

export type ChatHealthCheck = boolean | null;

export interface ChatDeliveryChecks {
  backendConfigured: ChatHealthCheck;
  reachable: ChatHealthCheck;
  table_chat_channels: ChatHealthCheck;
  table_chat_messages: ChatHealthCheck;
  col_chat_channels_last_read_at: ChatHealthCheck;
  col_chat_messages_sent_at_iso: ChatHealthCheck;
  col_chat_messages_is_edited: ChatHealthCheck;
  col_chat_messages_is_deleted: ChatHealthCheck;
  published_chat_channels: ChatHealthCheck;
  published_chat_messages: ChatHealthCheck;
  rls_chat_channels: ChatHealthCheck;
  rls_chat_messages: ChatHealthCheck;
  policy_channel_member_insert: ChatHealthCheck;
  policy_message_insert: ChatHealthCheck;
  fn_toggle_message_reaction: ChatHealthCheck;
  unique_school_connect_id: ChatHealthCheck;
}

export interface ChatHealthReport {
  ok: boolean;
  checkedAt: string;
  /** 'supabase' when a project is wired up, 'local' when the build has none. */
  storageMode: 'supabase' | 'local';
  checks: ChatDeliveryChecks;
  /** Plain-language next actions, ordered by how much they block delivery. */
  fixes: string[];
  /** True when 023 has not been applied, so the deep checks could not run. */
  healthFunctionMissing: boolean;
  notes: string[];
}

export interface ChatHealthInput {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseServiceRoleKey?: string;
  /** Inject for tests. */
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const emptyChecks = (): ChatDeliveryChecks => ({
  backendConfigured: null,
  reachable: null,
  table_chat_channels: null,
  table_chat_messages: null,
  col_chat_channels_last_read_at: null,
  col_chat_messages_sent_at_iso: null,
  col_chat_messages_is_edited: null,
  col_chat_messages_is_deleted: null,
  published_chat_channels: null,
  published_chat_messages: null,
  rls_chat_channels: null,
  rls_chat_messages: null,
  policy_channel_member_insert: null,
  policy_message_insert: null,
  fn_toggle_message_reaction: null,
  unique_school_connect_id: null,
});

function normalizeUrl(raw: string): string {
  return raw.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
}

/**
 * One `limit=0` read against a single column.
 *
 * `limit=0` means the response body is always empty, so nothing is read even if
 * the key were privileged — the answer we want is in the STATUS and the error
 * TEXT: an unknown column comes back as a 400 naming it, an unknown table as a
 * 404, and a live schema as a 200.
 */
async function probeColumn(
  fetchImpl: typeof fetch,
  base: string,
  key: string,
  table: string,
  column: string,
  timeoutMs: number,
  /**
   * `column` — is this column in the table?
   * `table`  — does this table exist at all? (probed with `id`, which every
   *            table in this schema has)
   */
  kind: 'column' | 'table' = 'column'
): Promise<ChatHealthCheck> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(
      `${base}/rest/v1/${table}?select=${column}&limit=0`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: controller.signal }
    );
    if (res.ok) return true;
    const text = await res.text().catch(() => '');
    if (/could not find the table|relation .* does not exist/i.test(text)) {
      // A missing table is a definite NO for the table probe; for a column
      // probe it is indistinguishable from "the table is named differently
      // here", so leave that one to the table probe.
      return kind === 'table' ? false : null;
    }
    // The column is genuinely absent from the schema cache…
    if (MISSING_COLUMN.test(text) && text.toLowerCase().includes(column)) return false;
    // Denied / unreachable: unknown, never a pass.
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runHealthFunction(
  fetchImpl: typeof fetch,
  base: string,
  key: string,
  timeoutMs: number
): Promise<{ value?: Record<string, unknown>; missing: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${base}/rest/v1/rpc/chat_delivery_health`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: '{}',
      signal: controller.signal,
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      // PostgREST wraps a scalar-returning function in an array.
      const value = Array.isArray(json) ? json[0] : json;
      return { value: (value || undefined) as Record<string, unknown> | undefined, missing: !value };
    }
    const text = await res.text().catch(() => '');
    if (res.status === 404 || NO_SUCH_FUNCTION.test(text)) return { missing: true };
    return { missing: false };
  } catch {
    return { missing: false };
  } finally {
    clearTimeout(timer);
  }
}

const asBool = (v: unknown): ChatHealthCheck => (typeof v === 'boolean' ? v : null);

/**
 * Run every check. Never throws: an unreachable database produces `null`s plus a
 * note, because "we could not ask" must never be reported as "it works".
 */
export async function runChatDeliveryHealth(input: ChatHealthInput): Promise<ChatHealthReport> {
  const checkedAt = new Date().toISOString();
  const checks = emptyChecks();
  const fixes: string[] = [];
  const notes: string[] = [];
  let healthFunctionMissing = false;

  const url = input.supabaseUrl ? normalizeUrl(input.supabaseUrl) : '';
  const key = input.supabaseAnonKey || '';
  if (!url || !key) {
    checks.backendConfigured = false;
    fixes.push(
      'SUPABASE_URL aur SUPABASE_ANON_KEY (Vercel → Settings → Environment Variables, aur build ke liye VITE_ waale) set karo, phir Redeploy. Abhi app localStorage par chal raha hai — koi message doosre device tak jahi nahi sakta.'
    );
    return {
      ok: false,
      checkedAt,
      storageMode: 'local',
      checks,
      fixes,
      healthFunctionMissing: false,
      notes: ['No Supabase project is configured for this deployment, so the database was not contacted.'],
    };
  }
  checks.backendConfigured = true;

  const fetchImpl = input.fetchImpl ?? fetch;
  const timeoutMs = input.timeoutMs ?? 6000;

  const columns: Array<[keyof ChatDeliveryChecks, string, string, 'column' | 'table']>= [
    ['table_chat_messages', 'chat_messages', 'id', 'table'],
    ['table_chat_channels', 'chat_channels', 'id', 'table'],
    ['col_chat_messages_sent_at_iso', 'chat_messages', 'sent_at_iso', 'column'],
    ['col_chat_messages_is_edited', 'chat_messages', 'is_edited', 'column'],
    ['col_chat_messages_is_deleted', 'chat_messages', 'is_deleted', 'column'],
    ['col_chat_channels_last_read_at', 'chat_channels', 'last_read_at', 'column'],
  ];
  const probed = await Promise.all(
    columns.map(([name, table, column, kind]) =>
      probeColumn(fetchImpl, url, key, table, column, timeoutMs, kind).then((value) => [name, value] as const)
    )
  );
  let anyAnswered = false;
  for (const [name, value] of probed) {
    checks[name] = value;
    if (value !== null) anyAnswered = true;
  }
  if (!anyAnswered) {
    notes.push('PostgREST did not answer (network, wrong URL, or the anon key was rejected). Nothing below can be confirmed.');
  } else {
    checks.reachable = true;
  }

  const deep = await runHealthFunction(fetchImpl, url, key, timeoutMs);
  if (deep.value) {
    healthFunctionMissing = false;
    const nested = (deep.value.checks || {}) as Record<string, unknown>;
    for (const name of Object.keys(checks) as (keyof ChatDeliveryChecks)[]) {
      const v = asBool(nested[name]);
      // The function is authoritative for everything except the two probes we
      // just answered (and it must never be able to turn a real `false` into a
      // `null`).
      if (v !== null && (checks[name] === null || checks[name] === v)) checks[name] = v;
    }
    if (Array.isArray(deep.value.fixes)) {
      for (const f of deep.value.fixes) if (typeof f === 'string' && !fixes.includes(f)) fixes.push(f);
    }
  } else if (deep.missing) {
    healthFunctionMissing = true;
    notes.push(
      'public.chat_delivery_health() is not installed, so the publication / RLS / reaction-function checks could not run. Paste supabase/migrations/023_chat_delivery_guard.sql into Supabase → SQL Editor → Run (it is idempotent) and re-check.'
    );
  }

  // Ordered by what blocks delivery, so the first fix is always the important one.
  if (checks.table_chat_messages === false || checks.table_chat_channels === false) {
    fixes.unshift('Chat tables are missing: run supabase/migrations/20260826112805_create_school_connect_tables.sql.');
  }
  const colsMissing =
    checks.col_chat_messages_sent_at_iso === false ||
    checks.col_chat_messages_is_edited === false ||
    checks.col_chat_messages_is_deleted === false ||
    checks.col_chat_channels_last_read_at === false;
  if (colsMissing) {
    fixes.unshift(
      'Chat columns from migration 20260908120000 are missing (sent_at_iso / is_edited / is_deleted / last_read_at). Run supabase/migrations/023_chat_delivery_guard.sql in Supabase → SQL Editor — it is idempotent and adds exactly these.'
    );
  }
  if (checks.published_chat_messages === false || checks.published_chat_channels === false) {
    fixes.unshift(
      'Realtime publication does not include the chat tables: open client devices get no live messages (the app still catches up by polling every 5 s). 023 fixes this too — or Supabase → Database → Publications → supabase_realtime → tick chat_channels and chat_messages.'
    );
  }
  if (checks.reachable !== true) {
    fixes.unshift('The Supabase REST API did not answer. Check SUPABASE_URL / SUPABASE_ANON_KEY in Vercel and that the project is not paused (Supabase pauses inactive free projects).');
  }

  // `backendConfigured` is not in this list: without a backend the function has
  // already returned `ok: false` with the env-var fix, above.
  const blocking = [
    checks.reachable !== true,
    checks.table_chat_messages === false,
    checks.col_chat_messages_sent_at_iso === false,
    checks.published_chat_messages === false,
  ];
  return {
    ok: checks.backendConfigured === true && checks.reachable === true && !blocking.some(Boolean),
    checkedAt,
    storageMode: 'supabase',
    checks,
    fixes,
    healthFunctionMissing,
    notes,
  };
}
