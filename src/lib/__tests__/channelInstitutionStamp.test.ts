/**
 * Regression guard for the pinned banner every user of the live project saw:
 *
 *     ⚠️ Sync issue: chats — FULL JOIN is only supported with merge-joinable or
 *     hash-joinable join conditions. Shown data may be cached. Your work is safe
 *     on this device.
 *
 * ROOT CAUSE (verified against a real Postgres engine — PGlite, the WASM build
 * of PG 16 — not by reading the SQL):
 *
 * `stamp_channel_institution()`, the BEFORE INSERT/UPDATE trigger on
 * `chat_channels` added by migration 021 and repeated by 024 and
 * `dashboard_setup.sql`, resolved the owning school with
 *
 *     FROM profiles t
 *     FULL JOIN profiles m ON m.id = NEW.moderator_id
 *
 * Inside plpgsql `NEW.moderator_id` is a PARAMETER, not a column of `profiles t`,
 * so the ON clause named only ONE relation: the join had no joinable condition
 * at all. Postgres supports that shape only in a nested loop, and plpgsql picks
 * custom plans for the first five executions of a statement before switching to
 * a generic plan — so the failure is progressive and easy to miss:
 *
 *   insert #1..#5 → succeed, but stamp a moderator-only channel with a RANDOM
 *                   TEACHER's school (cartesian product; `SELECT … INTO` takes
 *                   the first row). Verified: t1=INST_A, m1=INST_M, channel
 *                   (teacher_id NULL, moderator_id m1) → INST_A, never INST_M.
 *                   `chat_channels.institution_id` is what
 *                   `filterScopedChannels()` compares, so that value either hid
 *                   a channel from its own staff or showed it to the WRONG
 *                   SCHOOL — the exact leak 021 exists to prevent.
 *   insert #6..   → ERROR: FULL JOIN is only supported with merge-joinable or
 *                   hash-joinable join conditions. Every channel write fails
 *                   from then on; `WRITABLE_COLUMNS.channels` sends teacher_id
 *                   and moderator_id on every upsert, so chat persistence is
 *                   simply off and the banner never clears.
 *
 * THE FIX: migration 030 replaces the body with two primary-key scalar
 * sub-queries (`COALESCE(teacher's school, moderator's school)`), repairs the
 * rows already stamped wrong, and keeps the trigger's firing condition
 * unchanged. 021 / 024 / dashboard_setup.sql are corrected in place too, so no
 * replay path can put the broken body back.
 *
 * Section A is the scanner, with a planted-bug CONTROL so a scanner that stops
 * working cannot pass silently. Section D pins the second half of the fix: this
 * planner diagnostic is deployment internals and must never be printed into a
 * student's screen (`src/components/layout/SyncErrorBanner.tsx`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { resetDevPanelCache } from '../devPanel';
import { displayError, hasDevDetail, userFacingMessage } from '../userFacingError';

const ROOT = path.resolve(__dirname, '../../..');

/** Every SQL file this repo can hand to a Postgres. */
const SQL_FILES = [
  ...walk(path.join(ROOT, 'supabase')),
  ...walk(path.join(ROOT, 'public')).filter((f) => f.endsWith('.sql')),
];

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile() && full.endsWith('.sql')) out.push(full);
  }
  return out;
}

/**
 * Comments and string literals out, so only EXECUTABLE SQL is scanned.
 *
 * Dollar-quoted bodies (`$$ … $$`) are deliberately KEPT: that is exactly where
 * this bug lived, and a scanner that stripped function bodies would have reported
 * a clean repo while every chat write on the project was failing.
 */
function executableSql(sql: string): string {
  let out = '';
  let inLineComment = false;
  let inBlockComment = false;
  let inLiteral = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (inLineComment) {
      if (ch === '\n') { inLineComment = false; out += ch; }
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') { inBlockComment = false; i += 1; }
      continue;
    }
    if (inLiteral) {
      if (ch === "'" && next === "'") { i += 1; continue; } // escaped quote
      if (ch === "'") inLiteral = false;
      continue;
    }
    if (ch === '-' && next === '-') { inLineComment = true; i += 1; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; i += 1; continue; }
    if (ch === "'") { inLiteral = true; continue; }
    out += ch;
  }
  return out;
}

/** A join whose ON clause names both relations is fine; that is not what this guards. */
const UNJOINABLE_FULL_JOIN = /\bFULL\s+(?:OUTER\s+)?JOIN\b/i;

/** The five places `stamp_channel_institution()` is defined in this repo. */
const DEFINERS = [
  'supabase/migrations/021_staff_institution_scoping.sql',
  'supabase/migrations/024_backfill_missing_columns.sql',
  'supabase/migrations/030_fix_channel_institution_stamp.sql',
  'supabase/dashboard_setup.sql',
  'supabase/APPLY_CHAT_SYNC_FIX_NOW.sql',
];

