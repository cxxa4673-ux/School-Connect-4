import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

const source = readFileSync(join(process.cwd(), 'supabase/NEET_PYQ_ONE_SHOT.sql'), 'utf8');
// The SQL Editor copy may already have the owner's email filled in. Never
// depend on that value or print it in test errors; use an isolated fixture.
const withAdminEmail = (email: string) => {
  const changed = source.replace(
    /(v_admin_email\s+text\s*:=\s*')[^']*(';)/,
    (_whole, before: string, after: string) => `${before}${email}${after}`,
  );
  if (changed === source) throw new Error('Cannot find the admin-email declaration in test SQL');
  return changed;
};
const sql = withAdminEmail('fixture-admin@example.invalid');
const unconfiguredSql = withAdminEmail('YOUR_PLATFORM_ADMIN_EMAIL@example.com');

async function database() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOLOGIN;
    CREATE ROLE authenticated NOLOGIN;
    CREATE TABLE public.profiles (id text PRIMARY KEY, email text);
    INSERT INTO public.profiles VALUES ('real-admin-id', 'fixture-admin@example.invalid');
    CREATE TABLE public.questions (
      id text PRIMARY KEY, exam_type text, subject text, chapter text, topic text,
      year integer, shift_or_set text, question_text text, question_type text,
      options text[], correct_option_index integer, explanation text, author_id text,
      deleted_at timestamptz
    );
    CREATE VIEW public.questions_safe WITH (security_invoker = true) AS SELECT id, exam_type, year, shift_or_set,
      subject, chapter, topic, question_text, question_type, options, deleted_at
      FROM public.questions;
  `);
  return db;
}

describe('single Supabase NEET SQL paste', () => {
  it('fails safely if the real admin email has not been supplied', async () => {
    const db = await database();
    try {
      await expect(db.exec(unconfiguredSql)).rejects.toThrow(/Set YOUR_PLATFORM_ADMIN_EMAIL/);
      await db.exec('ROLLBACK'); // the preflight deliberately aborted its explicit transaction
      const { rows } = await db.query<{ catalog: string | null }>(`SELECT to_regclass('public.neet_pyq_papers') AS catalog`);
      expect(rows[0].catalog).toBeNull();
    } finally { await db.close(); }
  }, 30_000);

  it('refuses an answer-leaking questions_safe view before changing the database', async () => {
    const db = await database();
    try {
      await db.exec(`DROP VIEW public.questions_safe;
        CREATE VIEW public.questions_safe WITH (security_invoker = true) AS
        SELECT id, correct_option_index, explanation FROM public.questions;`);
      await expect(db.exec(sql)).rejects.toThrow(/exposes answer keys/);
      await db.exec('ROLLBACK');
      const { rows } = await db.query<{ catalog: string | null }>(`SELECT to_regclass('public.neet_pyq_papers') AS catalog`);
      expect(rows[0].catalog).toBeNull();
    } finally { await db.close(); }
  }, 30_000);

  it('refuses a safe view without invoker security before changing the database', async () => {
    const db = await database();
    try {
      await db.exec('ALTER VIEW public.questions_safe SET (security_invoker = false)');
      await expect(db.exec(sql)).rejects.toThrow(/must be security_invoker=true/);
      await db.exec('ROLLBACK');
      const { rows } = await db.query<{ catalog: string | null }>(`SELECT to_regclass('public.neet_pyq_papers') AS catalog`);
      expect(rows[0].catalog).toBeNull();
    } finally { await db.close(); }
  }, 30_000);

  it('seeds 23 admin-owned reference sittings but zero fabricated questions, and is re-runnable', async () => {
    const db = await database();
    try {
      await db.exec(sql);
      await db.exec(sql);
      const { rows } = await db.query<{ count: number; cancelled: number; owners: number }>(`
        SELECT count(*)::integer AS count,
          count(*) FILTER (WHERE status = 'cancelled')::integer AS cancelled,
          count(*) FILTER (WHERE created_by = 'real-admin-id')::integer AS owners
        FROM public.neet_pyq_papers
      `);
      expect(rows[0]).toMatchObject({ count: 23, cancelled: 2, owners: 23 });
      const qs = await db.query<{ count: number }>('SELECT count(*)::integer AS count FROM public.questions');
      expect(qs.rows[0].count).toBe(0);
      const auth = await db.query<{ can_read: boolean; can_write: boolean; anon_read: boolean; rls: boolean }>(`
        SELECT has_table_privilege('authenticated', 'public.neet_pyq_papers', 'SELECT') AS can_read,
          has_table_privilege('authenticated', 'public.neet_pyq_papers', 'INSERT') AS can_write,
          has_table_privilege('anon', 'public.neet_pyq_papers', 'SELECT') AS anon_read,
          (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.neet_pyq_papers'::regclass) AS rls
      `);
      expect(auth.rows[0]).toMatchObject({ can_read: true, can_write: false, anon_read: false, rls: true });
    } finally { await db.close(); }
  }, 30_000);

  it('rejects incomplete direct SQL uploads but accepts a complete attributed row', async () => {
    const db = await database();
    try {
      await db.exec(sql);
      const insert = (topic: string, explanation: string, authorId = 'real-admin-id') => db.query(`
        INSERT INTO public.questions (id, exam_type, subject, chapter, topic, year,
          shift_or_set, question_text, question_type, options, correct_option_index,
          explanation, author_id)
        VALUES ('test-only', 'NEET UG', 'Biology', 'Cell', $1, 2022,
          '2022-09-04 | NEET-UG | Re-test', 'Ephemeral test fixture?', 'single_correct',
          ARRAY['one','two','three','four'], 1, $2, $3)
      `, [topic, explanation, authorId]);
      await expect(insert('', 'A written solution')).rejects.toThrow(/Incomplete dated NEET PYQ/);
      await expect(insert('Cytology', '')).rejects.toThrow(/Incomplete dated NEET PYQ/);
      await expect(insert('Cytology', 'A written solution', 'invented-id')).rejects.toThrow(/Incomplete dated NEET PYQ/);
      await insert('Cytology', 'Step one, then step two. Correct answer B.');
      const { rows } = await db.query<{ author_id: string; correct_option_index: number }>('SELECT author_id, correct_option_index FROM public.questions');
      expect(rows[0]).toMatchObject({ author_id: 'real-admin-id', correct_option_index: 1 });
    } finally { await db.close(); }
  }, 30_000);

  /**
   * The bundled question banks are owned by the 'platform' sentinel, not by a
   * profile row: that is what keeps them manageable after the admin account
   * that installed them is deleted. Before this case the guard demanded a real
   * profile, so installing the NEET-UG PYQ bank — through the in-app installer
   * OR by pasting data/question-banks/supabase/seed_question_banks.sql — died
   * with "Incomplete dated NEET PYQ" on every project that had run this script.
   */
  it('accepts platform-owned bundled bank rows while still refusing unowned ones', async () => {
    const db = await database();
    try {
      await db.exec(sql);
      const insert = (id: string, authorId: string | null) => db.query(`
        INSERT INTO public.questions (id, exam_type, subject, chapter, topic, year,
          shift_or_set, question_text, question_type, options, correct_option_index,
          explanation, author_id)
        VALUES ($1, 'NEET UG', 'Physics', 'Laws of Motion', 'Connected bodies', 2024,
          '2024-05-05 | NEET-UG | Main', 'Bundled bank fixture?', 'single_correct',
          ARRAY['one','two','three','four'], 2, 'Worked solution with steps.', $2)
      `, [id, authorId]);

      await expect(insert('unowned-row', null)).rejects.toThrow(/Incomplete dated NEET PYQ/);
      await expect(insert('blank-owner-row', '  ')).rejects.toThrow(/Incomplete dated NEET PYQ/);
      await expect(insert('stranger-row', 'not-a-profile')).rejects.toThrow(/Incomplete dated NEET PYQ/);

      await insert('platform-row', 'platform');
      const { rows } = await db.query<{ id: string; author_id: string }>('SELECT id, author_id FROM public.questions');
      expect(rows).toEqual([{ id: 'platform-row', author_id: 'platform' }]);
    } finally { await db.close(); }
  }, 30_000);
});
