import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Run tests as Node; these are pure logic tests (no DOM needed).
    environment: 'node',
    include: [
      'src/**/*.test.ts',
      'src/**/__tests__/**/*.test.ts',
      'supabase/tests/**/*.test.ts',
      // Component tests (jsdom) — opted in per-file via the
      // `@vitest-environment jsdom` docblock, so pure-logic tests still run in node.
      'src/**/__tests__/**/*.test.tsx',
    ],
    // The teacher-account full-audit suite (see vitest.audit.config.ts) boots
    // the entire app per phase and takes ~15 minutes end to end. It records
    // findings to JSON rather than asserting, so it is run on demand with
    //   npx vitest run --config vitest.audit.config.ts
    // and kept out of the default run.
    exclude: [
      ...configDefaults.exclude,
      'src/lib/__tests__/teacherAudit*.test.tsx',
      'src/lib/__tests__/zzprobe*.test.tsx',
    ],
    globals: true,
    // Raises Testing Library's 1s async budget for jsdom files — see the file.
    setupFiles: ['./vitest.setup.ts'],
    // Coverage is REPORTED, not gated — see the `test:coverage` script. A
    // threshold was deliberately not switched on in the same change that added
    // the tool: a red CI job on a number nobody has measured yet just teaches
    // people to ignore red. Measure first (docs/WEAKNESS_AUDIT_2026-11-05.md),
    // then ratchet.
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/__tests__/**',
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        // Third-party skill docs / generated assets, not application code.
        'src/data/mockData.ts',
      ],
      reportsDirectory: 'coverage',
    },
  },
});
