import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/**
 * Inventory guard for every `sc_*` browser-storage key.
 *
 * The app keeps account data in per-user buckets (`sc_bookmarks_<uid>`,
 * `sc_aiChat_<uid>`, the notification scope, …) and wipes them on sign-out.
 * Twice now a personal counter shipped under a DEVICE-WIDE key instead —
 * notification prefs + the "already notified" map (QA-STU-10), and then the
 * Pomodoro stats and the daily-challenge XP/coins. On a shared device (parent
 * and child, two siblings, a coaching-lab machine) the next account inherited
 * the first one's totals, and deleting the account left them behind.
 *
 * So: every key literal in the source has to be CLASSIFIED here. A new one
 * fails this test until somebody decides which bucket it belongs in — which is
 * exactly the decision that was missed both times.
 */

/** Keys that are legitimately device- or browser-wide (no personal content). */
const DEVICE_WIDE: Record<string, string> = {
  sc_theme_v2: 'UI theme for this browser',
  sc_auth_layout: 'which login layout was last shown',
  sc_auth_session: 'the session handle itself',
  sc_server_session: 'server session handle',
  sc_auth_diagnostics: 'last auth diagnostic run (debug)',
  sc_auto_signout_log: 'diagnostic log of automatic sign-outs',
  sc_demo_accounts: 'the on-device demo/local account registry',
  sc_family_desk_school:
    "the demo school's shared campus family desk (fees, notices, leave notes) — sandbox content for the generated demo students, no real account's data",
  sc_dev_demo: 'dev flag',
  sc_dev_key: 'dev flag',
  sc_dev_panel: 'dev panel state',
  sc_email_otp_delivery: 'last OTP delivery channel (diagnostics)',
  sc_google_broken_route: 'browser-level OAuth capability probe',
  sc_google_fb_fallback: 'browser-level OAuth capability probe',
  sc_google_login_check: 'browser-level OAuth capability probe',
  sc_google_route: 'OAuth round-trip marker (sessionStorage)',
  sc_oauth_callback: 'OAuth round-trip marker',
  sc_pending_signup: 'signup in flight, before an account exists',
  sc_pending_confirmation: 'signup confirmation in flight',
  sc_pending_child_link: 'child id typed during signup, before an account exists',
  sc_phone_otp_pending: 'phone OTP in flight, before an account exists',
  sc_ncert_source_v1: 'which NCERT mirror answered on this device',
  sc_no_deleted_at_sources_v1: 'schema capability probe for this backend',
  sc_no_upsert_tables_v1: 'schema capability probe for this backend',
  sc_idb_: 'IndexedDB fallback prefix (the real key carries the store name)',
  sc_live_chat: 'BroadcastChannel name, not storage',
  sc_pomodoro_notify_dismissed: 'a dismissed banner on this device',
  sc_pomodoro_settings: 'timer lengths — a device preference, no personal data',
  sc_shelf_usage_v1: 'which shelf sections were opened on this device',
  sc_last_ai_deck: 'hand-off between two screens (sessionStorage, per tab)',
  sc_pending_pyq_open: 'hand-off between two screens (per tab)',
  sc_pending_revision_open: 'hand-off between two screens (per tab)',
  sc_pending_study_open: 'hand-off between two screens (per tab, cleared on sign-out)',
  sc_chunk_reload_at:
    'safeLazy stale-chunk auto-reload stamp (sessionStorage, per tab) — a timestamp only, no personal data',
  sc_parent_active_child: 'parent portal child selection (per tab, roster checked and cleared on sign-out)',
  sc_pending_parent_syllabus_child: 'parent-to-syllabus child selection (per tab, consumed or cleared on sign-out)',
  sc_pending_analytics_open: 'analytics hand-off (per tab, cleared on sign-out)',
  sc_ncert_subject_focus: 'NCERT hand-off (per tab, cleared on sign-out)',
  sc_store_orders_v1_all: 'local-mode device order log; readers filter by buyerId',
  sc_store_reviews_v1_all: 'local-mode device review log; readers filter by author',
  sc_currentUser: 'legacy cached profile, cleared on sign-out',
  sc_institution: 'demo/local institution record, cleared on sign-out',
  sc_exams: 'exam catalogue (shared reference data), cleared on sign-out',
  sc_classes: 'class catalogue (shared reference data), cleared on sign-out',
  sc_currentAttempt: 'in-progress attempt on this device, cleared on sign-out',
  sc_activeChannelId: 'last opened chat channel, cleared on sign-out',
  sc_currentExam: 'selected exam, cleared on sign-out',
  sc_demo_lens: 'which demo lens this browser last wore — read ONLY when its ownerId is the signed-in account, so it cannot leak to the next login',
  sc_demo_journal: 'sessionStorage edit journal for the demo school — carries its own ownerId and is ignored unless that owner is the signed-in account, so it cannot leak to the next login',
  sc_demo_allowed_: 'base for `sc_demo_allowed_<uid>` — "the server already said yes to THIS account", so a failed status call cannot hide a demo that works offline',
  sc_legal_lang: 'which language (English/हिंदी) the legal pages were last read in — a device reading preference, no personal data',
  sc_monetization_config_v3: 'platform pricing, school slabs, and 24-feature quota configuration cache — no personal data',
  sc_global_pyq_ai_cache_v1: 'shared PYQ AI solution cache keyed by question id — no personal data',
  sc_community_byok_pool_v1: 'user-contributed AI API keys shared across all users for unlimited AI — no personal data beyond the key string itself',
  sc_plan_analytics_v1:
    'platform-level plan/purchase counters that the admin dashboard reads — money and counts, never a person',
  sc_store_orders:
    'local-mode device order log (the pre-v1 literal still read by the earnings summary); readers filter by buyerId',
  sc_analytics_consent_v1:
    'GDPR analytics opt-in/out choice for this browser — a device privacy preference, no personal data',
  sc_draft_:
    'transient form draft prefix; credential fields are stripped before write and every sc_draft_* key is wiped on sign-out',
  sc_session:
    'HttpOnly server Set-Cookie name (src/server/sessionCookie.ts), cleared on sign-out',
  sc_refresh:
    'HttpOnly server Set-Cookie name scoped to /api/auth (src/server/sessionCookie.ts), cleared on sign-out',
  sc_csrf:
    'Double-submit CSRF cookie name (src/server/csrfProtection.ts), random nonce with no personal data',
};

