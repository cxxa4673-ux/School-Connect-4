/**
 * Who may open a returned assignment?
 *
 * A submission stores an object PATH. The file is read through
 * `/api/storage/link`, which before this had only two doors — "you uploaded
 * it" and "you bought the listing". A teacher therefore got a 403 on their own
 * student's work, and so did the parent the work belongs to.
 *
 * `mayReadSubmission` adds exactly three viewers and no more:
 *   the student who submitted, their LINKED parent, the teacher who set it,
 *   the office of that campus.
 * Everyone else stays 403 — and no URL is minted for them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import http from 'node:http';
import { registerStorageUpload } from '../storageUpload';
import type { StorageProvider } from '../storageProvider';

interface Viewer {
  id: string;
  role: string;
  school_connect_id?: string;
  institution_id?: string;
  linked_child_ids?: string[];
}

interface World {
  viewer: Viewer;
  teacherId?: string;
  studentCode?: string;
  institutionCode?: string;
  linkedParent?: string[];
}

const PATH = 'uid-student/material/2026-page1.pdf';

function fakeSupabase(world: World) {
  const rows: Record<string, Record<string, unknown>[]> = {
    storage_objects: [
      {
        owner_id: 'uid-student',
        object_path: PATH,
        listing_id: null,
        status: 'live',
        provider: 'b2',
      },
    ],
    teacher_assignment_submissions: [
      {
        assignment_id: 'a1',
        student_id: world.studentCode || 'SC-1',
        institution_id: world.institutionCode || 'SC-INST-1',
        file_path: PATH,
      },
    ],
    teacher_assignments: [{ id: 'a1', teacher_id: world.teacherId || 'uid-teacher' }],
    profiles: [{ ...world.viewer }],
    entitlements: [],
    store_orders: [],
  };

  const from = (table: string) => {
    const filters: Array<{ column: string; value: unknown }> = [];
    const source = () => (rows[table] || []).filter((row) => filters.every((f) => row[f.column] === f.value));
    const builder: any = {
      select: () => builder,
      eq: (column: string, value: unknown) => {
        filters.push({ column, value });
        return builder;
      },
      in: (column: string, value: unknown[]) => {
        filters.push({ column, value });
        return builder;
      },
      is: () => builder,
      order: () => builder,
      limit: () => builder,
      maybeSingle: () => Promise.resolve({ data: source()[0] || null, error: null }),
      then: (resolve: (value: unknown) => unknown) => resolve({ data: source(), error: null }),
    };
    return builder;
  };

  return { from } as never;
}

let server: http.Server | null = null;
let base = '';
let signedFor: string[] = [];

const makeProvider = (): StorageProvider => ({
  kind: 'b2',
  bucket: 'books',
  maxLinkTtlSeconds: 7 * 24 * 3600,
  presignPut: async () => ({ url: 'https://put' }),
  head: async () => null,
  signGet: async (path) => {
    signedFor.push(path);
    return `https://b2.example/${path}`;
  },
  remove: async () => undefined,
});

async function start(world: World) {
  signedFor = [];
  const provider = makeProvider();
  const app = express();
  registerStorageUpload(app, {
    requireAppAuth: (req, _res, next) => {
      (req as unknown as { user: unknown }).user = world.viewer;
      next();
    },
    limiter: (_req, _res, next) => next(),
    getSupabaseRest: () => fakeSupabase(world),
    bucket: 'books',
    provider,
    providers: { b2: provider, supabase: provider },
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server?.address() as { port: number };
      base = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
}

const get = async () => {
  const res = await fetch(`${base}/api/storage/link?path=${encodeURIComponent(PATH)}`);
  return { status: res.status, body: (await res.json()) as Record<string, any> };
};

const student: Viewer = { id: 'uid-student', role: 'student', school_connect_id: 'SC-1' };

beforeEach(() => {
  server = null;
  base = '';
});

afterEach(async () => {
  if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
  vi.restoreAllMocks();
});

describe('a submission file', () => {
  it('is not the teacher’s own object, but the teacher who set it may open it', async () => {
    await start({ viewer: { id: 'uid-teacher', role: 'teacher' }, teacherId: 'uid-teacher' });
    const { status, body } = await get();
    expect(status).toBe(200);
    expect(body.url).toBe(`https://b2.example/${PATH}`);
  });

  it('opens for the linked parent, read-only', async () => {
    await start({
      viewer: {
        id: 'uid-parent',
        role: 'parent',
        linked_child_ids: ['SC-1'],
      },
      linkedParent: ['SC-1'],
    });
    const { status } = await get();
    expect(status).toBe(200);
  });

  it('opens for the office of that campus', async () => {
    await start({
      viewer: { id: 'uid-admin', role: 'institution_admin', institution_id: 'SC-INST-1' },
      institutionCode: 'SC-INST-1',
    });
    const { status } = await get();
    expect(status).toBe(200);
  });

  it('stays shut for another teacher, another campus, another child — and mints nothing', async () => {
    const strangers: World[] = [
      { viewer: { id: 'uid-teacher-2', role: 'teacher' }, teacherId: 'uid-teacher' },
      { viewer: { id: 'uid-admin-2', role: 'institution_admin', institution_id: 'SC-INST-2' } },
      { viewer: { id: 'uid-parent-2', role: 'parent', linked_child_ids: ['SC-9'] } },
      { viewer: { id: 'uid-student-2', role: 'student', school_connect_id: 'SC-2' } },
    ];

    for (const world of strangers) {
      await start(world);
      const { status, body } = await get();
      expect(status, JSON.stringify(world.viewer)).toBe(403);
      expect(body.code).toBe('NOT_OWNED');
      expect(signedFor).toHaveLength(0);
      if (server) await new Promise<void>((resolve) => server?.close(() => resolve()));
      server = null;
    }
  });
});
