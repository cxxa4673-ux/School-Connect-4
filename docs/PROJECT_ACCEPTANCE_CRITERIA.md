# School-Connect baseline acceptance criteria

This is the project-level Phase 3 baseline. Feature-specific work must add narrower criteria using `docs/AI_CHANGE_TEMPLATE.md`.

## Platform-wide criteria

- The app must boot in both supported modes: local/demo mode and Supabase mode.
- A signed-out visitor must never see private user data or privileged controls.
- A failed request must show an honest error or retry path; the UI must not claim success when a write was rejected.
- Loading, empty, error, offline, disabled, and retry states must be intentional for every new async flow.
- Refreshing a page must not silently discard a completed server-backed action.
- User-facing counts, scores, progress, ranks, and dates must come from state or a documented source; no fabricated constants.
- Keyboard, screen-reader, touch, mobile, tablet, and desktop interaction must remain usable.
- Existing routes, accessible names, response shapes, role boundaries, and localStorage/Supabase behavior must remain compatible unless explicitly changed.

## Role and privacy criteria

### Student

- Can access only their own private progress, attempts, bookmarks, chats, orders, and preferences.
- Can access explicitly public content and permitted class/institution content.
- Cannot access teacher, parent, institution-admin, or platform-admin controls.

### Parent

- Can access only linked-child information permitted by the product rules.
- Cannot access unrelated students, staff controls, or other families' data.

### Teacher

- Can manage only permitted classes, batches, content, students, and teacher workflows.
- Cannot access institution-admin or platform-admin controls without the required role.

### Institution admin

- Can manage only the institution-scoped portal, batches, students, faculty, tests, settings, and approvals allowed by policy.
- Batch actions must remain scoped to the selected batch.
- Deep links must render the named screen or show a clear blocked/not-found state.

### Platform admin

- Admin-only actions must remain protected at the server and database boundary, not only hidden in the UI.
- Sensitive admin operations must validate inputs and surface failures honestly.

## Core flow criteria

- Auth: signup, verification/OTP, login, logout, refresh, deleted-account handling, and session recovery.
- Data: local fallback, Supabase write-through, hydration, rejected writes, and offline retry.
- Chat: ownership/visibility isolation, discovery, delivery state, attachments, reply behavior, and mobile composer behavior.
- Study: library, syllabus, preparation, goals, bookmarks, analytics, tests, submissions, results, and solutions.
- AI: server-side key handling, provider fallback, timeout behavior, safe errors, token/request limits, and no invented answer on total failure.
- Store: seller scope, buyer access, order state, payment/result handling, reviews, payouts, and failure states.
- Institution: onboarding, profile, batch scoping, student movement, faculty, tests, settings, approvals, and public profile.
- Public/SEO: one H1, correct metadata, public landing content, sitemap coverage, and no private data leakage.

## Required test evidence for a feature

- At least one happy-path test.
- At least one invalid/error-path test.
- At least one permission or scope test when data/roles are involved.
- At least one regression test for the existing behavior being preserved.
- Type-check and production build pass.
- Relevant schema/security/design checks pass when applicable.
- Manual smoke steps recorded when the flow depends on browser, deployment, third-party services, or real Supabase credentials.

## Environment-dependent checks

These cannot be claimed as verified without the relevant environment:

- Real Supabase cross-device chat delivery.
- Real email/SMS/OTP delivery.
- OAuth provider redirects.
- Payment gateway callbacks and settlements.
- Production AI provider availability and quotas.
- Deployed HTTPS, domain, storage, and CDN behavior.

A blocked environment check must be reported as blocked, with the missing setup and the exact command/manual step needed to complete it.
