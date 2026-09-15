/**
 * Findings recorder for the teacher-account audit.
 *
 * The audit's job is to REPORT, not to pass/fail: every problem found is
 * appended to `/tmp/teacher-audit.json` so the sweep never aborts early and we
 * end up with the complete list (the user asked for "ek bhi miss mat krna").
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

export const AUDIT_FILE = process.env.TEACHER_AUDIT_FILE || '/tmp/teacher-audit.json';

export type Severity = 'critical' | 'major' | 'minor' | 'info' | 'pass';

export interface Finding {
  id: string;
  severity: Severity;
  area: string;
  view?: string;
  title: string;
  detail: string;
  evidence?: string;
  location?: string;
  expected?: string;
  actual?: string;
}

export interface AuditLog {
  findings: Finding[];
  counters: Record<string, number>;
}

export function loadLog(): AuditLog {
  if (existsSync(AUDIT_FILE)) {
    try {
      return JSON.parse(readFileSync(AUDIT_FILE, 'utf8'));
    } catch {
      /* corrupt — start over */
    }
  }
  return { findings: [], counters: {} };
}

export function saveLog(log: AuditLog) {
  writeFileSync(AUDIT_FILE, JSON.stringify(log, null, 2));
}

export function resetLog() {
  saveLog({ findings: [], counters: {} });
}

let seq = 0;
export function record(f: Omit<Finding, 'id'>) {
  const log = loadLog();
  seq += 1;
  const id = `T-${String(log.findings.length + 1).padStart(3, '0')}`;
  log.findings.push({ id, ...f });
  log.counters[f.severity] = (log.counters[f.severity] || 0) + 1;
  log.counters[`area:${f.area}`] = (log.counters[`area:${f.area}`] || 0) + 1;
  saveLog(log);
  // Also print, so the vitest output itself shows progress.
  const tag = f.severity.toUpperCase().padEnd(8);
  // eslint-disable-next-line no-console
  console.log(`[AUDIT] ${tag} ${id} (${f.area}${f.view ? ` / ${f.view}` : ''}) ${f.title}`);
}

export function count(key: string, by = 1) {
  const log = loadLog();
  log.counters[key] = (log.counters[key] || 0) + by;
  saveLog(log);
}
