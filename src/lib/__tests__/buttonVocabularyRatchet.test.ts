/**
 * @vitest-environment node
 *
 * The full component tree now uses the shared Button/Chip vocabulary. Keep that
 * result from regressing in two complementary ways:
 *
 * 1. the raw-<button> budget remains zero;
 * 2. screens cannot bypass the primitives with motion.button or AnimatedButton.
 *
 * The inventory uses TypeScript's JSX parser rather than a regex, so template
 * literals and callback attributes cannot desynchronise the scan.
 */
import { describe, it, expect } from 'vitest';
// Plain .mjs helper (no types emitted for it, so the shapes are asserted here).
import { directControlInventory, inventory, readBudget, regressions } from '../../../scripts/button-inventory.mjs';

describe('button vocabulary — the migration ratchet', () => {
  it('has a zero raw-button budget and inventory', () => {
    expect(readBudget() as Record<string, number>).toEqual({});
    expect(inventory() as Record<string, number>).toEqual({});
    expect(regressions() as unknown[]).toEqual([]);
  });

  it('is not vacuous: a hypothetical raw button would trip the zero budget', () => {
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
