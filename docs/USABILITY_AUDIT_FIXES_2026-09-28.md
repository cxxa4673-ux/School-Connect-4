# Usability audit fixes — Student Academic Dashboard

*2026-09-28 · branch `arena/01a0e88c-school-connect-4`*

The 12 findings below are the heuristic audit of the live page
`https://school-connect-4-bvtv.vercel.app/?view=dashboard` ("Student Academic
Dashboard · Boards CBT & AI Mentor | School-Connect"). Eleven were Minor, one
(#3) was Major. This document records, for every finding, the **root cause** and
the **minimal fix that was applied** — HTML, CSS, ARIA or copy, staying inside
the existing markup vocabulary and keeping the page accessible in both themes.

The page was fixed, not restyled: every change either removes a value that had
no system behind it or replaces a one-off with the shared primitive.

---

## 0. The four root causes

The 12 findings look like 12 separate problems. They are four:

| Root cause | Findings it produced | Where it was fixed |
|---|---|---|
| A. No text-colour ramp — every component picked its own Tailwind step | #1 (and the low-contrast part of #4/#8/#9/#11) | `src/index.css` — "Design tokens" ramp |
| B. No radius scale — Tailwind's 7-step ramp + arbitrary values, chosen per component | #2 | `src/index.css` — `@theme` radius scale |
| C. No button vocabulary — 44 hand-rolled buttons | #3 | new `src/components/ui/Button.tsx` + `Chip.tsx`, then migrate |
| D. Per-component copy decisions — `truncate` on a fixed-width rail, ALL-CAPS on multi-word labels, sub-12px text with no floor | #5, #6, #7, #10, #12 (+ #4, #8, #9, #11 for size) | Sidebar `renderNavList` / `renderSectionHeading`, LibraryQuickCard, StudentDashboard, `src/index.css` typography floor |

---

## 1. Measured result

All three consistency metrics are reproducible from the source tree:

```bash
npm run build          # values are resolved through the real built CSS
npm run check:design   # add --strict to fail on regressions, --debug for values
```

`scripts/audit-design-tokens.mjs` counts, for this page's component scope:

* distinct resolved text colours,
* distinct resolved border radii (including inline `borderRadius:`),
* distinct button styles — the tuple of background / text colour / border /
  radius / font-size / padding on every `<button>`, with `<Button>` and `<Chip>`
  expanded through their own variant and size maps.

| Metric | Live audit | Before fix (same script, `main`) | After fix | Aim |
|---|---|---|---|---|
| Text colours | 22 | 27 | **9** | ≤ 12 |
| Border radii | 8 | 9 | **5** | ≤ 6 |
| Button styles | 44 | 12 | **5** | ≤ 5 |

(Before-fix numbers come from stashing this branch's changes and re-running the
same script against `main`; the script's scope is slightly wider than a single
render — it also sees colours in inactive branches — which is why its baseline
is 27 rather than 22.)

After fix, in detail (`npm run check:design --debug`):

* colours — `#f8fafc` strong · `#cbd5e1` body · `#94a3b8` muted ·
  `#93c5fd` blue · `#67e8f9` cyan · `#6ee7b7` emerald · `#fcd34d` amber ·
  `#c4b5fd` violet · `#fda4af` rose
* radii — `4px` · `8px` · `12px` · `16px` · `9999px`
* buttons — the five variants of `Button.tsx` (primary · secondary · ghost ·
  success · danger), all on one geometry

The toggle switches in Notification settings are counted separately: a
`role="switch"` on/off track is a different control family, not a sixth button.

---

## 2. Issue by issue

### #1 — 22 distinct text colours (Minor)

**Root cause.** There was no text ramp. Components reached for whatever Tailwind
step looked right locally — `text-slate-300` next to `text-slate-400` for the
same kind of helper copy, `text-emerald-300` / `-400` / `-500` for what is the
same "good news" accent, `text-purple-400` where the neighbouring card used
`text-violet-400`. Nothing was individually wrong; the *sum* had no system, and
the quietest steps (`slate-500`) were being used for body copy.

**Fix.** One semantic ramp in `src/index.css`, and the palette utilities collapse
onto it:

```css
:root {                       /* html.light re-declares the same names */
  --sc-text-strong: #f8fafc;  /* headings, key numbers, text on an accent fill */
  --sc-text-body:   #cbd5e1;  /* default reading colour */
  --sc-text-muted:  #94a3b8;  /* captions, helper copy */
  --sc-text-inverse:#020617;  /* text on a light/amber fill */
  --sc-accent-blue: #93c5fd;  /* one step per hue family, not four */
  /* cyan · emerald · amber · violet · rose */
}

@layer utilities {
  .text-white, .text-slate-50, .text-slate-100, .text-slate-200 { color: var(--sc-text-strong); }
  .text-slate-300 { color: var(--sc-text-body); }
  .text-slate-400, .text-slate-500, .text-gray-400, .text-gray-500 { color: var(--sc-text-muted); }
  .text-blue-200, .text-blue-300, .text-blue-400, .text-sky-300, .text-indigo-400 { color: var(--sc-accent-blue); }
  /* … one rule per hue family */
}
```

Three details that make it safe:

* it lives in `@layer utilities`, so pseudo-class variants still win —
  `hover:text-white` keeps working (bare CSS would have outranked every layered
  utility and silently killed it);
* it re-declares **colour only** — sizes, weights and spacing are untouched, so
  nothing reflows;
* the light theme (`html.light`) declares the same variable names with
  light-surface values, so both themes read from **one** ramp instead of the
  previous hand-written light overrides.

### #2 — 8 distinct border radii (Minor)

**Root cause.** Tailwind exposes seven radius steps plus arbitrary values, and
the page used all of them: `rounded` (4px) for the challenge list, `rounded-md`
for badges, `rounded-lg` for buttons, `rounded-xl` for tiles, `rounded-2xl` for
cards, `rounded-full` for pills, plus `rounded-[2px]` / `rounded-[3px]` /
inline `borderRadius: 10` for heat-map cells and chart tooltips.

**Fix.** Collapse the **scale**, not the classes — five roles, declared once in
`@theme`:

```css
@theme {
  --radius-xs: 4px;    /* chips, dots, heat-map cells, progress pips */
  --radius-sm: 4px;
  --radius-md: 8px;    /* buttons, inputs, badges  */
  --radius-lg: 8px;
  --radius-xl: 12px;   /* nested tiles, list rows  */
  --radius-2xl: 16px;  /* cards, panels, modals    */
  --radius-3xl: 16px;
  --radius-full: 9999px;
}
```

Because the tokens are the scale itself, responsive pairs stay valid
(`sm:rounded-2xl` still differs from `rounded-lg` at the right breakpoint) and
the two arbitrary cell radii became the named `rounded-xs` step. The one inline
`borderRadius: 10` in the Recharts tooltip was normalised to `12` (the `-xl`
step) in `PerformanceTrendsAnalytics.tsx`.

### #3 — 44 distinct button styles (Major)

**Root cause.** There was no button. Every call-to-action hand-rolled its own
padding, radius, font size, weight, border and hover treatment, so two buttons
doing the same job looked like they came from different products — and the same
"open this section" link was a 2px-shorter, differently-rounded button in one
card than in the next.

**Fix.** A closed vocabulary — `src/components/ui/Button.tsx`:

```tsx
// variant = COLOUR only
primary    bg-blue-600    text-white          hover:bg-blue-500
secondary  bg-slate-800   text-slate-200      border-slate-700 hover:bg-slate-700
ghost      bg-transparent text-slate-300      hover:bg-slate-800 hover:text-white
success    bg-emerald-600 text-white          hover:bg-emerald-500
danger     bg-rose-600    text-white          hover:bg-rose-500

// size = GEOMETRY only
md  min-h-9 px-3.5 py-2 gap-2 text-xs
sm  min-h-8 px-3   py-1.5 gap-1.5 text-xs
```

* geometry is padding-based (`min-h-*`, not `h-*`), so a wrapped label or a
  three-line tile grows instead of becoming a different style;
* `loading` disables the button **and** exposes `aria-busy`;
* `fullWidth` / `align="left"` / `wrap` cover rows and tiles without touching
  colour or padding;
* the spring hover/press scale is skipped under `prefers-reduced-motion`;
* it renders a real `<button type="button">`, so the app-wide `:focus-visible`
  ring and keyboard activation apply for free.

`src/components/ui/Chip.tsx` is the companion for filters and tab strips. A chip
is a button with a persistent state, so it reuses the shared geometry and two of
the five palettes — unselected = `secondary`, selected = `primary` — and carries
`aria-pressed`. That is what stops a filter row from adding new styles: it adds
*states*, not looks.

Migration in this change (page scope + the widgets it mounts):

| File | Before | After |
|---|---|---|
| `layout/Navbar.tsx` | 21 bespoke buttons (`AnimatedButton` + raw `<button>`) | `Button` (ghost brand, secondary/primary toggles, ghost menus) |
| `layout/Sidebar.tsx` | 9 | `Button` in `renderNavList` (active = primary, inactive = ghost) |
| `dashboard/StudentDashboard.tsx` | 37 | `Button` + `Chip` (CTAs, accept/decline, subject tabs, goal rows) |
| `dashboard/PerformanceTrendsAnalytics.tsx` | 6 | `Button` (sync, empty-state CTA, history link) + `Chip` (4 metric tabs) |
| `dashboard/LibraryQuickCard.tsx` | 4 | one `secondary` style for all three tiles, accent rides on the icon |
| `study/StudyTimer.tsx` | 6 | `Button` (controls, save) + `Chip` (mode tabs) |
| `ui/ExportButton.tsx` | 3 | trigger → `secondary`, menu items → `ghost` |
| `settings/NotificationSettings.tsx` | 2 | `danger` / `secondary` |
| `institution/AffiliationPanel.tsx` | 10 | `Button` (`secondary`, approve → `success`, decline → `danger`) |
| `dashboard/RevisionSchedule.tsx` | 1 | `Button variant="primary"` |

Two side-effects worth calling out, because they were accessibility bugs the
restyle removed:

* StudentDashboard goal rows were `<div onClick>` — mouse-only, unfocusable and
  unannounced. They are now real buttons with `aria-pressed={goal.isDone}`, so
  the done state is carried by something other than colour + line-through.
* StudentDashboard subject tabs and the analytics metric tabs were colour-only
  toggles; they are now `Chip`s with `aria-pressed`.

### #4 — 10px product tagline in the navbar (Minor)

**Root cause.** `text-[10px]` — an arbitrary size below any legible floor, used
for the only copy that explains what the product is.

**Fix.** `text-[10px]` → `text-xs` on the span in `Navbar.tsx` (line ~345). The
text itself, the `hidden sm:inline` responsive rule and the
`group-hover:text-slate-300` treatment are unchanged.

### #5 — Truncated "Previous Year Questions (PYQs)" (Minor)

**Root cause.** The nav label carried `truncate` inside a fixed-width rail, and
the optional badge competed for the same row — the label lost, so it clipped
with no tooltip and no way to read the rest.

**Fix.** In Sidebar's `renderNavList`, the label wraps (two lines is normal for
navigation) and the badge reserves its own space:

```tsx
<Button variant={isActive ? 'primary' : 'ghost'} fullWidth align="left" wrap …>
  <span className="flex min-w-0 items-center gap-2.5">
    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
    <span className="min-w-0">{item.label}</span>   {/* was: truncate */}
  </span>
  {item.badge !== undefined && <span className="ml-auto shrink-0 …">{item.badge}</span>}
</Button>
```

### #6 — ALL-CAPS "Tools & Performance" (Minor)

**Root cause.** The section label was `text-[10px] uppercase tracking-wider`
inside a plain `<div>`: all-caps applied indiscriminately to a 19-character
phrase (removing the word-shape cues readers scan with), at a size below the
floor, and with no heading semantics for screen readers.

**Fix.** `renderSectionHeading` now renders a real `<h2>` in sentence case, and
each group is wrapped in `<nav aria-labelledby={headingId}>` — so the groups also
appear in a screen reader's heading list and as named landmarks:

```tsx
<h2 id={id} className="px-2 py-1 text-xs font-bold tracking-wide …">{label}</h2>
```

### #7 — Truncated "Study Analytics & Readiness" (Minor)

**Root cause and fix.** Same as #5 — one shared cause, one shared fix.

### #8 — 11px "…flashcards due for review today" (Minor)

**Root cause.** `text-[11px]` on a real sentence of body copy in the sidebar
footer, again below the floor.

**Fix.** `text-xs text-slate-400 leading-snug`. The conditional copy (flashcards
due / goals active / empty state) and the `<strong>` emphasis are unchanged.

### #9 — 10px streak hint (Minor)

**Root cause.** `text-[10px]` on the "Complete a daily goal to start your
streak." helper line — the only instruction in the streak card.

**Fix.** `text-xs text-slate-400 mt-1` in `StudentDashboard.tsx` (line ~692).

### #10 — ALL-CAPS "Padhai ka saara saamaan" (Minor)

**Root cause.** `uppercase tracking-wide` on a 23-character Hinglish heading —
all-caps hurts scanning and, for a mixed-case language string, just looks shouty.

**Fix.** `text-sm font-bold text-white` — the class is removed; the heading text
(the Hinglish copy) is untouched. CSS-only change, so the library test that
asserts the heading text keeps passing.

### #11 — 11px "NCERT books + apni class ka material" (Minor)

**Root cause.** `text-[11px]` on the tile hint.

**Fix.** `text-xs text-slate-400` in `LibraryQuickCard.tsx`.

### #12 — Truncated chapter name (Minor)

**Root cause.** The syllabus row paired `truncate max-w-[180px]` with a
mono percentage in the same flex row: "Aldehydes, Ketones & Carboxylic Acids"
clipped to "Aldehydes, Ketones & Carbo…", and the fixed max-width meant even a
wide card could not show it.

**Fix.** The name wraps; the percentage reserves its own space:

```tsx
<div className="flex items-start justify-between gap-2 text-xs">
  <span className="min-w-0 font-semibold text-slate-200">{ch.name}</span>
  <span className="shrink-0 font-mono text-xs font-semibold text-blue-400">{pct}%</span>
</div>
```

---

## 3. Accessibility held constant

* No label, `aria-label`, `title` or visible text was removed by any fix.
* New interactive rows/tabs are real `<button>`s with `aria-pressed`; the
  sidebar's active item keeps `aria-current="page"`; nav groups are named
  landmarks (`<nav aria-labelledby>`).
* Decorative icons that sit next to a text label are `aria-hidden="true"`.
* Contrast: the ramp's quietest step (`--sc-text-muted`) is used for secondary
  copy only, and both themes resolve from the same semantic names (the light
  theme declares its own values for them).
* Reduced motion: the new button/chip springs are skipped under
  `prefers-reduced-motion` (the app's existing global motion rules are
  unchanged).
* Two mouse-only `<div onClick>` controls found during the migration were made
  keyboard-reachable as part of #3.

## 4. Verification

| Check | Result |
|---|---|
| `npm run lint` (`tsc --noEmit`) | pass |
| `npm run build` | pass (Vite, ~15 s) |
| `npm run check:design` | pass — 9 / 5 / 5 (aims ≤ 12 / ≤ 6 / ≤ 5) |
| `npx vitest run` | 190 files / 2067 tests — 189 files / 2066 pass at the time of this round. The one failure (`devTextHidden.test.tsx` → `ProfileModal.tsx:821`) was **later fixed** in the doubt-chat round, which also migrated that file; see [USABILITY_AUDIT_FIXES_DOUBT_CHAT_2026-09-28.md](USABILITY_AUDIT_FIXES_DOUBT_CHAT_2026-09-28.md) §4 |

Two regressions were caught by the suite during the migration and fixed:

* `AffiliationPanel`'s "Verify institution / Send join request" control was an
  implicit `type="submit"` inside its lookup form; `Button` defaults to
  `type="button"`, so the form no longer submitted. It now passes
  `type="submit"` explicitly (and the test that covers the whole admin-approval
  flow passes again).
* `designSystemGuard.test.ts` locks the page-scope files against a new
  hand-rolled `<button>`.

Browser-level verification (screenshotting the rendered page to read computed
styles) is **not** possible in this environment — the sandbox has no Chromium
build and the browser CDNs are unreachable — so the metrics are computed from
the source tree resolved against the built stylesheet, and the dev server is
left running so the rendered page can be inspected by eye.

## 5. Follow-ups (not part of this change)

* Other views (chat, PYQ, test engine, study, admin…) still hand-roll buttons —
  `Button` / `Chip` are ready to be adopted incrementally, and
  `scripts/audit-design-tokens.mjs` can be pointed at another view by extending
  `PAGE_FILES`.
* `layout/MobileBottomNavigation.tsx` keeps its tab-bar layout on purpose: it is
  a bar of icon-over-label columns with a raised centre action, not a row of
  content buttons. It already uses the radius scale, the text ramp and the 12px
  floor, so it does not contribute a new style to the vocabulary.
* 61 occurrences of `text-[9px]`–`text-[11px]` remain in the page's components;
  they now render at the 12px floor via the CSS rule, but the four audited
  elements were also rewritten to `text-xs` so the intent is visible in the
  markup.
* The `dark:text-white` pairs in `ConnectAIAssistant.tsx` rely on the dark
  variant still winning over the new `.text-white` ramp rule — true today
  (variant classes do not match the bare `.text-white` selector), worth a visual
  check whenever that view is touched.

---

## 6. Round 2 — the same page, one role further (the parent's dashboard)

`?view=dashboard` is role-dependent: a parent session renders
`ParentDashboard.tsx`, not `StudentDashboard.tsx`. So the scope now holds both
files, and the page metric is measured on the union:

```bash
npm run check:design            # ?view=dashboard — student + parent
```

| Metric | Student only | + parent (before) | + parent (after) | Aim |
|---|---|---|---|---|
| text colours | 9 | 12 | **9** | ≤ 12 |
| border radii | 5 | 5 | **5** | ≤ 6 |
| button styles | 5 | 13 | **5** | ≤ 5 |

The parent's half was not a redesign, it was three mechanical moves:

* **Every control on the vocabulary** — the ten hand-rolled `<button>`s (child
  switcher, two "Refresh status", Cancel, Send again, Unlink, Retry,
  Regenerate, PDF, Share) became `Button`/`Chip`; the child switcher and the
  four tabs use `Chip selected={…}`, so the active choice is announced with
  `aria-pressed` instead of being colour-only. The five spring CTAs that used
  the local `AnimatedButton` wrapper (same hover/tap springs `Button` already
  carries) are `Button`s too — which is also what the guard test requires of an
  audited file.
* **Stray colour steps folded onto the ramp** — `text-rose-200`,
  `text-violet-200` and `text-purple-200` were the only three values the
  semantic ramp did not already cover; they join their family's step (the rest
  of the file's accent steps collapsed to one name per hue, same resolved
  value).
