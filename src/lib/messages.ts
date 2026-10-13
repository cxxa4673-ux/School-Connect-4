/**
 * Centralized English user-facing messages.
 *
 * Policy: all end-user and admin screens use consistent English copy
 * (`legalContentHi.ts` remains the dedicated Hindi legal document translation).
 */

export const MESSAGES = {
  auth: {
    accountCreatedOnScreenCode:
      'Account created. Enter the 6-digit confirmation code shown on screen below.',
    accountCreatedEmailCouldNotSend:
      'Account created — but the confirmation email could not be sent just yet. Tap "Send the code again" below.',
    accountCreatedCodeOnWay:
      'Account created. A 6-digit code is on its way to your email — enter it below to unlock your dashboard.',
    fullNameRequired: 'Please enter your full name.',
    onboardingExamHint: 'Exam prep (PYQ) will open for this exam.',
  },
  admin: {
    accessRequiredTitle: 'Platform admin access required',
    accessRequiredBody:
      'This account does not hold platform-admin permission. Every sensitive action is re-verified on the server.',
    analytics: {
      loadFailed: 'Could not load platform analytics.',
      purgeConfirmPrompt: 'Type to confirm:',
      purgeAction: (count: number) => `Delete ${count} table${count === 1 ? '' : 's'}`,
      purgeInProgress: 'Deleting…',
      purgeUserDataWarning: (labels: string) =>
        `⚠ You are deleting students' own work and history: ${labels}.`,
      studentTestAttemptsLabel: 'Student test attempts',
      noAttemptsYet:
        'No test attempts recorded yet. Metrics will populate automatically as students complete practice and mock tests.',
    },
    badges: {
      loadFailed: 'Could not load institute listings.',
      rejectDefaultNote:
        'Platform admin rejected the listing — please review your details and resubmit.',
      revokeDefaultNote: 'Platform admin revoked the VERIFIED badge.',
      verifiedSuccess: (name: string) => `✅ ${name} is now VERIFIED and live.`,
      revokedSuccess: (name: string) =>
        `⚠️ Revoked badge for ${name} — listing is now private.`,
      rejectedSuccess: (name: string) => `✖ ${name} was rejected.`,
      featuredSuccess: (name: string) =>
        `⭐ ${name} is now pinned as featured in the directory.`,
      unfeaturedSuccess: (name: string) =>
        `⭐ ${name} was removed from featured listings.`,
      actionFailed: 'Action could not be completed.',
      emptyTitle: 'No institutes registered yet',
      emptyBody:
        'Institutes appear here automatically as soon as they register and enable their public profile.',
    },
    notifications: {
      publishedSuccess: (audienceLabel: string, days: number) =>
        `Notification published for ${audienceLabel}. Active app sessions will receive it within a minute, and the saved notice remains available for ${days} days.`,
      sendFailed:
        'Notification could not be sent. Check backend configuration and try again.',
      retractFailed:
        'Notice could not be retracted. Refresh history to verify its current status.',
    },
    systemHealth: {
      subtitle:
        'Read-only status from the application health endpoint. Secret keys are never returned or displayed in this view.',
      loadFailed: 'Could not load health data.',
      providerDetailMissing: 'Provider details were not included in the server response.',
      queueNote: 'Counters reflect the current server process only, not long-term analytics.',
      unavailable: 'System status is currently unavailable.',
    },
  },
  study: {
    libraryQuickSubtitle: 'NCERT books + material for your class',
    openLibrary: 'Open Library',
    openInLibrary: 'Open in Library ↗',
    emptyTestSeriesTitle: 'No published tests yet',
    emptyTestSeriesBody:
      'No tests have been published for this track yet. Publish a paper from Admin Console → Test Composer to list it here.',
    forumTitleLengthHint: 'Enter at least 8 characters in the title to enable posting.',
    goalEmptyHint: 'Set a daily target — your progress will appear here.',
    feesNotPublished: 'Fees not published',
    testNotificationBody: 'Here is your test notification — everything is working properly. ✅',
  },
} as const;

export default MESSAGES;
