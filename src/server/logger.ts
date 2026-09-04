/**
 * Minimal structured logger for the Express server.
 *
 * One searchable JSON line per event: `{ ts, level, msg, ...meta }`.
 * `requestLogger()` is the middleware version — one line per HTTP request with
 * method, path, status, durationMs and a correlation id so a single request's
 * logs can be traced end-to-end.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogMeta {
  [key: string]: unknown;
}

function emit(level: LogLevel, msg: string, meta?: LogMeta): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    msg,
    ...(meta || {}),
  });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

const level = (process.env.LOG_LEVEL || 'info').toLowerCase();

export const logger = {
  debug: (msg: string, meta?: LogMeta) => {
    if (level === 'debug') emit('debug', msg, meta);
  },
  info: (msg: string, meta?: LogMeta) => emit('info', msg, meta),
  warn: (msg: string, meta?: LogMeta) => emit('warn', msg, meta),
  error: (msg: string, meta?: LogMeta) => emit('error', msg, meta),
};

/** Express middleware that logs one structured line per request. */
export function requestLogger() {
  return (req: any, res: any, next: () => void): void => {
    const start = Date.now();
    const correlationId =
      String(req.headers?.['x-request-id'] || req.headers?.['x-correlation-id'] || '') ||
      `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    (req as any).correlationId = correlationId;
    res.setHeader('X-Request-Id', correlationId);

    res.on('finish', () => {
      emit('info', 'request', {
        method: req.method,
        path: req.originalUrl || req.url,
        status: res.statusCode,
        durationMs: Date.now() - start,
        correlationId,
      });
    });

    next();
  };
}
