# Institution approval rollout

Apply `supabase/migrations/20260920130000_institution_link_approvals.sql` before deploying the updated server and frontend. Fresh installations can use the updated dashboard setup SQL instead.

The migration adds request queues, a service-role-only transactional RPC with stale-write checks, and guards against direct browser affiliation changes. Existing affiliations and exam selections are preserved. The old direct-enrollment endpoint refuses new links.

The server must have its existing Supabase service-role configuration. Never put that key in Vite/browser environment variables. Without the backend/migration, requests fail visibly rather than reporting a successful link.

## Acceptance checks
- Student Profile → Institution affiliation → verify a real SC-INS code → preview name → send request and optional note.
- Institution → Enrolled Students → Join Requests → View Profile → approve/reject. No scores or chats are included in the pre-approval snapshot.
- Institution → Send Invite → student dashboard → View Institution / Respond → approve/decline.
- Cancel and withdraw remove both request copies. Approval of an invite also clears a student's pending join request.
- Refresh status is available; mounted panels refresh on focus and every 30 seconds.
- Local mode works only between accounts registered on the same browser/device. Supabase mode supports cross-device requests.

## Verification
- TypeScript check and production build pass.
- Full Vitest suite: 145 files, 1,589 tests passed.
- Migration applied against an isolated PostgreSQL-compatible PGlite instance; transactional update and stale-write rejection verified. The production Supabase database was not changed from this workspace.
