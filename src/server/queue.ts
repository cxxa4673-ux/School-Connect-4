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
type JobHandler = (payload: any) => Promise<void>;

interface Job {
  name: string;
  payload: any;
  attempts: number;
}

const MAX_ATTEMPTS = 3;

class JobQueue {
  private handlers = new Map<string, JobHandler>();
  private pending: Job[] = [];
  private draining = false;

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
        return true;
      } catch (err) {
        if (attempt === MAX_ATTEMPTS) {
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
          continue;
        }

        try {
          await handler(job.payload);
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
            console.error(`[jobQueue] "${job.name}" failed after ${MAX_ATTEMPTS} attempts:`, err);
          }
        }
      }
    } finally {
      this.draining = false;
    }
  }
}

export const jobQueue = new JobQueue();
