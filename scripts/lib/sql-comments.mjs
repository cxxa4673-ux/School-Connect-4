/**
 * sql-comments.mjs -- ek hi jagah, sahi tareeke se SQL comments hatao.
 *
 * WHY THIS EXISTS
 * ---------------
 * Teen audit scripts comments do regex se hata rahe the, aur BLOCK comments
 * pehle hatate the -- line comments baad me. Isliye ek LINE comment ke andar
 * likha hua slash-star bhi block comment khol deta tha.
 * `supabase/dashboard_setup.sql` me exactly aisi ek line hai (migration 039 ka
 * header), jisme route glob likha hai: slash api slash parent-link slash star.
 *
 * Us ek glob ne 600 lines audit ki nazar se gayab kar diye -- 039 se 045 tak
 * ka poora hissa: test_paper, tests_readable, sync_test_question_count,
 * guard_child_link_columns, sc_platform_fee_pct, ai_tokens_used_today aur
 * tests.question_count. Natija: `npm run check:schema` har baar 12 object ka
 * JHOOTHA gap dikhata tha, aur usi 600-line window me koi ASLI object miss
 * hota to gate use kabhi na pakadta.
 *
 * Yeh scanner chaaron cheezein sahi samajhta hai: line comments, block
 * comments (PostgreSQL me nested hote hain), single-quoted strings aur
 * dollar-quoted function bodies.
 */

/**
 * @param {string} sql
 * @param {{ blank?: boolean, stripDollarBodies?: boolean }} [opts]
 *   blank             — comment ko hatane ke bajaye spaces se badlo (line
 *                       numbers bache rehte hain).
 *   stripDollarBodies — `$$ … $$` function bodies ko bhi blank kar do.
 * @returns {string}
 */
export function stripSqlComments(sql, opts = {}) {
  const { blank = false, stripDollarBodies = false } = opts;
  const erase = (s) => s.replace(/[^\n]/g, blank ? ' ' : '');
  let out = '';
  let i = 0;

  while (i < sql.length) {
    const two = sql.slice(i, i + 2);

    if (two === '--') {
      const nl = sql.indexOf('\n', i);
      const stop = nl === -1 ? sql.length : nl;
      out += erase(sql.slice(i, stop));
      i = stop;
      continue;
    }

    if (two === '/*') {
      let depth = 1;
      let j = i + 2;
      while (j < sql.length && depth > 0) {
        if (sql.slice(j, j + 2) === '/*') { depth++; j += 2; }
        else if (sql.slice(j, j + 2) === '*/') { depth--; j += 2; }
        else j++;
      }
      out += erase(sql.slice(i, j));
      i = j;
      continue;
    }

    if (sql[i] === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'" && sql[j + 1] === "'") j += 2;
        else if (sql[j] === "'") { j += 1; break; }
        else j++;
      }
      out += sql.slice(i, j);
      i = j;
      continue;
    }

    if (sql[i] === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i));
      if (m) {
        const tag = m[0];
        const end = sql.indexOf(tag, i + tag.length);
        const j = end === -1 ? sql.length : end + tag.length;
        const body = sql.slice(i, j);
        out += stripDollarBodies ? erase(body) : body;
        i = j;
        continue;
      }
    }

    out += sql[i];
    i += 1;
  }

  return out;
}
