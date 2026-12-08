/** @vitest-environment jsdom */
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Batch-7 phone screens (supplied Drive designs applied to real routes):
 *   FriendsPeers        → friends
 *   StudyGroups         → study-groups
 *   DiscussionForum     → forum
 *   ExploreInstitutes   → institutes
 *   InstituteProfile    → institute-profile
 *   BookStore           → store
 *   TestScorecard       → test-result
 *   AIStudyTools        → ai-tools
 *
 * Each screen is rendered inside `StudentNavigationPortal`, so the tests pin the
 * design's structure AND that every control calls the same handler the desktop
 * branch calls — a second layout must not quietly break an action.
 */

const state = vi.hoisted(() => ({
  currentUser: { id: 'student', name: 'Aarav Sharma', role: 'student', standardClass: 'Class 12', targetExam: 'JEE Main' },
  setCurrentView: vi.fn(),
  setIsProfileModalOpen: vi.fn(),
  toggleSidebar: vi.fn(),
  isSidebarOpen: false,
  currentExam: 'JEE Main',
  setCurrentExam: vi.fn(),
  enrollExam: vi.fn(),
  availableExams: ['JEE Main', 'JEE Advanced', 'NEET'],
  theme: 'dark',
  toggleTheme: vi.fn(),
}));

vi.mock('../../../context/AppContext', () => ({ useApp: () => state }));
vi.mock('../../../context/ThemeContext', () => ({ useOptionalTheme: () => ({ theme: 'dark', toggleTheme: vi.fn() }) }));
vi.mock('../../layout/Sidebar', () => ({ Sidebar: () => null }));
vi.mock('../../layout/StudentNavigationFrame', () => ({ StudentNavigationFrame: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../../../lib/avatar', () => ({ avatarSrc: () => null }));

import { FriendsPeers } from '../../social/FriendsPeersMobile';
import { StudyGroupsMobile } from '../../social/StudyGroupsMobile';
import { ForumMobile } from '../../forum/ForumMobile';
import { ExploreInstitutesMobile } from '../../discovery/ExploreInstitutesMobile';
import { InstituteProfileMobile } from '../../discovery/InstituteProfileMobile';
import { BookStoreMobile } from '../../store/BookStoreMobile';
import { TestScorecardMobile } from '../../test-engine/TestScorecardMobile';
import { AIStudyToolsMobile } from '../../ai/AIStudyToolsMobile';
import { ChatDoubtsMobile } from '../../chat/ChatDoubtsMobile';
import { MistakeNotebookMobile } from '../../study/MistakeNotebookMobile';
import { RapidDrillMobile } from '../../study/RapidDrillMobile';
import { PyqQuestionMobile } from '../../pyq/PyqQuestionMobile';

const mobileQuery = () => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: query === '(max-width: 767px)', media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
    }),
  });
};

beforeEach(() => {
  mobileQuery();
  vi.clearAllMocks();
});
afterEach(cleanup);

