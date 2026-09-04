import { defineConfig } from 'vitest/config';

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
    globals: true,
  },
});
