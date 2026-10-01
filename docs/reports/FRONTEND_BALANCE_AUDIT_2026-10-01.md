# Frontend balance audit — 2026-10-01

## Scope

This sweep covered all **109 non-test `src/components/**/*.tsx` files**, plus the
shared app shell and global stylesheet. It used the TypeScript JSX parser for
actual `<button>` elements (not a regex), source-level utility-token counts, the
built CSS, all role/view coverage tests, and the design-token audit.

## What made the UI feel unbalanced

| Finding | Evidence from the source sweep | Fix applied |
| --- | --- | --- |
| Neutral borders competed with every card, row and control | 487 `border-slate-800`, 459 `border-slate-700`, and 23 `border-slate-600` usages (969 neutral outlines) | `index.css` now maps neutral card/divider/control borders to three low-contrast semantic tokens. It deliberately leaves input focus, warnings/errors and meaningful coloured status states visible. |
| Dense button rows looked as if buttons jumped out of order | Shared `Button` and `Chip` used a 5% hover scale. In a toolbar or a filter row this overlaps the adjacent control. | Hover/press feedback is now 1.5% / 1.5%, with a relative stacking context. Controls remain tactile but no longer collide. |
| Legacy raw buttons had inconsistent small hit areas | The AST audit found 345 raw buttons before this sweep; this change brings that to **326** without increasing any file's inventory. | A global 32px minimum target and stable line-height now cover legacy buttons. New/refactored actions use the shared `Button` / `Chip` controls. |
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

`npm run check:buttons` passes. The inventory is ratcheted per file, so a future
change cannot add a new bespoke raw button without failing CI. Current result:

- 56 component files contain raw buttons;
- 326 raw buttons total, down from 345 in the checked baseline;
- 0 raw button regressions.

Some raw buttons are intentional specialised controls (exam answers, chat
reaction/glyph cells, media controls and similar stateful surfaces). The shared
normaliser applies the consistent hit area and neutral-border treatment to the
standard legacy controls; glyph and structural controls remain exceptions.

## Verification

All of the following passed after the change:

```bash
npm run lint
npm run build
npm run check:design
npm run check:buttons
npm test
```

The complete test suite passed: **200 test files, 2,278 tests**. The role/view
coverage sweep exercised all declared views for student, parent, teacher and
institution-admin sessions.
