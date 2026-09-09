# Checklist audit — targeted fixes

Date: 9 September 2026

Follow-up to [the original source audit](CHECKLIST_DESIGN_AUDIT.md). This change set addresses the eight issues selected by the user; it is not a full WCAG or production-service certification.

## Changes

- **Modal accessibility:** Shared `AccessibleDialog` adds dialog naming, initial focus, Tab/Shift+Tab containment, Escape dismissal, topmost-dialog handling and focus restoration. Applied to profile, auth, CBT submit and question-paper dialogs. Escape does not dismiss an in-progress test submission. Associated profile/onboarding labels and named legacy auth, password-reveal and numerical-answer controls. Added visible keyboard focus styling.
- **Public legal access:** Terms/Privacy are available through existing `?view=tos` / `?view=privacy` routes before authentication/onboarding. Signup links open a new tab to preserve entered form values. Legal pages use an explicit revision date and an appropriate return action.
- **Revision schedule:** Replaced fixed Ray Optics/Aldol reminders with the account's flashcard due dates from the existing StudyContext. Shows new-card counts or an honest empty state and links to the existing Revision Studio.
- **Chat:** New incoming messages preserve a scrolled-up reading position. A jump-to-latest button appears instead. Readers near the bottom still follow messages; own new messages remain visible. Removed inferred blue double-tick/Seen states. Read acknowledgement is explicitly unavailable, not fabricated from replies. Messaging transport and composer submission are unchanged.
- **AI actions:** Navbar/mobile navigation share the shell's assistant-visibility rule. Unsupported chat/test views do not offer the unmounted assistant; supported views work as before. No forced navigation or chat-draft reset.
- **PYQs:** Added distinct no-data/no-match messages, reset-all filters, accessible search/filter names and subject-selection state. Filter reset does not clear bookmarks, answers or explanations.
- **Profile saves:** Unchanged drafts cannot be saved. Confirmation persists and distinguishes local-only, cloud-unconfirmed, syncing, success and failure/retry states. Observes existing data-service writes rather than introducing a second save pipeline. Earlier requests cannot confirm later drafts. Profile edits send only changed fields to avoid overwriting unrelated live updates.
- **Institution navigation:** Replaced misleading student “View Progress” actions with explicitly labelled “View Institution Tests” actions leading to the existing allowed tests tab. Student micro-tracking restrictions remain unchanged.

## Compatibility / scope

No database migrations, authentication-provider changes, test-scoring changes, payment changes, dependency-manifest changes or production-permission changes. The existing local/Supabase modes remain intact. For the embedded development preview only, Helmet frame restrictions are disabled; production retains its original same-origin frame protection and CSP.

## Validation

- Before changes: **494 tests passed** across 40 files.
- After changes: **527 tests passed** across 44 files, including new keyboard/modal, public-route, filter-recovery, revision, chat-position, write-acknowledgement, profile-draft and institution-navigation regression tests.
- `npm run lint`: passed.
- `npm run build`: passed (non-blocking large-chunk warning remains).
- `git diff --check`: passed.
- Development server: HTTP 200 for `/api/health`, `/`, `/?view=privacy`, `/?view=tos`; preview-style Host accepted and development iframe-blocking header removed.

## Remaining verification / existing environment limits

Real-browser screenshots and device/assistive-technology checks remain pending: the Playwright Chromium download failed with a network/TLS connection reset. DOM-based component tests are not a substitute for those checks.

No production accounts or student data were used. Live Supabase write acknowledgements, OTP delivery and provider login still need testing against a configured test environment. This sandbox has no Gemini API key or Supabase service-role key. The existing IPv6 rate-limiter startup validation warning also remains outside this UX change set; the health endpoint serves successfully.
