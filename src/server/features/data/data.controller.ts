/**
 * CONTROLLER layer — HTTP only. Reads the request, calls the service, writes
 * the response. No business logic, no DB calls.
 */

import type { Request, Response, NextFunction } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { KVStore } from '../../core';
import { getDataPage } from './data.service';

export function makeDataController(deps: {
  getClient: () => SupabaseClient | null;
  store: KVStore;
}) {
  return async function dataController(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { body, cached } = await getDataPage(
        { client: deps.getClient(), store: deps.store },
        req.params.collection,
        req.query as Record<string, unknown>
      );
      res.set('X-Cache', cached ? 'HIT' : 'MISS');
      res.json(body);
    } catch (err) {
      next(err);
    }
  };
}
