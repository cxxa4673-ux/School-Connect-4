/**
 * @vitest-environment node
 *
 * Most of the component tree uses the shared Button/Chip vocabulary, and the
 * rest is held to a per-file budget in `scripts/button-budget.json`. The
 * ratchet has two jobs:
 *
 * 1. no file may hand-roll more raw <button>s than its locked budget (and the
 *    budget may never list a file that no longer has any);
 * 2. screens cannot bypass the primitives with motion.button or AnimatedButton.
 *
 * The inventory uses TypeScript's JSX parser rather than a regex, so template
 * literals and callback attributes cannot desynchronise the scan.
 */
import { describe, it, expect } from 'vitest';
// Plain .mjs helper (no types emitted for it, so the shapes are asserted here).
import { directControlInventory, inventory, readBudget, regressions } from '../../../scripts/button-inventory.mjs';

describe('button vocabulary — the migration ratchet', () => {
  it('holds every file to its raw-button budget', () => {
    const budget = readBudget() as Record<string, number>;
    const current = inventory() as Record<string, number>;

    // No file grew past the number that was locked in.
    expect(regressions(current, budget) as unknown[]).toEqual([]);

    // The budget is not stale: every file it names still has raw buttons, and
    // every hand-rolled file is budgeted (an unbudgeted file is growth).
    for (const [file, allowed] of Object.entries(budget)) {
      expect(current[file] ?? 0, `${file} is in the budget but has no raw buttons`).toBeGreaterThan(0);
      expect(current[file], `${file} grew past its budget`).toBeLessThanOrEqual(allowed);
    }
    for (const file of Object.keys(current)) {
      expect(budget[file], `${file} is not in the budget`).toBeDefined();
    }
  });

  it('is not vacuous: a hypothetical raw button would trip the budget', () => {
    const sneaked = { 'src/components/example.tsx': 1 };
    expect(regressions(sneaked, {}) as Array<{ file: string }>).toEqual([
      { file: 'src/components/example.tsx', was: 0, now: 1 },
    ]);
    expect(regressions(sneaked, sneaked) as unknown[]).toEqual([]);
  });

  it('allows direct button hosts only inside shared primitives', () => {
    expect(directControlInventory() as unknown[]).toEqual([]);
  });
});
