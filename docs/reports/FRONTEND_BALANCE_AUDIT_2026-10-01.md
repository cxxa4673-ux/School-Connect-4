# Frontend balance audit — 2026-10-01

## Scope

This sweep covered all **109 non-test `src/components/**/*.tsx` files**, plus the
shared app shell and global stylesheet. It used the TypeScript JSX parser for
actual `<button>` elements (not a regex), a follow-up scan for `motion.button`
and `AnimatedButton` bypasses, source-level utility-token counts, the built CSS,
all role/view coverage tests, and the design-token audit.

## What made the UI feel unbalanced

| Finding | Evidence from the source sweep | Fix applied |
| --- | --- | --- |
| Neutral borders competed with every card, row and control | 487 `border-slate-800`, 459 `border-slate-700`, and 23 `border-slate-600` usages (969 neutral outlines) | `index.css` now maps neutral card/divider/control borders to three low-contrast semantic tokens. It deliberately leaves input focus, warnings/errors and meaningful coloured status states visible. |
| Dense button rows looked as if buttons jumped out of order | Shared `Button` and `Chip` used a 5% hover scale. In a toolbar or a filter row this overlaps the adjacent control. | Hover/press feedback is now 1.5% / 1.5%, with a relative stacking context. Controls remain tactile but no longer collide. |
| Legacy raw buttons had inconsistent small hit areas and styling | The AST audit found 345 raw buttons before this sweep. | Every raw `<button>` in `src/components` was migrated to the shared `Button` primitive; the final inventory is **0 raw buttons**. The primitive now supplies the shared target size, line-height and low-motion interaction. |
| Motion wrappers could silently bypass the shared vocabulary | A residual pass found five direct `motion.button` controls in AI Study Tools and `AnimatedButton` consumers on goal, history and test surfaces. | All screen-level controls now render `Button`/`Chip`; the inventory rejects raw buttons, direct `motion.button`, and `AnimatedButton` outside the three shared primitive hosts. State-coloured answer, tab, call and palette controls use the explicit `stateful` opt-in. |
| The study analytics page mixed several button geometries in the same row | It had 11 raw buttons: different radii, padding, font sizes and active tab styling. | Migrated all 11 to `Button` / `Chip`: the tab strip, focus timer actions, quick durations, manual logging and delete action now share the same geometry and hierarchy. |
| Marketplace/admin preview actions were visually inconsistent | The purchase/order and seller flows included bespoke secondary, positive and destructive actions. The development role preview and generic empty state did too. | Replaced selected actions with semantic shared variants: `primary`, `secondary`, `success`, and `danger`. No behaviour or labels changed. |

## Why borders were not simply removed everywhere

A blanket `border: none` would make form fields, table boundaries, focus
locations, danger states and selected answers unclear. The repair instead uses:

- **subtle**: cards and nested tiles;
- **divider**: sections and tables;
- **control**: text fields and secondary controls.

That lowers visual noise across every screen, including screens that still have
legacy markup, while preserving borders that carry meaning.

## Control-inventory result

`npm run check:buttons` passes. The raw inventory budget is empty, and the same
check now rejects a direct `motion.button` or `AnimatedButton` mounted by a
screen. Current result:

- 0 component files contain raw `<button>` elements;
- 0 raw buttons total, down from 345 in the checked baseline;
- 0 direct non-primitive button controls;
- 0 raw button regressions.

Exam answers, chat reaction/glyph cells, media controls and selected palettes
retain their purposeful state classes through the deliberate `stateful` opt-in.
They still render through the shared primitive, retaining its semantic button,
focus, disabled behaviour and restrained motion. Ordinary actions cannot opt
out of the shared geometry or hierarchy.

## Verification

The initial visual-density pass completed the full suite successfully:
**200 test files and 2,278 tests**. After the final all-button migration, the
following were re-run successfully:

```bash
npm run lint
npm run build
npm run check:design
npm run check:buttons
npx vitest run src/lib/__tests__/viewCoverageSweep.test.tsx src/lib/__tests__/roleClickThrough.test.tsx
```

The final role/view coverage sweep exercised all 46 declared views for student,
parent, teacher and institution-admin sessions, and the click-through suite
confirmed that each role's controls still reach a real destination. A final
full-suite run also passed: **200 test files / 2,278 tests**. It caught and
validated a form-semantics repair in Bookmark Collections: its “Create
collection” shared button is explicitly `type="submit"`, preserving the native
form behaviour it had before the control migration.
