import { useApp } from './AppContext';

/**
 * Domain-scoped context hooks carved out of `AppContext`.
 *
 * Allows feature modules to depend on a narrow domain contract (Auth,
 * TestEngine, Syllabus, Chat, Marketplace, Goals & Bookmarks, AI Assistant)
 * while remaining 100% compatible with existing `<AppProvider>` test harnesses.
 */

export function useAuthDomain() {
  const app = useApp();
  return {
    currentUser: app.currentUser,
    isAuthenticated: app.isAuthenticated,
    isAuthLoading: app.isAuthLoading,
    needsOnboarding: app.needsOnboarding,
    sessionBacking: app.sessionBacking,
    loginAccount: app.loginAccount,
    registerAccount: app.registerAccount,
    loginWithGoogle: app.loginWithGoogle,
    applyAuthResult: app.applyAuthResult,
    logoutAccount: app.logoutAccount,
    updateUserProfile: app.updateUserProfile,
    completeOnboarding: app.completeOnboarding,
  };
}

export function useTestEngineDomain() {
  const app = useApp();
  return {
    tests: app.tests,
    questions: app.questions,
    testAttempts: app.testAttempts,
    activeTest: app.activeTest,
    startCBTTest: app.startCBTTest,
    submitTestAttempt: app.submitTestAttempt,
    createTest: app.createTest,
    updateTest: app.updateTest,
    deleteTest: app.deleteTest,
    addNewQuestion: app.addNewQuestion,
    updateQuestion: app.updateQuestion,
    deleteQuestion: app.deleteQuestion,
  };
}

export function useSyllabusDomain() {
  const app = useApp();
  return {
    syllabus: app.syllabus,
    studentSyllabusRecords: app.studentSyllabusRecords,
    toggleTopicCompletion: app.toggleTopicCompletion,
    updateChapterStatus: app.updateChapterStatus,
    updateStudentSyllabusTopic: app.updateStudentSyllabusTopic,
    addSyllabusChapter: app.addSyllabusChapter,
    updateSyllabusChapter: app.updateSyllabusChapter,
    deleteSyllabusChapter: app.deleteSyllabusChapter,
  };
}

export function useChatDomain() {
  const app = useApp();
  return {
    channels: app.channels,
    chatMessages: app.chatMessages,
    activeChannelId: app.activeChannelId,
    setActiveChannelId: app.setActiveChannelId,
    sendMessage: app.sendMessage,
    editChatMessage: app.editChatMessage,
    deleteChatMessage: app.deleteChatMessage,
    toggleMessageReaction: app.toggleMessageReaction,
    onlineUserIds: app.onlineUserIds,
    typingPeers: app.typingPeers,
    notifyTyping: app.notifyTyping,
  };
}

export function useMarketplaceDomain() {
  const app = useApp();
  return {
    marketplaceItems: app.marketplaceItems,
    addMarketplaceItem: app.addMarketplaceItem,
    removeMarketplaceItem: app.removeMarketplaceItem,
    updateMarketplaceItem: app.updateMarketplaceItem,
  };
}

export function useGoalsBookmarksDomain() {
  const app = useApp();
  return {
    dailyGoals: app.dailyGoals,
    toggleGoal: app.toggleGoal,
    addDailyGoal: app.addDailyGoal,
    deleteDailyGoal: app.deleteDailyGoal,
    bookmarks: app.bookmarks,
    toggleBookmark: app.toggleBookmark,
    updateBookmark: app.updateBookmark,
    isBookmarked: app.isBookmarked,
    removeBookmark: app.removeBookmark,
  };
}
