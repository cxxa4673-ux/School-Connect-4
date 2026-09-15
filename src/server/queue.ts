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

        try {
          await handler(job.payload);
          this.stats.completed++;
          this.stats.pending--;
        } catch (err) {
          job.attempts += 1;
          if (job.attempts < MAX_ATTEMPTS) {
            const delayMs = 250 * 2 ** (job.attempts - 1);
            console.warn(`[jobQueue] "${job.name}" failed (attempt ${job.attempts}); retrying in ${delayMs}ms`);
            setTimeout(() => {
              this.pending.push(job);
              void this.drain();
            }, delayMs);
          } else {
            this.stats.failed++;
            this.stats.pending--;
            console.error(`[jobQueue] "${job.name}" failed after ${MAX_ATTEMPTS} attempts:`, err);
          }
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
    return { ...this.stats, pending: this.pending.length };
  }

  /**
   * Wait for all pending jobs to finish (for graceful shutdown).
   *
   * Drains the queue synchronously — blocks until all pending jobs have been
   * attempted (success or final failure). Returns the number of jobs that were
   * processed.
   */
  async flush(): Promise<number> {
    const count = this.pending.length;
    if (count === 0) return 0;

    // Wait for the current drain to finish, then flush again if new jobs
    // were enqueued during the drain.
    while (this.pending.length > 0 || this.draining) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return count;
  }
}

export const jobQueue = new JobQueue();
