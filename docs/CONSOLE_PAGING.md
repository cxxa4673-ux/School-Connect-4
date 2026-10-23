# Console paging — one page size per tab

> Why a campus with 195 students used to look like a four-row table, and the
> rule that keeps it from happening again.

## What went wrong

Every console table rendered inside `.inst-portal .table-scroll`:

```css
/* BEFORE — the bug */
.inst-portal .table-scroll { max-height: 262px; overflow: auto; }
```

262px is four avatar rows. So on the Examinations tab a principal saw four
papers, on Students four children, on Faculty four teachers — each inside a
nested scrollbar, inside a page that already scrolled. Nothing was missing from
the database: the demo campus had 195 students, 22 faculty and 16 papers the
whole time. It was clipped.

The other half of the same complaint — *"8 dikha rha hai baki sb khali"* — was a
count that did not come from the list under it. The Examinations header counted
the global `tests` array while the panel rendered a scoped, filtered subset. Both
numbers are now derived from the same array (`campusAll`).

## The rule

1. **No fixed-height clamp on a table.** `.table-scroll` keeps
   `overflow-x: auto` (a wide table on a laptop still needs it) and nothing else.
   `tests/consolePaging.test.tsx` reads the stylesheet and fails if a
   `max-height` comes back.
2. **A tab renders a page, not the whole array.** `useClientPage` (client lists)
   or `paginate` (already-paged screens) slice the rows; `Pager` / `ClientPager`
   render the footer.
3. **The page size is chosen per tab, from the row height.** The sizes live in
   one place — [`src/lib/pageSizes.ts`](../src/lib/pageSizes.ts) — with the
   arithmetic written next to them:

   | Tab | Size | Row shape |
   | --- | --- | --- |
   | Examinations — papers | 8 | two-line paper row in a half-width panel |
   | Examinations — results | 8 | compact attempt rows |
   | Students — roster | 10 | avatar + name/ID |
   | Faculty — staff | 10 | avatar + subject + actions |
   | Batches | 9 | a `<select>` in every row |
   | Attendance — register | 10 | avatar rows, half-width panel |
   | Activity log | 14 | single-line log entries |
   | Teacher desk — assignments | 6 | one marking-sheet card per item |

4. **The footer always states the range** (`1–10 of 195 students`) — that line
   is how a reader knows the list continues. The arrows only appear when there
   is a second page, so a short list never wears a dead pager.
5. **The page resets when the filter does.** `useClientPage(items, size, resetKey)`
   takes the filter/search state as `resetKey`; changing it returns to page 1.
   If the list shrinks under the current page, the page is clamped, never blank.

## Adding a tab

```tsx
import { useClientPage } from '../../lib/useClientPage';
import { PAGE_SIZE } from '../../lib/pageSizes';
import { ClientPager, Panel } from './InstitutionUi';

const rows = useClientPage(filtered, PAGE_SIZE.staff, query);
...
{rows.visible.map((row) => <tr key={row.id}>…</tr>)}
{rows.total > 0 ? <ClientPager p={rows} label="staff" /> : null}
```

Pick the size by measuring the row, not by copying another tab:

```ts
// one-line row   11 + 20 + 11 = 42px   → 14 fit ~590px
// avatar row     11 + 36 + 11 = 58px   → 10 fit ~580px
// select row     11 + 40 + 11 = 62px   →  9 fit ~558px
```

If a tab's rows get taller, lower its size in `pageSizes.ts`. Do **not** add a
`max-height` back to the stylesheet.

## The faculty desk

The teacher desk has its own sheet (`gb-portal`), so it has its own footer:
`TeacherPager` renders the same anatomy with `.gb-pager*` classes. Its
gradebook grid may scroll — it is a spreadsheet — but against the viewport
(`max-height: min(74vh, 780px)`), never a fixed pixel window.

## What is verified

| Test | What it pins |
| --- | --- |
| `src/lib/__tests__/consolePaging.test.tsx` | catalogue sanity, no CSS clamp, Faculty + Examinations page/next/range, header count follows the list |
| `src/lib/__tests__/consolePagingDemo.test.tsx` | boots the demo school as **principal** and the demo as **teacher**; papers 8 + 8 of 16, roster 1–10, staff, batches, teacher desk |
| `src/components/teacher/__tests__/TeacherClassroomRecords.test.tsx` | the faculty desk pages assignments (6 per page) and leaves a short list alone |

Both data paths use the same component code — the demo store and a real
Supabase-backed campus fill the same context arrays — so the paging behaviour is
identical for a real account. The demo simply has enough rows to see it.
