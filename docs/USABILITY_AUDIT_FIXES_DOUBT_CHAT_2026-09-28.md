# Usability audit fixes — Doubt Chat (CBT & AI Academic Ecosystem)

*2026-09-28 · branch `arena/01a0e88c-school-connect-4` · companion to
[USABILITY_AUDIT_FIXES_2026-09-28.md](USABILITY_AUDIT_FIXES_2026-09-28.md)
(the student dashboard)*

The 14 findings below are the heuristic audit of the live page
`https://school-connect-4-bvtv.vercel.app/?view=doubt-chat` ("School-Connect |
CBT & AI Academic Ecosystem" — the messenger). Ten were Minor, four were Major:
#3 (26 button styles), #7 (no `<h1>`), #12 (duplicate Add actions) and #14 (the
rail's density). The six dialogs the page opens
(add-classmate / add-teacher / add-parent, call history, the call overlay, the
media lightbox) are part of the same scope and were migrated in the same pass.

This document records, for every finding, the **root cause** and the **minimal
fix that was applied** — HTML, CSS, ARIA or copy, staying inside the existing
markup vocabulary and keeping the page accessible in both themes. The page was
fixed, not restyled: every change either removes a value that had no system
behind it or replaces a one-off with the shared primitive.

Numbers in this document that are marked *before* were produced by running the
**same** `scripts/audit-design-tokens.mjs` against the previous commit
(`aee2065`, the dashboard fix that is currently deployed) in a throwaway
worktree — not estimated.

---

## 0. The five root causes

The 14 findings look like 14 different problems. They are five:

| Root cause | Findings it produced | Where it was fixed |
|---|---|---|
| A. The messenger predates the token layer — every element still picked its own Tailwind colour/radius/button recipe | #1, #2, #3 (+ #13) | `src/index.css` ramp + `Button`/`Chip` migration of `DoubtChatSystem.tsx` |
| B. Shared shell chrome (navbar, sidebar, banners) carried the same defects as the dashboard | #4, #5, #11 | `Navbar.tsx`, `Sidebar.tsx`, `SyncErrorBanner.tsx` |
| C. Broken document outline + sub-12px body copy | #6, #7, #8 | `DoubtChatSystem.tsx` (hidden `h1`, `h4`→`h3`, `text-[11px]`→`text-xs`) |
| D. The same action rendered twice, in two vocabularies — a filled button in the header *and* a bare `+` in the filter row | #12, #13 | `DoubtChatSystem.tsx` — the five `QuickAdd` controls deleted |
| E. Vertical density: taller-than-needed banners, a cramped main gutter, and a rail with no rhythm | #9, #10, #14 | `SyncErrorBanner`/`SessionNoticeBanner`/`BlockedViewNotice`/`OfflineIndicator`, `App.tsx`, `Sidebar.tsx` |

---

## 1. Measured result

All three consistency metrics are reproducible from the source tree:

```bash
npm run build
npm run check:design -- --view=doubt-chat   # add --strict, --debug for values
```

`scripts/audit-design-tokens.mjs` counts, for the scope the page actually
renders (navbar + sidebar + the four shell banners + `DoubtChatSystem.tsx`):

* distinct resolved text colours,
* distinct resolved border radii (including inline `borderRadius:`),
* distinct button styles — the tuple of background / text colour / border /
  radius / font-size / padding on every `<button>`, with `<Button>` and `<Chip>`
  expanded through their own variant and size maps.

| Metric | Live audit | Before fix (`aee2065`, same script) | After fix | Aim |
|---|---|---|---|---|
| Text colours | 17 | 16 | **9** | ≤ 12 |
| Border radii | 7 | 5 | **5** | ≤ 6 |
| Button styles | 26 | 30 | **5** | ≤ 5 |

Two notes on the *before* column, because it is not the same number the live
audit reported and that is expected:

* the script's scope is a **file** scope, slightly wider than one render — it
  also sees colours on branches that are not mounted for the audited role — and
  it measures the local build, while the live audit measured the deployed one;
* border radii were already at 5 before this change: the `@theme` radius scale
  landed with the dashboard fix, and this page inherits it. The live audit's 7
  was measured before that scale existed.

After fix, in detail (`npm run check:design --view=doubt-chat --debug`):

* colours — `#f8fafc` strong · `#cbd5e1` body · `#94a3b8` muted ·
  `#93c5fd` blue · `#67e8f9` cyan · `#6ee7b7` emerald · `#fcd34d` amber ·
  `#c4b5fd` violet · `#fda4af` rose
* radii — `4px` · `8px` · `12px` · `16px` · `9999px`
* buttons — the five variants of `Button.tsx` (primary · secondary · ghost ·
  success · danger), all on one geometry, plus, counted separately: `2` glyph
  cells and `1` structural click-catcher

The scope also includes everything the page mounts that is not the page's own
component: the six dialogs its buttons open (`AddClassmateModal`,
`AddTeacherModal`, `AddParentModal`, `CallHistoryPanel`, `CallOverlay`,
`MediaLightboxModal`), the **profile modal** (navbar avatar + sidebar profile
card) and the **mobile tab bar** — on a phone, that bar *is* the navigation for
this page. They mount on demand or only below `md`, but a hand-rolled button
inside them is still a style the user meets here, so they were migrated in the
same pass and the metrics above are measured with all of them in scope.

Raw `<button>` tags across those seven files: **72 → 11**, and every one of the
eleven is a control the shared vocabulary cannot express. Each carries an
explicit marker and is pinned by
`src/lib/__tests__/designSystemGuard.test.ts`:

| Remaining raw button | Why it is not a `Button` |
|---|---|
| 2 × invisible click-catcher (`data-structural`, `tabIndex={-1}`) | A full-screen "tap anywhere to close" layer: not focusable, not announced |
| 2 × emoji cell, 1 × reaction pill (`data-glyph-cell`) | The label *is* a single glyph inside a grid cell |
| 5 × call control (`data-glyph-cell`) | Accept / decline / mute / camera / hang-up: a call's primary controls are 48–56px discs whose shape carries the meaning and whose hit area must stay thumb-sized |
| 1 × video play button (`data-glyph-cell`) | A 64px circular control centred over the video frame |
| 1 × mobile AI-Mentor orb (`data-glyph-cell`) | The raised circular centre action of the phone tab bar |

---

## 2. Issue by issue

### #1 — 17 distinct text colours (Minor)

**Root cause.** Same as the dashboard's #1, seen through the messenger: no text
ramp at the time it was written, so each component reached for whatever Tailwind
step looked right locally. The stragglers were all *near-duplicates of a role
that already existed* — `text-indigo-100/90` on message timestamps next to
`text-slate-400` on the same line, `text-indigo-200` for the reply-preview panel,
`text-blue-100` for the linked child's name, `text-rose-200` where the rest of
the app uses `rose-300`, `text-sky-100` inside a `sky-200` banner, and
`text-slate-600` used for a bullet separator (below the ramp's quietest step,
3.2:1 on the panel).

**Fix.** Each straggler folds onto the ramp's existing role — no new token, no
new colour:

```tsx
// DoubtChatSystem.tsx (message meta line)
isMine ? 'justify-end text-slate-300' : 'justify-start text-slate-400'   // was text-indigo-100/90
<span className="shrink-0 text-slate-400" aria-hidden="true">•</span>     // was text-slate-600
<strong className="font-bold text-blue-300">{channel.studentName}</strong> // was text-blue-100
className="p-3 rounded-xl … bg-slate-950/90 border border-indigo-500/40 text-slate-200" // reply preview, was text-indigo-200
```

```tsx
// SessionNoticeBanner.tsx — a one-off sky-100 that existed nowhere else
<span className="text-sky-200">{busy ? 'Connecting…' : 'Connect now'}</span>
```

Colour was also carrying **contrast** problems, not just inconsistency: the
timestamp at `text-indigo-100/90` on the indigo bubble was 3.9:1, and the
selected batch row used `text-indigo-100` at the same ratio; both now use
`text-slate-300` (≈9:1 on that fill).

### #2 — 7 distinct border radii (Minor)

**Root cause.** Two sources: Tailwind's seven-step radius ramp (`rounded-sm` …
`rounded-3xl`) chosen per component, plus arbitrary `rounded-[…]` values.

