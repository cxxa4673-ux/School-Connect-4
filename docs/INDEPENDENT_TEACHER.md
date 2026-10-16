# The Tuition Owner (and the six designations)

> A tuition / coaching owner who teaches their own batch, prepares their own
> papers **and** runs the institute: enrols students, creates batches, hires
> faculty, publishes the listing. One account, both jobs — and the tuition is a
> real, visible entity, not a hidden "independent teacher".

---

## 1. Why this shape exists

A student account on School-Connect is either **independent** (nobody manages
them) or **dependent** (linked to an institute). A teacher account had no such
split — but the market has one obvious third shape:

| Shape | What they need |
|---|---|
| Principal / Admin | Campus console: batches, roster, staff, public listing, fees |
| Faculty / Teacher | Teaching desk: question papers, tests, doubts, marketplace |
| **Tuition owner** | **BOTH** — and they must be the SAME account |

Until now the product forced that person to pick one: an owner who chose
"Principal" could not author a question, and one who chose "Teacher" could not
enrol a single student. Real institutes then had to create a second account
just to use the product.

The second half of the problem was worse: a teacher-role account has **no
institute to be visible in**. There was no row, no name, no city, no code — the
tuition existed only as a set of pupils in a spreadsheet. A tuition that cannot
be found cannot be joined.

## 2. The model: a DESIGNATION, not a fifth role

The `role` string (`student | parent | teacher | institution_admin`) is
load-bearing in ~130 places — RLS policies, the service-role enrollment
routes, the roster writes, the view allowlist, the sidebar, the platform-admin
directory. A fifth role would have had to be re-implemented in every one of
them, and every one of them would have had to be right.

So the role string stays `institution_admin` (it is what the data layer trusts
for *"this uid owns an institution row"*), and ONE extra column says what the
person does inside the institute:

```ts
// src/types.ts
export type InstituteDesignation =
  | 'owner' | 'teacher' | 'director' | 'principal' | 'coordinator' | 'administrator';

export interface UserProfile {
  role: UserRole;                       // stays 'institution_admin'
  instituteDesignation?: InstituteDesignation;
}
```

`NULL` means **"a principal"** — exactly what every legacy institute admin
could do before the matrix existed. The migration only ADDs a column; it
rewrites no row, so **every existing account keeps exactly the behaviour it
had**.

### The matrix — one answer to "what may this person do"

`src/lib/designations.ts` is the single source of truth. Campus capabilities
are `C1..C6`, teaching capabilities are `T1..T5`.

| Designation | Campus | Teaching | Who it is |
|---|---|---|---|
| `owner` | C1–C6 | T1–T5 | The founder — owns it and teaches |
| `teacher` | C1–C6 | T1–T5 | **The tuition owner** — runs it AND teaches their own batch |
| `director` | C1–C6 | T1–T3 | Academic head — papers, tests, doubts, batches |
| `principal` | C1–C6 | — | School head — the campus, no teaching desk (the legacy behaviour) |
| `coordinator` | C1–C3 | — | Batches, timetable, students |
| `administrator` | C2 | — | Admissions and records |

| Campus cap | Covers | Teaching cap | Covers |
|---|---|---|---|
| C1 | Batches | T1 | Author questions & PYQs |
| C2 | Students | T2 | Compose tests & classroom tests |
| C3 | Tests | T3 | Resolve student doubts |
| C4 | Faculty | T4 | Marketplace & library |
| C5 | Public listing & join requests | T5 | Syllabus mastery tracking |
| C6 | Exams, classes & audit | | |

### Where the designation lives

| Layer | What |
|---|---|
| DB | `profiles.institute_designation text` + a `CHECK` over the six keys, `NOT VALID` (migration `20261015090000_institute_designation.sql`) |
| Client profile | `UserProfile.instituteDesignation` (`src/types.ts`) |
| Write path | `dataService.WRITABLE_COLUMNS.currentUser` (snake-cases to `institute_designation`) |
| Read path | `authService.mapProfileRow` / `metadataProfileExtras` |
| Sign-up | `SignupPayload.instituteDesignation` → Supabase user metadata → profile |
| Server | `POST /api/institution/designation` (the ONLY way to change it) |

## 3. The two ways to become a tuition owner

### 3.1 At sign-up — "Your role in this institute"

The institute sign-up asks the question the whole feature hangs on
(`AuthCard`, `AuthForm`, `OnboardingPage`): **Owner / Owner-Teacher**,
**Director**, **Principal**, **Coordinator**, **Administrator** — each with a
one-line hint of what it opens.

