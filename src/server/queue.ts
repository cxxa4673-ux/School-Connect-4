/**
 * Tiny in-process background job queue.
 *
 * Non-critical side effects (sending receipt emails, writing upload audit rows)
 * run OFF the request path so the HTTP response can return immediately. Jobs
 * run sequentially on a microtask drain and retry with exponential backoff
 * (up to 3 attempts) before being dropped with a logged error.
 *
 * Swap in BullMQ behind the same interface (`register` / `enqueue`) when
 * running multiple instances.
 */

// Handlers receive job-specific payload shapes; using a broad signature here
// keeps `register` usable for any typed payload the call sites pass.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JobHandler = (payload: any) => Promise<void>;

interface Job {
  name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: any;
  attempts: number;
}

const MAX_ATTEMPTS = 3;

/**
 * Per-job statistics for diagnostics.
 *
 * Tracks how many jobs have been enqueued, completed, and failed — useful for
 * monitoring whether the queue is keeping up or falling behind.
 */
interface JobStats {
  enqueued: number;
  completed: number;
  failed: number;
  /** Number of jobs currently waiting to run. */
  pending: number;
}

class JobQueue {
  private handlers = new Map<string, JobHandler>();
  private pending: Job[] = [];
  private draining = false;
  /**
   * Jobs that are neither in `pending` nor finished — they are parked in a retry
   * backoff timer. They MUST be counted (see `getStats`/`flush`): a job waiting
   * on a 250 ms retry used to look like an idle queue, so shutdown returned
   * "Job queue flushed" while dropping the receipt email / upload audit row that
   * was about to run, and /api/health under-reported the backlog.
   */
  private deferred = 0;
  /** Jobs currently inside a handler (not queued, not parked) — still unfinished. */
  private active = 0;
  private stats: JobStats = { enqueued: 0, completed: 0, failed: 0, pending: 0 };

  /** Register a named handler. Called at startup, before any `enqueue`. */
  register(name: string, handler: JobHandler): void {
    this.handlers.set(name, handler);
  }

  /** Fire-and-forget: enqueue a job and kick off the drain. */
  enqueue(name: string, payload: any): void {
    // M7: on a serverless host the process freezes after the response, so
    // queued retries scheduled with setTimeout may never run — run the first
    // attempt inline instead of parking the job in a queue that can vanish.
    if (process.env.VERCEL === '1') {
      void this.runInline({ name, payload, attempts: 0 });
      return;
    }
    this.stats.enqueued++;
    this.stats.pending++;
    this.pending.push({ name, payload, attempts: 0 });
    void this.drain();
  }

  /**
   * M7: enqueue + wait for the outcome. Critical jobs (receipt emails) use
   * this on serverless so the HTTP response only goes out after delivery was
   * attempted — true = delivered, false = all attempts failed (logged).
   */
  async enqueueAndWait(name: string, payload: any): Promise<boolean> {
    if (process.env.VERCEL !== '1') {
      this.enqueue(name, payload);
      return true;
    }
    return this.runInline({ name, payload, attempts: 0 });
  }

  /** Run a job inline with immediate retries (no timers — see M7 note above). */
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
        if (attempt === MAX_ATTEMPTS) {
          this.stats.failed++;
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
            // unref(): a backoff timer must not be the reason a short-lived
            // process (a serverless function, a test run) stays alive.
            (setTimeout as unknown as (cb: () => void, ms: number) => { unref?: () => void })(() => {
              this.deferred -= 1;
              this.pending.push(job);
              void this.drain();
            }, delayMs).unref?.();
          } else {
            this.stats.failed++;
            this.stats.pending--;
            console.error(`[jobQueue] "${job.name}" failed after ${MAX_ATTEMPTS} attempts:`, err);
          }
        } finally {
          // `finally`, not the success path: `active` has to drop whether the
          // handler resolved, rejected into a retry, or never settles at all
          // (flush's deadline is what frees shutdown in that last case).
          this.active -= 1;
        }
      }
    } finally {
      this.draining = false;
    }
  }

  /**
   * Get queue statistics for diagnostics (/api/health, /api/debug/queue).
   *
   * Returns a snapshot of the current state — enqueued, completed, failed, and
   * how many are waiting. Useful for monitoring whether the queue is healthy.
   */
  getStats(): JobStats {
    // `pending` is the backlog as seen from outside: queued + retry-parked.
    return { ...this.stats, pending: this.pending.length + this.deferred };
  }

  /**
   * Wait for all pending jobs to finish (for graceful shutdown).
   *
   * Drains the queue synchronously — blocks until all pending jobs have been
   * attempted (success or final failure). Returns the number of jobs that were
   * processed.
   */
  async flush(maxWaitMs = 5_000): Promise<number> {
    const settledAt = () => this.stats.completed + this.stats.failed;
    const start = settledAt();
    const deadline = Date.now() + Math.max(0, maxWaitMs);

    // Wait for the queue AND for anything parked in a retry backoff — see
    // `deferred`. Bounded on purpose: `gracefulShutdown` gives us 10 s before it
    // force-exits, and a hung handler (a mail provider that never answers) must
    // not be the reason the process is SIGKILLed with in-flight requests still
    // open; it must log what it is leaving behind instead.
    while (
      (this.pending.length > 0 || this.deferred > 0 || this.active > 0 || this.draining) &&
      Date.now() < deadline
    ) {
      await new Promise((r) => setTimeout(r, 10));
    }

    // In-flight counts too: a handler stuck on a mail provider that never
    // answers is exactly the job a deployer needs to hear about at shutdown.
    const stranded = this.pending.length + this.deferred + this.active;
    if (stranded > 0) {
      console.warn(
        `[jobQueue] flush timed out after ${maxWaitMs}ms with ${stranded} job(s) unfinished ` +
        `(${this.pending.length} queued, ${this.deferred} retrying, ${this.active} in flight) — they will not run`
      );
    }
    return settledAt() - start;
  }
}

export const jobQueue = new JobQueue();