**Fix.** Already applied with the shared token layer and inherited here — the
`@theme` block in `src/index.css` collapses the ramp to five roles
(4 / 8 / 12 / 16 / full). This file contains **zero** arbitrary radius values, so
nothing else was needed: the page went from 7 to 5 by the scale alone. Measured
after the fix: `4px · 8px · 12px · 16px · 9999px`.

### #3 — 26 distinct button styles (Major)

**Root cause.** Every control in the messenger was hand-rolled: 48 raw
`<button>` tags, each with its own background, border, radius, font size,
padding and hover treatment. Two controls doing the same job looked different
(the message-actions menu row vs the header action; the retry pill vs the retry
button in a banner), and the same control looked different in two roles (the
student's "Add Classmate" vs the teacher's "Add Student").

**Fix.** Every one of those 48 tags was migrated onto the two shared primitives,
`src/components/ui/Button.tsx` (five colour-only variants, one geometry) and
`Chip.tsx` (the filter tabs, now `selected` + `aria-pressed`). Local wrappers
that used to *re-implement* a button became thin wrappers that only choose a
variant:

```tsx
const MenuAction: React.FC<{ icon: …; label: string; danger?: boolean; onClick: () => void }> =
  ({ icon: Icon, label, danger, onClick }) => (
    <Button variant="ghost" fullWidth align="left" role="menuitem" onClick={onClick}>
      <Icon className={`h-3.5 w-3.5 shrink-0 ${danger ? 'text-rose-400' : ''}`} aria-hidden="true" />
      <span className={danger ? 'text-rose-300' : undefined}>{label}</span>
    </Button>
  );
```