/* ------------------------------------------------------------------ */
describe('Friends phone screen', () => {
  const props = () => ({
    friends: [{ id: 'f1', name: 'Diya', schoolConnectId: 'SC-STU-2222', role: 'student', sub: 'Class 12 · JEE Main', since: '2026-01-02' }],
    incoming: [],
    outgoing: [],
    suggestions: [],
    showDirectory: false,
    myId: 'SC-STU-1234',
    myWeek: '3 sessions',
    myStreak: '6 days',
    query: '',
    setQuery: vi.fn(),
    idInput: '',
    setIdInput: vi.fn(),
    nameInput: '',
    setNameInput: vi.fn(),
    busy: false,
    feedback: null,
    clearFeedback: vi.fn(),
    onSubmitRequest: vi.fn(),
    onCopyId: vi.fn(),
    onAccept: vi.fn(),
    onDecline: vi.fn(),
    onCancelSent: vi.fn(),
    onRemove: vi.fn(),
    onMessage: vi.fn(),
    onStudyPact: vi.fn(),
    onAddSuggestion: vi.fn(),
    onChatSuggestion: vi.fn(),
  });

  it('draws the design and opens the real chat for a friend', () => {
    const p = props();
    render(<FriendsPeers {...p} />);
    expect(screen.getByText('Friends & peers')).toBeTruthy();
    expect(screen.getByText(/SC-STU-1234/)).toBeTruthy();
    expect(screen.getByText('Diya')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Message Diya' }));
    expect(p.onMessage).toHaveBeenCalledWith('f1');
  });

  it('offers the study pact through its own handler, not a dead button', () => {
    const p = props();
    render(<FriendsPeers {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Study pact with Diya' }));
    expect(p.onStudyPact).toHaveBeenCalledWith('f1');
  });
});

/* ------------------------------------------------------------------ */
describe('Study groups phone screen', () => {
  const group = (over: Record<string, unknown> = {}) => ({
    id: 'g1', name: 'Rotational Motion Squad', subject: 'Physics', description: 'Daily problem set',
    isPrivate: false, isOwner: false, isMember: true, memberCount: 6,
    members: [{ id: 'm1', name: 'Aarav' }], joinCode: 'ROT123', createdAt: '2026-11-01',
    announcementCount: 0, unreadCount: 2, hasChannel: true, ...over,
  });
  const props = () => ({
    myGroups: [group()],
    publicGroups: [],
    subjects: ['Physics', 'Chemistry'],
    myId: 'm1',
    toast: null,
    onDismissToast: vi.fn(),
    draft: { name: '', subject: 'Physics', description: '', isPrivate: false },
    setDraft: vi.fn(),
    isCreating: false,
    openCreate: vi.fn(),
    closeCreate: vi.fn(),
    onCreate: vi.fn(),
    announce: {},
    setAnnounce: vi.fn(),
    onPostAnnouncement: vi.fn(),
    joinCode: '',
    setJoinCode: vi.fn(),
    onJoinWithCode: vi.fn(),
    onJoinGroup: vi.fn(),
    onOpenChat: vi.fn(),
    onAiPlan: vi.fn(),
    onCopyCode: vi.fn(),
    onLeave: vi.fn(),
    onDelete: vi.fn(),
    onRemoveMember: vi.fn(),
  });

  it('draws the group card and opens the existing channel', () => {
    const p = props();
    render(<StudyGroupsMobile {...p} />);
    expect(screen.getByText('Groups you can run')).toBeTruthy();
    expect(screen.getByText('Rotational Motion Squad')).toBeTruthy();
    expect(screen.getByText(/6 Members · Code: ROT123/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /open group room/i }));
    expect(p.onOpenChat).toHaveBeenCalledWith('g1', true);
  });

  it('joins with a code through the same handler the desktop uses', () => {
    const p = props();
    render(<StudyGroupsMobile {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Join by code' }));
    // Controlled input: the parent owns `joinCode`, so the change is reported
    // upward and the Join button calls the SAME handler the desktop uses.
    fireEvent.change(screen.getByLabelText('Group join code'), { target: { value: 'XYZ789' } });
    expect(p.setJoinCode).toHaveBeenCalledWith('XYZ789');
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));
    expect(p.onJoinWithCode).toHaveBeenCalledTimes(1);
  });
});

/* ------------------------------------------------------------------ */
describe('Forum phone screen', () => {
  const props = () => ({
    threads: [{ id: 'th1', title: 'How to approach rotational numericals?', body: 'I keep losing marks.', authorName: 'Diya', category: 'Physics', votes: 3, replies: 4, views: 20, isResolved: true, isPinned: false, voted: false, mine: false, createdAt: '2026-12-01', tags: ['rotation'] }],
    totalThreads: 1,
    totalAnswers: 4,
    categories: ['Physics'],
    category: 'All',
    setCategory: vi.fn(),
    countsByCategory: { Physics: 1 },
    sort: 'recent',
    setSort: vi.fn(),
    query: '',
    setQuery: vi.fn(),
    isParent: false,
    openThread: null,
    onOpen: vi.fn(),
    onClose: vi.fn(),
    onVoteThread: vi.fn(),
    onVoteReply: vi.fn(),
    onAcceptReply: vi.fn(),
    onDeleteThread: vi.fn(),
    replyText: '',
    setReplyText: vi.fn(),
    onPostReply: vi.fn(),
    onExplainThread: vi.fn(),
    onShareToChat: vi.fn(),
    composing: false,
    openComposer: vi.fn(),
    closeComposer: vi.fn(),
    draft: { title: '', body: '', category: 'Physics', tags: '' },
    setDraft: vi.fn(),
    onPublish: vi.fn(),
    canPublish: false,
    titleMin: 12,
    onAskAiFirst: vi.fn(),
  });

  it('draws the thread list and opens the real thread', () => {
    const p = props();
    render(<ForumMobile {...p} />);
    expect(screen.getByText('Ask once, answered forever')).toBeTruthy();
    expect(screen.getByText('How to approach rotational numericals?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /open thread: how to approach/i }));
    expect(p.onOpen).toHaveBeenCalledWith('th1');
  });

  it('opens the composer through the parent state', () => {
    const p = props();
    render(<ForumMobile {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /ask|new (question|discussion)/i }));
    expect(p.openComposer).toHaveBeenCalledTimes(1);
  });
});

/* ------------------------------------------------------------------ */
describe('Institute directory phone screen', () => {
  const props = () => ({
    cards: [{ id: 'i1', name: 'Aakash Kolkata', sub: 'Coaching', examTags: ['JEE', 'NEET'], extraExams: 0, ratingLine: null, fees: 'Fees on enquiry', phone: '0331234', featured: false }],
    total: 1,
    loading: false,
    error: '',
    query: '',
    setQuery: vi.fn(),
    exams: ['JEE', 'NEET'],
    examFilter: 'All',
    setExamFilter: vi.fn(),
    onReload: vi.fn(),
    onOpen: vi.fn(),
    isAuthenticated: true,
    onSignIn: vi.fn(),
  });

  it('draws the directory card and opens the real profile', () => {
    const p = props();
    render(<ExploreInstitutesMobile {...p} />);
    expect(screen.getByText('Aakash Kolkata')).toBeTruthy();
    expect(screen.getByText('Fees on enquiry')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /open profile: aakash kolkata/i }));
    expect(p.onOpen).toHaveBeenCalledWith('i1');
  });

  it('never invents a rating when the listing has none', () => {
    render(<ExploreInstitutesMobile {...props()} />);
    expect(screen.queryByText(/★/)).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
describe('Institute profile phone screen', () => {
  const props = () => ({
    instName: 'Aakash Kolkata',
    initials: 'AK',
    banner: '',
    about: 'JEE and NEET coaching since 1998.',
    location: 'Salt Lake, Kolkata',
    contactPhone: '0331234',
    type: 'Coaching',
    verified: true,
    featured: false,
    stats: { avg: 4.9, reviews: 412, students: '1,200', batches: 3, experience: '27 yrs' },
    facilities: ['Library'],
    results: [],
    fullAddress: 'Salt Lake Sector V, Kolkata',
    batches: [{ id: 'b1', name: 'JEE 2027 Morning', targetExam: 'JEE Main', standardClass: 'Class 12', schedule: 'Mon–Sat', seatsLeft: 4, fees: 'INR 4,500/mo' }],
    facultyCount: 0,
    reviews: [],
    tab: 'about' as const,
    setTab: vi.fn(),
    canJoin: true,
    alreadyHere: false,
    joinOpen: false,
    openJoin: vi.fn(),
    closeJoin: vi.fn(),
    joinMsg: '',
    setJoinMsg: vi.fn(),
    joinState: { kind: 'idle' as const },
    submitJoin: vi.fn(),
    onWhatsApp: vi.fn(),
    onShare: vi.fn(),
    onBack: vi.fn(),
    canReview: false,
    myRating: 0,
    setMyRating: vi.fn(),
    myText: '',
    setMyText: vi.fn(),
    reviewState: { kind: 'idle' as const },
    submitReview: vi.fn(),
    isAuthenticated: true,
    onSignIn: vi.fn(),
  });

  it('draws verified identity, stats and the join request action', () => {
    const p = props();
    render(<InstituteProfileMobile {...p} />);
    expect(screen.getByRole('heading', { name: 'Aakash Kolkata' })).toBeTruthy();
    expect(screen.getByText(/4\.9/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /request batch join/i }));
    expect(p.openJoin).toHaveBeenCalledTimes(1);
  });

  it('is honest that faculty is not published instead of inventing a count', () => {
    const p = props();
    render(<InstituteProfileMobile {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /faculty \(0\)/i }));
    expect(p.setTab).toHaveBeenCalledWith('faculty');
  });
});

/* ------------------------------------------------------------------ */
describe('Book store phone screen', () => {
  const props = () => ({
    cards: [{ id: 'b1', title: 'HC Verma Concepts Vol 1', author: 'HC Verma', price: 'INR 149', free: false, rating: 4.6, category: 'Reference', className: 'Class 12', subject: 'Physics', owned: false }],
    featured: [],
    free: [],
    categories: ['All', 'Reference'],
    category: 'All',
    setCategory: vi.fn(),
    classOptions: [11, 12],
    classLevel: 12,
    setClassLevel: vi.fn(),
    subjectOptions: ['Physics'],
    subject: 'Physics',
    setSubject: vi.fn(),
    query: '',
    setQuery: vi.fn(),
    sort: 'relevance',
    setSort: vi.fn(),
    sorts: [{ id: 'relevance', label: 'Relevance' }],
    ownedCount: 0,
    onOpen: vi.fn(),
    notice: null,
    onDismissNotice: vi.fn(),
    canSell: true,
    onSellerPanel: vi.fn(),
  });

  it('draws the priced card and opens the real purchase sheet', () => {
    const p = props();
    render(<BookStoreMobile {...p} />);
    expect(screen.getByText('HC Verma Concepts Vol 1')).toBeTruthy();
    expect(screen.getByText(/149/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /hc verma concepts vol 1/i }));
    expect(p.onOpen).toHaveBeenCalledWith('b1');
  });
});

/* ------------------------------------------------------------------ */
describe('Test scorecard phone screen', () => {
  const props = () => ({
    summary: {
      title: 'JEE Main Mock #14', exam: 'JEE Main', completedAt: '2026-12-05T10:00:00.000Z',
      score: 216, maxScore: 300, percentile: 96.4, accuracy: 84, attempted: 75,
      totalQuestions: 90, correct: 63, incorrect: 12, isSample: false,
    },
    summaryText: 'Strong physics, weak organic chemistry.',
    strongest: 'Mechanics',
    priority: 'Organic Chemistry',
    pacing: 'Fine',
    canRetake: true,
    onRetake: vi.fn(),
    onShare: vi.fn(),
    onPdf: vi.fn(),
    onBack: vi.fn(),
    onTargetedPractice: vi.fn(),
    targetedCount: 12,
    onDiagnostic: vi.fn(),
    doubtErr: null,
    onDismissDoubt: vi.fn(),
    subjectOptions: ['Physics', 'Chemistry'],
    filterSubject: 'All',
    setFilterSubject: vi.fn(),
    filterStatus: 'All' as const,
    setFilterStatus: vi.fn(),
    review: <p>Question review body</p>,
  });

  it('draws the design hero: percentile line, marks out of total and the score ring', () => {
    render(<TestScorecardMobile {...props()} />);
    expect(screen.getByText(/96\.4 percentile/)).toBeTruthy();
    expect(screen.getByText(/216/)).toBeTruthy();
    expect(screen.getByText(/\/ 300/)).toBeTruthy();
    expect(screen.getByRole('img', { name: /72 percent scored/ })).toBeTruthy();
  });

  it('runs the same diagnostic / practice / review actions', () => {
    const p = props();
    render(<TestScorecardMobile {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /deep diagnosis/i }));
    expect(p.onDiagnostic).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /targeted practice \(12\)/i }));
    expect(p.onTargetedPractice).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Question review body')).toBeTruthy();
  });
});