* **Copy and labels preserved** — the button labels the role-guard tests look
  for ("Child Live Overview", "AI Guard Report", …) are unchanged; the icon-only
  and ambiguous controls gained `aria-label`s ("Unlink Kartik Singh",
  "Cancel the request to SC-STU-4821", "Refresh the linked children").

The institution dashboard's two tabs came along in the same pass —
`PublicProfilePanel.tsx` (4) and `JoinRequestsPanel.tsx` (3): seven raw buttons
onto the vocabulary (Approve `success`, Reject `danger`, Refresh / withdraw /
listing-off `secondary`, review-submit and Save draft `primary`), the flash
line's `text-indigo-200` onto the ramp's accent-blue, and the empty-state icon's
`text-slate-600` — the one step the ramp deliberately leaves as authored ink —
onto the muted step. Both files are now at zero raw buttons and are pinned by
the same guard lists.

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design` on all three scopes
✅ (dashboard **9 / 5 / 5** with the parent role and the two admin panels in
scope, doubt-chat 9 / 5 / 5, ai-assistant 11 / 5 / 5) · `check:buttons`
**662 → 645** raw `<button>`s in 73 files (three more files at zero) ·
`designSystemGuard`, `buttonVocabularyRatchet`, `studentRoleGuardApp` and the
46-view × 4-role `viewCoverageSweep` all pass.

Still open on this page: the teacher's and the institution's dashboards
(`TeacherDashboard.tsx` — 20 raw buttons **and 20 `AnimatedButton` CTAs**,
`InstitutionDashboard.tsx` — 23 + 20) render under the same URL for those roles
and are the next instalment; they are the two biggest files left in the queue.
The ratchet keeps their counts from rising in the meantime.

---

## 7. Round 3 — the teacher's and the institution's dashboards

These are the two biggest files in the app (`TeacherDashboard.tsx` 2,914 lines,
`InstitutionDashboard.tsx` 1,961) and the last two roles that `?view=dashboard`
renders, so the scope is now *every signed-in role* and the metric is measured
across all four:

```bash
npm run check:design            # ?view=dashboard — student, parent, teacher, institution
```

| Metric | dashboard scope before | after | Aim |
|---|---|---|---|
| text colours | 12 | **9** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles (one file alone) | 32 | **5** | ≤ 5 |

`TeacherDashboard` alone had rendered 32 visually distinct buttons: 20 raw
`<button>`s plus 20 `AnimatedButton` CTAs (a local `motion.button` wrapper whose
hover/tap springs `Button` already carries — so it was a second button vocabulary
sitting next to the shared one). `InstitutionDashboard` had 23 raw plus 20
`AnimatedButton`s. All 83 controls are now `Button`/`Chip`:

* **Tab bars** (7 teacher, 9 institution) are `Chip`s with `selected={…}`, so the
  active panel is announced (`aria-pressed`) instead of being conveyed by a
  `bg-purple-600` / `bg-blue-600` fill. The hand-written `aria-current` that the
  audit suite asserts is preserved on both bars.
* **Row actions** map onto the four colour variants: Edit / Preview / Keep /
  Discard / Refresh / paging → `secondary`; Save → `success`; Delete / Withdraw /
  Unlist / Unenroll / Remove → `danger`; create & submit CTAs → `primary`.
  Every label, `title` and `aria-label` is unchanged (`"Edit this test"`,
  `"Assign CBT tests to batch ${batch.name}"`, …), and the icon+text controls
  that had no accessible name now have one.
* **The institution's amber CTA identity** was the one real judgement call: an
  amber-600 fill with `text-slate-950` ink was a sixth style doing the same job
  as the vocabulary's `primary`. It is now `primary` — the audit's whole point is
  that the same *kind* of action looks the same everywhere.
* **Two tonal/table controls** went to `ghost`: the roster's sortable column
  headers and the two "clear search" links. They paint nothing, so they were
  never part of the button-style count, but the guard still requires a
  vocabulary component rather than a raw tag in an audited file.
* **Colour**: `text-rose-200`, `text-purple-200` and `text-slate-600` were the
  only three steps the semantic ramp did not already cover; they join their
  family's step. The rest of both files' accent steps had no new value to add —
  which is why folding 83 controls into the vocabulary moved the page metric by
  zero.
* **`AnimatedButton`** is now referenced by neither dashboard. The wrapper stays
  in `ui/animations.tsx` for the views that have not been migrated yet (the
  ratchet's queue), but nothing on an audited page mounts it any more.

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design` — dashboard **9 / 5 /
5** with all four roles in scope, doubt-chat 9 / 5 / 5, ai-assistant 11 / 5 / 5 ·
`check:buttons` **652 → 602** raw `<button>`s in 71 files · `designSystemGuard`,
`buttonVocabularyRatchet`, `teacherFixVerification` (13 flows),
`studentRoleGuardApp`, `teacherNewExam`, `bugSweep`, `checklistPatterns`,
`demoDirectoryGate` all pass, and the on-demand teacher tab audit
(`teacherAudit11Tabs`, which drives every tab and reads `aria-current`) is green
against the migrated bar.

