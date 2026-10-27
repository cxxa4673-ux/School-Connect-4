#!/usr/bin/env node
// Read-only: no user/record mutations, no key values printed. Uses server env or
// .env, never accepts secrets as command arguments. This is NOT an RLS write test.
import "dotenv/config";
const url = (
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  ""
).replace(/\/$/, "");
const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error(
    "NOT READY: configure SUPABASE_URL and SUPABASE_ANON_KEY in your private environment. No database request was made.",
  );
  process.exit(1);
}
let failed = false;
async function check(label, path, expected = 200) {
  try {
    const response = await fetch(`${url}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    });
    if (response.status !== expected) {
      failed = true;
      console.error(
        `FAIL: ${label} (HTTP ${response.status}; check migrations, key type and grants)`,
      );
      return;
    }
    const rows = expected === 200 ? await response.json() : null;
    console.log(
      `PASS: ${label}${Array.isArray(rows) && !rows.length ? " (empty result)" : ""}`,
    );
    return rows;
  } catch {
    failed = true;
    console.error(`FAIL: ${label} (network/URL unavailable)`);
  }
}
await check(
  "public question catalogue",
  "questions_safe?select=id,exam_type,deleted_at&deleted_at=is.null&limit=1",
);
await check(
  "test-series columns",
  "tests?select=id,series_title,scheduled_at&limit=1",
);
// Permission denial proves the table is not anonymously readable; 404 means
// missing schema, NOT a successful privacy check.
await check(
  "anonymous preparation access denied",
  "preparation_records?select=id&limit=1",
  401,
);
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  failed = true;
  console.error(
    "NOT READY: server-only SUPABASE_SERVICE_ROLE_KEY is missing; real answer-key scoring cannot run.",
  );
} else
  console.log(
    "INFO: server service-role variable is present (its validity and deployed API are not verified by this check).",
  );
console.log(
  "Next: run the two-account browser checklist in docs/PRODUCTION_PREPARATION_CHECKLIST.md (the one-off verify_preparation.sql paste is retired; its checks live in supabase/migrations).",
);
process.exitCode = failed ? 1 : 0;
