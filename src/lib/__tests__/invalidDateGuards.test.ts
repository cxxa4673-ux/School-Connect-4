/**
 * "Invalid Date" must never take a whole action down.
 *
 * `new Date(<garbage>).toISOString()` does not return 'Invalid Date', it THROWS
 * RangeError. Three places built user- or database-supplied values into an ISO
 * string directly, and every one of them sat inside a submit path:
 *
 *   · CBT submit — `duration_minutes` missing/0 made the deadline NaN; the
 *     paper never expired, the header read "NaN:NaN", and submit threw before
 *     the attempt was saved.
 *   · Teacher "publish test" — a partial datetime-local value threw while the
 *     payload was being assembled, so the paper was never created.
 *   · Institution audit CSV — one unreadable `created_at` aborted the export.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (rel: string) => readFileSync(path.resolve(__dirname, rel), 'utf8');

describe('a bad date cannot abort a submit', () => {
  it('the CBT engine clamps the paper duration and uses it everywhere', () => {
    const source = read('../../components/test-engine/CBTTestEngine.tsx');
    expect(source).toContain('function paperMinutes(');
    expect(source).toMatch(/Number\.isFinite\(minutes\) && minutes > 0 \? minutes : DEFAULT_PAPER_MINUTES/);
    // No raw multiplication of the stored field is left in the engine.
    expect(source).not.toMatch(/activeTest\.durationMinutes \* 60/);
    expect(source).not.toMatch(/durationMinutes \* 60 - secondsRemaining/);
  });

  it('the teacher composer and the audit export parse dates defensively', () => {
    const teacher = read('../../components/dashboard/TeacherDashboard.tsx');
    expect(teacher).toContain('const isoOrUndefined');
    expect(teacher).toMatch(/opensAt: isoOrUndefined\(scheduledAt\)/);
    expect(teacher).not.toMatch(/new Date\(scheduledAt\)\.toISOString\(\)/);

    const audit = read('../../components/institution/InstitutionAudit.tsx');
    expect(audit).toContain('const csvTimestamp');
    expect(audit).toMatch(/return Number\.isNaN\(parsed\.getTime\(\)\) \? value : parsed\.toISOString\(\);/);
  });
});
