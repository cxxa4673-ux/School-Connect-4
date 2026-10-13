/**
 * Centralized application logger.
 *
 * Silences diagnostic output in production builds (`import.meta.env.PROD` or
 * `NODE_ENV === 'production'`) while delegating to `console.*` in development
 * and test environments so test spies (`vi.spyOn(console, 'warn')`) continue
 * to work transparently.
 */

const isProd = (): boolean => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env?.PROD) {
      return true;
    }
  } catch {
    /* ignore */
  }
  try {
    if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') {
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
};

export const logger = {
  debug: (...args: unknown[]): void => {
    if (!isProd()) console.debug(...args);
  },
  log: (...args: unknown[]): void => {
    if (!isProd()) console.log(...args);
  },
  info: (...args: unknown[]): void => {
    if (!isProd()) console.info(...args);
  },
  warn: (...args: unknown[]): void => {
    if (!isProd()) console.warn(...args);
  },
  error: (...args: unknown[]): void => {
    if (!isProd()) console.error(...args);
  },
};

export default logger;
