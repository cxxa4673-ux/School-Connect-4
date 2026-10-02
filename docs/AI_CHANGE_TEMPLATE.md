# Safe change template

Use this template before implementing any feature or bug fix in School-Connect.
It covers phases 2, 3, and 4 of `docs/AI_DEVELOPMENT_WORKFLOW.md`.

## Phase 2 — working principles

- [ ] I read the relevant `CLAUDE.md` rules and feature documentation.
- [ ] I identified existing components, services, utilities, and tests to reuse.
- [ ] I confirmed this change is required and is not speculative cleanup.
- [ ] I checked that no existing API, function signature, route, role boundary, or database contract needs to be broken.
- [ ] I confirmed a new dependency is not necessary.
- [ ] I listed the smallest files that need to change.
- [ ] I recorded risks before editing.

## Phase 3 — acceptance criteria

**Requirement:**

**Affected roles:**

**Expected success behavior:**

**Loading behavior:**

**Empty behavior:**

**Error and retry behavior:**

**Invalid/boundary input behavior:**

**Local mode behavior:**

**Supabase mode behavior:**

**Mobile and desktop behavior:**

**Backward compatibility requirement:**

**Security and permission requirement:**

**Tests that prove acceptance:**

## Phase 4 — implementation guardrails

- [ ] Types remain in the established type location.
- [ ] Data transport remains in `src/services/*`.
- [ ] Components do not call Supabase directly.
- [ ] Shared state uses the existing context/service pattern.
- [ ] Existing view routing and lazy-loading conventions are preserved.
- [ ] Existing response shapes and function signatures are preserved unless migration is explicitly planned.
- [ ] Validation and error handling are included at the boundary.
- [ ] No secrets or private keys enter browser code.
- [ ] The implementation is the smallest complete solution.
- [ ] Focused tests are added or updated before declaring completion.
- [ ] The final diff contains no unrelated formatting or generated files.

## Completion record

**Files changed:**

**Tests run:**

**Build result:**

**Security checks:**

**Known limitations:**

**Reviewer notes:**
