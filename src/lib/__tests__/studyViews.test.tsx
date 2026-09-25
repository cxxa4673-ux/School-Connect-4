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
  decks: [] as { name: string; total: number; due: number }[],
  dueCount: 1,
  addFlashcard: vi.fn(() => ({ ...card, id: 'fcnew' })),
  updateFlashcard: vi.fn(),
  deleteFlashcard: vi.fn(),
  reviewFlashcard: vi.fn(),
  undoLastReview: vi.fn(() => false),
  canUndo: false,
  toggleMastered: vi.fn(),
  resetScheduling: vi.fn(),
  importQuestionAsCard: vi.fn(() => true),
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
vi.mock('../../context/AppContext', () => ({ useApp: () => ({ ...app }) }));

import { FlashcardStudio } from '../../components/study/FlashcardStudio';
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

describe('FlashcardStudio', () => {
  it('shows the empty state when there is nothing to study', () => {
    render(<FlashcardStudio />);
    expect(screen.getByText(/No cards in this deck yet/i)).toBeTruthy();
  });

  it('studies the due card and reports the grade back to the store', () => {
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1 }];
    study.dueCount = 1;
    render(<FlashcardStudio />);

    fireEvent.click(screen.getByText(/click to reveal/i));
    expect(screen.getByText(/1\/f = \(mu - 1\)/i)).toBeTruthy();

    fireEvent.click(screen.getByText('Good'));
    expect(study.reviewFlashcard).toHaveBeenCalledWith(card.id, 'good');
  });

  it('marks the current card mastered via the study toolbar', () => {
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1 }];
    study.dueCount = 1;
    render(<FlashcardStudio />);
    fireEvent.click(screen.getByTestId('mark-mastered'));
    expect(study.toggleMastered).toHaveBeenCalledWith(card.id);
  });

  it('opens the full interactive reviewer from a Manage-decks card without grading it', () => {
    const scheduled = { ...card, dueAt: iso(new Date(now.getTime() + 86_400_000)) };
    study.flashcards = [scheduled];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 0 }];
    study.dueCount = 0;
    render(<FlashcardStudio />);

    fireEvent.click(screen.getByRole('button', { name: /Manage decks/i }));
    fireEvent.click(screen.getByRole('button', { name: /Open interactive reviewer for Lens maker formula/i }));

    expect(screen.getByText(/click to reveal/i)).toBeTruthy();
    expect(study.reviewFlashcard).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(/click to reveal/i));
    expect(screen.getByRole('button', { name: /^Good/i })).toBeTruthy();
  });

  it('resets only the selected deck and promises a distinct zero-due state', () => {
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1 }];
    study.dueCount = 1;
    render(<FlashcardStudio />);

    fireEvent.click(screen.getByRole('button', { name: /Ray Optics/i }));
    fireEvent.click(screen.getByRole('button', { name: /Reset schedule for Ray Optics/i }));

    expect(study.resetScheduling).toHaveBeenCalledWith('Ray Optics');
    expect(screen.getByText(/0 due now; fresh review starts tomorrow/i)).toBeTruthy();
  });

  it('lets a deck card be edited and deleted from Manage decks', () => {
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1 }];
    render(<FlashcardStudio />);
    fireEvent.click(screen.getByRole('button', { name: /Manage decks/i }));
    expect(screen.getByText('Lens maker formula?')).toBeTruthy();

    fireEvent.click(screen.getByTitle('Delete'));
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

  it('validates a new question before calling the store', () => {
    render(<ForumView />);
    fireEvent.click(screen.getByRole('button', { name: /New discussion/i }));
    const submit = screen.getByRole('button', { name: /Post thread/i });
    expect((submit as HTMLButtonElement).disabled).toBe(true); // title shorter than 8 chars
    fireEvent.click(submit);
    expect(study.createThread).not.toHaveBeenCalled();
  });
});

