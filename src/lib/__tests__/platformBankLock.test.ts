import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

// Migration 20261009100000 locks the NEET PYQ bank rows that the installer writes
// under the installing staff account. These tests run the real migration against
// a minimal schema that reproduces the author rule from migration 031.

const migration = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261009100000_lock_platform_owned_bank_rows.sql'),
  'utf8',
);
const serverSource = readFileSync(join(process.cwd(), 'server.ts'), 'utf8');
const platformSource = readFileSync(join(process.cwd(), 'src/server/platformContent.ts'), 'utf8');

const INSTALLER = 'staff-installer';
const BANK_TEST = 'neet-pyq-2024-01-01-neet-ug';
const BANK_QUESTION = `${BANK_TEST}-001`;
// A test from another bundled bank (install-bundle.json), installed before the flag existed.
const BUNDLED_TEST = 'pyq-jee-main-2025-01-22-s1';

/**
 * Tables with the columns the policies use, plus the 031 author rule: a row's
 * author may update or delete it, whatever the institution. Rows the installer
 * wrote before the flag existed are seeded before the migration runs.
 */
async function databaseBeforeMigration() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE TABLE public.tests (
      id text PRIMARY KEY, title text, author_id text, institution_id text,
      is_public boolean NOT NULL DEFAULT false
    );
    CREATE TABLE public.questions (
      id text PRIMARY KEY, test_id text, exam_type text, author_id text, teacher_id text,
      question_text text, deleted_at timestamptz
    );
    ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA public TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.tests, public.questions TO authenticated;

    -- Reads are open to signed-in users, as in the app. UPDATE and DELETE need the
    -- target rows to be visible first, so without this the write tests prove nothing.
    CREATE POLICY test_select ON public.tests FOR SELECT TO authenticated USING (true);
    CREATE POLICY question_select ON public.questions FOR SELECT TO authenticated USING (true);
    CREATE POLICY test_author_insert ON public.tests FOR INSERT TO authenticated WITH CHECK (true);
    CREATE POLICY test_author_update ON public.tests FOR UPDATE TO authenticated
      USING (author_id = current_setting('request.jwt.uid', true))
      WITH CHECK (author_id = current_setting('request.jwt.uid', true));
    CREATE POLICY test_author_delete ON public.tests FOR DELETE TO authenticated
      USING (author_id = current_setting('request.jwt.uid', true));
    CREATE POLICY question_author_insert ON public.questions FOR INSERT TO authenticated WITH CHECK (true);
    CREATE POLICY question_author_update ON public.questions FOR UPDATE TO authenticated
      USING (COALESCE(author_id, teacher_id) = current_setting('request.jwt.uid', true))
      WITH CHECK (COALESCE(author_id, teacher_id) = current_setting('request.jwt.uid', true));
    CREATE POLICY question_author_delete ON public.questions FOR DELETE TO authenticated
      USING (COALESCE(author_id, teacher_id) = current_setting('request.jwt.uid', true));

    INSERT INTO public.tests (id, title, author_id, is_public) VALUES
      ('${BANK_TEST}', 'Bank paper', '${INSTALLER}', true),
      ('${BUNDLED_TEST}', 'JEE bank paper', '${INSTALLER}', true),
      ('my-test', 'My paper', '${INSTALLER}', false);
    INSERT INTO public.questions (id, test_id, exam_type, author_id, question_text) VALUES
      ('${BANK_QUESTION}', '${BANK_TEST}', 'NEET UG', '${INSTALLER}', 'Bank question'),
      ('my-question', 'my-test', 'NEET UG', '${INSTALLER}', 'My question');
  `);
  return db;
}

async function migrated() {
  const db = await databaseBeforeMigration();
  await db.exec(migration);
  return db;
}

/** Runs one statement as the authenticated role acting as `uid`, like the browser client. */
async function asUser(db: PGlite, uid: string, sql: string) {
  await db.exec(`SET ROLE authenticated; SET request.jwt.uid = '${uid}';`);
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec('RESET request.jwt.uid; RESET ROLE;');
  }
}

describe('platform-owned bank rows (migration 20261009100000)', () => {
  it('flags the bank rows written before the column existed, and only those', async () => {
    const db = await migrated();
    try {
      const { rows: tests } = await db.query<{ id: string; platform_owned: boolean }>(
        'SELECT id, platform_owned FROM public.tests ORDER BY id',
      );
      expect(Object.fromEntries(tests.map((r) => [r.id, r.platform_owned]))).toEqual({
        [BANK_TEST]: true,
        [BUNDLED_TEST]: true,
        'my-test': false,
      });
      const { rows: questions } = await db.query<{ id: string; platform_owned: boolean }>(
        'SELECT id, platform_owned FROM public.questions ORDER BY id',
      );
      expect(Object.fromEntries(questions.map((r) => [r.id, r.platform_owned]))).toEqual({
        [BANK_QUESTION]: true,
        'my-question': false,
      });
    } finally {
      await db.close();
    }
  }, 30_000);

  it('reproduces the gap before the migration: the installer can edit a bank row', async () => {
    // Control: proves the harness reaches the author rule, so the block tests below are meaningful.
    const db = await databaseBeforeMigration();
    try {
      const { rows } = await asUser(
        db,
        INSTALLER,
        `UPDATE public.tests SET title = 'Edited' WHERE id = '${BANK_TEST}' RETURNING id`,
      );
      expect(rows).toEqual([{ id: BANK_TEST }]);
    } finally {
      await db.close();
    }
  }, 30_000);

  it('stops the installer from editing or deleting a bank row, even as its author', async () => {
    const db = await migrated();
    try {
      // Either an RLS error or zero affected rows is acceptable; the row must not change.
      await asUser(db, INSTALLER, `UPDATE public.tests SET title = 'Hacked' WHERE id = '${BANK_TEST}'`).catch(() => undefined);
      await asUser(db, INSTALLER, `DELETE FROM public.tests WHERE id = '${BANK_TEST}'`).catch(() => undefined);
      await asUser(db, INSTALLER, `UPDATE public.questions SET question_text = 'Hacked' WHERE id = '${BANK_QUESTION}'`).catch(() => undefined);
      await asUser(db, INSTALLER, `DELETE FROM public.questions WHERE id = '${BANK_QUESTION}'`).catch(() => undefined);

      const { rows: tests } = await db.query<{ title: string }>(`SELECT title FROM public.tests WHERE id = '${BANK_TEST}'`);
      expect(tests).toEqual([{ title: 'Bank paper' }]);
      const { rows: questions } = await db.query<{ question_text: string }>(
        `SELECT question_text FROM public.questions WHERE id = '${BANK_QUESTION}'`,
      );
      expect(questions).toEqual([{ question_text: 'Bank question' }]);
    } finally {
      await db.close();
    }
  }, 30_000);

  it('still lets the installer edit and delete its own ordinary rows', async () => {
    const db = await migrated();
    try {
      const edited = await asUser(db, INSTALLER, `UPDATE public.tests SET title = 'Renamed' WHERE id = 'my-test' RETURNING id`);
      expect(edited.rows).toEqual([{ id: 'my-test' }]);
      const erased = await asUser(db, INSTALLER, `DELETE FROM public.questions WHERE id = 'my-question' RETURNING id`);
      expect(erased.rows).toEqual([{ id: 'my-question' }]);
    } finally {
      await db.close();
    }
  }, 30_000);

  it('refuses a user-session insert of a platform row, or flagging an ordinary row as one', async () => {
    const db = await migrated();
    try {
      await expect(
        asUser(
          db,
          INSTALLER,
          `INSERT INTO public.questions (id, test_id, exam_type, author_id, question_text, platform_owned)
           VALUES ('forged', 'my-test', 'JEE', '${INSTALLER}', 'x', true)`,
        ),
      ).rejects.toThrow(/row-level security/i);
      await expect(
        asUser(db, INSTALLER, `UPDATE public.questions SET platform_owned = true WHERE id = 'my-question'`),
      ).rejects.toThrow(/row-level security/i);
    } finally {
      await db.close();
    }
  }, 30_000);

  it('leaves the service-role path (no RLS) able to reinstall or repair a bank row', async () => {
    const db = await migrated();
    try {
      // No SET ROLE: this is the superuser session the server's service-role client uses.
      const { rows } = await db.query(`UPDATE public.tests SET title = 'Reinstalled' WHERE id = '${BANK_TEST}' RETURNING id`);
      expect(rows).toHaveLength(1);
    } finally {
      await db.close();
    }
  }, 30_000);

  it('can be applied twice without error', async () => {
    const db = await migrated();
    try {
      await expect(db.exec(migration)).resolves.toBeDefined();
    } finally {
      await db.close();
    }
  }, 30_000);
});

describe('server paths that run with the service role skip platform-owned rows', () => {
  it('the account wipe keeps platform-owned tests and questions', () => {
    expect(serverSource).toContain("const platformKeep = { column: 'platform_owned', value: false };");
    expect(serverSource).toMatch(/await wipe\('tests', 'author_id', 'tests', platformKeep\);/);
    expect(serverSource).toMatch(/await wipe\('questions', 'author_id', 'questions', platformKeep\);/);
    expect(serverSource).toMatch(/await wipe\('questions', 'teacher_id', 'questionsByTeacher', platformKeep\);/);
  });

  it('the admin purge of "mine" never deletes platform-owned rows', () => {
    expect(platformSource).toContain(".eq('author_id', uid).eq('platform_owned', false)");
  });

  it('the backfill names every bundled test id outside the NEET bank', () => {
    const bundle = JSON.parse(readFileSync(join(process.cwd(), 'data/question-banks/install-bundle.json'), 'utf8')) as {
      banks: { id: string; tests: { id: string }[] }[];
    };
    const otherIds = bundle.banks
      .filter((bank) => !bank.id.startsWith('neet-'))
      .flatMap((bank) => bank.tests.map((test) => test.id));
    expect(otherIds.length).toBeGreaterThan(0);
    for (const id of otherIds) {
      expect(migration).toContain(`'${id}'`);
    }
  });
});
