/**
 * In-process background job queue with exponential backoff and Dead-Letter Queue (DLQ).
 *
 * Non-critical side effects (sending receipt emails, writing upload audit rows,
 * retrying transient webhook persistence) run OFF the request path so the HTTP
 * response can return immediately. Jobs run sequentially on a microtask drain
 * and retry with exponential backoff (up to 3 attempts) before landing in the
 * bounded Dead-Letter Queue (`dlq`) for operator inspection and replay.
 */

import crypto from 'crypto';

type JobHandler<TPayload = any> = (payload: TPayload) => Promise<void>;

interface Job {
  id: string;
  name: string;
  payload: any;
  attempts: number;
}

export interface DeadLetterJob {
  id: string;
  name: string;
  payload: unknown;
  attempts: number;
  failedAt: string;
  lastError: string;
}

const MAX_ATTEMPTS = 3;
const MAX_DLQ_ENTRIES = 250;

export interface JobStats {
  enqueued: number;
  completed: number;
  failed: number;
  /** Number of jobs currently waiting to run (queued + retry-parked). */
  pending: number;
  /** Number of permanently failed jobs parked in the Dead-Letter Queue. */
  dlqSize?: number;
}

export class JobQueue {
  private handlers = new Map<string, JobHandler>();
  private pending: Job[] = [];
  private dlq: DeadLetterJob[] = [];
  private draining = false;
  /**
   * Jobs that are neither in `pending` nor finished — they are parked in a retry
   * backoff timer. They MUST be counted (see `getStats`/`flush`).
   */
  private deferred = 0;
  /** Jobs currently inside a handler (not queued, not parked) — still unfinished. */
  private active = 0;
  private stats: JobStats = { enqueued: 0, completed: 0, failed: 0, pending: 0 };

  /** Register a named handler. Called at startup, before any `enqueue`. */
  register<TPayload = any>(name: string, handler: JobHandler<TPayload>): void {
    this.handlers.set(name, handler as JobHandler);
  }

  private recordDeadLetter(job: Job, err: unknown): void {
    const message = err instanceof Error ? err.message : String(err ?? 'Unknown job failure');
    this.dlq.push({
      id: job.id,
      name: job.name,
      payload: job.payload,
      attempts: job.attempts,
      failedAt: new Date().toISOString(),
      lastError: message.slice(0, 500),
    });
    while (this.dlq.length > MAX_DLQ_ENTRIES) {
      this.dlq.shift();
    }
  }

  /** Fire-and-forget: enqueue a job and kick off the drain. */
  enqueue(name: string, payload: any): void {
    const id = `job_${crypto.randomUUID()}`;
    if (process.env.VERCEL === '1') {
      void this.runInline({ id, name, payload, attempts: 0 });
      return;
    }
    this.stats.enqueued++;
    this.stats.pending++;
    this.pending.push({ id, name, payload, attempts: 0 });
    void this.drain();
  }

  /**
   * Enqueue + wait for the outcome on serverless so critical side effects
   * finish before lambda freeze.
   */
  async enqueueAndWait(name: string, payload: any): Promise<boolean> {
    if (process.env.VERCEL !== '1') {
      this.enqueue(name, payload);
      return true;
    }
    return this.runInline({ id: `job_${crypto.randomUUID()}`, name, payload, attempts: 0 });
  }

  private async runInline(job: Job): Promise<boolean> {
    const handler = this.handlers.get(job.name);
    if (!handler) {
      console.warn(`[jobQueue] no handler for "${job.name}" — dropping job`);
      return false;
    }
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        await handler(job.payload);
        this.stats.completed++;
        return true;
      } catch (err) {
        job.attempts = attempt;
        if (attempt === MAX_ATTEMPTS) {
          this.stats.failed++;
          this.recordDeadLetter(job, err);
          console.error(`[jobQueue] "${job.name}" failed after ${MAX_ATTEMPTS} attempts:`, err);
          return false;
        }
      }
    }
    return false;
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.pending.length > 0) {
        const job = this.pending.shift();
        if (!job) continue;

        const handler = this.handlers.get(job.name);
        if (!handler) {
          console.warn(`[jobQueue] no handler for "${job.name}" — dropping job`);
          this.stats.pending--;
          continue;
        }

        this.active += 1;
        try {
          await handler(job.payload);
          this.stats.completed++;
          this.stats.pending--;
        } catch (err) {
          job.attempts += 1;
          if (job.attempts < MAX_ATTEMPTS) {
            const delayMs = 250 * 2 ** (job.attempts - 1);
            console.warn(`[jobQueue] "${job.name}" failed (attempt ${job.attempts}); retrying in ${delayMs}ms`);
            this.deferred += 1;
            (setTimeout as unknown as (cb: () => void, ms: number) => { unref?: () => void })(() => {
              this.deferred -= 1;
              this.pending.push(job);
              void this.drain();
            }, delayMs).unref?.();
          } else {
            this.stats.failed++;
            this.stats.pending--;
            this.recordDeadLetter(job, err);
            console.error(`[jobQueue] "${job.name}" failed after ${MAX_ATTEMPTS} attempts:`, err);
          }
        } finally {
          this.active -= 1;
        }
      }
    } finally {
      this.draining = false;
    }
  }

  /**
   * Get queue statistics for diagnostics (/api/health, /api/debug/queue).
   */
  getStats(): JobStats {
    return {
      ...this.stats,
      pending: this.pending.length + this.deferred,
      dlqSize: this.dlq.length,
    };
  }

  /** Snapshot of Dead-Letter Queue entries for operator inspection. */
  getDeadLetterJobs(): DeadLetterJob[] {
    return [...this.dlq];
  }

  /** Re-enqueue a Dead-Letter Queue item by id; returns true when found. */
  replayDeadLetterJob(id: string): boolean {
    const idx = this.dlq.findIndex((j) => j.id === id);
    if (idx === -1) return false;
    const [entry] = this.dlq.splice(idx, 1);
    if (!entry) return false;
    this.enqueue(entry.name, entry.payload);
    return true;
  }

  /**
   * Wait for all pending jobs to finish (for graceful shutdown).
   */
  async flush(maxWaitMs = 5_000): Promise<number> {
    const settledAt = () => this.stats.completed + this.stats.failed;
    const start = settledAt();
    const deadline = Date.now() + Math.max(0, maxWaitMs);

    while (
      (this.pending.length > 0 || this.deferred > 0 || this.active > 0 || this.draining) &&
      Date.now() < deadline
    ) {
      await new Promise((r) => setTimeout(r, 10));
    }

    const stranded = this.pending.length + this.deferred + this.active;
    if (stranded > 0) {
      console.warn(
        `[jobQueue] flush timed out after ${maxWaitMs}ms with ${stranded} job(s) unfinished ` +
          `(${this.pending.length} queued, ${this.deferred} retrying, ${this.active} in flight) — they will not run`,
      );
    }
    return settledAt() - start;
  }
}

export const jobQueue = new JobQueue();
