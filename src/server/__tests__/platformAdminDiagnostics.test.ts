import { describe, expect, it, vi } from 'vitest';
import { registerPlatformAdminDiagnostics } from '../platformAdminDiagnostics';

type Handler = (req: any, res: any) => unknown;

function fakeApp() {
  const routes = new Map<string, Handler>();
  const middleware = new Map<string, unknown[]>();
  const auth = vi.fn();
  const limiter = vi.fn();
  const app = {
    get: (path: string, ...handlers: unknown[]) => {
      routes.set(`GET ${path}`, handlers[handlers.length - 1] as Handler);
      middleware.set(`GET ${path}`, handlers.slice(0, -1));
    },
  } as any;
  return { app, routes, middleware, auth, limiter };
}

function fakeRes() {
  const out: { status: number; body: any } = { status: 200, body: null };
  const res: any = {
    status: (status: number) => { out.status = status; return res; },
    json: (body: any) => { out.body = body; return res; },
  };
  return { res, out };
}

function fakeDb(options: { databaseError?: unknown; storageError?: unknown } = {}) {
  const calls: string[] = [];
  const db = {
    from: vi.fn((table: string) => {
      calls.push(`from:${table}`);
      const builder: any = {};
      builder.select = vi.fn((...args: unknown[]) => {
        calls.push(`select:${JSON.stringify(args)}`);
        return builder;
      });
      builder.limit = vi.fn((count: number) => {
        calls.push(`limit:${count}`);
        return builder;
      });
      builder.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve({
          data: [{ id: 'PRIVATE_PROFILE_ROW', email: 'private-user@example.test' }],
          error: options.databaseError || null,
        }).then(resolve, reject);
      return builder;
    }),
    storage: {
      listBuckets: vi.fn(async () => {
        calls.push('storage:listBuckets');
        return {
          data: [{ name: 'PRIVATE_BUCKET_NAME' }],
          error: options.storageError || null,
        };
      }),
    },
  };
  return { db: db as any, calls, raw: db };
}

async function invoke(options: {
  user?: Record<string, unknown>;
  db?: ReturnType<typeof fakeDb> | null;
  env?: Record<string, string>;
} = {}) {
  const { app, routes, middleware, auth, limiter } = fakeApp();
  const database = options.db === undefined ? fakeDb() : options.db;
  registerPlatformAdminDiagnostics(
    app,
    auth,
    limiter,
    () => database?.db || null,
    (email) => email === 'owner@example.test',
    (name) => options.env?.[name] || '',
  );
  const { res, out } = fakeRes();
  await routes.get('GET /api/platform-admin/diagnostics')!({
    user: options.user === undefined ? { id: 'owner-1', email: 'owner@example.test' } : options.user,
  }, res);
  return { out, database, middleware, auth, limiter };
}

const configuredEnv = {
  SUPABASE_URL: 'https://private-supabase-project.example.test',
  SUPABASE_ANON_KEY: 'SUPABASE_ANON_SECRET_MUST_NOT_RETURN',
  VITE_FIREBASE_API_KEY: 'FIREBASE_API_KEY_MUST_NOT_RETURN',
  VITE_FIREBASE_AUTH_DOMAIN: 'private-project.firebaseapp.test',
  VITE_FIREBASE_PROJECT_ID: 'firebase-project-id-private',
  RAZORPAY_KEY_ID: 'rzp_live_PRIVATE_ID',
  RAZORPAY_KEY_SECRET: 'RAZORPAY_SECRET_MUST_NOT_RETURN',
  UPI_VPA: 'private-finance@example.test',
  EMAIL_API_KEY: 'EMAIL_SECRET_MUST_NOT_RETURN',
  EMAIL_PROVIDER: 'EMAIL_PROVIDER_VALUE_MUST_NOT_RETURN',
};

describe('protected Platform Admin diagnostics', () => {
  it('registers behind auth and a rate limiter', async () => {
    const result = await invoke();
    expect(result.middleware.get('GET /api/platform-admin/diagnostics')).toEqual([result.auth, result.limiter]);
  });

  it('denies non-admin and missing identities before running privileged probes', async () => {
    const database = fakeDb();
    const denied = await invoke({ db: database, user: { id: 'teacher-1', email: 'teacher@example.test' } });
    expect(denied.out.status).toBe(403);
    expect(denied.out.body.code).toBe('NOT_PLATFORM_ADMIN');
    expect(database.calls).toHaveLength(0);

    const noIdentity = await invoke({ db: database, user: { email: 'owner@example.test' } });
    expect(noIdentity.out.status).toBe(403);
    expect(database.calls).toHaveLength(0);
  });

  it('reports missing privileged credentials without attempting database or storage requests', async () => {
    const result = await invoke({ db: null });
    expect(result.out.status).toBe(200);
    expect(result.out.body.checks.database).toMatchObject({ status: 'not_configured' });
    expect(result.out.body.checks.storage).toMatchObject({ status: 'not_configured' });
    expect(result.out.body.checks.authentication.supabase.status).toBe('not_configured');
    expect(result.out.body.checks.authentication.firebase.status).toBe('not_configured');
    expect(result.out.body.checks.payments.razorpay.status).toBe('not_configured');
    expect(result.out.body.checks.email.status).toBe('not_configured');
  });

  it('runs only bounded metadata probes and reports integration configuration without returning secrets or data', async () => {
    const database = fakeDb();
    const result = await invoke({ db: database, env: configuredEnv });
    expect(result.out.status).toBe(200);
    expect(result.out.body).toMatchObject({
      ok: true,
      checks: {
        database: { status: 'healthy' },
        storage: { status: 'healthy' },
        authentication: { supabase: { status: 'configured' }, firebase: { status: 'configured' } },
        payments: { razorpay: { status: 'configured' }, upi: { status: 'configured' }, manual: { status: 'available' } },
        email: { status: 'configured' },
      },
    });
    expect(database.calls).toEqual([
      'from:profiles',
      'select:["id",{"head":true}]',
      'limit:1',
      'storage:listBuckets',
    ]);
    expect(database.raw.storage.listBuckets).toHaveBeenCalledTimes(1);

    const responseText = JSON.stringify(result.out.body);
    for (const privateValue of [
      ...Object.values(configuredEnv),
      'PRIVATE_PROFILE_ROW',
      'private-user@example.test',
      'PRIVATE_BUCKET_NAME',
    ]) {
      expect(responseText).not.toContain(privateValue);
    }
    expect(responseText).not.toContain('PRIVATE_FILE_OBJECT_NAME');
  });

  it('reports database and storage probe failures without leaking upstream error messages', async () => {
    const database = fakeDb({
      databaseError: new Error('DB_SECRET_MUST_NOT_RETURN private-user@example.test'),
      storageError: new Error('STORAGE_BUCKET_PRIVATE_MUST_NOT_RETURN'),
    });
    const result = await invoke({ db: database, env: configuredEnv });
    expect(result.out.status).toBe(200);
    expect(result.out.body.checks.database).toMatchObject({ status: 'error' });
    expect(result.out.body.checks.storage).toMatchObject({ status: 'error' });
    expect(result.out.body.checks.database.detail).not.toContain('DB_SECRET');
    expect(result.out.body.checks.storage.detail).not.toContain('STORAGE_BUCKET_PRIVATE');
    expect(JSON.stringify(result.out.body)).not.toContain('MUST_NOT_RETURN');
    expect(JSON.stringify(result.out.body)).not.toContain('private-user@example.test');
  });
});
