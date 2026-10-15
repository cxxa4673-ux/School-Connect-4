# The Independent Teacher (a.k.a. the Founder)

> A tuition / coaching owner who teaches their own batch, prepares their own
> papers **and** runs the institute: enrols students, creates batches, publishes
> the listing. One account, both jobs.

---

## 1. Why this shape exists

A student account on School-Connect is either **independent** (nobody manages
them) or **dependent** (linked to an institute). A teacher account had no such
split — but the market has one obvious third shape:

| Shape | What they need |
|---|---|
| Principal / Admin | Campus console: batches, roster, staff, public listing, fees |
| Faculty / Teacher | Teaching desk: question papers, tests, doubts, marketplace |
| **Independent Teacher (founder)** | **BOTH** — and they must be the SAME account |

Until now the product forced that person to pick one: a founder who chose
"Principal" could not author a question, and one who chose "Teacher" could not
enrol a single student. Real institutes then had to create a second account
just to use the product.

## 2. The model: ONE flag, NOT a fifth role

The `role` string (`student | parent | teacher | institution_admin`) is
load-bearing in ~130 places — RLS policies, the service-role enrollment
routes, the roster writes, the view allowlist, the sidebar, the platform-admin
directory. A fifth role would have had to be re-implemented in every one of
them, and every one of them would have had to be right.

So the role string stays `institution_admin` (it is what the data layer trusts
for *"this uid owns an institution row"*), and ONE extra field says what the
person does inside the institute:

```ts
// src/types.ts
export type InstituteRole = 'admin' | 'teacher';

export interface UserProfile {
  role: UserRole;              // stays 'institution_admin'
  institutionRole?: InstituteRole; // 'teacher' = FOUNDER
}
```

| `institutionRole` | Meaning | Portals |
|---|---|---|
| `'admin'` (or absent — every legacy row) | Runs the campus | Campus console only |
| `'teacher'` | **Founder** — teaches here AND runs it | Campus console **+** teaching desk |

`NULL` means "a plain admin", so **every existing account keeps exactly the
behaviour it had**. The migration only ADDs a column; it rewrites no row.

### Where the flag lives

| Layer | What |
|---|---|
| DB | `profiles.institution_role text` + a `CHECK (institution_role IS NULL OR institution_role IN ('admin','teacher'))` (migration `20261015090000_institution_role_founder.sql`) |
| Client profile | `UserProfile.institutionRole` (`src/types.ts`) |
| Write path | `dataService.WRITABLE_COLUMNS.currentUser` (snake-cases to `institution_role`) |
| Read path | `authService.mapProfileRow` / `metadataProfileExtras` |
| Sign-up | `SignupPayload.institutionRole` → Supabase user metadata → profile |

## 3. The two ways to become a founder

### 3.1 At sign-up — "Your role in this institute"

The institute sign-up now asks the question the whole feature hangs on
(`AuthCard`, `AuthForm`, `OnboardingPage`):

* **Principal / Admin** — "I run the campus — batches, students, staff, public listing. I do not teach."
* **Teacher / Founder** — "I teach here AND run it — campus console and the teaching desk, both."

Choosing **Teacher / Founder** also:
* fills the designation with `Teacher` (so a teacher is never asked to call
  themselves a Principal),
* asks the teaching subject / qualifications / experience (the teaching desk
  needs the subject to scope the papers they prepare),
* stores `institutionRole: 'teacher'` on the profile.

### 3.2 Later — "Start your own institute"

A teacher who signed up before this existed, or who decided to run their own
place, gets a card at the top of the Faculty Desk
(`src/components/dashboard/BecomeFounderCard.tsx`):

> **Independent Teacher** — *Aap apna institute khud chalate hain?*
> Teaching, students, batches, fees aur public listing — sab ek hi jagah.

One tap turns **that same account** into the institute they run. They keep
their identity, their School-Connect history and the students who already
know them.

## 4. How the founder gets BOTH portals

### 4.1 The user-aware view gate

`VIEW_ROLES` in `src/lib/viewRoute.ts` stays role-based — a plain admin can
NOT reach the teaching desk. One capability adds the teaching screens on top
for that one account:

```ts
export const TEACHER_OWNER_VIEWS: AppView[] = [
  'teacher-portal', 'teacher-batches', 'teacher-create-question',
  'teacher-create-test', 'teacher-doubts', 'teacher-marketplace',
  'syllabus', 'test-series',
];

export function isViewAllowedForUser(user, view): boolean {
  if (isViewAllowedForRole(view, user.role)) return true;
  return isTeacherFounder(user) && TEACHER_OWNER_VIEWS.includes(view);
}
```