The same pass covered the six dialogs (24 more raw buttons: the modals' close
buttons, the ID-connect submits, the class/subject filter chips — now `Chip`s —
the directory rows' Message / Open Chat / Chat actions, the call panel's
controls and the lightbox's zoom/play/close), then the two pieces of chrome this
page mounts but does not own: **`ProfileModal`** (39 raw buttons — the body's
Edit/Save/Cancel, the ID-copy, the contact-link + delete-account flows, the
subject chips, the persona tiles and the footer actions) and
**`MobileBottomNavigation`** (the phone tab bar). Two things were deliberately *not*
forced into the rectangle: the call controls and the lightbox play button keep
their disc geometry, marked `data-glyph-cell` and covered by the guard test, for
the same reason the emoji cells do — their shape is the control.

The result is 5 styles for the whole view (24 buttons' worth of variety removed),
and one rule that a reviewer can check: *a variant changes colour only, a size
changes geometry only*.

`src/lib/__tests__/designSystemGuard.test.ts` now covers this file too, so the
next hand-rolled `<button>` in the chat scope fails the build unless it carries
one of the two exemption markers **and** an accessible name.

### #4 — 10px navbar tagline "⚡ CBT Mock & AI Prep Ecosystem" (Minor)

**Root cause.** `text-[10px]` on the product tagline — chrome shared with the
dashboard, below the 12px floor and too small to read on the page's own header.

**Fix.** Shared chrome, fixed once with the dashboard's #4: the tagline is
`text-xs` in `Navbar.tsx`. Nothing about the copy or the bolt glyph changed.

### #5 — ALL-CAPS "Tools & Performance" in the sidebar (Minor)

**Root cause.** `uppercase tracking-wider` applied to a 19-character phrase — it
removes the word-shape cues readers scan with, and all-caps was being used as a
substitute for hierarchy.

**Fix.** Shared chrome, fixed with the dashboard's #6: `renderSectionHeading`
renders sentence case. With this round it is also a real disclosure (see #14),
so the heading now carries `aria-expanded` and the groups are named landmarks
(`<nav aria-labelledby>`).

### #6 — 11px header status line "Classmate • SC-PAR-3492" (Minor)

**Root cause.** `text-[11px]` on the conversation's meta line — delivery status,
peer role and peer ID, i.e. the second-most-read line on the screen, rendered
below the floor. It also had no `min-w-0`, so on a narrow phone it pushed the
header actions off the row.

**Fix.**

```tsx
<p className="text-xs text-slate-400 flex items-center gap-1.5 min-w-0">
  …<span className="truncate">{activeChannel.subtitle || …}</span>
</p>
```

The separators inside the line became `aria-hidden` so a screen reader hears
"Classmate SC-PAR-3492" instead of "bullet".

**Same fix, same pass.** While the dialogs were in scope, all **71** remaining
`text-[9px]` / `text-[10px]` / `text-[11px]` occurrences across the seven chat
files were rewritten to `text-xs` (`DoubtChatSystem` 45, the six dialogs 26).
They already *rendered* at the 12px floor thanks to the CSS rule shipped with the
dashboard fix — this just makes the intent visible in the markup instead of
relying on a floor to rescue it.

### #7 — no `<h1>` on the page (Major)

**Root cause.** The messenger is a full-height two-column layout with no visual
title slot, so nothing was ever given the role — but the page did have an `<h2>`
("Messages") and `<h3>`s, meaning the outline started at level 2 and a screen
reader's heading list had no root.

**Fix.** A visually-hidden `<h1>` — present for assistive tech and crawlers,
invisible in the design (the messenger has no room for a title bar, and adding
one would have been a restyle, not a fix):

```tsx
<h1 className="sr-only">Chat — messages, doubts and class groups</h1>
```

### #8 — `<h4>` under an `<h2>` in the channel row (Minor)

**Root cause.** The conversation rows used `<h4>` for the peer's name while the
column's own title is an `<h2>`, so the outline skipped a level, and the row is
not a section of the document anyway — it is a list item.

**Fix.** The row heading drops to `<h3>`, level with its siblings under the
"Messages" `<h2>` (`#chat-channel-item-… > div > h3`), and the empty-state
heading was aligned with it:

```tsx
<h3 className="flex min-w-0 items-center gap-1 text-[13px] font-bold text-white">
  <span className="truncate">{…}</span>
</h3>
```

This is a tag swap only — styles, text and the row's click target are unchanged.

### #9 — The "Sync issue: flashcards" banner is too tall (Minor)

**Root cause.** The banner was `px-4 py-2.5 text-sm` with three sentences of
copy on a page that is **exactly one viewport tall** — so it pushed the composer
down and the conversation list up, and `truncate` was missing, so long table
names wrapped to a second line. Its retry was a fourth bespoke pill style.

**Fix.** Same information, one dense line, and the shared button:

```tsx
<div role="status" aria-live="polite"
     className="mx-4 sm:mx-6 lg:mx-8 mt-2 flex items-center gap-2.5 rounded-lg border
                border-amber-500/40 bg-amber-950/40 px-3 py-1.5 text-xs text-amber-200">
  <span aria-hidden="true">⚠️</span>
  <p className="min-w-0 flex-1 truncate">…</p>
  <Button variant="ghost" onClick={handleRetry} loading={retrying}>
    <span className="text-amber-200">Retry</span>
  </Button>
</div>
```

The three sibling banners (`SessionNoticeBanner`, `BlockedViewNotice`,
`OfflineIndicator`) take the same treatment — a notice that appears next to a
one-viewport view has to be one line — and keep their `role="status"` /
`aria-live="polite"` announcements and their `loading={retrying}` state.

### #10 — Main content sits too close to the sidebar divider (Minor)

**Root cause.** The shell's `<main>` used `lg:p-6` for full-height views and
`lg:px-8` for scrolling ones, i.e. 24–32px from a 1px divider running the height
of the window: the card read as attached to the navigation.

**Fix.** One step more on the widest breakpoint, where the dead space actually
exists:

```tsx
// full-height views (chat, test engine)
'flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden p-0 pb-16 md:p-4 lg:p-6 xl:p-8'
// scrolling views
'flex-1 min-w-0 min-h-0 overflow-y-auto custom-scrollbar px-4 sm:px-6 lg:px-10 py-6 pb-24 lg:pb-10'
```

Views self-cap at `max-w-7xl mx-auto`, so the extra gutter is space *around* the
content, not stretched text.

### #11 — Sidebar divider has very tight vertical spacing (Minor)

**Root cause.** Tailwind's `space-y-1` was doing two jobs at once (space between
rows *and* space between groups) and the section heading had `py-1`, so a group
heading sat 4px below the hairline above it and 4px above its first item: label,
rule and first row read as one cluster.

**Fix.** One shared group recipe, so the rhythm is a constant rather than a
per-group decision:

```tsx
const NAV_GROUP = 'space-y-1.5 border-t border-slate-800/70 pt-3';
```

…with the heading itself now a control of its own height (#14) instead of a
`py-1` text line. Rows keep `space-y-0.5` inside a group; groups are separated by
divider + 12px.

### #12 — "Add Classmate"/"Add Teacher" rendered in the header *and* the filter row (Major)

**Root cause.** Two features were built at different times and never
reconciled, so every role got the same action twice: once as a labelled button in
the chat-list header, and again as a bare `+` (`QuickAdd`) at the end of the
filter-tab row. The `+` was also the *only* add affordance for two of the five
cases (it had been patched in per-tab, with the comment "the Teachers tab had no
`+` of its own"), so deleting the header button instead would have removed
reachable functionality for teachers/parents. The duplicate pair also read as
two different actions: "Add Teacher" (header, labelled) vs "+" (filter row,
`title`-only).

**Fix.** Keep the labelled header actions — one per role, with the modal each
role actually needs — and delete the `QuickAdd` component together with all five
of its call sites (student: classmate, teacher; parent: teacher; teacher:
student, parent). The empty-state CTAs that remain ("Find a Classmate") stay
`variant="primary"`, because an empty state has exactly one action and this is
it.

Test-facing contract kept intact: the five ids and accessible names
(`add-student-btn` / "Add Classmate", `add-teacher-for-student-btn` /
"Add Teacher", `add-teacher-btn` / "Add Teacher",
`add-student-for-teacher-btn` / "Add Student", `add-parent-btn` / "Add Parent").

### #13 — Solid purple Add button dominates the sidebar hierarchy (Minor)

**Root cause.** `variant="primary"` (a saturated fill) was used for a *utility*
action in a column whose job is reading conversations. Two saturated buttons
side by side (Add Classmate + Add Teacher) out-shouted the list itself, and in
the narrow `md` column they were also the widest thing on the row.

**Fix.** Both header actions are the muted shared `secondary`
(`bg-slate-800 · border-slate-700`), and the local padding overrides that made
them a third geometry were removed. The one saturated action on the page is now
the composer's Send (`variant="primary"`, `type="submit"`); below `sm` the Add
buttons go icon-only and keep their accessible name via `aria-label`.

### #14 — Too many sidebar items in one tight stack (Major)

**Root cause.** The rail lists every destination a role can open — for a student
that is 19 rows in three groups, in a 256px column — with nothing to fold, so
finding one entry means scanning all of them. Earlier attempts to make it
scannable had been to add *text badges* to the rows ("Formulas · Notes · Drills",
"Guides + Meri Study", "Heatmap", …), which made the stack denser instead of
shorter.

**Fix, in two parts.**

1. The vague text badges were removed (the real counts — due cards, unanswered
   threads — were kept), the longest label was shortened
   ("Study Analytics & Readiness" → "Analytics & Readiness"), and the groups
   gained the divider + spacing rhythm of #11.
2. **The categories are now collapsible.** Each group heading is a disclosure
   button inside its `<h2>`:

```tsx
<h2 id={id} className="px-0.5">
  <Button
    variant="ghost"
    fullWidth
    onClick={() => toggleGroup(id)}
    aria-expanded={!collapsed}
    aria-controls={`${id}-list`}
    title={collapsed ? `Show ${label}` : `Hide ${label}`}
  >
    {icon}
    <span className={`min-w-0 flex-1 text-left ${accentClass}`}>{label}</span>
    <ChevronDown className={collapsed ? '-rotate-90' : ''} aria-hidden="true" />
  </Button>
</h2>
```

…and the list it folds is `<nav id={`${id}-list`} hidden={collapsed}…>`. Details
that make this a fix rather than a trick:

* **Expanded on first load.** Navigation must never hide itself; folding is
  something the user does, and the unsaved default is "everything open".
* **`hidden`, not `overflow`.** A folded group's links leave the tab order and
  the accessibility tree instead of staying focusable invisibly.
* **Remembered per device** (`localStorage['sc-sidebar-collapsed-groups']`), and
  a blocked/corrupt value degrades to "everything open" rather than an empty rail.
* The chevron is `aria-hidden` and respects `prefers-reduced-motion`; the state
  is announced by `aria-expanded`, not by the icon's rotation.
* Pinned by three new tests in `src/lib/__tests__/Sidebar.test.tsx`
  (disclosure wiring, folding behaviour, persistence + bad-value fallback).

---

## 3. Accessibility held constant

* No label, `aria-label`, `title` or visible text was removed. The deleted
  `QuickAdd` controls (#12) were duplicated reachability, not reachability: every
  role keeps at least one labelled, keyboard-reachable control per action, and
  the ids/names their tests assert still exist.
* New/changed interactive elements are real buttons: the filter tabs are `Chip`s
  with `aria-pressed`, the sidebar group headings carry `aria-expanded` +
  `aria-controls`, the teacher's batch rows are `role="option"` +
  `aria-selected`, and the reaction pills keep `aria-pressed` plus a name that
  says whether the reaction is yours. Mid-flight and invalid states use the real
  attributes — `disabled` on the edit row's Save and on the attachment modal's
  Send, `aria-busy` while a button is loading — instead of a faded class.
* States that were already announced stay announced: the conversation row keeps
  its `aria-current`, the message-actions rows keep `role="menuitem"` inside
  their `role="menu"`, and the sync/session/blocked banners keep
  `role="status"` + `aria-live="polite"` after being made one line tall.
* Icon-only buttons all carry an accessible name (`aria-label`), added where the
  old markup relied on `title` alone (the lightbox zoom and play controls, the
  chat header's back/call/attach/emoji/send/record icons, the modal close
  buttons, the mobile AI-Mentor orb, the two dev-code "tap to fill" chips).
* The phone tab bar's active tab was **colour-only** (`text-cyan-400`); it is now
  the shared `primary` variant plus `aria-current="page"`, and the three new
  tests in `MobileBottomNavigation.test.tsx` assert the announced state (the old
  assertion checked the colour class).
* Contrast bugs found while folding the palette were fixed, not filed: the linked
  student's name in AddParentModal was `text-indigo-950` on an `indigo-950/60`
  panel (~1.1:1, unreadable) and is now the ramp's strong step.
* `role="menuitem"` is preserved on the message-actions rows; the menus keep
  their `role="menu"` containers.
* Contrast was raised, never lowered: timestamps `indigo-100/90` (3.9:1) →
  `slate-300` (≈9:1), selected batch row `indigo-100` → `slate-300`, bullet
  separators `slate-600` → `slate-400`, failure copy `rose-200` → `rose-300`.
* Motion: the Button/Chip springs skip the hover/press scale under
  `prefers-reduced-motion`, and the new chevron uses
  `motion-reduce:transition-none`.
* Both themes: every colour used is a ramp/token value (or a Tailwind step that
  the ramp already owns), so the light theme resolves the same roles; the new
  `sr-only` heading and the disclosure buttons are chrome-free and theme-neutral.

## 4. Verification

| Check | Result |
|---|---|
| `npm run lint` (`tsc --noEmit`) | pass |
| `npm run build` | pass (Vite) |
| `npm run check:design -- --view=doubt-chat` | pass — 9 / 5 / 5 (aims ≤ 12 / ≤ 6 / ≤ 5) **with the dialogs, the profile modal and the mobile tab bar in scope** |
| `npm run check:design` (dashboard scope) | pass — 9 / 5 / 5 (the profile modal and mobile bar are in this scope too) |
| `npx vitest run` | **190 files / 2090 tests — all pass** (the long-standing `devTextHidden.test.tsx` failure is fixed here, see §5) |
| `npx vitest run src/lib/__tests__/viewCoverageSweep.test.tsx` | pass — all 46 views × 4 roles still render with no dead ends (guards the #12 removals) |

Regressions caught by the suite during the migration and fixed:

* `teacherAudit9Crud.test.tsx` §9.5 — the student's "Add Teacher" control used to
  be the filter-row `+`; it now lives in the header, and the header button keeps
  the `aria-label="Add Teacher"` the test looks for.
* `Sidebar.test.tsx` + `sidebarNavMatchesViewRoles.test.tsx` — the group
  headings became buttons, so the "click every button" walk now also clicks
  three non-navigating disclosures; both files still pass, and three new tests
  cover the disclosure itself.

Browser-level verification (screenshotting the rendered page and reading
computed styles) is **not possible** in this environment — the sandbox has no
Chromium build and the browser CDNs are unreachable — so the metrics are computed
from the source tree resolved against the built stylesheet, and the dev server is
left running so the rendered page can be inspected by eye.

## 5. Follow-ups (not part of this change)

* The other pages (PYQ, test engine, study, admin, auth, store…) still hand-roll
  buttons — **341 across 58 files**, counted by
  `node scripts/button-inventory.mjs` (674 before §6 took the first instalment
  off the queue and the dashboard's parent role the second; see also the
  dashboard log's §6). They are not part of either audit, and fixing them
  is a per-page job: `SCOPES` in `scripts/audit-design-tokens.mjs` takes a new
  scope per page just like `dashboard` / `doubt-chat` did.
* What *is* now machine-checked is that the number never grows while that work
  happens: `scripts/button-budget.json` freezes the per-file count, and
  `npm run check:buttons` (plus
  `src/lib/__tests__/buttonVocabularyRatchet.test.ts`) fails if any file gains a
  hand-rolled button. The same test re-checks, with the TypeScript JSX parser,
  that every raw `<button>` left in an audited file is one of the marked
  exemptions — a second, independent scanner next to the regex-based
  `designSystemGuard.test.ts`.
* The migration queue is empty: every file the two audits named is on the shared
  vocabulary, and `npm run check:buttons` keeps the remaining hand-rolled
  `<button>`s (359 in 60 files after §14, 354 in 59 once the post-signup flow
  joined §15) from growing. Off the queue, with the round that did it:
  `ai/ConnectAIAssistant.tsx` (28), the four dashboard files (73 controls), the
  institution dashboard's two tabs (7), the whole sign-in surface (47 + the 5
  post-signup controls), the PYQ flow (54), the flashcards studio (23), the CBT
  exam engine (20), the bookmarks shelf (20), the forum (19) and the mistake
  notebook (19) — see §6 here and §6–15 of the dashboard log.
* `text-[9px]`–`text-[11px]` occurrences in *other* views still render at the
  12px floor via the CSS rule from the dashboard change. The ten audited files
  (seven chat + profile modal + mobile bar + the shell) no longer contain any
  (see #6) — 126 occurrences rewritten in total.
* The previously-recorded failure `devTextHidden.test.tsx` (`ProfileModal.tsx:821
  [demo-talk] Demo Mode`) is **fixed**: the string is genuinely gated behind
  `canSwitchRoles() && isDemoUser(currentUser)`, and the scanner's `GATE_TOKEN`
  now knows those two predicates as gates. `npx vitest run` is green apart from
  nothing — see §4.

---

## 6. Round 2 — the dashboard's AI overlay (`ConnectAIAssistant.tsx`)

§5 promised the count would never grow while the rest of the app is migrated a
page at a time. This is the first page after the two audited ones, chosen
because it *renders on an audited page*: the AI mentor overlay the dashboard
navbar button opens (`src/components/ai/ConnectAIAssistant.tsx`), with 28
hand-rolled `<button>`s.

It needed a scope of its own — the overlay draws its own surfaces (a cyan hero
band, a white composer, glass toolbar icons) with their own light+dark palette,
so folding it into the `dashboard` scope would have charged that page's 9 text
colours with the panel's ~24:

```bash
node scripts/audit-design-tokens.mjs --view=ai-assistant
```

| Metric | Before | After | Aim |
|---|---|---|---|
| text colours | 24 | **11** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles | 18 | **5** | ≤ 5 |
| glyph cells (marked, never counted) | 1 | **8** | — |

`--view=dashboard` and `--view=doubt-chat` are unmoved at 9 / 5 / 5, which is
the point of the separate scope: the shell is measured once per view.

The same three moves as the audited pages:

* **12 controls on the shared vocabulary** — the exam-dropdown trigger
  (`Button variant="secondary"`), the "Ask AI" and analyze CTAs (`primary`, one
  `fullWidth`), the Hub / View-All / speak / copy actions (`ghost`), the deck
  re-open (`success`), and the exam tabs, suggested-action and quick-prompt rows
  (`Chip`). The exam tabs now use `Chip`'s `selected` prop, so the current target
  is announced with `aria-pressed` rather than being colour-only.
* **16 circular icon controls stay hand-rolled on purpose** — a round glass
  glyph is not one of the five button styles, so they are marked
  `data-glyph-cell` and share seven named recipes at the top of the file
  (`AI_GLASS_ICON`, `AI_GLASS_ICON_STATE`, `AI_COMPOSER_ICON`, `AI_VOICE_ICON`,
  `AI_SEND_ICON`, `AI_LAUNCHER`, `AI_IMAGE_CLOSE`): one look, with the state
  (clear-history red, listening pulse, disabled send, launcher hover) supplied
  by the caller. Two `size="sm"` were dropped so the panel stays inside the
  five-style budget.
* **One text ramp** — the file authored light-first copy next to `dark:` twins,
  so every string of body text contributed *two* palette entries and the steps
  drifted (`slate-600` next to `700`/`800`/`900` for the same job). The pairs
  collapse onto the theme-aware ramp (`text-slate-100/300/400`, `text-cyan-300`,
  `text-emerald-300`, `text-amber-300` …), and the accents collapse to one step
  per hue family — `.text-cyan-200/-300/-400` already resolve to the same token.
  Two spots the ramp cannot express keep an explicit pair: the composer's hover
  (`hover:text-cyan-600 dark:hover:text-cyan-400` — variant utilities are not
  remapped) and the search input's ink on its permanently white `bg-white/90`
  fill (`text-slate-800`).
* **Brand hexes → tokens** — `#168a9f` and `#20a3ba` (the hero bands, the user
  chat bubble, the accent bars) are now `cyan-700` / `cyan-600`. The hero band
  is a permanently deep gradient in both themes, so `from-cyan-700` /
  `to-cyan-700` joined the light-mode "white text stays white" exception list in
  `src/index.css` — previously that band's white copy was inverted to dark ink
  in the light theme.

Machine checks:

* `npm run check:buttons` — budget re-recorded, **674 → 662** raw `<button>`s
  across 76 files. The 16 glyph cells are still raw tags by design; they are
  exempted (and audited for the marking attribute) by
  `buttonVocabularyRatchet.test.ts`, which now lists this file in
  `AUDITED_FILES`.
* `designSystemGuard.test.ts` — the file is in `PAGE_FILES`: every control it
  renders is a `Button`/`Chip` or carries a marking attribute, and no button is
  left without an accessible name (the last two `title`-only circles were
  upgraded to real `aria-label`s here).
* `npm run lint`, `npm run build` and the pinned suites
  (`aiAnswerPipeline`, `aiSuggestedActions`, `rawErrorRender`,
  `passwordPolicyParity`, `teacherFixVerification`) pass unchanged — the panel's
  behaviour is not part of this change.
