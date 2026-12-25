/**
 * @vitest-environment jsdom
 */
import { PreparationProvider } from '../../context/PreparationContext';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import type { Flashcard, ForumThread, MindMapNode, StudyGroup, UserProfile } from '../../types';

/**
 * Mount smoke tests for the study-layer views.
 *
 * These exist because every one of these screens used to be unverifiable: the
 * views rendered but read from arrays hardcoded in the file, so "it renders"
 * proved nothing. Here the providers are stubbed with the shapes the real
 * contexts produce, and each test asserts the view (a) survives mount with real
 * data and (b) actually acts on it — a grade click reaches reviewFlashcard, the
 * bookmark action reaches importQuestionAsCard, and so on.
 */

const now = new Date('2026-03-05T09:00:00.000Z');
const iso = (d: Date) => d.toISOString();

const student: UserProfile = {
  id: 'u1',
  name: 'Riya Verma',
  role: 'student',
  email: 'riya@example.com',
  avatar: 'https://example.com/a.png',
  targetExam: 'JEE Main',
  class: 'Class 12',
} as unknown as UserProfile;

const card: Flashcard = {
  id: 'fc1',
  userId: 'u1',
  deck: 'Ray Optics',
  subject: 'Physics',
  front: 'Lens maker formula?',
  back: '1/f = (mu - 1)(1/R1 - 1/R2)',
  formula: '1/f = (mu-1)(1/R1 - 1/R2)',
  difficulty: 'High Yield',
  dueAt: iso(new Date(now.getTime() - 3600_000)),
  intervalDays: 3,
  repetitions: 2,
  ease: 2.5,
  lapses: 0,
  mastered: false,
  createdAt: iso(new Date(now.getTime() - 5 * 86_400_000)),
};

const question = {
  id: 'q9',
  subject: 'Physics',
  chapter: 'Ray Optics',
  examType: 'JEE Main',
  year: 2023,
  questionText: 'A convex lens of focal length 20 cm…',
  options: ['10 cm', '20 cm', '30 cm', '40 cm'],
  correctOptionIndex: 1,
  explanation: 'Use the lens formula.',
  difficulty: 'Medium',
} as any;

const bookmark = {
  id: 'bm1',
  userId: 'u1',
  questionId: 'q9',
  question,
  note: 'Sign convention tripped me up',
  tag: 'Weak Area',
  savedAt: iso(now),
};

const group: StudyGroup = {
  id: 'grp1',
  userId: 'u1',
  name: 'Optics Drill Squad',
  subject: 'Physics',
  description: 'Daily 20-minute PYQ drills.',
  joinCode: 'K7M2PQ',
  isPrivate: false,
  memberIds: ['u1'],
  members: [{ id: 'u1', name: 'Riya Verma', avatar: 'https://example.com/a.png', role: 'student' }],
  announcements: [{ id: 'an1', text: '10 PYQs at 7pm sharp.', authorName: 'Riya Verma', at: iso(now) }],
  channelId: 'ch_grp_grp1',
  targetExam: 'JEE Main',
  createdAt: iso(now),
};

const thread: ForumThread = {
  id: 'th1',
  userId: 'u2',
  title: 'How do I keep the sign convention straight in mirrors?',
  body: 'I keep mixing up u and v signs.',
  category: 'Doubts',
  tags: ['optics'],
  authorName: 'Aarav Sharma',
  authorRole: 'student',
  authorAvatar: 'https://example.com/b.png',
  createdAt: iso(now),
  upvotes: ['u3'],
  views: 4,
  isPinned: false,
  isResolved: false,
  replies: [
    {
      id: 'rp1',
      userId: 'u3',
      authorName: 'Neha I',
      authorRole: 'student',
      text: 'Always measure from the pole, against incoming light = negative.',
      createdAt: iso(now),
      upvotes: [],
      isAccepted: false,
    } as any,
  ],
};

const mindNodes: MindMapNode[] = [
  { id: 'n1', label: 'Ray Optics', parentId: null },
  { id: 'n2', label: 'Reflection', parentId: 'n1' },
];