const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** The function definition as written in a file (dollar-quoted body included). */
function channelStampBody(sql: string): string {
  const m = sql.match(
    /CREATE OR REPLACE FUNCTION public\.stamp_channel_institution\(\)[\s\S]*?\n\$\$;/,
  );
  return m ? m[0] : '';
}

/* ------------------------------------------------------------------------- */
/*  A) the scanner itself, then every SQL file                                */
/* ------------------------------------------------------------------------- */

describe('A) no SQL file can re-introduce the unjoinable FULL JOIN', () => {
  it('CONTROL: a planted copy of the bug is still caught after comment/literal stripping', () => {
    const planted = `
      -- a comment mentioning FULL JOIN profiles m ON m.id = NEW.moderator_id
      CREATE OR REPLACE FUNCTION public.stamp_channel_institution() RETURNS trigger AS $$
      BEGIN
        SELECT 1 FROM profiles t FULL JOIN profiles m ON m.id = NEW.moderator_id;
        RETURN NEW;
      END;
      $$;`;
    expect(executableSql(planted)).toMatch(UNJOINABLE_FULL_JOIN);
  });

  it('CONTROL: a quoted FULL JOIN (a string, not a statement) is NOT flagged', () => {
    const quoted = `SELECT CASE WHEN pg_get_functiondef('f()'::regprocedure)
                     ILIKE '%FULL JOIN%' THEN 'STILL BROKEN' ELSE 'clean' END;`;
    expect(executableSql(quoted)).not.toMatch(UNJOINABLE_FULL_JOIN);
  });

  it('found SQL files to scan (the scan is not vacuously passing)', () => {
    expect(SQL_FILES.length).toBeGreaterThan(10);
    expect(SQL_FILES.some((f) => f.endsWith('dashboard_setup.sql'))).toBe(true);
  });

  it.each(SQL_FILES.map((f) => path.relative(ROOT, f)))(
    '%s has no executable FULL JOIN',
    (rel) => {
      const executable = executableSql(read(rel));
      expect(executable).not.toMatch(UNJOINABLE_FULL_JOIN);
    },
  );
});

/* ------------------------------------------------------------------------- */
/*  B) every definition of the function is join-free and teacher-then-moderator */
/* ------------------------------------------------------------------------- */

describe('B) stamp_channel_institution() is join-free in all five definitions', () => {
  it.each(DEFINERS)('%s defines the function', (rel) => {
    expect(channelStampBody(read(rel))).not.toBe('');
  });

  it.each(DEFINERS)('%s resolves the teacher first, then the moderator, by primary key', (rel) => {
    const body = channelStampBody(read(rel));
    expect(body).toMatch(/\(SELECT p\.institution_id FROM profiles p WHERE p\.id = NEW\.teacher_id\)/);
    expect(body).toMatch(/\(SELECT p\.institution_id FROM profiles p WHERE p\.id = NEW\.moderator_id\)/);
    expect(body).toMatch(/COALESCE\(\s*\(SELECT p\.institution_id FROM profiles p WHERE p\.id = NEW\.teacher_id\),\s*\(SELECT p\.institution_id FROM profiles p WHERE p\.id = NEW\.moderator_id\)\s*\)/);
  });

  it.each(DEFINERS)('%s body contains no JOIN of any kind', (rel) => {
    const body = executableSql(channelStampBody(read(rel)));
    expect(body).not.toMatch(/\bJOIN\b/i);
  });

  it.each(DEFINERS)('%s keeps the stamp authoritative (always overwrites, NULL allowed)', (rel) => {
    const body = channelStampBody(read(rel));
    // The client must never be able to park a channel in another school's scope.
    expect(body).toMatch(/NEW\.institution_id\s*:=\s*v_inst;/);
    expect(body).toMatch(/RETURN NEW;/);
  });
});

/* ------------------------------------------------------------------------- */
/*  C) migration 030 keeps the trigger bound and repairs existing rows        */
/* ------------------------------------------------------------------------- */