Every navigation layer now calls the **user-aware** predicate:
`App.tsx` (render gate), `AppContext` (the guarded `setCurrentView`, the
popstate handler, the deep-link correction effect). The role-only predicate
stays as the exported alias, so nothing else had to change.

`src/lib/trackRules.ts` learned one thing too: a founder schedules classroom
tests for their own batch, so `seesClassroomTests()` is true for a founder
(it was `false` for every admin).

### 4.2 The portal switcher

`src/components/dashboard/PortalSwitcher.tsx` — a two-chip switch
(**Campus ⇄ Teaching**) rendered in the header of BOTH dashboards. It renders
nothing for anyone but a founder, so a plain admin and a plain teacher keep
exactly the portal they had.

### 4.3 The sidebar

A founder gets a second group, **Teaching Desk** (the entries the campus list
does not already carry): Teaching Desk · Chat · Classroom Tests · Student
Syllabus Mastery Matrix. The campus group stays exactly as it was.

### 4.4 The other places the role shows up

* Navbar badge: `Teacher / Founder` (instead of `Campus Admin`), subtitle
  "Campus & Teaching Desk".
* Sidebar footer: "Founder Hub — Teaching and running *your institute*".
* Profile modal → admin section: a **"Your Role In This Institute"** selector,
  so a founder can drop back to "I only manage" without a support ticket.
* Teacher dashboard header: "Teaching Desk" + "Founder at *X* — you teach here
  and run the campus".

## 5. The server side: `POST /api/institution/become-founder`

`profiles.role` is **immutable to browser clients** (migration 016 — a student
must not be able to promote themselves to teacher/admin). So the promotion of
an existing teacher account runs on the server's service role:

```
POST /api/institution/become-founder
{ name, type, city, establishedYear? }
```

The guard is deliberately narrow:

1. the caller must exist,
2. an institute admin is a **no-op** (idempotent — the button can be pressed
   twice),
3. anyone who is not a **teacher** is refused (403),
4. a teacher already attached to an institute is refused (409).

Then it, in order: mints a fresh unique `SC-INS-…` code for the profile,
creates the `institution_profile` row keyed on `id = auth.uid()` (the RLS
owner key), and updates the profile to
`role = 'institution_admin'`, `account_type = 'institution'`,
`institution_role = 'teacher'`, `institution_id = <the new SC-INS code>`.

In **local (demo) mode** there is no backend to protect, so the same promotion
is a plain profile edit on the device.

## 6. Why the role stayed `institution_admin`

Because it is the string the data layer trusts:

* `institution_profile` RLS is owner-scoped (`id = auth.uid()`) — the founder
  owns their own row exactly like a principal does;
* `/api/institution/enroll | move | unenroll` require the caller to BE an
  `institution_admin` and to own the institution id — a founder passes both;
* the roster writes (`addStudentToInstitution`, `addTeacherToInstitution`,
  `moveStudentToBatch`, …) are gated on `role === 'institution_admin'` in the
  client — a founder passes;
* `PublicProfilePanel` (the institute listing) is gated the same way.

So the founder gets the campus console with **zero** change to the RLS, the
service routes or the roster writes. The flag only adds the TEACHING side.

## 7. Deploy checklist

1. Apply the migration (or paste the fresh-project script):
   `supabase/migrations/20261015090000_institution_role_founder.sql`
   — it is also folded into `supabase/dashboard_setup.sql`
   (`npm run sync:setup-sql` keeps the public copies in sync).
2. `npm run check:schema` must be clean (drift + coverage + applies twice).
3. Deploy the client + server. The new endpoint needs the column to exist
   before it can set `institution_role`.

## 8. Tests

* `src/lib/__tests__/independentTeacher.test.tsx` — the predicates, the
  user-aware view gate (a founder reaches the teaching desk, a plain admin
  does not, a teacher still cannot reach the campus), the founder's sidebar
  (two groups, **no dead entries**), and the "Start your own institute" card.
* `src/lib/__tests__/signupOptionsParity.test.tsx` — the sign-up card asks
  the institute-role question and only shows the teaching fields for the
  founder.
* `src/lib/__tests__/sidebarNavMatchesViewRoles.test.tsx` — the existing
  role-level invariant (unchanged: a plain admin's rail still only offers
  views its role may open).
