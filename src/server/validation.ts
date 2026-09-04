/**
 * Request validation middleware (zod).
 *
 * `validate(dto)` guards a route's body; `validate(dto, 'query')` guards the
 * query string. On failure the request is answered 400 with a structured JSON
 * body so clients get a consistent contract instead of an unhandled crash.
 */

import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

type Location = 'body' | 'query' | 'params';

/**
 * Build an Express middleware that validates `req[location]` against a zod
 * schema, replacing the parsed (coerced) value on success.
 */
export function validate(schema: z.ZodTypeAny, location: Location = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse((req as unknown as Record<string, unknown>)[location]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      res.status(400).json({
        error: 'Bad Request',
        message: 'Validation failed.',
        details,
        correlationId: (req as unknown as { correlationId?: string }).correlationId,
      });
      return;
    }
    (req as unknown as Record<string, unknown>)[location] = result.data;
    next();
  };
}

/** Query-string DTO for the paginated `/api/data/:collection` endpoint. */
export const dataQueryDto = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  sort: z.string().min(1).max(80).optional(),
  order: z.enum(['asc', 'desc']).optional(),
});

/** Body DTO for the marketplace purchase confirmation hook. */
export interface PurchaseBody {
  email: string;
  itemTitle: string;
  price?: string;
}

export const purchaseBodyDto = z.object({
  email: z.string().email(),
  itemTitle: z.string().min(1).max(300),
  price: z.string().max(50).optional(),
});