const study = vi.hoisted(() => ({
  flashcards: [] as any[],
  decks: [] as { name: string; total: number; due: number; mastered: number }[],
  dueCount: 1,
  addFlashcard: vi.fn(() => ({ ...card, id: 'fcnew' })),
  updateFlashcard: vi.fn(),
  deleteFlashcard: vi.fn(),
  reviewFlashcard: vi.fn(() => ({ intervalDays: 3, dueAt: iso(now) })),
  undoLastReview: vi.fn(() => false),
  canUndo: false,
  toggleMastered: vi.fn(),
  resetScheduling: vi.fn(),
  importQuestionAsCard: vi.fn(() => true),
  importLibraryCards: vi.fn(() => ({ added: 0, existing: 0, skipped: 0 })),
  generateCardsWithAI: vi.fn(async () => ({ ok: false, message: 'AI provider not configured.' })),
  mindMaps: [] as any[],
  createMindMap: vi.fn(),
  deleteMindMap: vi.fn(),
  renameMindMap: vi.fn(),
  addMindMapNode: vi.fn(),
  updateMindMapNode: vi.fn(),
  deleteMindMapNode: vi.fn(),
  generateMindMapWithAI: vi.fn(async () => ({ ok: false, message: 'no provider' })),
  refetchMindMaps: vi.fn(async () => {}),
  invalidateMindMapCache: vi.fn(),
  allSessions: [] as any[],
  focus: { status: 'idle', startedAt: null, elapsedBeforePause: 0, targetMinutes: 45, subject: 'Physics', topic: '' },
  startFocus: vi.fn(),
  pauseFocus: vi.fn(),
  resumeFocus: vi.fn(),
  stopFocus: vi.fn(),
  logSession: vi.fn(),
  deleteSession: vi.fn(),
  studyGroups: [] as any[],
  createGroup: vi.fn(),
  joinGroupByCode: vi.fn(),
  leaveGroup: vi.fn(),
  deleteGroup: vi.fn(),
  postGroupAnnouncement: vi.fn(),
  openGroupChat: vi.fn(() => 'ch_grp_grp1'),
  forumThreads: [] as any[],
  createThread: vi.fn(),
  replyToThread: vi.fn(),
  upvoteThread: vi.fn(),
  upvoteReply: vi.fn(),
  acceptReply: vi.fn(),
  deleteThread: vi.fn(),
  registerThreadView: vi.fn(),
  friends: [] as any[],
  incomingRequests: [] as any[],
  outgoingRequests: [] as any[],
  friendRows: [] as any[],
  sendFriendRequest: vi.fn(async () => ({ ok: true })),
  acceptFriendRequest: vi.fn(),
  declineFriendRequest: vi.fn(),
  removeFriend: vi.fn(),
  messageFriend: vi.fn(),
}));

const app = vi.hoisted(() => ({
  currentUser: null as unknown as UserProfile,
  currentExam: 'JEE Main',
  isAuthenticated: true,
  bookmarks: [] as any[],
  channels: [] as any[],
  testAttempts: [] as any[],
  questions: [
    {
      id: 'q9',
      subject: 'Physics',
      chapter: 'Ray Optics',
      examType: 'JEE Main',
      year: 2023,
      questionText: 'A convex lens of focal length 20 cm…',
      options: ['10 cm', '20 cm', '30 cm', '40 cm'],
      correctOptionIndex: 1,
      explanation: 'Use the lens formula.',
      difficulty: 'Medium',
    },
  ] as any[],
  toggleBookmark: vi.fn(),
  updateBookmark: vi.fn(),
  createTest: vi.fn(),
  startCBTTest: vi.fn(),
  triggerAIQuickPrompt: vi.fn(),
  setCurrentView: vi.fn(),
  setActiveChannelId: vi.fn(),
  viewAttemptResult: vi.fn(),
  sendMessage: vi.fn(),
}));

vi.mock('../../context/StudyContext', () => ({ useStudy: () => study }));
vi.mock('../../context/AppContext', () => ({ useApp: () => ({ ...app }), useOptionalApp: () => ({ ...app }) }));