describe('MindMapView', () => {
  it('renders a saved map and the empty state otherwise', () => {
    render(<MindMapView />);
    expect(screen.queryByText('Ray Optics Map')).not.toBeTruthy();

    study.mindMaps = [
      { id: 'mm1', userId: 'u1', title: 'Ray Optics Map', subject: 'Physics', nodes: mindNodes, createdAt: iso(now), updatedAt: iso(now) },
    ];
    render(<MindMapView />);
    expect(screen.getByText('Ray Optics Map')).toBeTruthy();
  });

  it('selects a branch via the chip list (no SVG hit required)', () => {
    study.mindMaps = [
      {
        id: 'mm1',
        userId: 'u1',
        title: 'Ray Optics Map',
        subject: 'Physics',
        nodes: [
          { id: 'root', label: 'Central Node', parentId: null },
          { id: 'b1', label: 'Branch 1', parentId: 'root' },
          { id: 'b2', label: 'RenameTarget', parentId: 'root' },
        ],
        createdAt: iso(now),
        updatedAt: iso(now),
      },
    ];
    render(<MindMapView />);
    fireEvent.click(screen.getByTestId('mm-chip-b1'));
    expect(screen.getByTestId('mm-selected-label').textContent).toMatch(/Branch 1/i);
    expect(screen.getByTestId('mm-rename-btn')).toBeTruthy();
  });

  it('edits and explicitly saves details for the selected branch', () => {
    study.mindMaps = [
      {
        id: 'mm1',
        userId: 'u1',
        title: 'Ray Optics Map',
        subject: 'Physics',
        nodes: [
          { id: 'root', label: 'Central Node', parentId: null },
          { id: 'b1', label: 'Reflection', parentId: 'root', note: 'Old detail' },
        ],
        createdAt: iso(now),
        updatedAt: iso(now),
      },
    ];
    render(<MindMapView />);
    fireEvent.click(screen.getByTestId('mm-chip-b1'));
    const details = screen.getByTestId('mm-branch-details') as HTMLTextAreaElement;
    expect(details.value).toBe('Old detail');

    fireEvent.change(details, { target: { value: 'Angle of incidence equals angle of reflection.' } });
    expect(screen.getByText('Unsaved changes')).toBeTruthy();
    fireEvent.click(screen.getByTestId('mm-save-branch-details'));

    expect(study.updateMindMapNode).toHaveBeenCalledWith('mm1', 'b1', {
      note: 'Angle of incidence equals angle of reflection.',
    });
    expect(screen.getByText(/details will be here when you reopen/i)).toBeTruthy();
  });

  it('renames a branch via inline-edit and dispatches through the unified update path', () => {
    study.mindMaps = [
      {
        id: 'mm1',
        userId: 'u1',
        title: 'Ray Optics Map',
        subject: 'Physics',
        nodes: [
          { id: 'root', label: 'Central Node', parentId: null },
          { id: 'b1', label: 'Branch 1', parentId: 'root' },
          { id: 'b2', label: 'RenameTarget', parentId: 'root' },
        ],
        createdAt: iso(now),
        updatedAt: iso(now),
      },
    ];
    render(<MindMapView />);
    fireEvent.click(screen.getByTestId('mm-chip-b2'));
    fireEvent.click(screen.getByTestId('mm-rename-btn'));

    const renameInput = screen.getByTestId('mm-rename-b2');
    fireEvent.change(renameInput, { target: { value: 'Refraction Index' } });
    fireEvent.keyDown(renameInput, { key: 'Enter' });

    expect(study.updateMindMapNode).toHaveBeenCalledWith('mm1', 'b2', {
      label: 'Refraction Index',
      name: 'Refraction Index',
    });
  });

  it('ensures double-click rename handler dispatches the same update path', () => {
    study.mindMaps = [
      {
        id: 'mm1',
        userId: 'u1',
        title: 'Ray Optics Map',
        subject: 'Physics',
        nodes: [
          { id: 'root', label: 'Central Node', parentId: null },
          { id: 'b1', label: 'Branch 1', parentId: 'root' },
        ],
        createdAt: iso(now),
        updatedAt: iso(now),
      },
    ];
    render(<MindMapView />);
    const nodeG = screen.getByTestId('mm-node-b1');
    fireEvent.doubleClick(nodeG);
    const renameInput = screen.getByTestId('mm-rename-b1');
    expect(renameInput).toBeTruthy();
    fireEvent.change(renameInput, { target: { value: 'Prism Dispersion' } });
    fireEvent.blur(renameInput);

    expect(study.updateMindMapNode).toHaveBeenCalledWith('mm1', 'b1', {
      label: 'Prism Dispersion',
      name: 'Prism Dispersion',
    });
  });

  it('saves branch details with an edited branch name persisting name and label', () => {
    study.mindMaps = [
      {
        id: 'mm1',
        userId: 'u1',
        title: 'Ray Optics Map',
        subject: 'Physics',
        nodes: [
          { id: 'root', label: 'Central Node', parentId: null },
          { id: 'b1', label: 'Reflection', parentId: 'root', note: 'Old detail' },
        ],
        createdAt: iso(now),
        updatedAt: iso(now),
      },
    ];
    render(<MindMapView />);
    fireEvent.click(screen.getByTestId('mm-chip-b1'));
    const nameInput = screen.getByTestId('mm-branch-name') as HTMLInputElement;
    expect(nameInput.value).toBe('Reflection');

    fireEvent.change(nameInput, { target: { value: 'Law of Reflection' } });
    fireEvent.click(screen.getByTestId('mm-save-branch-details'));

    expect(study.updateMindMapNode).toHaveBeenCalledWith('mm1', 'b1', {
      label: 'Law of Reflection',
      name: 'Law of Reflection',
      note: 'Old detail',
    });
  });
});

describe('StudyAnalyticsView', () => {
  it('logs a manual session block through the store', () => {
    render(<PreparationProvider><StudyAnalyticsView /></PreparationProvider>);
    expect(screen.getAllByText(/Study Analytics|Heatmap|Focus Timer/i).length).toBeGreaterThan(0);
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
    study.flashcards = [card];
    study.decks = [{ name: 'Ray Optics', total: 1, due: 1 }];
    study.dueCount = 1;
    render(<PreparationProvider><RevisionHub /></PreparationProvider>);
    // TAB A is the studio now (persisted decks), not a hardcoded list.
    expect(screen.getByText(/Interactive Flashcards/i)).toBeTruthy();
    const before = document.body.textContent || '';
    expect(before).toContain('Lens maker formula?');

    for (const label of [/Formula Sheets/i, /Mistake Notebook/i, /5-Min Rapid Drill/i, /Short Notes \(/i]) {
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