---

## 8. Round 4 — the sign-in surface (`--view=auth`)

The auth screens were the last big pocket of hand-rolled controls, and the
account modal (`AuthModal` → `auth/AuthForm`) mounts on **every** signed-in page,
so it belonged in the dashboard and messenger scopes in spirit even though the
login page itself is a different URL. They now have their own scope:

```bash
node scripts/audit-design-tokens.mjs --view=auth
```

| Metric | Before | After | Aim |
|---|---|---|---|
| text colours | 18 | **11** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles | **20** | **4** | ≤ 5 |
| structural-only controls | 15 | **0** | (not counted) |

**47 controls across 7 files** — `LoginPage`, `AuthCard`, `auth/AuthForm`,
`AuthForm` (the standalone card), `PhoneOtpForm`, `GoogleLoginDoctor`,
`AuthModal` — went onto the shared vocabulary:

* submits (email/password, OTP, reset) → `primary` / `success`, all `fullWidth`;
* secondary actions (check-again, resend, copy, back, the eye toggles) →
  `secondary` / `ghost`;
* the two channel segments, the sign-in/sign-up switch, the entry-type tiles and
  the role picker → `Chip`.

**The one new primitive is a 6-line alias.** Three of those rows are real
`tablist`/`radiogroup` members, and the auth suites query them exactly that way
(`getByRole('tab', { name: /Phone OTP/i })`, `getByRole('radio', { name: 'Student' })`).
`Chip` is a `role="button"` announcing `aria-pressed`, which is not valid on a tab
or a radio, so `ChipChoice` in `Chip.tsx` renders Chip's geometry and palettes
with the state attribute the element's own family defines. The visual result is
the app's chip; the semantics stay the ones the screens already had (and the
tests keep their hooks).