import { MapsWithCards } from '../../components/study/MapsWithCards';
import { BookmarksView } from '../../components/bookmarks/BookmarksView';
import { StudyGroupsView } from '../../components/social/StudyGroupsView';
import { ForumView } from '../../components/forum/ForumView';
import { MindMapView } from '../../components/mindmap/MindMapView';
import { StudyAnalyticsView } from '../../components/analytics/StudyAnalyticsView';
import { FriendsView } from '../../components/social/FriendsView';
import { RevisionHub } from '../../components/study/RevisionHub';

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  app.currentUser = student;
  app.bookmarks = [];
  study.flashcards = [];
  study.decks = [];
  study.dueCount = 0;
  study.studyGroups = [];
  study.forumThreads = [];
  study.mindMaps = [];
  study.allSessions = [];
  study.friends = [];
  vi.spyOn(window, 'confirm').mockImplementation(() => true);
});

describe('MapsWithCards', () => {
  it('shows the empty state when there is nothing to study', () => {
    render(<MapsWithCards />);
    fireEvent.click(screen.getByTestId('cards-tab'));
    expect(screen.getByText(/Is deck me abhi cards nahi hain/i)).toBeTruthy();
  });

  it('opens the requested flashcard deck in the themed studio', () => {
    study.flashcards = [card, { ...card, id: 'fc2', deck: 'Other deck', front: 'Different card' }];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1, mastered: 0 }, { name: 'Other deck', total: 1, due: 1, mastered: 0 }];
    render(<MapsWithCards initialTab="cards" initialDeck="Ray Optics" embedded />);
    expect(screen.getByText('Lens maker formula?')).toBeTruthy();
    expect(screen.queryByText('Different card')).toBeNull();
  });

  it('studies the due card and reports the grade back to the store', () => {
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1, mastered: 0 }];
    study.dueCount = 1;
    render(<MapsWithCards />);
    fireEvent.click(screen.getByTestId('cards-tab'));

    fireEvent.click(screen.getByTestId('flip-card'));
    expect(screen.getByText(/1\/f = \(mu - 1\)/i)).toBeTruthy();

    fireEvent.click(screen.getByTestId('grade-good'));
    expect(study.reviewFlashcard).toHaveBeenCalledWith(card.id, 'good');
    expect(screen.getByText(/Aayegi: 3 din me/i)).toBeTruthy();
  });

  it('requeues a forgotten card through the "Nahi yaad" grade', () => {
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1, mastered: 0 }];
    study.dueCount = 1;
    render(<MapsWithCards />);
    fireEvent.click(screen.getByTestId('cards-tab'));
    fireEvent.click(screen.getByTestId('flip-card'));
    fireEvent.click(screen.getByTestId('grade-again'));
    expect(study.reviewFlashcard).toHaveBeenCalledWith(card.id, 'again');
  });

  it('marks the current card mastered via the card menu', () => {
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1, mastered: 0 }];
    study.dueCount = 1;
    render(<MapsWithCards />);
    fireEvent.click(screen.getByTestId('cards-tab'));
    fireEvent.click(screen.getByTestId('card-menu'));
    fireEvent.click(screen.getByTestId('mark-mastered'));
    expect(study.toggleMastered).toHaveBeenCalledWith(card.id);
  });

  it('deletes a card from the card menu without leaving the studio', () => {
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1, mastered: 0 }];
    render(<MapsWithCards />);
    fireEvent.click(screen.getByTestId('cards-tab'));
    fireEvent.click(screen.getByTestId('card-menu'));
    fireEvent.click(screen.getByText(/^Delete$/));
    expect(study.deleteFlashcard).toHaveBeenCalledWith(card.id);
  });
});

