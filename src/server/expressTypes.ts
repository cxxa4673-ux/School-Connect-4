/**
 * Express request type augmentation.
 *
 * WHY this file exists:
 *   server.ts used `(req as any).correlationId`, `(req as any).user`, and
 *   `(req as any).file` in ~30 places. Each `as any` erases type safety for the
 *   ENTIRE request object — a typo in `req.usr` (instead of `req.user`) would
 *   compile silently and return undefined at runtime.
 *
 *   By augmenting Express's Request interface with the fields this server
 *   actually attaches (via middleware), every downstream route gets compile-time
 *   checking on those properties. No `as any` needed.
 *
 * HOW to use:
 *   Import `AuthedRequest` in route handlers, or just reference `req.user` /
 *   `req.correlationId` / `req.file` directly — Express's Request now includes
 *   them.
 */

import type { Request } from 'express';
import type { AuthedUser } from './core';

/**
 * Extended request with middleware-injected fields.
 *
 * All three properties are OPTIONAL because they are attached by middleware
 * that runs before the route handler:
 *   - `correlationId` — by the correlation-id middleware (runs first).
 *   - `user`          — by `requireAuth` (only on authed routes).
 *   - `file`          — by multer (only on upload routes).
 *
 * A route that needs auth should use `AuthedRequest` and still check
 * `req.user` before use — the type says "it MIGHT be there", not "it IS there".
 */
export interface AuthedRequest extends Request {
  /** Set by the correlation-id middleware; present on every request. */
  correlationId?: string;
  /** Set by `requireAuth` middleware; present on authenticated routes. */
  user?: AuthedUser;
  /** Set by multer; present on file-upload routes. */
  file?: Express.Multer.File;
}