**Google sign-in lost its white chip.** `bg-slate-50 text-slate-800` was a
permanently light surface on a dark card — a sixth button style doing `secondary`'s
job. It is `secondary` now, like every other "sign in with…" affordance.

**Colour.** The auth scope had two skins (the dark card and the standalone light
one), and the light skin's ink steps had drifted: `slate-600`/`slate-700`/
`slate-800`/`slate-900` were all "dark text on a light fill", and `indigo-600`,
`indigo-700`, `rose-600`, `emerald-700` were four separate accent choices for two
meanings. They collapse to `text-slate-800` for light-skin ink, with the two
status colours kept apart on purpose (`rose-600` error, `emerald-700` success —
both readable on white). The dark skin's `text-amber-400`, `emerald-400`,
`red-400` and `blue-200` were *renames only*: `.text-amber-300/-400`,
`.text-emerald-300/-400`, `.text-red-300/-400` and `.text-blue-200/-300` already
resolve to one token each, so the markup now says what it means. `text-slate-600`
on the dark page became the ramp's muted step.

**Typography.** All 72 `text-[9px]`–`text-[11px]` in the seven files are now
`text-xs`, so nothing in the scope leans on the CSS floor.

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design --view=auth` **11 / 5 /
4** ✅ (and dashboard 9 / 5 / 5, doubt-chat 9 / 5 / 5, ai-assistant 11 / 5 / 5
unchanged) · `check:buttons` **602 → 514** raw `<button>`s in 64 files · the auth
suites (`standaloneAuthForm`, `loginFlow`, `phoneOtpForm`, `phoneOtpPending`,
`emailOtpReload`, `smsDeadEnd`, `googleLoginDoctor`, `authPersistence`,
`oauthCallbackCleanup`, `passwordPolicyParity`, `passwordProbe`, `localOtp`,
`phoneAuth`, `phoneOtpChannel`, `googleFallback`, `googleLoginCheck`) ✅ 183
tests · `designSystemGuard` (the seven files joined `AUTH_FILES`) and
`buttonVocabularyRatchet` ✅ · `viewCoverageSweep` (student) ✅.

Still on the auth side: `OnboardingPage.tsx` (5) — the post-signup flow, a
separate scope with its own surfaces.

---

## 9. Round 5 — previous-year questions (`--view=pyq`)

A second scope on the same pattern, because the PYQ flow is a five-screen
feature with one visual language: the explorer home, the subject page, the
chapter page and the question card they all render.

```bash
node scripts/audit-design-tokens.mjs --view=pyq
```

| Metric | Before | After | Aim |
|---|---|---|---|
| text colours | 10 | **10** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles | **20** | **5** (4 once round 11 taught the audit `data-stateful`) | ≤ 5 |
| structural-only controls | 8 | **2** | (not counted) |

**61 raw `<button>`s → 7 marked controls; 54 migrated.** The map is the same one
the dashboard used:

* `runTest` / `runPractice` / `Check answer` / `Create` / `Confirm` →
  `primary` (the scoreboard's `rowPrimary` and `PrepUI.button` both were
  `bg-blue-600 text-white` already);
* everything that was a slate chip with a border → `secondary`
  (`, the row/secondary/back buttons, the icon buttons); the two underline links
  (retry, the topic jump) → `ghost`; the destructive `Reset analytics` row →
  `danger`;