describe('C) migration 030 rebinds the trigger and repairs mis-stamped rows', () => {
  const mig = read('supabase/migrations/030_fix_channel_institution_stamp.sql');

  it('re-creates the trigger on chat_channels with the original firing condition', () => {
    expect(mig).toMatch(/DROP TRIGGER IF EXISTS trg_stamp_channel_institution ON chat_channels;/);
    expect(mig).toMatch(
      /CREATE TRIGGER trg_stamp_channel_institution\s+BEFORE INSERT OR UPDATE OF teacher_id, moderator_id ON chat_channels/,
    );
  });

  it('does not "fix" the crash by removing the stamping requirement', () => {
    expect(mig).not.toMatch(/DROP TRIGGER trg_stamp_channel_institution[^;]*;\s*(?!CREATE TRIGGER)/);
    expect(mig).toMatch(/ALTER TABLE chat_channels\s+ADD COLUMN IF NOT EXISTS institution_id text;/);
  });

  it('repairs rows the cartesian product stamped with the wrong school', () => {
    // Set-based form of the same rule: teacher's school, else moderator's.
    expect(mig).toMatch(/LEFT JOIN profiles t ON t\.id = ch\.teacher_id/);
    expect(mig).toMatch(/LEFT JOIN profiles m ON m\.id = ch\.moderator_id/);
    expect(mig).toMatch(/UPDATE chat_channels c\s+SET institution_id = v\.institution_id/);
    // Only rows that actually disagree are touched.
    expect(mig).toMatch(/c\.institution_id IS DISTINCT FROM v\.institution_id;/);
  });

  it('is idempotent — every statement is guarded', () => {
    expect(mig).toMatch(/CREATE OR REPLACE FUNCTION/);
    expect(mig).toMatch(/CREATE INDEX IF NOT EXISTS idx_chat_channels_institution/);
  });

  it('narrows nothing: no policy change, no dropped column/table, no privilege escalation', () => {
    // Executable SQL only — the file's header comment explains why SECURITY
    // DEFINER is deliberately NOT used, so scanning the raw text would be wrong.
    const executable = executableSql(mig).toUpperCase();
    expect(executable).not.toContain('DROP POLICY');
    expect(executable).not.toContain('CREATE POLICY');
    expect(executable).not.toContain('DROP COLUMN');
    expect(executable).not.toContain('DROP TABLE');
    expect(executable).not.toContain('SECURITY DEFINER');
    expect(executable).not.toContain('REVOKE');
    expect(executable).not.toContain('DELETE FROM');
  });
});

/* ------------------------------------------------------------------------- */
/*  D) the diagnostic is deployment internals — never a student's screen      */
/* ------------------------------------------------------------------------- */

const PLANNER_ERROR =
  'FULL JOIN is only supported with merge-joinable or hash-joinable join conditions';
const FALLBACK = 'it could not be reached just now.';

describe('D) Postgres planner/schema internals stay out of visitor-facing copy', () => {
  afterEach(() => {
    delete (globalThis as { __SC_DEV_PANEL_FORCE__?: boolean }).__SC_DEV_PANEL_FORCE__;
    resetDevPanelCache();
  });

  it('flags the exact message from the banner as dev detail', () => {
    expect(hasDevDetail(PLANNER_ERROR)).toBe(true);
  });

  it('replaces it with the honest fallback instead of printing it', () => {
    expect(userFacingMessage(PLANNER_ERROR, FALLBACK)).toBe(FALLBACK);
  });

  it('hides it through displayError with the dev gate closed, shows it with the gate open', () => {
    (globalThis as { __SC_DEV_PANEL_FORCE__?: boolean }).__SC_DEV_PANEL_FORCE__ = false;
    resetDevPanelCache();
    expect(displayError(PLANNER_ERROR, FALLBACK)).toBe(FALLBACK);

    (globalThis as { __SC_DEV_PANEL_FORCE__?: boolean }).__SC_DEV_PANEL_FORCE__ = true;
    resetDevPanelCache();
    expect(displayError(PLANNER_ERROR, FALLBACK)).toBe(PLANNER_ERROR);
  });

  it('also hides the other database internals that reached this banner before', () => {
    const leaks = [
      "Could not find the 'institution_id' column of 'chat_channels' in the schema cache",
      'column questions_safe.deleted_at does not exist',
      'relation "chat_channels" does not exist',
      'permission denied for table profiles',
      'null value in column "is_edited" of relation "chat_messages" violates not-null constraint',
      'syntax error at or near "FULL"',
      'duplicate key value violates unique constraint "profiles_school_connect_id_key"',
    ];
    for (const raw of leaks) {
      expect(hasDevDetail(raw), raw).toBe(true);
      expect(userFacingMessage(raw, FALLBACK), raw).toBe(FALLBACK);
    }
  });

  it('does NOT over-hide legitimate visitor copy that merely mentions non-existence', () => {
    const keep = [
      'This ID does not exist. Please verify and try again.',
      'That email is already registered.',
      'Your message could not be sent. Please try again.',
    ];
    for (const raw of keep) {
      expect(userFacingMessage(raw, FALLBACK), raw).toBe(raw);
    }
  });
});