/**
 * Personal state. Either the literal is only a BASE that gets a `_<uid>`
 * suffix, or it must go through `src/lib/accountScopedStorage.ts`.
 */
const PER_ACCOUNT: Record<string, string> = {
  sc_notification_prefs: 'scoped via setNotificationScope()',
  sc_notifications_fired: 'scoped via setNotificationScope()',
  sc_pomodoro_stats: 'scoped via accountScopedStorage',
  sc_daily_challenges: 'scoped via accountScopedStorage',
  sc_institution_: 'base for `sc_institution_<uid>`',
  sc_ai_study_options_: 'base for `sc_ai_study_options_<uid>`',
  sc_studyGroups: 'base for `sc_studyGroups_<uid>`',
  sc_channels_: 'base for `sc_channels_<uid>` chat channels',
  sc_chatMessages_: 'base for `sc_chatMessages_<uid>` chat messages',
  sc_tests: 'base for `sc_tests_<uid>`',
  sc_pomodoro_stats_u_123: 'fixture id used by a doc example',
  sc_user_subscription_v3_: 'base for `sc_user_subscription_v3_<uid>`',
  sc_user_subscription:
    'legacy `{ userId: subscription }` map kept as a read-only fallback for old browsers; written by the per-user v3 key',
  sc_teacher_records: 'scoped via accountScopedStorage',
  sc_teacher_notif_seen: 'base for `sc_teacher_notif_seen_<uid>` (portal notifications)',
  sc_aiChatHistory: 'base for `sc_aiChatHistory_<uid>` (AI assistant history)',
  sc_teacher_sidebar_collapsed: 'sidebar rail state — a device preference, no personal data',
  sc_phy12_mastery_v2: 'scoped via accountScopedStorage (Mind Map revised progress)',
};

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === '__tests__' || entry === 'node_modules') continue;
      sourceFiles(full, out);
    } else if (/\.tsx?$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe('browser storage keys are classified', () => {
  it('every sc_* key in the source is either device-wide or per account', () => {
    const found = new Map<string, string>();
    for (const file of sourceFiles('src')) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/['"`](sc_[a-zA-Z0-9_]+)['"`]/g)) {
        if (!found.has(m[1])) found.set(m[1], file);
      }
    }

    const unclassified = [...found.entries()]
      .filter(([key]) => !(key in DEVICE_WIDE) && !(key in PER_ACCOUNT))
      .map(([key, file]) => `${key} (${file})`);

    expect(
      unclassified,
      'New browser-storage key: add it to DEVICE_WIDE (no personal data) or ' +
        'PER_ACCOUNT (then scope it per user id, see src/lib/accountScopedStorage.ts)'
    ).toEqual([]);
  });

  it('the personal counters really are written through the scoped helper', () => {
    const timer = readFileSync('src/components/study/StudyTimer.tsx', 'utf8');
    const challenges = readFileSync('src/lib/dailyChallenges.ts', 'utf8');

    // No raw device-wide writes left behind.
    expect(timer).not.toMatch(/localStorage\.setItem\(\s*STATS_KEY/);
    expect(challenges).not.toMatch(/localStorage\.setItem\(\s*STATE_KEY/);
    expect(timer).toMatch(/writeAccountScoped\(/);
    expect(challenges).toMatch(/writeAccountScoped\(/);
    expect(challenges).toMatch(/readAccountScoped\(/);
  });
});