* the two `role="tab"` rows (subject/chapter tabs), the range pills, the
  series-mode pills, the bookmark toggle, `radioCard`'s option cards and the
  `more` rows → `Chip`/`ChipChoice`.

**Two new exemption names, with their reasons in the markup.**

* `data-structural` — the six click-catchers (`absolute inset-0 … cursor-default`
  under a dropdown, a filter sheet and the session dialog). They are not
  controls with a surface; their "style" *is* their hit area, and their
  accessible name is `aria-label="Close …"`.
* `data-stateful` — the answer options on `QuestionCard`. Their **fill is their
  answer state** (idle / your choice / correct / stale after an answer), a
  semantic state the five colour variants deliberately cannot express: painting
  them `success`/`danger` would make the option row claim a state the question's
  own result may contradict. The card keeps the family marked, and the guard
  requires the marker.

Both markers are named in `EXEMPT_BUTTONS` (guard) and `EXEMPT` (ratchet) —
a raw `<button>` in an audited file now has exactly four legal shapes:
`role="switch"`, `data-glyph-cell`, `data-structural`, `data-stateful`.

**A test grew a contract.** `pyqWiring.test.ts` asserts every control is wired
("koi dead button nahi"). Its helper only knew raw `<button>`s, so a migrated
`<Button type="submit">` looked like an orphan. It now scans the vocabulary too
and treats `type="submit"` as wired — the same rule, applied to the markup that
exists today.

