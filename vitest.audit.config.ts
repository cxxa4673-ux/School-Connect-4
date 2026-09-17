import { defineConfig } from 'vitest/config';

/**
 * Separate config for the TEACHER ACCOUNT FULL AUDIT suite.
 *
 * These tests boot the whole app in jsdom, drive real user flows (signup →
 * onboarding → every teacher screen → profile → delete account) and write their
 * findings to a JSON file instead of failing assertions. They take ~15 minutes
 * end-to-end, so they are deliberately kept OUT of the default `vitest run`
 * (see the `exclude` in vitest.config.ts) and run on demand:
 *
 *   # the whole audit — findings land in /tmp/audit<phase>.json
 *   TEACHER_AUDIT_FILE=/tmp/audit-all.json npx vitest run --config vitest.audit.config.ts
 *
 *   # one phase
 *   TEACHER_AUDIT_FILE=/tmp/audit7.json npx vitest run \
 *     --config vitest.audit.config.ts src/lib/__tests__/teacherAudit7Structural.test.tsx
 *
 * Read the results with:
 *   node -e "const d=require('/tmp/audit7.json'); \
 *     d.findings.forEach(f=>console.log(f.severity, f.area, f.view||'', f.title))"
 *
 * `zzprobe*.test.tsx` are the one-off probes used to confirm or kill a
 * suspicious finding before it went into the report — kept so every claim in
 * docs/reports/TEACHER-ACCOUNT-AUDIT-REPORT.md can be re-verified.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'src/lib/__tests__/teacherAudit*.test.tsx',
      'src/lib/__tests__/zzprobe*.test.tsx',
    ],
    // Each phase reboots the app and mutates localStorage; they must not share
    // a worker or leak state into each other.
    fileParallelism: false,
    testTimeout: 600_000,
    hookTimeout: 600_000,
    globals: true,
  },
});
