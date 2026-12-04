# Mobile mode — all four roles

Every role now has a **phone design that follows its own desktop identity**. The
desktop layouts are not modified: all of the new work is gated to
`max-width: 1024px` (and small-screen ergonomics to `max-width: 768px`).

## Where the theme lives

| File | Job |
|---|---|
| `src/lib/mobileRoleTheme.ts` | **The one palette table** (4 roles × dark/light) + home destinations. Read this first. |
| `src/hooks/useRoleMobileTheme.ts` | Publishes the signed-in role's palette as `--rm-*` on `<html data-role-mobile="…">` (mirrored on `<body>` for dialogs), and removes it on sign-out. |
| `src/styles/roleMobileTheme.css` | Spends the tokens on the phone chrome + role consoles. |
| `src/styles/sharedRolePolish.css` (§ top) | Re-publishes the shared drawer's `--rs-*` per role at phone widths, so all four roles get their own drawer. |
| `src/components/teacher/TeacherMobileTabs.tsx` | Faculty desk phone tab bar (Desk · Batches · New paper · Library · Store). |
| `src/components/institution/InstitutionMobileTabs.tsx` | Campus console phone bar (Campus · Students · Register · Week · Tests), cap-filtered. |
| `design/role-mobile-preview.tsx` | Side-by-side design preview, reads the same palette. |

## What each role gets on a phone

| Role | Palette (dark / light) | Phone navigation |
|---|---|---|
| Student | Midnight `#030c1b` + cyan `#62cfff` / paper + `#036eaa` | shared bar: Home · Study · AI · Chat · Library |
| Parent | Warm navy `#101921` + gold `#f4c576` / paper + `#875614` | shared bar + gold 4-column section tabs in the portal |
| Teacher | Parchment `#111714` + forest `#83c9a2` / cream + `#1d5a41` | **new** desk bar: Desk · Batches · New paper · Library · Store |
| Institution | Registrar teal `#0f1516` + `#6fc9c3` / cool grey + `#0e5e61` | **new** campus bar: Campus · Students · Register · Week · Tests |

Shared chrome that now follows the role: Navbar (surface, ink, hamburger,
avatar ring), the bottom tab bar (active pill + AI orb), the drawer/sidebar,
safe-area padding, 44px targets, and role-correct tab labels
(teacher → "Doubts", admin → "Setup" instead of a Library tab it cannot open).

## Preview

```bash
npx vite --config design/vite.preview.config.ts --port 4174
# open /?page=role-mobile  → four phones, dark/light toggle
```

## Verification

```bash
npx vitest run src/lib/__tests__/mobileRoleTheme.test.ts \
  src/lib/__tests__/MobileBottomNavigation.test.tsx \
  src/components/teacher/__tests__/TeacherMobileTabs.test.tsx \
  src/lib/__tests__/roleMobilePreview.test.tsx
node --max-old-space-size=3000 ./node_modules/typescript/bin/tsc --noEmit
npm run check:buttons
```