**A round-9 gap closed.** The auth files were added to the ratchet's
`AUDITED_FILES` but not to the guard's `AUTH_FILES` — the guard's `PAGE_FILES`
and `CHAT_FILES` end with the same two lines, so the anchor matched twice and the
insert quietly did nothing. Both lists now carry the auth and pyq scopes, and the
guard count went 43 → 57 tests. Verified by name, not by anchor.

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design --view=pyq` **10 / 5 /
4** ✅ (dashboard 9 / 5 / 5, doubt-chat 9 / 5 / 5, ai-assistant 11 / 5 / 5, auth
11 / 5 / 4 — all unchanged) · `check:buttons` ✅ — budget **514 → 460** raw
`<button>`s in 63 files · `designSystemGuard` + `buttonVocabularyRatchet` ✅ 57
tests · `pyqWiring` + `chapterContent` ✅ 18 tests · `preparationFlow` +
`studyViews` + `dailyTargetsPage` ✅ 49 tests · `viewCoverageSweep` (student,
which mounts the PYQ views) ✅.

---

## 10. Round 6 — the flashcards studio (`--view=flashcards`)

`?view=mind-maps` renders one screen with two faces (the mind map and the card
deck) and its own cyan/purple skin. It was the most colourful page left in the
drawer: **16 text colours and 13 button styles** inside the app shell.

```bash
node scripts/audit-design-tokens.mjs --view=flashcards
```

| Metric | Before | After | Aim |
|---|---|---|---|
| text colours | **16** | **9** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles | **13** | **5** | ≤ 5 |
| structural-only controls | 6 | **1** | (not counted) |

**23 of its 24 controls joined the vocabulary.** The studio's own `btnPrimary`
(cyan, `rounded-xl`) was a seventh primary: *create deck*, *save edit* and
*study ahead* are `primary` now; the slate tool buttons (*import bookmarks*,
*back to map*, *Jawab dikhao*, the card-options kebab) are `secondary`; the
toast's *Band karo*, the inline links and the five quick-links at the bottom are
`ghost`; **Nahi yaad** → `danger`, **Yaad hua** → `success`; the map/cards switch
is a `Chip` pair (both `data-testid`s intact).

**The flip card is a surface, not a control.** The whole deck card is clickable,
but its fill is the card's identity (a gradient), and it is a `240px`-tall
panel — none of the five variants describes it. It is the first `data-surface`
control: a *content surface that is clickable as a whole*. The audit, the guard
and the ratchet all recognise the name, so a page cannot hide a bespoke button
behind it: the marker says what the element is.

**Colour.** All the folds were downward steps *within* a family, which the ramp
already resolves to one token each: `amber-100 → 300`, `purple-100/200 → 300`
(the AI row and the add-card pill), `emerald-100 → 300`, `emerald-400 → 300`,
`rose-200 → 300`. Two colours left with the migration itself: the tabs'
`text-cyan-900` / `text-cyan-100` (a Chip paints its own label).

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design --view=flashcards`
**9 / 5 / 5** ✅ (dashboard 9 / 5 / 5, doubt-chat 9 / 5 / 5, ai-assistant 11 / 5 /
5, auth 11 / 5 / 4, pyq 10 / 5 / 5 — all unchanged) · `check:buttons` ✅ — budget
**460 → 437** raw `<button>`s in 63 files · `designSystemGuard` +
`buttonVocabularyRatchet` ✅ 79 tests (the studio's `data-testid` hooks —
`flip-card`, `grade-again`, `grade-good`, `card-menu`, `mark-mastered` — still
found by `studyViews`) · `studyViews` + `preparationFlow` ✅ 41 tests ·
`viewCoverageSweep` (student, which mounts `mind-maps`) ✅.

---

## 11. Round 7 — the CBT exam engine (`--view=test-engine`)

The exam screen is the one page a student sees under a clock. It had **14 button
styles** — three near-identical blues (the start/limit/submit CTAs), two emeralds
(the two submits), its own slate tool buttons and a purple "mark for review".
It has its own scope because nothing else renders with it: no navbar, no
sidebar, and the title bar's actions are the exam's own.

```bash
node scripts/audit-design-tokens.mjs --view=test-engine
```

| Metric | Before | After | Aim |
|---|---|---|---|
| text colours | 9 | **9** | ≤ 12 |
| border radii | 4 | **4** | ≤ 6 |
| button styles | **14** | **4** | ≤ 5 |
| structural-only controls | 2 | **2** | (not counted) |

**20 of the 22 controls joined the vocabulary.** The blues collapse onto
`primary` (start test, submit from the dead-ends, *Save & Next*), the two
emeralds onto `success` (*Submit Test* in the title bar — the accessible name a
regression test asserts — and *Yes, Submit Test Now* in the confirm dialog,
which also takes `fullWidth`); *Clear response*, *Previous*, the palette toggle,
*Question Paper* and the two cancels are `secondary`; the two closes are `ghost`.
The section switch (`Section Physics`, …) is a `Chip`.

**Two stateful families stay raw, marked `data-stateful`.** The answer options
and the question-palette cells *are* colour-coded state: chosen / correct /
wrong, and answered / not answered / marked / not visited. That is precisely
what the five variants must not express — a palette that painted "marked for
review" as `success` would lie about the attempt. Both were already legal in the
guard and the ratchet; this round taught the *audit* the same name, so the three
tools exempt exactly the same four shapes (`data-structural`, `data-surface`,
`data-stateful`, `role="switch"`).

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design --view=test-engine`
**9 / 4 / 4** ✅ (the other six scopes unchanged) · `check:buttons` ✅ — budget
**437 → 417** raw `<button>`s in 63 files · `designSystemGuard` +
`buttonVocabularyRatchet` ✅ 59 tests · `studentWorkflowRegression` (which walks
the exam: submit → confirm → analytics) + `examAvailability` + `examCatalog` ✅ 15
tests · `viewCoverageSweep` (student, which mounts `cbt-engine`) ✅.

---

## 12. Round 8 — the saved-questions shelf (`--view=bookmarks`)

The shelf is the student's own list of questions they decided not to lose: search,
subject and tag filters, a multi-select bar, notes, and per-row actions. It was
the last page still painting its accents from three families at once — amber for
the CTAs, purple for the AI action, cyan for the flashcard action.

```bash
node scripts/audit-design-tokens.mjs --view=bookmarks
```

| Metric | Before | After | Aim |
|---|---|---|---|
| text colours | 12 | **11** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles | **13** | **5** | ≤ 5 |

**All 20 controls joined the vocabulary.** *Practise these N* (amber) and
*Practise selected* (blue) were two different primaries for the same job → both
`primary`; the row's *Practise* link and the empty state's *Go to PYQ* → `primary`
/ `ghost`; *Export CSV* and the purple *AI summary* chip → `secondary`; *Remove
selected* → `danger`; *Save note* → `success`; *Select all*, *Edit*, *Cancel*,
the row's *To flashcard* / *Practise* / *Explain with AI* links, the note-edit
link and *Show solution* → `ghost`; the subject and tag filter rows (five
different selected colours between them: amber, slate-700) → `Chip`.

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design --view=bookmarks`
**11 / 5 / 5** ✅ (the other seven scopes unchanged) · `check:buttons` ✅ — budget
**417 → 397** raw `<button>`s in 62 files · `designSystemGuard` +
`buttonVocabularyRatchet` ✅ 81 tests with `studyViews` (the shelf's accessible
names — *To flashcard*, *Practise these 1*, *Edit*, *Save note* — still resolve).

