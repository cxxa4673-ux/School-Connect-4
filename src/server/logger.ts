/**
 * Structured JSON logger with automatic PII & secret redaction.
 *
 * Emits one searchable JSON line per event (`{ ts, level, msg, ...meta }`)
 * while recursively masking emails, phone numbers, session tokens, JWTs,
 * passwords, OTPs, and API keys so zero raw PII or credentials ever enter logs.
 */

import type { Request, Response, NextFunction } from 'express';
import type { AuthedRequest } from './expressTypes';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogMeta {
  [key: string]: unknown;
}

const SENSITIVE_KEY_RE =
  /(?:password|passwd|secret|token|authorization|cookie|otp|pin|api[_-]?key|private[_-]?key|credit[_-]?card|cvv)/i;

const EMAIL_IN_TEXT_RE = /\b([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
const BEARER_OR_JWT_RE = /\b(?:Bearer\s+[A-Za-z0-9._~+/-]+=*|scs1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g;
const PHONE_IN_TEXT_RE = /(?:\+?\d{1,3}[\s-]?)?[6-9]\d{9}\b/g;

export function redactPiiString(value: string): string {
  return value
    .replace(BEARER_OR_JWT_RE, '[REDACTED_TOKEN]')
    .replace(EMAIL_IN_TEXT_RE, '$1***@$2')
    .replace(PHONE_IN_TEXT_RE, '[REDACTED_PHONE]');
}

export function redactLogValue(value: unknown, keyName = '', depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (keyName && SENSITIVE_KEY_RE.test(keyName)) {
    return '[REDACTED]';
  }
  if (typeof value === 'string') {
    if (keyName.toLowerCase().includes('email')) {
      return value.replace(EMAIL_IN_TEXT_RE, '$1***@$2');
    }
    if (keyName.toLowerCase().includes('phone')) {
      return '[REDACTED_PHONE]';
    }
    return redactPiiString(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactLogValue(item, keyName, depth + 1));
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactPiiString(value.message),
    };
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = redactLogValue(v, k, depth + 1);
    }
    return out;
  }
  return value;
}

function emit(level: LogLevel, msg: string, meta?: LogMeta): void {
  const safeMeta = meta ? (redactLogValue(meta) as Record<string, unknown>) : {};
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    msg: redactPiiString(msg),
    ...safeMeta,
  });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

const configuredLevel = (process.env.LOG_LEVEL || 'info').toLowerCase();

export const logger = {
  debug: (msg: string, meta?: LogMeta) => {
    if (configuredLevel === 'debug') emit('debug', msg, meta);
  },
  info: (msg: string, meta?: LogMeta) => emit('info', msg, meta),
  warn: (msg: string, meta?: LogMeta) => emit('warn', msg, meta),
  error: (msg: string, meta?: LogMeta) => emit('error', msg, meta),
};

export interface RequestLoggerHooks {
  onRequestFinish?: (sample: {
    method: string;
    route: string;
    status: number;
    durationMs: number;
  }) => void;
}

/** Express middleware that logs one structured, PII-free JSON line per request. */
export function requestLogger(hooks?: RequestLoggerHooks) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const start = Date.now();
    const incomingId =
      String(req.headers?.['x-request-id'] || req.headers?.['x-correlation-id'] || '') || '';
    const correlationId =
      incomingId || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

    (req as AuthedRequest).correlationId = correlationId;
    res.setHeader('X-Request-Id', correlationId);

    res.on('finish', () => {
      const durationMs = Date.now() - start;
      const rawPath = (req.originalUrl || req.url || '').split('?')[0] || '/';
      const authedUserId = (req as AuthedRequest).user?.id || undefined;
      hooks?.onRequestFinish?.({
        method: req.method,
        route: rawPath,
        status: res.statusCode,
        durationMs,
      });
      emit(res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info', 'request', {
        method: req.method,
        path: rawPath,
        status: res.statusCode,
        durationMs,
        requestId: correlationId,
        correlationId,
        ...(authedUserId ? { userId: authedUserId } : {}),
      });
    });

    next();
  };
}
