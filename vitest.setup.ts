/**
 * Global test setup.
 *
 * Testing Library's default `asyncUtilTimeout` is 1000 ms, which is plenty for
 * a single file and not enough for this suite: the component tests boot the
 * whole app (AppProvider + routing + local auth) and the full run executes
 * 189 files in parallel, so a `findBy*` that resolves in ~200 ms alone can
 * take longer than a second under load. That produced flakes that only ever
 * failed in CI-style full runs and always passed in isolation
 * ("Unable to find an element with the text: Institution: …").
 *
 * Raising the async budget does not slow passing tests down — the utils poll
 * and return as soon as the element appears; only genuine failures wait
 * longer before reporting.
 */
if (typeof document !== 'undefined') {
  const { configure } = await import('@testing-library/dom');
  configure({ asyncUtilTimeout: 8000 });
}
