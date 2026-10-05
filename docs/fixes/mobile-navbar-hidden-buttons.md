# Mobile navbar fix — `hidden` buttons were never hidden

## Reported

On a phone (360–412px) the signed-in header showed the whole desktop control
row next to the hamburger: the brand lockup, the `ID: SC-STU-xxxx` pill, the
`Connect AI` button and the theme toggle. The flex row squeezed them to a few
pixels wide, so each label wrapped one character per line and the text spilled
out of the 52px header, overlapping itself. The mobile bottom tab bar was
visible at the same time — a desktop header and a mobile tab bar on one screen.

## Root cause

Not the navbar's markup: the shared `Button` primitive
(`src/components/ui/Button.tsx`). Its base recipe is

```
relative inline-flex items-center justify-center rounded-md …
```

and the navbar's desktop-only controls are declared as
`className="hidden md:inline-flex"`. Both `.inline-flex` (from the base) and
`.hidden` (from the caller) then sit on the same element.

Tailwind v4 emits the display utilities in an order where **`.inline-flex`
lands after `.hidden`** — verified against the built stylesheet
(`dist/assets/index-*.css`: `.hidden` at ~19.2 kB, `.inline-flex` at ~19.3 kB).
Equal specificity means the later rule wins, so the element computed
`display:inline-flex` at **every** breakpoint: stacking the caller's `hidden`
on top of the primitive's base could never hide anything.

The bottom tab bar is a plain `<nav class="… flex … md:hidden">` with no base
display class of its own, so `md:hidden` worked there — which is why only the
header was broken. `Chip` carried the same latent defect.

Affected call sites (all six were `hidden …` Buttons): the navbar brand lockup,
the streak pill, the parent-monitoring pill, the School-Connect ID pill, the
Connect AI button and the theme toggle.

## Fix

`Button.tsx` and `Chip.tsx` now **drop** the base display token when the caller
passes `hidden`, instead of stacking it:

```ts
const CALLER_HIDES = /(?:^|\s)hidden(?=\s|$)/;
const withoutBaseDisplay = (base: string): string => base.replace(/\binline-flex\s/, '');
```

- below the breakpoint the control is `display:none` again;
- the responsive re-show still works, because breakpoint rules are emitted
  after every base utility, so `md:inline-flex` wins from 768px up;
- a `md:hidden`-only caller keeps the base (nothing to override below the
  breakpoint) and still hides from `md` up.

No call site changed — the primitives now honour what the call sites always
declared.

## Verification

- `src/lib/__tests__/buttonHiddenUtility.test.tsx` (new, 12 tests) pins the
  contract: a hidden Button/Chip must not carry a display utility that Tailwind
  emits after `.hidden`; the base is preserved for callers that do not hide; the
  real `Navbar` renders its desktop-only controls hidden while the phone header
  (hamburger, location title, avatar, sign-out) still renders. The suite fails
  on the pre-fix primitives (4 failures), so it is not vacuous.
- `npx tsc --noEmit` — 0 errors.
- `npx vitest run` — full suite green.