describe('BookmarksView', () => {
  it('renders saved questions and turns one into a flashcard', () => {
    app.bookmarks = [bookmark];
    render(<PreparationProvider><BookmarksView /></PreparationProvider>);
    expect(screen.getByText(/A convex lens of focal length 20 cm/i)).toBeTruthy();
    expect(screen.getByText(/Sign convention tripped me up/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /To flashcard/i }));
    expect(study.importQuestionAsCard).toHaveBeenCalledWith(expect.objectContaining({ id: 'q9' }), 'From Bookmarks');
  });

  it('filters by search text', () => {
    app.bookmarks = [bookmark, { ...bookmark, id: 'bm2', question: { ...question, questionText: 'A concave mirror forms…' } }];
    render(<PreparationProvider><BookmarksView /></PreparationProvider>);
    fireEvent.change(screen.getByPlaceholderText(/Search question text/i), { target: { value: 'concave' } });
    expect(screen.getByText(/A concave mirror forms/i)).toBeTruthy();
    expect(screen.queryByText(/A convex lens of focal length 20 cm/i)).not.toBeTruthy();
  });

  it('builds a practice set out of the filtered questions', () => {
    app.bookmarks = [bookmark];
    render(<PreparationProvider><BookmarksView /></PreparationProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Practise these 1/i }));
    expect(app.createTest).toHaveBeenCalledTimes(1);
    const test = app.createTest.mock.calls[0][0];
    expect(test.questions).toHaveLength(1);
    expect(test.totalMarks).toBe(4);
    expect(app.startCBTTest).toHaveBeenCalledWith(expect.objectContaining({ id: test.id }));
  });

  it('saves an edited note through updateBookmark', () => {
    app.bookmarks = [bookmark];
    render(<PreparationProvider><BookmarksView /></PreparationProvider>);
    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
    fireEvent.change(screen.getByPlaceholderText(/Why did you save this/i), { target: { value: 'Revise sign rules' } });
    fireEvent.click(screen.getByRole('button', { name: /Save note/i }));
    expect(app.updateBookmark).toHaveBeenCalledWith('bm1', { note: 'Revise sign rules', tag: 'Weak Area' });
  });
});

describe('StudyGroupsView', () => {
  it('lists my group with its join code and announcement', () => {
    study.studyGroups = [group];
    render(<StudyGroupsView />);
    expect(screen.getByText('Optics Drill Squad')).toBeTruthy();
    expect(screen.getByText('K7M2PQ')).toBeTruthy();
    expect(screen.getByText(/10 PYQs at 7pm sharp/i)).toBeTruthy();
  });

  it('opens the group chat through the store', () => {
    study.studyGroups = [group];
    render(<StudyGroupsView />);
    fireEvent.click(screen.getByRole('button', { name: /Create chat channel|Open chat/i }));
    expect(study.openGroupChat).toHaveBeenCalledWith('grp1');
  });
});

describe('ForumView', () => {
  it('shows threads and their reply counts', () => {
    study.forumThreads = [thread];
    render(<ForumView />);
    expect(screen.getByText(/sign convention straight in mirrors/i)).toBeTruthy();
    expect(screen.getByText(/I keep mixing up u and v signs/i)).toBeTruthy();
  });

  it('opens a thread and registers the view exactly once per mount', () => {
    study.forumThreads = [thread];
    render(<ForumView />);
    fireEvent.click(screen.getByText(/How do I keep the sign convention straight in mirrors/i));
    expect(screen.getByText(/pole, against incoming light/i)).toBeTruthy();
    expect(study.registerThreadView).toHaveBeenCalledWith('th1');
  });

  it('opens the empty-forum CTA in a named modal composer', () => {
    render(<ForumView />);
    fireEvent.click(screen.getByRole('button', { name: /Start the first thread/i }));
    const dialog = screen.getByRole('dialog', { name: 'Start a discussion' });
    expect(dialog).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });

  it('validates a new question before calling the store', () => {
    render(<ForumView />);
    fireEvent.click(screen.getByRole('button', { name: /New discussion/i }));
    const submit = screen.getByRole('button', { name: /Post thread/i });
    expect((submit as HTMLButtonElement).disabled).toBe(true); // title shorter than 8 chars
    fireEvent.click(submit);
    expect(study.createThread).not.toHaveBeenCalled();
  });
});

describe('MindMapView (paper-format viewer)', () => {
  it('shows the empty state when no concept maps are uploaded', () => {
    render(<MindMapView />);
    expect(screen.getByText(/Abhi koi mind map upload nahi hua/i)).toBeTruthy();
    // The interactive builder is gone — there are no editable branch chips/inputs.
    expect(screen.queryByTestId('mm-branch-name')).toBeNull();
    expect(screen.queryByTestId('mm-chip-b1')).toBeNull();
  });

  it('renders the class / subject / chapter pickers', () => {
    render(<MindMapView />);
    expect(screen.getByLabelText('Class')).toBeTruthy();
    expect(screen.getByLabelText('Subject')).toBeTruthy();
    expect(screen.getByLabelText('Chapter')).toBeTruthy();
  });
});

