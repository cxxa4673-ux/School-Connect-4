/**
 * How many rows a tab shows, by the shape of its rows.
 *
 * Every console table used to render its whole array inside a CSS box capped at
 * 262px: four rows, a nested scrollbar, and no way to reach row five without
 * discovering that the panel itself scrolled. A school with 195 students looked
 * like a toy, and the user's words were exact — "bas 4 hi kyu dikh rha hai".
 *
 * A tab now renders a PAGE of rows and puts the rest behind real page buttons.
 * The size is chosen per tab, against the real row height (`.table-data` is
 * 11px padding above and below the cell), so a page is what a reader can take
 * in without scrolling inside the panel:
 *
 *   one-line row   11 + 20 + 11 = 42px
 *   avatar row     11 + 36 + 11 = 58px   (name over the ID)
 *   select row     11 + 40 + 11 = 62px   (a control in the cell)
 *
 * Budget: ~620px of row space under a page header on a 900px-tall window.
 *
 *   papers      two-line paper rows, half-width panel     8 × 58 = 464
 *   results     compact attempt rows, half-width panel    8 × 52 = 416
 *   roster      avatar rows, full-width panel            10 × 58 = 580
 *   staff       avatar rows + action buttons             10 × 58 = 580
 *   batches     select in every row                      9 × 62 = 558
 *   register    avatar rows, half-width panel            10 × 58 = 580
 *   audit       single-line log entries                  14 × 42 = 588
 *   assignments faculty desk: a card per assignment, beside the form
 *               6 × 118 = 708 (the card column is taller than a table row)
 *   list        generic one-line list                    12 × 42 = 504
 *
 * Rule of thumb: a page fills a panel at 100% zoom, never a scrollable stub.
 * If a tab's rows get taller, lower its size here rather than adding a clamp
 * back to the CSS.
 */
export const PAGE_SIZE = {
  papers: 8,
  results: 8,
  roster: 10,
  staff: 10,
  batches: 9,
  register: 10,
  audit: 14,
  /** Faculty desk: one marking-sheet card per assignment (~110px). */
  assignments: 6,
  /** Generic list fallback (one-line rows). */
  list: 12,
} as const;

export type PageSizeName = keyof typeof PAGE_SIZE;

export const pageSizeOf = (name: PageSizeName): number => PAGE_SIZE[name];