/* ------------------------------------------------------------------ */
describe('AI study tools phone screen', () => {
  const props = () => ({
    tools: [{ id: 'explain' as const, label: 'Explain', hint: 'Concept with examples' }, { id: 'quiz' as const, label: 'Quiz', hint: 'MCQs' }],
    toolId: 'explain' as const,
    onPickTool: vi.fn(),
    subjects: ['Physics'],
    subject: 'Physics',
    setSubject: vi.fn(),
    levels: ['JEE Main'],
    level: 'JEE Main',
    setLevel: vi.fn(),
    languages: [{ id: 'hinglish' as const, label: 'Hinglish' }, { id: 'english' as const, label: 'English' }],
    language: 'hinglish' as const,
    setLanguage: vi.fn(),
    topic: 'Lenz law',
    setTopic: vi.fn(),
    examples: ['Lenz law ka quick revision'],
    countable: false,
    count: 5,
    setCount: vi.fn(),
    onGenerate: vi.fn(),
    busy: false,
    elapsed: 0,
    error: null,
    resultLabel: 'Explain · Lenz law',
    resultSubject: 'Physics',
    resultLevel: 'JEE Main',
    resultProvider: 'free.ai',
    resultModel: 'gemini',
    resultTruncated: false,
    resultNode: <p>Induced EMF opposes the change in flux.</p>,
    copied: false,
    onCopyResult: vi.fn(),
    onDownload: vi.fn(),
    onSpeak: vi.fn(),
    speaking: false,
    history: [{ id: 'h1', label: 'Quiz', topic: 'Optics basics', stale: false }],
    onOpenHistory: vi.fn(),
    onClearHistory: vi.fn(),
    emptyHint: 'Write a topic above and hit Generate.',
    onOpenFlashcards: null,
    flashcardSaved: null,
  });

  it('draws the generator card and the generated output with its actions', () => {
    const p = props();
    render(<AIStudyToolsMobile {...p} />);
    expect(screen.getByRole('heading', { name: /generate instant study aid/i })).toBeTruthy();
    expect(screen.getByText('Induced EMF opposes the change in flux.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /copy notes/i }));
    expect(p.onCopyResult).toHaveBeenCalledTimes(1);
  });

  it('switches tools through the parent state and reopens a recent run', () => {
    const p = props();
    render(<AIStudyToolsMobile {...p} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Quiz' }));
    expect(p.onPickTool).toHaveBeenCalledWith('quiz');
    fireEvent.click(screen.getByRole('button', { name: /Optics basics/i }));
    expect(p.onOpenHistory).toHaveBeenCalledWith('h1');
  });
});

/* ------------------------------------------------------------------ */
describe('Chat & doubts phone screen', () => {
  const props = () => ({
    rows: [
      { id: 'c1', title: 'Rohit Verma (Physics Sir)', subtitle: 'Today', lastMessage: 'Sent formula derivation — check step 3', kind: 'teacher' as const, kindLabel: '1-on-1 faculty', unread: 2, initials: 'RV', online: false },
      { id: 'c2', title: 'JEE Rankers 2027', subtitle: 'Today', lastMessage: 'Ananya: Anyone solved Shift-2 Q19?', kind: 'group' as const, kindLabel: 'Class group', unread: 0, initials: 'JR', online: true },
    ],
    tabs: [{ id: 'all', label: 'All' }, { id: 'teachers', label: 'Teachers' }],
    tab: 'all',
    setTab: vi.fn(),
    query: '',
    setQuery: vi.fn(),
    myId: 'SC-STU-1234',
    emptyHint: 'No chats in this category yet.',
    onOpenRow: vi.fn(),
    onAdd: vi.fn(),
    addLabel: 'Connect ID',
    openId: null as string | null,
    openTitle: null as string | null,
    openSubtitle: null as string | null,
    openOnline: false,
    openMessages: [] as { id: string; mine: boolean; senderName: string; text: string; at: string; failed: boolean }[],
    onBack: vi.fn(),
    input: '',
    setInput: vi.fn(),
    onSend: vi.fn(),
    canSend: false,
    typingLabel: null as string | null,
    syncError: null as string | null,
    onRetry: vi.fn(),
    readOnlyNote: null as string | null,
    onAskAi: vi.fn(),
    onOpenGroup: null as (() => void) | null,
  });

  it('draws the design rows with real unread counts and opens the thread', () => {
    const p = props();
    render(<ChatDoubtsMobile {...p} />);
    expect(screen.getByText('Rohit Verma (Physics Sir)')).toBeTruthy();
    expect(screen.getByLabelText('2 unread')).toBeTruthy();
    expect(screen.queryByLabelText('0 unread')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /open doubt/i })[0]);
    expect(p.onOpenRow).toHaveBeenCalledWith('c1');
  });

  it('adds a contact through the Connect ID action', () => {
    const p = props();
    render(<ChatDoubtsMobile {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /connect id/i }));
    expect(p.onAdd).toHaveBeenCalledTimes(1);
  });

  it('renders a thread with the student bubble right, the answer left and the real send', () => {
    const p = {
      ...props(),
      openId: 'c1',
      openTitle: 'Rohit Verma (Physics Sir)',
      openSubtitle: 'Physics',
      openOnline: true,
      openMessages: [
        { id: 'm1', mine: true, senderName: 'Aarav', text: 'Sir, why Mg(L/2) and not MgL?', at: '10:12 AM', failed: false },
        { id: 'm2', mine: false, senderName: 'Rohit Verma', text: 'Potential energy is tracked at the centre of mass.', at: '10:14 AM', failed: false, attachmentLabel: 'Voice note · 0:42' },
      ],
      input: 'Thank you sir',
      canSend: true,
    };
    render(<ChatDoubtsMobile {...p} />);
    expect(screen.getByText(/why Mg\(L\/2\)/)).toBeTruthy();
    expect(screen.getByText(/centre of mass/)).toBeTruthy();
    expect(screen.getByText('Voice note · 0:42')).toBeTruthy();
    expect(screen.getByText(/Online · Physics/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(p.onSend).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Back to chats' }));
    expect(p.onBack).toHaveBeenCalledTimes(1);
  });

  it('marks a rejected message and offers Retry instead of looking delivered', () => {
    const p = {
      ...props(),
      openId: 'c1',
      openTitle: 'Rohit Verma (Physics Sir)',
      openMessages: [{ id: 'm1', mine: true, senderName: 'Aarav', text: 'lost one', at: '10:12 AM', failed: true }],
      syncError: 'Message sync failed',
    };
    render(<ChatDoubtsMobile {...p} />);
    expect(screen.getByText(/not sent/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(p.onRetry).toHaveBeenCalledTimes(1);
  });
});

/* ------------------------------------------------------------------ */
describe('Mistake notebook phone screen', () => {
  const row = (over: Record<string, unknown> = {}) => ({
    id: 'q1', chapter: 'Ionic Equilibrium', subject: 'Chemistry',
    meta: 'JEE Main · 2025 · Wrong 2 days ago · 2 attempts', reviewed: false,
    questionText: 'pH of a weak acid?', yourAnswer: '(b) 4.2', correctAnswer: '(c) 3.6',
    solutionOpen: false, canOpenFormula: true, canOpenDeck: true, canDrillChapter: false,
    ...over,
  });
  const props = () => ({
    rows: [row(), row({ id: 'q2', chapter: 'Wave Optics', subject: 'Physics', reviewed: true })],
    totalWrong: 2,
    clearedCount: 1,
    subjects: ['Chemistry', 'Physics'],
    subjectFilter: 'All',
    setSubjectFilter: vi.fn(),
    chapters: [['Ionic Equilibrium', 1], ['Wave Optics', 1]] as [string, number][],
    chapterFilter: 'All',
    setChapterFilter: vi.fn(),
    unresolvedOnly: false,
    setUnresolvedOnly: vi.fn(),
    retryCount: 1,
    retryExamLabel: 'JEE Main',
    onRetryAll: vi.fn(),
    onRetryOne: vi.fn(),
    onToggleReviewed: vi.fn(),
    onMarkAllReviewed: vi.fn(),
    onShowSolution: vi.fn(),
    onOpenFormulas: vi.fn(),
    onOpenDeck: vi.fn(),
    onDrillChapter: vi.fn(),
    onSaveFlashcard: vi.fn(),
    onOpenPractice: vi.fn(),
    flash: null as string | null,
    pyqAllowed: true,
    limitNote: null as string | null,
  });

  it('counts what is really unresolved and starts the same retry drill', () => {
    const p = props();
    render(<MistakeNotebookMobile {...p} />);
    expect(screen.getByText('To review')).toBeTruthy();
    expect(screen.getByText('Cleared on this device')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /retry 1-question drill · jee main/i }));
    expect(p.onRetryAll).toHaveBeenCalledTimes(1);
  });

  it('opens a mistake row with your answer vs the key and its real actions', () => {
    const p = props();
    render(<MistakeNotebookMobile {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /Ionic Equilibrium/ }));
    expect(screen.getByText(/4\.2/)).toBeTruthy();
    expect(p.onShowSolution).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /mark reviewed/i }));
    expect(p.onToggleReviewed).toHaveBeenCalledWith('q1');
    fireEvent.click(screen.getByRole('button', { name: /mark all reviewed/i }));
    expect(p.onMarkAllReviewed).toHaveBeenCalledTimes(1);
  });
});