Choosing a **teaching** designation (owner / owner-teacher / director) also:

* fills the personal title with `Teacher` (so a teacher is never asked to call
  themselves a Principal),
* asks the teaching subject / qualifications / experience (the teaching desk
  needs the subject to scope the papers they prepare).

### 3.2 Later — "Start your own institute"

A teacher who signed up before this existed, or who decided to run their own
place, gets a card at the top of the Faculty Desk
(`src/components/dashboard/BecomeFounderCard.tsx`):

> **Independent Teacher** — *Aap apna institute khud chalate hain?*
> Teaching, students, batches, fees aur public listing — sab ek hi jagah.

One tap turns **that same account** into the institute they run. They keep
their identity, their School-Connect history and the students who already
know them.

## 4. How the owner gets BOTH portals

### 4.1 The user-aware view gate

`VIEW_ROLES` in `src/lib/viewRoute.ts` stays role-based — a teacher can NOT
reach the campus console, and a plain admin cannot reach the teaching desk.
The designation then ADDS what it grants:

```ts
export function isViewAllowedForUser(user, view): boolean {
  if (user.role === 'institution_admin') return viewsForDesignation(user).includes(view);
  if (user.role === 'teacher') return isViewAllowedForRole(view, 'teacher');
  return isViewAllowedForRole(view, user.role);
}
```

Every navigation layer calls the **user-aware** predicate: `App.tsx` (render
gate), `AppContext` (the guarded `setCurrentView`, the popstate handler, the
deep-link correction effect).

`src/lib/trackRules.ts` learned two things: `seesPYQ()` is true for a
teacher, and `seesClassroomTests()` follows the teaching caps — an institute
account that does not teach has no classroom tests to schedule.

### 4.2 The portal switcher

`src/components/dashboard/PortalSwitcher.tsx` — a two-chip switch
(**Campus ⇄ Teaching**) rendered in the header of BOTH dashboards. It renders
nothing for anyone but an account that both runs and teaches, so a plain admin
and a plain teacher keep exactly the portal they had.

### 4.3 The sidebar

An account that teaches gets a second group, **Teaching Desk** (the entries the
campus list does not already carry): Teaching Desk · Chat · Classroom Tests ·
Student Syllabus Mastery Matrix. The campus group is **filtered by the
designation** — a coordinator is not shown the faculty roster or the public
listing, because they may not open them, and a visible-but-dead entry is worse
than an absent one.

### 4.4 The other places the designation shows up

* Navbar badge: the designation badge (`Founder`, `Owner-Teacher`, `Director`…).
* Sidebar footer: "<Designation> Hub".
* Profile modal → admin section: a **"Your Role In This Institute"** selector
  (server-guarded — see §6) and the profile fields the designation owns.
* Teacher dashboard header: "Teaching Desk" + "you teach here and run the campus".

## 5. The tuition is a real, visible entity

| Where | What it shows |
|---|---|
| Campus console | Name, type, city, SC-INS code, batches, students, faculty, listing |
| Faculty roster | **The owner is faculty too** when they teach — a one-person tuition is not "0 teachers" |
| Batch → class teacher | The owner is in the picker and is the default |
| Public directory | `private → listed → verified` (see §7) |
| Teaching desk | "My Batches" — the batches this account teaches |

### The owner as faculty

The owner is derived into the faculty list (read time), never stored as a
removable row: they can never be "removed" from their own institute, and the
faculty count, the picker and the public page all agree.

## 6. The server side

### `POST /api/institution/become-founder`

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
owner key, `total_teachers: 1` because the founder teaches), and updates the
profile to `role = 'institution_admin'`, `account_type = 'institution'`,
`institute_designation = 'teacher'`, `institution_id = <the new SC-INS code>`.

In **local (demo) mode** there is no backend to protect, so the same promotion
is a plain profile edit on the device.

### `POST /api/institution/designation`

A designation grants permissions, so it is **not** a profile field the browser
may write (`profiles` has a permissive UPDATE policy). The server enforces:

* you may change **your own** designation only if the new one does not grant
  more **campus** power than the one you hold (teaching power is yours to
  take — it is your own craft);
* the **owner** of the institute may set any designation on themselves;
* somebody **else's** designation may only be changed by the owner of the
  institute, and only for somebody inside it.

`canSelfChangeDesignation()` in `src/lib/designations.ts` is the shared
predicate — the same function the tests pin.

