/**
 * `/api/institution/enroll` is switched off — and must stay switched off BEFORE
 * it touches the database.
 *
 * The route used to resolve the caller, read their `profiles` row, then look the
 * target student up by School-Connect ID and answer 404 ("no account found") or
 * 400 ("belongs to a teacher account") — and only then say 409 "Direct
 * enrollment is disabled". Those answers made a dead endpoint a working oracle:
 * any institution admin could probe arbitrary `SC-…` IDs and learn whether an
 * account exists and which role it has.
 *
 * Enrolment happens through the approval flow instead (an invite the student
 * accepts, or a join request the office approves), so the handler has nothing to
 * look up. This test reads the handler out of `server.ts` and pins that, because
 * the alternative — booting the whole Express app to prove a negative — would be
 * slower and would still not prove "made no query".
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SERVER = readFileSync(path.resolve(__dirname, '../../../server.ts'), 'utf8');

/** The handler body, from its `app.post(` line to the next route's comment. */
function enrollHandler(): string {
  const start = SERVER.indexOf("app.post('/api/institution/enroll'");
  expect(start, 'the enroll route must exist').toBeGreaterThan(-1);
  const end = SERVER.indexOf('// POST /api/institution/move', start);
  expect(end, 'the next route must still follow it').toBeGreaterThan(start);
  return SERVER.slice(start, end);
}

describe('/api/institution/enroll — disabled, and inert', () => {
  it('answers 409 with the wording callers already handle', () => {
    const body = enrollHandler();
    expect(body).toContain('res.status(409)');
    expect(body).toContain('Direct enrollment is disabled. Send an invite or approve a pending join request.');
  });

  it('does not read any table (no account-existence / role oracle)', () => {
    const body = enrollHandler();
    expect(body).not.toMatch(/\.from\(/);
    expect(body).not.toContain('school_connect_id');
  });

  it('does not look students up by the id in the request body', () => {
    const body = enrollHandler();
    expect(body).not.toContain('studentCode');
    expect(body).not.toContain('STUDENT_NOT_FOUND');
    expect(body).not.toContain('NOT_A_STUDENT');
  });

  it('stays behind the session guard and its rate limiter', () => {
    const line = SERVER.slice(
      SERVER.indexOf("app.post('/api/institution/enroll'"),
      SERVER.indexOf('\n', SERVER.indexOf("app.post('/api/institution/enroll'"))
    );
    expect(line).toContain('requireAppAuth');
    expect(line).toContain('institutionLimiter');
  });
});
