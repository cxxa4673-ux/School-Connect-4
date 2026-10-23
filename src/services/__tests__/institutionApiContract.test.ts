/**
 * The tuition-owner API contract: what the SERVER answers and what the
 * CLIENT reads must be the same shape.
 *
 * WHY THIS TEST EXISTS
 * --------------------
 * `POST /api/institution/become-founder` answered with the promoted fields
 * FLAT (`role`, `instituteDesignation`, `institutionId`, …) while the client
 * read `data.profile`. Nothing threw: the client simply found no profile,
 * skipped the state update, and left the browser thinking it was still a
 * teacher — so "Start your own institute" showed a success message and then
 * bounced the owner straight back to the teaching desk. The kind of bug no
 * type checker can see, because the two sides live in different files.
 *
 * So this test pins BOTH sides:
 *   - the server source must answer with the fields the client reads;
 *   - the client transport must hand those fields through.
 *
 * server.ts is Express wiring and is not unit-tested directly, so — like
 * apiResponseBody.test.ts — the server half reads the source.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const read = (file: string): string => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

/** The body of one route handler, from its `app.post('/api/...` line. */
function routeSource(pathname: string): string {
  const source = read('server.ts');
  const start = source.indexOf(`'${pathname}'`);
  if (start < 0) throw new Error(`route not found: ${pathname}`);
  const next = source.indexOf("app.", start + 10);
  return source.slice(start, next < 0 ? source.length : next);
}

const authMocks = vi.hoisted(() => ({
  authorizedFetch: vi.fn(),
  authFailureMessage: vi.fn(() => ''),
  explainAuthFailure: vi.fn(() => 'Sign in again.'),
}));
vi.mock('../serverAuth', () => authMocks);

import {
  becomeInstituteFounder,
  changeDesignationOnServer,
  fetchMyBatchesOnServer,
  linkFacultyOnServer,
  unlinkFacultyOnServer,
} from '../institutionService';

const profile = { id: 'teacher-1', email: 'owner@example.test', role: 'teacher' };
const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => authMocks.authorizedFetch.mockReset());

describe('the server answers with what the client reads', () => {
  it('become-founder returns the promoted profile (the client reads data.profile)', () => {
    const route = routeSource('/api/institution/become-founder');
    expect(route).toContain('profile: promoted');
    for (const field of ['role', 'accountType', 'instituteDesignation', 'institutionId', 'institutionName', 'schoolConnectId']) {
      expect(route).toContain(`${field}:`);
    }
  });

  it('become-founder also answers the "already a founder" case with the profile', () => {
    const route = routeSource('/api/institution/become-founder');
    expect(route).toContain('alreadyFounder: true');
    expect(route).toContain('profile: {');
  });

  it('the faculty route returns the teacher it linked', () => {
    const route = routeSource('/api/institution/faculty');
    expect(route).toContain('teacher: {');
  });

  it('my-batches returns the batches and the students', () => {
    const route = routeSource('/api/institution/my-batches');
    expect(route).toContain('batches:');
    expect(route).toContain('students:');
  });

  it('the designation route confirms what it wrote', () => {
    const route = routeSource('/api/institution/designation');
    expect(route).toContain('instituteDesignation: next');
  });
});

describe('the client transport hands those fields through', () => {
  it('become-founder hands the promoted profile to the caller', async () => {
    const promoted = {
      role: 'institution_admin',
      accountType: 'institution',
      instituteDesignation: 'teacher',
      institutionId: 'SC-INS-1001',
      institutionName: 'Aarav Tuition',
      schoolConnectId: 'SC-INS-1001',
    };
    authMocks.authorizedFetch.mockResolvedValue(jsonResponse({ ok: true, ...promoted, profile: promoted }));

    const result = await becomeInstituteFounder(
      { name: 'Aarav Tuition', type: 'Tuition Center' },
      profile,
    );

    expect(result.ok).toBe(true);
    expect(result.profile?.role).toBe('institution_admin');
    expect(result.profile?.instituteDesignation).toBe('teacher');
    expect(result.profile?.institutionId).toBe('SC-INS-1001');
    expect(result.profile?.institutionName).toBe('Aarav Tuition');
  });

  it('become-founder still reports a refusal with its code', async () => {
    authMocks.authorizedFetch.mockResolvedValue(
      jsonResponse({ ok: false, code: 'ALREADY_ATTACHED', message: 'You are already attached.' }, 409),
    );

    const result = await becomeInstituteFounder(
      { name: 'Aarav Tuition', type: 'Tuition Center' },
      profile,
    );

    expect(result.ok).toBe(false);
    expect(result.code).toBe('ALREADY_ATTACHED');
    expect(result.message).toContain('already attached');
  });

  it('adding faculty hands the linked teacher through', async () => {
    authMocks.authorizedFetch.mockResolvedValue(
      jsonResponse({
        ok: true,
        message: 'Riya joined the roster.',
        teacher: { id: 'faculty-1', name: 'Riya', schoolConnectId: 'SC-TCH-4412', subject: 'Physics' },
      }),
    );

    const result = await linkFacultyOnServer('SC-TCH-4412', profile);

    expect(result.ok).toBe(true);
    expect(result.teacher?.name).toBe('Riya');
    expect(result.teacher?.schoolConnectId).toBe('SC-TCH-4412');
  });

  it('removing faculty keeps the refusal code', async () => {
    authMocks.authorizedFetch.mockResolvedValue(
      jsonResponse({ ok: false, code: 'ALREADY_LINKED', message: 'Not on your roster.' }, 409),
    );

    const result = await unlinkFacultyOnServer('SC-TCH-4412', profile);

    expect(result.ok).toBe(false);
    expect(result.code).toBe('ALREADY_LINKED');
  });

  it('my-batches keeps the batches and the students', async () => {
    authMocks.authorizedFetch.mockResolvedValue(
      jsonResponse({
        ok: true,
        batches: [{ id: 'b1', name: 'Class 10 Physics' }],
        students: [{ id: 's1', name: 'Aman' }],
        institutionName: 'Aarav Tuition',
        institutionId: 'SC-INS-1001',
      }),
    );

    const result = await fetchMyBatchesOnServer(profile);

    expect(result.ok).toBe(true);
    expect(result.batches).toHaveLength(1);
    expect(result.students).toHaveLength(1);
    expect(result.institutionName).toBe('Aarav Tuition');
  });

  it('my-batches never throws on a broken answer', async () => {
    authMocks.authorizedFetch.mockResolvedValue(new Response('not json', { status: 500 }));

    const result = await fetchMyBatchesOnServer(profile);

    expect(result.ok).toBe(false);
    expect(result.batches).toEqual([]);
    expect(result.students).toEqual([]);
  });

  it('a designation change reports the refusal, not a silent success', async () => {
    authMocks.authorizedFetch.mockResolvedValue(
      jsonResponse(
        { ok: false, code: 'SELF_ESCALATION', message: 'You cannot give yourself more campus powers.' },
        403,
      ),
    );

    const result = await changeDesignationOnServer('owner', undefined, profile);

    expect(result.ok).toBe(false);
    expect(result.code).toBe('SELF_ESCALATION');
  });
});