---

## 13. Round 9 — the community forum (`--view=forum`)

The forum is the only page where students write to each other, and its controls
were a small museum of the drift: a `btnPrimary` (blue, `rounded-xl`), a purple
"explain with AI" action, an emerald "accept answer" link, and **three different
upvote buttons** — each encoding "voted" with a different blue tint on a
different shape.

```bash
node scripts/audit-design-tokens.mjs --view=forum
```

| Metric | Before | After | Aim |
|---|---|---|---|
| text colours | 11 | **10** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles | **12** | **5** | ≤ 5 |

**All 19 controls joined the vocabulary.** *New discussion*, *Ask the first
question*, *Post thread* and *Publish* → `primary`; the compose *Cancel*, the
AI chip and *Ask in chat* → `secondary`; the modal/focus-view closes and the
inline links → `ghost`; *Delete thread* → `danger`; *Accept answer* → `success`;
the sort and category rows → `Chip`.

**The three upvote buttons are one control now.** Thread vote, thread-view vote
and reply vote were `w-10 h-10 rounded-xl`, `px-3 py-1.5 rounded-lg border` and
`px-2 py-1 rounded border`, each with its own "voted" tint. They are all a
`Chip` with `selected={…includes(currentUser.id)}` — the state is announced
(`aria-pressed`) instead of being a colour the user has to guess, and the three
shapes became the vocabulary's single chip geometry.

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design --view=forum`
**10 / 5 / 5** ✅ (the other eight scopes unchanged) · `check:buttons` ✅ — budget
**397 → 378** raw `<button>`s in 61 files · `designSystemGuard` +
`buttonVocabularyRatchet` ✅ 82 tests with `studyViews` (the forum's accessible
names — *New discussion*, *Post thread* — and the `disabled` assertion on an
empty title still hold).

---

## 14. Round 10 — the mistake notebook (`--view=mistakes`)

The notebook is where a student's wrong answers come back to be drilled, and its
two halves (the per-chapter error log and the weakest-chapter drill) had grown
apart: an amber CTA next to a cyan CTA, two chip rows with two different selected
colours, and eleven inline links each spelling `text-cyan-300 hover:underline`
by hand.

```bash
node scripts/audit-design-tokens.mjs --view=mistakes
```

| Metric | Before | After | Aim |
|---|---|---|---|
| text colours | 9 | **9** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles | **10** | **5** | ≤ 5 |

**All 19 controls joined the vocabulary.** *Retry all* (amber) and *Browse PYQ*
(cyan) were two primaries for the same "go practise" idea → both `primary`;
*Take a mock* and the mock-analysis row → `secondary`; the eleven inline links
(show/hide solution, *Open in PYQ*, *Flashcards*, *Formulas*, *Save to deck*,
*Why?*, the drill's four actions) → `ghost`; the chapter filter, the trap-subject
filter and the chapter tag → `Chip`.

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design --view=mistakes`
**9 / 5 / 5** ✅ (the other nine scopes unchanged) · `check:buttons` ✅ — budget
**378 → 359** raw `<button>`s in 60 files · `designSystemGuard` +
`buttonVocabularyRatchet` ✅ 83 tests · `studyViews` + `preparationFlow` +
`teacherAudit7Structural` + `autoLogoutLoop` ✅ 54 tests · `viewCoverageSweep`
(student, which mounts `mistakes`) ✅.

---

## 15. Round 11 — the post-signup flow (`--view=auth`, onboarding)

The last five raw controls in the auth scope were in `OnboardingPage` — the
three-step "finish your account" flow the router renders right after signup
(`App.tsx:425`). It shares the auth scope's palette, so it belongs in the same
measurement:

```bash
node scripts/audit-design-tokens.mjs --view=auth
```

| Metric | Before (7 files) | Before (+ onboarding) | After | Aim |
|---|---|---|---|---|
| text colours | 11 | 12 | **12** | ≤ 12 |
| border radii | 5 | 5 | **5** | ≤ 6 |
| button styles | 4 | **7** | **4** | ≤ 5 |

The scope label now reads *"sign-in page + the account modal + the post-signup
flow"*.

**Five controls joined the vocabulary.** The two *Back* buttons → `secondary`,
*Next* and *Continue to dashboard* → `primary` (`flex-1` kept), and the four role
cards ("Teacher", "Student", "Parent", "Institution" — icon, title, description)
→ `Chip` with a card layout (`w-full flex-col items-start …`).

**Why the role cards stay `role="button"`, not radios.** The end-to-end signup
audit picks them with `getByRole('button', { name: /^Teacher/ })`
(`teacherAudit5Behaviour.test.tsx:57`). A `radiogroup` would be defensible design,
but it would break the flow's contract for no gain: `Chip` already announces the
choice (`aria-pressed`), and the card is a pressed-button family with a live
selected style.

Verification: `tsc` ✅ · `npm run build` ✅ · `check:design --view=auth`
**12 / 5 / 4** ✅ (the other nine scopes unchanged) · `check:buttons` ✅ — budget
**359 → 354** raw `<button>`s in 59 files · `designSystemGuard` +
`buttonVocabularyRatchet` + `signupOptionsParity` + `roleClickThrough` ✅ 71
tests · the nine auth suites (`standaloneAuthForm`, `loginFlow`, `phoneOtpForm`,
`phoneOtpPending`, `emailOtpReload`, `smsDeadEnd`, `googleLoginDoctor`,
`authPersistence`, `oauthCallbackCleanup`) ✅ 65 tests.

