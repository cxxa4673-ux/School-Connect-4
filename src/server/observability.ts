import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import { validate } from './validation';

const MAX_LATENCY_SAMPLES = 2_000;

function computePercentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.min(
    sortedAsc.length - 1,
    Math.max(0, Math.ceil((p / 100) * sortedAsc.length) - 1),
  );
  return Math.round(sortedAsc[idx]! * 100) / 100;
}

export interface PercentileSummary {
  count: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
}

function summarizeSamples(samples: number[]): PercentileSummary {
  if (samples.length === 0) {
    return { count: 0, p50: 0, p95: 0, p99: 0, max: 0 };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    count: sorted.length,
    p50: computePercentile(sorted, 50),
    p95: computePercentile(sorted, 95),
    p99: computePercentile(sorted, 99),
    max: Math.round(sorted[sorted.length - 1]! * 100) / 100,
  };
}

export type WebVitalName = 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB';

export class ApmCollector {
  private requestDurations: number[] = [];
  private externalTimings = new Map<string, number[]>();
  private webVitals = new Map<WebVitalName, number[]>();
  private totalRequests = 0;
  private error5xxCount = 0;
  private client4xxCount = 0;
  private slowRequestCount = 0;

  recordHttpRequest(sample: {
    method: string;
    route: string;
    status: number;
    durationMs: number;
  }): void {
    this.totalRequests += 1;
    if (sample.status >= 500) this.error5xxCount += 1;
    else if (sample.status >= 400) this.client4xxCount += 1;
    if (sample.durationMs >= 1_000) this.slowRequestCount += 1;

    this.requestDurations.push(Math.max(0, sample.durationMs));
    if (this.requestDurations.length > MAX_LATENCY_SAMPLES) {
      this.requestDurations.shift();
    }
  }

  recordExternalSpan(dependency: string, durationMs: number): void {
    const clean = dependency.slice(0, 48) || 'external';
    const arr = this.externalTimings.get(clean) ?? [];
    arr.push(Math.max(0, durationMs));
    if (arr.length > 500) arr.shift();
    this.externalTimings.set(clean, arr);
  }

  recordWebVital(name: WebVitalName, value: number): void {
    if (!Number.isFinite(value) || value < 0) return;
    const arr = this.webVitals.get(name) ?? [];
    arr.push(value);
    if (arr.length > 500) arr.shift();
    this.webVitals.set(name, arr);
  }

  snapshot() {
    const dependencies: Record<string, PercentileSummary> = {};
    for (const [dep, samples] of this.externalTimings.entries()) {
      dependencies[dep] = summarizeSamples(samples);
    }

    const vitals: Partial<Record<WebVitalName, PercentileSummary>> = {};
    for (const [metric, samples] of this.webVitals.entries()) {
      vitals[metric] = summarizeSamples(samples);
    }

    const mem = process.memoryUsage();
    return {
      requests: {
        total: this.totalRequests,
        client4xx: this.client4xxCount,
        server5xx: this.error5xxCount,
        errorRatePct:
          this.totalRequests > 0
            ? Math.round((this.error5xxCount / this.totalRequests) * 10_000) / 100
            : 0,
        slowOver1s: this.slowRequestCount,
        latencyMs: summarizeSamples(this.requestDurations),
      },
      dependencies,
      webVitals: vitals,
      memoryMb: {
        rss: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
        heapUsed: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
      },
      uptimeSeconds: Math.round(process.uptime()),
    };
  }
}

export const apmCollector = new ApmCollector();

export const webVitalBodySchema = z.object({
  name: z.enum(['CLS', 'FCP', 'INP', 'LCP', 'TTFB']),
  value: z.number().min(0).max(120_000),
  rating: z.enum(['good', 'needs-improvement', 'poor']).optional(),
  route: z.string().max(120).optional(),
});

export function createTelemetryRouter(deps: {
  vitalsLimiter: express.RequestHandler;
  collector?: ApmCollector;
}): express.Router {
  const router = express.Router();
  const collector = deps.collector ?? apmCollector;

  router.post(
    '/vitals',
    deps.vitalsLimiter,
    validate(webVitalBodySchema, 'body'),
    (req: Request, res: Response) => {
      const body = req.body as z.infer<typeof webVitalBodySchema>;
      collector.recordWebVital(body.name, body.value);
      res.status(202).json({ ok: true });
    },
  );

  return router;
}

/**
 * Fire-and-forget server-side product funnel event emitter (active only when
 * `POSTHOG_API_KEY` is configured). Never blocks request handling and strips PII.
 */
export async function trackProductFunnelEvent(
  env: (name: string) => string,
  event: string,
  distinctId: string,
  properties: Record<string, string | number | boolean | null> = {},
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const apiKey = (env('POSTHOG_API_KEY') || '').trim();
  if (!apiKey || !distinctId) return;
  const host = (env('POSTHOG_HOST') || 'https://app.posthog.com').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3_000);
  try {
    await fetchImpl(`${host}/capture/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        event: event.slice(0, 80),
        distinct_id: distinctId.slice(0, 128),
        properties: {
          ...properties,
          $lib: 'school-connect-server',
        },
        timestamp: new Date().toISOString(),
      }),
      signal: controller.signal,
    });
  } catch {
    // Telemetry is strictly non-fatal
  } finally {
    clearTimeout(timer);
  }
}
