/**
 * The SQL comment stripper behind `npm run check:schema`.
 *
 * The bug it fixes: the audits removed block comments BEFORE line comments, so
 * a route glob written inside a `--` comment in migration 039
 * (`/api/parent-link/` + `*`) opened a block comment that ran 600 lines. Every
 * object defined in that window — the whole test-paper embargo included —
 * became invisible to the gate, which then reported 12 objects as "missing
 * from the fresh-project script" when they were right there.
 *
 * Two failure modes to hold down: the false alarm (noise trains people to
 * ignore the gate) and the silent blind spot (a genuinely missing object in
 * that window would never have been reported).
 */
import { describe, expect, it } from 'vitest';
// Plain .mjs helper shared with the audit scripts, so it carries no types.
import * as sqlComments from '../../../scripts/lib/sql-comments.mjs';

const strip = (sqlComments as { stripSqlComments: (sql: string, opts?: { blank?: boolean; stripDollarBodies?: boolean }) => string })
  .stripSqlComments;

describe('stripSqlComments', () => {
  it('does not let a slash-star inside a line comment swallow the SQL below it', () => {
    const sql = [
      '--   (/api/parent-link/*) inhe service-role se likhta hai',
      'CREATE TABLE questions (id text);',
      '/* a real block comment */',
      'CREATE POLICY "p" ON questions FOR INSERT TO authenticated WITH CHECK (true);',
    ].join('\n');

    const out = strip(sql);

    expect(out).toContain('CREATE TABLE questions');
    expect(out).toContain('CREATE POLICY');
    expect(out).not.toContain('parent-link');
    expect(out).not.toContain('a real block comment');
  });

  it('removes both comment styles', () => {
    expect(strip('SELECT 1; -- trailing\nSELECT 2;')).not.toContain('trailing');
    expect(strip('/* header\n   lines */\nSELECT 1;').trim()).toBe('SELECT 1;');
  });

  it('handles a block comment whose last line also has a line comment', () => {
    const sql = '/*\n  note -- inner */\nCREATE VIEW v AS SELECT 1;';

    expect(strip(sql)).toContain('CREATE VIEW v');
  });

  it('handles nested block comments the way PostgreSQL does', () => {
    const sql = '/* outer /* inner */ still comment */\nCREATE INDEX i ON t(a);';

    const out = strip(sql);

    expect(out).toContain('CREATE INDEX i');
    expect(out).not.toContain('still comment');
  });

  it('leaves comment-looking text inside a string literal alone', () => {
    const sql = "INSERT INTO t(msg) VALUES ('rate -- limit /* hi */');";

    expect(strip(sql)).toContain("'rate -- limit /* hi */'");
  });

  it('keeps function bodies by default and blanks them on request', () => {
    const sql = "CREATE FUNCTION f() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;";

    expect(strip(sql)).toContain('SELECT 1');
    expect(strip(sql, { stripDollarBodies: true })).not.toContain('SELECT 1');
    // The signature always survives — that is the object the audit counts.
    expect(strip(sql, { stripDollarBodies: true })).toContain('CREATE FUNCTION f()');
  });

  it('keeps line numbers stable in blank mode', () => {
    const sql = '-- one\n/* two\n   three */\nSELECT 1;';

    expect(strip(sql, { blank: true }).split('\n')).toHaveLength(sql.split('\n').length);
  });

  it('does not hang on an unterminated comment or string', () => {
    expect(strip('/* never closed\nCREATE TABLE t (id text);')).not.toContain('CREATE TABLE');
    expect(() => strip("SELECT 'unclosed")).not.toThrow();
  });
});