**The migration queue is empty** — and the guard names 50 files across its nine
lists (the ratchet 48).

The whole suite confirms the migrations did not move behaviour: **191 files /
2116 tests pass** (`./node_modules/.bin/vitest run`, 11 minutes) — the reference
before this stretch of rounds was 190 / 2090. Every file the audits named — the four
`?view=dashboard` roles, the messenger and its dialogs, the AI overlay, the
sign-in surface, the PYQ flow, the flashcard studio, the exam engine, the
bookmarks shelf, the forum and the mistake notebook — is on the shared
vocabulary, and the ratchet keeps the rest of the repo from growing back.

---

## 16. Round 12 — the study hub (`--view=study`, 14 findings)

A third audit, this time of `?view=study`: 17 text colours, 26 button styles,
five typography findings, one outline gap, one ragged grid, one grouping
problem, one density problem, one spacing problem and one redundant action.

**Scope note.** The audit ran against the deployed build (main). Several of its
findings are the *same shell* elements the earlier rounds already fixed, so this
section records, per issue, the before (main) and the after (this branch) with
the check that proves it. The new scope:

```bash
node scripts/audit-design-tokens.mjs --view=study
```

| Metric | Main's shell + StudyHub | After | Aim |
|---|---|---|---|
| text colours | 14 | **10** | ≤ 12 |
| border radii | 5 | **5** | ≤ 6 |
| button styles | **31** | **5** | ≤ 5 |

(The audit's own counters read 17 / 26 on the deployed page; this script
collapses Tailwind steps that resolve to the same oklch, so it reports a smaller
absolute number for the same page. Both are inside the aims now.)

### Issue by issue

1. **17 text colours** — the study page itself painted five families (blue,
   amber, emerald, cyan, purple) for four meanings, on top of the shell's ramp.
   Fix: the 13 raw controls on `StudyHub` moved onto `Button`/`Chip`, which
   paint from the five-variant palette; the page's own `text-cyan-400` /
   `text-purple-300` accents came from the shell (already folded in rounds 2–5).
   Measured: **10 colours**, aim met.
2. **26 button styles (Major)** — 13 hand-rolled controls on the hub (three
   different blues for "primary", a `p-2` icon button that was a fourth, a
   border-only "Band karo", chips with two different selected colours) plus the
   shell's. Fix: all 13 → `Button` (`primary`/`secondary`/`ghost`) or `Chip`
   (`selected=`); the shell's were already migrated. Measured: **5 styles**,
   aim met. `StudyHub` now has **0 raw `<button>`s**.
3. **10px tagline** (`#school-connect-main-logo-button`) — *already fixed*: the
   tagline is `text-xs` (Navbar.tsx:316), and `src/index.css` resolves any
   arbitrary sub-12px size to the 12px step.
4. **Truncated sidebar label** (`truncate` → "Previous Year Questions (PYQ…") —
   *already fixed*: `renderNavList` wraps the label (`min-w-0`, `wrap`) and the
   badge is `shrink-0`, so the full label is readable in the 256px rail.
5. **19 characters of ALL CAPS** ("Tools & Performance") — *already fixed*: the
   group label is a sentence-case `<h2>` disclosure.
6. **Truncated "Study Analytics & Readiness"** — same fix as #4 (`truncate`
   removed from nav labels).
7. **11px "525 flashcards due today"** — *already fixed*: the footer banner is
   `text-xs` (Sidebar.tsx:607).
8. **11px "Boards • 166 material"** — fixed here: the hub header's meta line was
   `text-[11px]`; it is `text-xs` now (14 sub-12px occurrences in the file).
9. **H1 → H3 skip** — fixed here: the material card's title is an `<h2>` (the
   page's own level), and the detail sheet's section headings stepped down to
   `<h3>` under the dialog's `<h2>` — the same skip, one screen away.
10. **Ragged card heights** — fixed here: the card's body is `flex-1` and the
    `StaggerItem` wrapper carries `h-full`, so every card in a grid row stretches
    to the tallest and the action row (`AI` / `Padho`) is pinned to one line.
    Titles can still wrap: the fix removes the *raggedness*, not the content.
11. **Search isolated on the far right** — fixed here: the centred three-column
    grid (spacer · tabs · search) is gone; the tabs are left-aligned and the
    search sits in the **same row as the category shelves**, so "kis shelf me" and
    "kya dhoondo" read as one decision. `studyHubMerged`'s layout contract was
    updated with it (it used to pin the very arrangement the audit flagged).
12. **Dense sidebar (Major)** — fixed here (with the disclosures from round 4):
    a badge now means *something is waiting for you*. Removed the standing totals
    and states — tests-history count, bookmarks count, question-bank count, "N
    maps" / "Up to date", study-group and forum sizes, "Done" — leaving unread
    chat, syllabus-behind, flashcards-due, friend requests and goals-left. Seven
    chips left the rail; the numbers still live on the page each row opens.
13. **Tightly clustered utility buttons** — fixed here: the right cluster's gap
    went `gap-2` → `gap-3` (8px → 12px) with the same 36px targets, so the ID
    pill, AI, role switcher and profile are no longer adjacent hit areas.
14. **Redundant "Library"** — fixed here: the header button is gone (the sidebar
    owns Library as a primary destination). The library is still reachable from
    the empty state's *Library kholo*, which only appears when a filter matches
    nothing — a recovery path, not a second primary.

### Verification

`tsc` ✅ · `npm run build` ✅ · `check:design --view=study` **10 / 5 / 5** ✅
(the other ten scopes unchanged) · `check:buttons` ✅ — budget **354 → 341** raw
`<button>`s in 58 files · `designSystemGuard` **61 tests** (new `STUDY_FILES`) +
`buttonVocabularyRatchet` ✅ · `studyHubMerged` (17) + `studyViews` +
`preparationFlow` + `dailyTargetsPage` ✅ 66 · `Sidebar` +
`sidebarNavMatchesViewRoles` + `MobileBottomNavigation` + `checklistPatterns`
✅ 38 · `viewCoverageSweep` (student) ✅ · `roleClickThrough` (4 roles) ✅.