/* ------------------------------------------------------------------ */
describe('Rapid drill phone screen', () => {
  const props = () => ({
    subjectLabel: 'Physics', chapterLabel: 'Electric Current', streak: 6, index: 6, total: 12,
    questionText: 'A 5-ohm resistor carries a current that grows from 0 to 2 A in 3 s.',
    options: [{ index: 0, label: '10 J' }, { index: 1, label: '20 J' }, { index: 2, label: '30 J' }, { index: 3, label: '40 J' }],
    isMulti: false, picked: 1, pickedSet: [], correctSet: [1], verdict: 'correct' as const,
    remainingTime: '04:32', onPick: vi.fn(), onToggleOption: vi.fn(), onCheckMulti: vi.fn(),
    correct: 4, wrong: 2, skipped: 1, averageSpeed: '24s', onSkip: vi.fn(), onNext: vi.fn(),
    onEnd: vi.fn(), onBack: vi.fn(), flash: null as string | null,
    subjects: ['All', 'Physics', 'Chemistry'] as (string | 'All')[], subject: 'All',
    onPickSubject: vi.fn(), emptyState: null as React.ReactNode, result: null as React.ReactNode, done: false,
  });

  it('draws the timer, streak and the graded key without inventing marks', () => {
    render(<RapidDrillMobile {...props()} />);
    expect(screen.getByText('04:32')).toBeTruthy();
    expect(screen.getByText('6 in a row')).toBeTruthy();
    expect(screen.getByText('Question 7 of 12 · Unsolved first')).toBeTruthy();
    expect(screen.getByRole('button', { name: /B.*20 J/ })).toBeTruthy();
  });

  it('never grades an untouched question and ends through the real action', () => {
    const p = { ...props(), picked: null, verdict: null };
    render(<RapidDrillMobile {...p} />);
    fireEvent.click(screen.getByRole('button', { name: /A.*10 J/ }));
    expect(p.onPick).toHaveBeenCalledWith(0);
    fireEvent.click(screen.getByRole('button', { name: /end drill & see scorecard/i }));
    expect(p.onEnd).toHaveBeenCalledTimes(1);
  });
});

