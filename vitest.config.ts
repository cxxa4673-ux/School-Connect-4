import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Run tests as Node; these are pure logic tests (no DOM needed).
    environment: 'node',
    include: [
      'src/**/*.test.ts',
      'src/**/__tests__/**/*.test.ts',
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
  },
});
