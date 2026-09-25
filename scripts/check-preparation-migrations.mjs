// Isolated in-memory PostgreSQL regression. Never connects to or mutates production.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const repo = new URL("../", import.meta.url).pathname;
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
GRANT USAGE ON SCHEMA public,auth TO authenticated,anon;
CREATE TABLE public.profiles(id text PRIMARY KEY); CREATE TABLE public.tests(id text PRIMARY KEY);
INSERT INTO public.profiles VALUES ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');`);
for (let pass = 0; pass < 2; pass++)
  for (const file of [
    "20260920090000_preparation_records.sql",
    "20260920100000_preparation_sync_guard.sql",
    "20260921090000_weak_topic_pack.sql",
    "20260922120000_remove_preparation_stages.sql",
  ])
    await db.exec(readFileSync(`${repo}/supabase/migrations/${file}`, "utf8"));
console.log(
  "PASS: all migrations apply twice (idempotent), real PostgreSQL engine",
);
const a = "11111111-1111-4111-8111-111111111111",
  b = "22222222-2222-4222-8222-222222222222";
await db.exec(`SET ROLE authenticated; SET request.jwt.claim.sub='${a}';`);
const put = async (id, kind, data, at, user = a) =>
  await db.query(
    `INSERT INTO public.preparation_records(id,user_id,kind,data,updated_at) VALUES($1,$2,$3,$4::jsonb,$5) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data,updated_at=EXCLUDED.updated_at RETURNING *`,
    [id, user, kind, JSON.stringify(data), at],
  );
await put(
  "collection",
  "collection",
  { name: "initial" },
  "2026-09-20T10:00:00Z",
);
await put(
  "collection",
  "collection",
  { deleted: true },
  "2026-09-20T12:00:00Z",
);
assert.equal(
  (
    await put(
      "collection",
      "collection",
      { name: "stale" },
      "2026-09-20T11:00:00Z",
    )
  ).rows[0].data.deleted,
  true,
);
console.log(
  "PASS: stale offline upsert returns cloud tombstone without resurrection",
);
await put("practice", "practice", { isCorrect: false }, "2026-09-20T10:00:00Z");
assert.equal(
  (
    await put(
      "practice",
      "practice",
      { isCorrect: true },
      "2026-09-20T13:00:00Z",
    )
  ).rows[0].data.isCorrect,
  false,
);
console.log("PASS: cross-device duplicate answer keeps first checked result");
await db.exec(`SET request.jwt.claim.sub='${b}';`);
assert.equal(
  (await db.query("SELECT * FROM public.preparation_records")).rows.length,
  0,
);
await assert.rejects(
  () => put("illegal", "goal", {}, "2026-09-20T10:00:00Z", a),
  /row-level security/,
);
assert.equal(
  (
    await db.query(
      `UPDATE public.preparation_records SET data='{}' RETURNING id`,
    )
  ).rows.length,
  0,
);
assert.equal(
  (await db.query("DELETE FROM public.preparation_records RETURNING id")).rows
    .length,
  0,
);
console.log(
  "PASS: account B cannot read, insert, update or delete account A records",
);
await assert.rejects(
  () => put("stage-row", "stages", {}, "2026-09-22T10:00:00Z", b),
  /check constraint/,
);
console.log("PASS: retired 'stages' kind rejected by tightened CHECK constraint");
await put("weakpack", "weakpack", {}, "2026-09-22T10:00:00Z", b);
console.log("PASS: 'weakpack' kind still accepted after 'stages' removal");
await db.query(`DELETE FROM public.preparation_records WHERE id='weakpack'`);
await db.exec("RESET ROLE; SET ROLE anon;");
await assert.rejects(
  () => db.query("SELECT * FROM public.preparation_records"),
  /permission denied/,
);
console.log("PASS: anonymous reads denied");
await db.exec(`RESET ROLE; DELETE FROM public.profiles WHERE id='${a}';`);
assert.equal(
  (await db.query("SELECT * FROM public.preparation_records")).rows.length,
  0,
);
console.log("PASS: account deletion cascades to preparation records");
await db.close();