describe('PYQ solver phone screen', () => {
  const props = () => ({
    index: 14, subject: 'Physics', chapter: 'Rotational Motion', examLine: 'JEE Main 2025',
    marksLine: 'Single correct · Practice check',
    questionText: 'A solid cylinder of mass 2 kg rolls without slipping at 4 m/s.',
    options: ['16 J', '24 J', '12 J', '32 J'], isNumerical: false, isMulti: false,
    numericDraft: '', setNumericDraft: vi.fn(), onNumericSubmit: vi.fn(),
    hasAnswered: true, optionsLocked: true, checking: false, checkError: null,
    chosen: [1], correctSet: [1], verdict: 'correct' as const, isAdvanced: false,
    onPick: vi.fn(), onCheckMulti: vi.fn(), onRetryCheck: vi.fn(),
    bookmarked: false, onToggleBookmark: vi.fn(), showSolution: false,
    onToggleSolution: vi.fn(), explanation: 'Rolling KE = 3/4 mv^2', solutionNode: null,
    onAskAi: vi.fn(), askingAi: false, aiFailed: false,
  });

  it('marks the keyed option and reveals the written solution on demand', () => {
    const p = props();
    render(<PyqQuestionMobile {...p} />);
    expect(screen.getByText('Rotational Motion · Q14')).toBeTruthy();
    expect(screen.getByText('JEE Main 2025 · Single correct · Practice check')).toBeTruthy();
    expect(screen.getByText(/Correct \(\+4 marks\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /view solution/i }));
    expect(p.onToggleSolution).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /bookmark question/i }));
    expect(p.onToggleBookmark).toHaveBeenCalledTimes(1);
  });
});
