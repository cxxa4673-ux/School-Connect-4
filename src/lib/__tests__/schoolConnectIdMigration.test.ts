import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sql = readFileSync('supabase/migrations/20261013090000_expand_school_connect_ids.sql', 'utf8');

describe('School-Connect ID migration (offline PostgreSQL)', () => {
  it('keeps legacy IDs, accepts new IDs, rejects malformed/duplicate new rows, and reruns safely', async () => {
    const db = new PGlite();
    try {
      await db.exec(`CREATE TABLE public.profiles (id text PRIMARY KEY, school_connect_id text);
        INSERT INTO public.profiles VALUES ('legacy4', 'SC-STU-4821'), ('legacy6', 'SC-TCH-540573');`);
      await db.exec(sql);
      await db.exec(sql);
      await db.exec("INSERT INTO public.profiles VALUES ('new', 'SC-INS-12345678')");
      await expect(db.exec("INSERT INTO public.profiles VALUES ('invalid', 'SC-STU-12345')")).rejects.toThrow();
      await expect(db.exec("INSERT INTO public.profiles VALUES ('duplicate', 'SC-STU-4821')")).rejects.toThrow();
      const rows = await db.query<{ school_connect_id: string }>(
        'SELECT school_connect_id FROM public.profiles ORDER BY id'
      );
      expect(rows.rows.map((row) => row.school_connect_id)).toEqual([
        'SC-STU-4821', 'SC-TCH-540573', 'SC-INS-12345678',
      ]);
    } finally {
      await db.close();
    }
  });

  it('refuses to pretend uniqueness is enforced when legacy duplicates exist', async () => {
    const db = new PGlite();
    try {
      await db.exec(`CREATE TABLE public.profiles (id text PRIMARY KEY, school_connect_id text);
        INSERT INTO public.profiles VALUES ('first', 'SC-PAR-1234'), ('second', 'SC-PAR-1234');`);
      await expect(db.exec(sql)).rejects.toThrow(/Duplicate School-Connect IDs/);
    } finally {
      await db.close();
    }
  });
});
