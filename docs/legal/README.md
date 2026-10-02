# Legal & informational pages

The four public pages linked from the sidebar, the sign-in screen and the
marketing landing page:

| Page | In the app | Source (edit here) |
| --- | --- | --- |
| Privacy Policy · गोपनीयता नीति | `/?view=privacy` | `src/data/legalContentEn.ts` + `legalContentHi.ts` |
| Terms and Conditions · नियम और शर्तें | `/?view=tos` | same |
| Contact Us and Support · संपर्क और सहायता | `/?view=contact` | same |
| Refund and Cancellation Policy · रिफंड और कैंसिलेशन | `/?view=refund` | same |

Each page exists in **English** (reference version) and **हिंदी** (aasan bhasha).
The reader switches language with the `English | हिंदी` toggle in the page
header; the choice is remembered on the device.

## Where the content lives

```
src/data/legalContentTypes.ts   Section/Doc types — keeps both languages in step
src/data/legalContentEn.ts      English copy  (the reference version)
src/data/legalContentHi.ts      Hindi copy
src/data/legalContent.ts        Assembles both + the view↔doc mapping
src/components/layout/LegalPages.tsx   Renders any page, with the language toggle
```

Because both language files are typed against the same interface, a section
added in English but not in Hindi (or vice versa) **fails `tsc`** — a
half-translated page cannot ship.

## The generated Markdown copies

The `.md` files in this folder are plain-text copies of the same content, handy
for records, email, a static site or a legal review. They are **generated** —
edit the TypeScript files above and regenerate:

```bash
npx tsx scripts/export-legal-content.ts   # or: npm run legal:export
```

## Rules this copy follows (owner instruction, 2026-10-02)

1. **Simple language.** Short sentences, no heavy legal jargon — a student or
   parent should follow it in one reading.
2. **Only what the product does.** No promise the code does not keep.
3. **No internal/security detail.** Nothing that describes how the platform is
   built or protected internally: no providers' internals, no database or
   architecture hints, no security mechanisms. Security appears only in
   user-facing language ("we protect your data, never share your password").
4. **Every page ends with its own `Disclaimer + Acceptable Use / AI notice`**
   section, written for that page's topic.
5. **Under-18 handling** follows how comparable Indian study platforms word it:
   parent/guardian permission and supervision, no behavioural tracking or
   targeted ads for children, and a support route for parents to see, correct or
   delete a child's data. (This is copy only — no app-code change was made.)

## When you change a page

- Update `updatedLabel` / `updatedISO` in the language file(s) you touched.
- If a right or process changed (refunds, data requests), update **all** the
  places that mention it: the Privacy Policy, the Terms, the Refund Policy and
  the Contact page.
- Re-run `npm run legal:export` so the Markdown copies match.
- `npx vitest run src/lib/__tests__/appBoot.test.tsx` pins that all four pages
  open without an account and that the date on screen matches the content.