### `POST /api/institution/faculty` · `POST /api/institution/faculty/remove`

Adding a teacher wrote the roster row on the OWNER's institute row but never
linked the **teacher's own** account, so the teacher never knew they had
joined and their "My Batches" stayed empty. Linking writes another account's
profile, so it runs on the service role, guarded by ownership (`the row's id
IS the owner's uid`).

### `GET /api/institution/my-batches`

A faculty member cannot read the institute row (RLS: `id = auth.uid()`), so
their batches were unreachable. This route returns **only** their own batches
and the students in them — widening the RLS would leak the whole roster.

## 7. The listing has three levels

| Level | `listing_status` | In the directory? | VERIFIED badge? |
|---|---|---|---|
| Private | `off` | No — but never hidden: own students see it, the SC code finds it | — |
| Listed | `listed` | **Yes** — the owner put it there themselves | No |
| Under review | `pending` | Yes | — |
| Verified | `approved` | Yes | **Yes** — the platform's endorsement |

A solo tuition gets the SHORT form: name, type, city, phone and one batch are
enough to be listed; the district / state / full address are optional for a
tuition and mandatory for a school.

## 8. Why the role stayed `institution_admin`

Because it is the string the data layer trusts:

* `institution_profile` RLS is owner-scoped (`id = auth.uid()`) — the owner
  owns their own row exactly like a principal does;
* `/api/institution/enroll | move | unenroll` require the caller to BE an
  `institution_admin` and to own the institution id — the owner passes both;
* the roster writes (`addStudentToInstitution`, `addTeacherToInstitution`,
  `moveStudentToBatch`, …) are gated on the campus capabilities — the owner
  passes;
* `PublicProfilePanel` (the institute listing) is gated the same way.

So the owner gets the campus console with **zero** change to the RLS, the
service routes or the roster writes. The designation only adds the TEACHING
side, and narrows the campus side for the other five designations.

## 9. Deploy checklist

1. Apply the migrations (or paste the fresh-project script):
   * `supabase/migrations/20261015090000_institute_designation.sql`
   * `supabase/migrations/20261015130000_listing_status_listed.sql`

   They are also folded into `supabase/dashboard_setup.sql`
   (`npm run sync:setup-sql` keeps the public copies in sync).

   > ⚠️ The version PREFIX is the migration's identity for Supabase
   > (`schema_migrations` is keyed by it) — two files may never share one.
   > The listing migration is `20261015130000` (it was `…120000` until `main`
   > landed its own `…120000`, and a duplicate prefix would have made one of
   > the two files a silent no-op on a real project).
2. `npm run check:schema` must be clean (drift + coverage + applies twice).
   `npm run test:designation-db` must be clean (the designation lock on a real
   engine).
3. Deploy the client + server. The new endpoints need the column to exist
   before they can set `institute_designation`.

## 10. Tests

* `src/lib/__tests__/designations.test.tsx` — the matrix, the legacy default,
  the view gate per designation, the escalation rule, the profile shape, the
  batch-ownership fix, and the sidebar invariant (no dead entries, for every
  designation).
* `src/lib/__tests__/signupOptionsParity.test.tsx` — the sign-up card asks
  the designation question and only shows the teaching fields for a teaching
  designation.
* `src/lib/__tests__/sidebarNavMatchesViewRoles.test.tsx` — the role-level
  invariant (a plain admin's rail still only offers views its role may open).
* `src/lib/__tests__/viewCoverageSweep.test.tsx` — every campus deep link
  renders for the account that may open it.
* `src/server/__tests__/institutionPolicy.test.ts` — the server's permission
  rules as pure functions: a coordinator cannot promote themselves, only the
  owner may touch the roster or somebody else's designation, a teacher belongs
  to one campus at a time.
* `src/services/__tests__/institutionApiContract.test.ts` — the client and
  the server agree on the answer shape (this is where the "Start your own
  institute" bug lived: the server answered flat, the client read
  `data.profile`).
* `src/services/__tests__/designationReadPath.test.ts` — the designation
  survives the trip BACK from the database. A stale two-key allow-list here
  meant a `director` came back as "no designation" and the account quietly
  became a legacy principal after every reload.
* `scripts/check-designation-guard.mjs` (`npm run test:designation-db`) — the
  DATABASE side, on a real Postgres engine (PGlite): a browser cannot change
  its own designation, cannot change anybody else's, a stale client write
  cannot undo the server's decision, the sign-up insert still carries the
  designation, and the six-key CHECK still refuses anything else.
