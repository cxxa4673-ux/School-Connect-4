/**
 * Every `async` Express handler must end in the central error handler, never in
 * `unhandledRejection`.
 *
 * Express 4 ignores a rejected promise returned by an async handler. In this
 * server an unhandled rejection is FATAL (`installCrashHandlers` closes the
 * socket and exits), so one transient database error inside any async route
 * without its own try/catch — the public institute directory, local sign-up,
 * admin listings, join requests… — would take the API down for every user.
 *
 * The fix is a registration-time wrapper; this test pins it in place by driving
 * a real express app through it.
 */
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const serverSource = readFileSync(resolve(process.cwd(), 'server.ts'), 'utf8');

/** The same wrapper installRoutes() applies in server.ts. */
function wrapApp(app: express.Express) {
  for (const method of ['get', 'post', 'put', 'patch', 'delete', 'all'] as const) {
    const register = app[method].bind(app) as (...args: unknown[]) => unknown;
    (app as unknown as Record<string, unknown>)[method] = (...args: unknown[]) =>
      register(
        ...args.map((arg) => {
          if (typeof arg !== 'function') return arg;
          if (arg.length >= 4) return arg;
          const fn = arg as (req: Request, res: Response, next: NextFunction) => unknown;
          return (req: Request, res: Response, next: NextFunction) => {
            try {
              const out = fn(req, res, next);
              if (out && typeof (out as Promise<unknown>).then === 'function') {
                (out as Promise<unknown>).catch(next);
              }
              return out;
            } catch (err) {
              next(err);
              return undefined;
            }
          };
        }),
      );
  }
}

async function request(app: express.Express, path: string) {
  const { createServer } = await import('node:http');
  const srv = createServer(app);
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
  const address = srv.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    return { status: res.status, body: await res.json().catch(() => ({})) };
  } finally {
    await new Promise<void>((r) => srv.close(() => r()));
  }
}

describe('async route handler wrapping', () => {
  it('a rejected async handler reaches the error middleware instead of unhandledRejection', async () => {
    const app = express();
    wrapApp(app);
    app.get('/boom', async () => {
      throw new Error('database hiccup');
    });
    app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      res.status(500).json({ error: (err as Error).message });
    });
    const res = await request(app, '/boom');
    expect(res.status).toBe(500);
    expect(res.body.error).toBe('database hiccup');
  });

  it('a synchronous throw is also forwarded', async () => {
    const app = express();
    wrapApp(app);
    app.get('/sync-boom', (_req: Request, _res: Response) => {
      throw new Error('sync problem');
    });
    app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      res.status(500).json({ error: (err as Error).message });
    });
    const res = await request(app, '/sync-boom');
    expect(res.body.error).toBe('sync problem');
  });

  it('a successful handler still answers normally', async () => {
    const app = express();
    wrapApp(app);
    app.get('/ok', async (_req: Request, res: Response) => {
      res.json({ ok: true });
    });
    const res = await request(app, '/ok');
    expect(res.body).toEqual({ ok: true });
  });

  it('server.ts installs the wrapper before any route is registered', () => {
    const wrapperAt = serverSource.indexOf("for (const method of ['get', 'post'");
    expect(wrapperAt).toBeGreaterThan(0);
    const firstRouteAt = serverSource.search(/\napp\.(get|post|put|patch|delete)\(/);
    expect(firstRouteAt).toBeGreaterThan(wrapperAt);
  });
});