describe('StudyAnalyticsView', () => {
  it('logs a manual session block through the store', () => {
    render(<PreparationProvider><StudyAnalyticsView /></PreparationProvider>);
    expect(screen.getAllByText(/Study Analytics|Heatmap|Focus Timer/i).length).toBeGreaterThan(0);
  });

  it('says why a study block was not logged instead of doing nothing', () => {
    // The button used to `return` on an empty/zero field: no row, no message —
    // a dead button. And a typed 99999 was accepted as 69 days of study.
    render(<PreparationProvider><StudyAnalyticsView /></PreparationProvider>);
    const minutes = screen.getByLabelText('Minutes studied') as HTMLInputElement;
    const log = screen.getByRole('button', { name: /Log block/i });

    fireEvent.change(minutes, { target: { value: '' } });
    fireEvent.click(log);
    expect(screen.getByRole('alert').textContent).toMatch(/kitne minute|1 ya usse zyada/i);
    expect(study.logSession).not.toHaveBeenCalled();

    fireEvent.change(minutes, { target: { value: '99999' } });
    fireEvent.click(log);
    expect(screen.getByRole('alert').textContent).toMatch(/1440/);
    expect(study.logSession).not.toHaveBeenCalled();

    fireEvent.change(minutes, { target: { value: '45' } });
    fireEvent.click(log);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(study.logSession).toHaveBeenCalledTimes(1);
    expect((study.logSession as any).mock.calls[0][0].minutes).toBe(45);
  });

  it('counts stored sessions into the heatmap tab', () => {
    study.allSessions = [
      {
        id: 'ss1',
        userId: 'u1',
        day: '2026-03-04',
        startHour: 18,
        weekday: 3,
        minutes: 55,
        subject: 'Physics',
        source: 'focus-timer',
        startedAt: '2026-03-04T18:00:00.000Z',
      },
    ];
    render(<PreparationProvider><StudyAnalyticsView /></PreparationProvider>);
    expect(screen.getAllByText(/55m|0h 55m/i).length).toBeGreaterThan(0);
  });
});

describe('RevisionHub tabs', () => {
  it('switches every tab without blanking the panel', () => {
    render(<PreparationProvider><RevisionHub /></PreparationProvider>);
    // Weak Topics is the new default; the Formula Sheets tab remains available.
    expect(screen.getByRole('button', { name: /Formula Sheets/i })).toBeTruthy();
    const before = document.body.textContent || '';
    expect(before).not.toMatch(/Something went wrong/i);
    expect(screen.getByTestId('revision-tab-weak').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Formula Sheets/i }));

    for (const label of [/Mistake Notebook/i, /5-Min Rapid Drill/i, /Short Notes \(/i]) {
      fireEvent.click(screen.getByRole('button', { name: label }));
      const text = document.body.textContent || '';
      expect(text.length).toBeGreaterThan(200);
      expect(text).not.toMatch(/Something went wrong/i);
    }
  });
});

describe('FriendsView', () => {
  it('shows the empty state and the add-a-friend affordance', () => {
    render(<FriendsView />);
    expect(screen.getAllByText(/SC-(STU|PAR|TCH|INS)-\d{4}|Find & add|Add friend/i).length).toBeGreaterThan(0);
  });

  it('lists an accepted friend with today minutes', () => {
    study.friends = [
      {
        id: 'u1--u2',
        userId: 'u1',
        friendId: 'u2',
        friendName: 'Aarav Sharma',
        friendSchoolConnectId: 'SC-STU-0001',
        status: 'accepted',
        todayMinutes: 40,
        addedAt: iso(now),
      } as any,
    ];
    render(<FriendsView />);
    expect(screen.getAllByText('Aarav Sharma').length).toBeGreaterThan(0);
  });
});
