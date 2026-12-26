import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ChatChannel,
  Flashcard,
  ForumReply,
  ForumThread,
  Question,
  ReviewGrade,
  StudyGroup,
  StudySession,
  FriendEntry,
  UserRole,
} from '../types';
import { useApp } from './AppContext';
import { fetchStudyGroupsRemote, createStudyGroupRemote, manageStudyGroupRemote, joinStudyGroup, deleteRow, fetchCollection, upsertCollection, findProfileBySchoolConnectId } from '../services/dataService';
import { CLASSMATE_DIRECTORY } from '../data/mockData';
import { getStorageMode } from '../lib/config';
import { isValidIdFormat } from '../lib/validate';
import { isDemoUser, stripDemoRecords } from '../lib/userScope';
import { demoAppData } from '../lib/demoLocalStore';
import { generateStudyContent } from '../services/aiService';
import {
  dayKey,
  isDue,
  makeFriendRowId,
  makeJoinCode,
  resetCardSchedule,
  scheduleCard,
  sessionFromAttempt,
  sortFriends,
} from '../lib/studyKit';
import { AI_UNAVAILABLE, forViewer } from '../lib/userFacingError';
import { subscribeToSyncRecovery } from '../lib/syncRecovery';

/**
 * StudyContext — the state behind the study-layer features:
 * flashcards (spaced repetition), mind maps, time tracking, friends,
 * study groups and the discussion forum.
 *
 * It deliberately keeps AppContext.tsx (tests / auth / chat core) untouched and
 * mirrors its persistence contract exactly:
 *
 *   • demo session   → shared `sc_<key>` localStorage bucket
 *   • real account   → per-user `sc_<key>_<uid>` bucket (never a shared key)
 *   • Supabase mode  → the same rows are written through to a table and read
 *                      back on hydration, so a phone and a laptop agree.
 *
 * Anything a real account owns is pushed through `stripDemoRecords()` before it
 * can be uploaded, so nobody's data is seeded into somebody else's.
 */

export const MAX_CARDS_TOTAL = 1500;
const MAX_SESSIONS_KEPT = 1200;

interface FocusState {
  status: 'idle' | 'running' | 'paused';
  /** ms epoch when the current run segment started. */
  startedAt: number | null;
  /** seconds banked before the last pause. */
  elapsedBeforePause: number;
  targetMinutes: number;
  subject?: Flashcard['subject'];
  topic: string;
}

const IDLE_FOCUS: FocusState = { status: 'idle', startedAt: null, elapsedBeforePause: 0, targetMinutes: 25, topic: '' };

interface StudyContextType {
  // ---- Flashcards ----
  flashcards: Flashcard[];
  decks: { name: string; total: number; due: number; mastered: number }[];
  dueCount: number;
  /** False while this account's cards are still being fetched from the backend (always true in local mode). */
  cardsHydrated: boolean;
  addFlashcard: (input: {
    front: string;
    back: string;
    deck?: string;
    subject?: Flashcard['subject'];
    formula?: string;
    difficulty?: Flashcard['difficulty'];
  }) => Flashcard | null;
  updateFlashcard: (id: string, patch: Partial<Flashcard>) => void;
  deleteFlashcard: (id: string) => void;
  /** `null` when the id is unknown; otherwise the scheduling the card just got. */
  reviewFlashcard: (id: string, grade: ReviewGrade) => { intervalDays: number; dueAt: string } | null;
  undoLastReview: () => boolean;
  canUndo: boolean;
  toggleMastered: (id: string) => void;
  /** Reset only `deck` when supplied; "All"/undefined resets every deck. */
  resetScheduling: (deck?: string) => void;
  importQuestionAsCard: (question: Question, deck?: string) => boolean;
  /**
   * Adds ready-made library cards (chapter decks built from the bundled study
   * material) under `deck`. Ids are deterministic per user + card key, so
   * importing the same deck twice never duplicates. Returns how many were
   * added, how many already existed and how many did not fit under the cap.
   */
  importLibraryCards: (
    cards: { key: string; front: string; back: string; formula?: string; subject: Flashcard['subject']; difficulty: Flashcard['difficulty'] }[],
    deck: string,
    deckId: string
  ) => { added: number; existing: number; skipped: number };
  generateCardsWithAI: (topic: string, subject: Flashcard['subject'], deck?: string) => Promise<{ ok: boolean; added: number; message: string }>;


  // ---- Time tracking ----
  studySessions: StudySession[];
  allSessions: StudySession[];
  logSession: (input: { minutes: number; subject?: StudySession['subject']; topic?: string; source?: StudySession['source']; at?: Date }) => void;
  deleteSession: (id: string) => void;
  focus: FocusState;
  startFocus: (input: { minutes: number; topic: string; subject?: Flashcard['subject'] }) => void;
  pauseFocus: () => void;
  resumeFocus: () => void;
  stopFocus: (opts?: { discard?: boolean }) => number;

  // ---- Friends ----
  friendRows: FriendEntry[];
  friends: FriendEntry[];
  incomingRequests: FriendEntry[];
  outgoingRequests: FriendEntry[];
  sendFriendRequest: (schoolConnectId: string, displayName?: string) => Promise<{ ok: boolean; message: string }>;
  acceptFriendRequest: (rowId: string) => void;
  declineFriendRequest: (rowId: string) => void;
  removeFriend: (rowId: string) => void;
  messageFriend: (rowId: string) => Promise<string | null>;

  // ---- Study groups ----
  studyGroups: StudyGroup[];
  /**
   * Groups visible for browsing: my own plus other users' PUBLIC groups found
   * by scanning on-device buckets (local mode). In Supabase mode this equals
   * `studyGroups` (the server already returns every visible group).
   */
  discoverableGroups: StudyGroup[];
  createGroup: (input: { name: string; subject: StudyGroup['subject']; description: string; isPrivate: boolean; targetExam?: string }) => Promise<StudyGroup>;
  joinGroupByCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  leaveGroup: (groupId: string) => Promise<void>;
  deleteGroup: (groupId: string) => Promise<void>;
  removeGroupMember: (groupId: string, memberId: string) => Promise<void>;
  postGroupAnnouncement: (groupId: string, text: string) => Promise<void>;
  openGroupChat: (groupId: string) => void;

  // ---- Discussion forum ----
  forumThreads: ForumThread[];
  createThread: (input: { title: string; body: string; category: ForumThread['category']; tags: string[] }) => ForumThread;
  replyToThread: (threadId: string, text: string) => void;
  upvoteThread: (threadId: string) => void;
  upvoteReply: (threadId: string, replyId: string) => void;
  acceptReply: (threadId: string, replyId: string) => void;
  deleteThread: (threadId: string) => void;
  registerThreadView: (threadId: string) => void;
}

const StudyContext = createContext<StudyContextType | undefined>(undefined);

export const useStudy = () => {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within a StudyProvider');
  return ctx;
};

/**
 * Same store, but tolerant of a missing provider — for screens whose core job
 * is not study data (the PYQ explorer only offers "save as flashcard") and that
 * are also rendered on their own in tests / embeds.
 */
export const useStudyOptional = (): StudyContextType | null => useContext(StudyContext) ?? null;

/** Curated, subject-agnostic starter cards — reference content, not anyone's progress. */
const STARTER_CARDS: Omit<Flashcard, 'id' | 'userId' | 'dueAt' | 'intervalDays' | 'repetitions' | 'ease' | 'lapses' | 'mastered' | 'createdAt'>[] = [
  { deck: 'Starter Deck', subject: 'Physics', front: 'Lens Maker’s Formula — and what happens to a convex lens when μ_med > μ_lens?', back: '1/f = (μ_lens/μ_med − 1)(1/R₁ − 1/R₂). When the medium is denser than the lens the bracket goes negative, so a convex lens behaves as a diverging lens.', formula: '1/f = (μ₂/μ₁ − 1)(1/R₁ − 1/R₂)', difficulty: 'High Yield', isPublic: true },
  { deck: 'Starter Deck', subject: 'Physics', front: 'Critical angle condition and formula', back: 'Light must travel from a denser to a rarer medium; at the critical angle the refracted ray grazes the interface.', formula: 'sin C = 1/μ', difficulty: 'Frequently Asked', isPublic: true },
  { deck: 'Starter Deck', subject: 'Chemistry', front: 'Which aldehydes reduce Fehling’s solution but not benzaldehyde?', back: 'Only aliphatic aldehydes. Fehling is a milder oxidiser than Tollens, so aromatic aldehydes (resonance-stabilised −CHO) give no red Cu₂O precipitate.', difficulty: 'Tricky Concept', isPublic: true },
  { deck: 'Starter Deck', subject: 'Mathematics', front: 'State King’s Property of definite integrals', back: '∫ₐᵇ f(x)dx = ∫ₐᵇ f(a+b−x)dx. Reach for it whenever the denominator mixes sin x and cos x, or the bounds are symmetric.', formula: '∫ₐᵇ f(x)dx = ∫ₐᵇ f(a+b−x)dx', difficulty: 'High Yield', isPublic: true },
  { deck: 'Starter Deck', subject: 'Biology', front: 'Mendel’s Law of Independent Assortment — the ratio and the exception', back: 'Alleles of different genes segregate independently → 9:3:3:1 in F₂. Exception: genes linked on the same chromosome (Morgan’s Drosophila work).', formula: 'Dihybrid F₂ = 9:3:3:1', difficulty: 'Frequently Asked', isPublic: true },
  { deck: 'Starter Deck', subject: 'Chemistry', front: 'CFSE for an octahedral complex', back: 'CFSE = (−0.4·n(t₂g) + 0.6·n(eg))Δ₀ + mP. Strong-field ligands (CN⁻, CO) enlarge Δ₀ and push the complex low-spin.', formula: 'CFSE = (−0.4p + 0.6q)Δₒ + mP', difficulty: 'High Yield', isPublic: true },
];

const nowIso = () => new Date().toISOString();
const rid = (prefix: string) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/**
 * Starter flashcards originally repeated `fc_starter_0..5` for every account.
 * Since `flashcards.id` is a global primary key, account B's first sync collided
 * with account A's starter rows. Scope those deterministic ids to the auth uid
 * and transparently migrate/dedupe existing local/server copies while keeping
 * whichever copy has the latest review progress.
 */
function scopeStarterCardIds(rows: Flashcard[], userId: string): Flashcard[] {
  const byId = new Map<string, Flashcard>();
  for (const row of rows) {
    const legacy = row.userId === userId ? /^fc_starter_(\d+)$/.exec(row.id) : null;
    const next = legacy ? { ...row, id: `fc_starter_${userId}_${legacy[1]}` } : row;
    const prior = byId.get(next.id);
    const progressAt = (card: Flashcard) => String(card.lastReviewedAt || card.createdAt || '');
    if (!prior || progressAt(next) >= progressAt(prior)) byId.set(next.id, next);
  }
  return Array.from(byId.values());
}

/**
 * LOCAL-mode cross-account group buckets (H11).
 *
 * Study groups persist per account (`sc_studyGroups_<uid>`; demo sessions
 * share `sc_studyGroups`), so a code issued by another user on the same device
 * used to be unfindable: joining only searched the joiner's own state and
 * "browse public" only listed their own groups. These helpers scan every
 * on-device group bucket so same-device codes work.
 */
interface ScannedGroupBucket {
  key: string;
  groups: StudyGroup[];
}

function readGroupBucket(key: string): StudyGroup[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as StudyGroup[]).filter(
      (g): g is StudyGroup => !!g && typeof g.id === 'string' && typeof g.joinCode === 'string' && Array.isArray(g.memberIds)
    );
  } catch {
    return [];
  }
}

function scanLocalGroupBuckets(ownKey: string): ScannedGroupBucket[] {
  const out: ScannedGroupBucket[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('sc_studyGroups') || key === ownKey) continue;
      const groups = readGroupBucket(key);
      if (groups.length) out.push({ key, groups });
    }
  } catch {
    /* ignore — worst case only our own groups show */
  }
  return out;
}

/**
 * Apply `patch` to every OTHER bucket's copy of a group (joiners hold copies
 * in their own buckets). Returning null drops that copy. Keeps rosters and
 * member counts honest after leave/delete instead of letting copies rot.
 */
function patchGroupAcrossLocalBuckets(
  ownKey: string,
  groupId: string,
  patch: (g: StudyGroup) => StudyGroup | null
): void {
  for (const bucket of scanLocalGroupBuckets(ownKey)) {
    if (!bucket.groups.some((g) => g.id === groupId)) continue;
    const next = bucket.groups.flatMap((g) => {
      if (g.id !== groupId) return [g];
      const patched = patch(g);
      return patched ? [patched] : [];
    });
    try {
      localStorage.setItem(bucket.key, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }
}

export const StudyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentUser,
    currentExam,
    testAttempts,
    channels,
    addPeerChatByUniqueId,
    setActiveChannelId,
    setCurrentView,
    addChannel,
    syncStudyGroupChannel,
  } = useApp();

  const uid = currentUser.id;
  // Used by the account reload and write guards: never write the previous
  // account’s friend rows into the new account before its cache is loaded.
  const lastUid = useRef<string>(uid);

  // --- persistence helpers (same contract as AppContext) ---
  const storageKey = useCallback((key: string) => (isDemoUser(currentUser) ? key : `${key}_${currentUser.id}`), [currentUser]);
  const loadLocal = useCallback(<T,>(key: string, fallback: T): T => {
    try {
      const raw = localStorage.getItem(`sc_${key}`);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }, []);
  const saveLocal = useCallback((key: string, data: unknown) => {
    try {
      localStorage.setItem(`sc_${key}`, JSON.stringify(data));
    } catch {
      /* quota / private mode — the app keeps working from memory */
    }
  }, []);

  // ---------------------------------------------------------------- Flashcards
  const seedCards = useCallback((): Flashcard[] => {
    const stamp = nowIso();
    return STARTER_CARDS.map((c, i) => ({
      ...c,
      id: `fc_starter_${uid}_${i}`,
      userId: uid,
      dueAt: null,
      intervalDays: 0,
      repetitions: 0,
      ease: 2.5,
      lapses: 0,
      mastered: false,
      createdAt: stamp,
    }));
  }, [uid]);

  const [flashcards, setFlashcards] = useState<Flashcard[]>(() =>
    scopeStarterCardIds(loadLocal<Flashcard[]>(storageKey('flashcards'), seedCards()), uid)
  );
  // Undo snapshots live in a ref, and `canUndo` is the only piece React renders
  // from them. A review has to be undoable from the very next keystroke, i.e.
  // before a re-render, so this cannot be plain state.
  const undoRef = useRef<{ id: string; snapshot: Flashcard }[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  // ------------------------------------------------------------ Time tracking
  const [studySessions, setStudySessions] = useState<StudySession[]>(() => loadLocal<StudySession[]>(storageKey('studySessions'), []));
  const [focus, setFocus] = useState<FocusState>(() => {
    const stored = loadLocal<FocusState | null>(isDemoUser(currentUser) ? 'focusTimer' : `focusTimer_${currentUser.id}`, null);
    // A timer that was running when the tab closed is resumed, not silently lost.
    return stored && stored.status !== 'idle' ? stored : IDLE_FOCUS;
  });

  // ------------------------------------------------------------------ Friends
  const [friendRows, setFriendRows] = useState<FriendEntry[]>(() => loadLocal<FriendEntry[]>(storageKey('friends'), []));

  // -------------------------------------------------------------- Study groups
  const [studyGroups, setStudyGroups] = useState<StudyGroup[]>(() => getStorageMode() === 'supabase' && !isDemoUser(currentUser) ? [] : loadLocal<StudyGroup[]>(storageKey('studyGroups'), []));
  const groupMutationVersion = useRef(0);
  const groupSnapshot = useRef(studyGroups);
  groupSnapshot.current = studyGroups;
  const syncGroupChannelRef = useRef(syncStudyGroupChannel);
  syncGroupChannelRef.current = syncStudyGroupChannel;

  // -------------------------------------------------------------------- Forum
  const [forumThreads, setForumThreads] = useState<ForumThread[]>(() => loadLocal<ForumThread[]>(storageKey('forumThreads'), []));

  /**
   * THE DEMO SCHOOL'S STUDY HISTORY.
   *
   * Same bug as the app shell: these five buckets were read from the device
   * keys, which a production build never seeds — so a demo visitor saw an empty
   * study heatmap, zero flashcards, no friends, no groups and an empty forum
   * while the demo school held a full twelve-week history. Runs whenever the
   * persona changes (a lens switch is a new persona), and never for a real
   * account.
   */
  useEffect(() => {
    if (!isDemoUser(currentUser)) return;
    const demo = demoAppData();
    if (!demo) return;
    commitCards(scopeStarterCardIds(demo.flashcards as unknown as Flashcard[], uid));
    commitSessions(demo.studySessions as unknown as StudySession[]);
    setFriendRows(demo.friends as unknown as FriendEntry[]);
    setStudyGroups(demo.studyGroups as unknown as StudyGroup[]);
    setForumThreads(demo.forumThreads as unknown as ForumThread[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id]);

  // A hydration or an account switch can replace a bucket wholesale; re-sync the
  // mirrors so the next action reads what is really on screen.
  useEffect(() => {
    flashcardsRef.current = flashcards;
  }, [flashcards]);
  useEffect(() => {
    sessionsRef.current = studySessions;
  }, [studySessions]);
  useEffect(() => {
    focusRef.current = focus;
  }, [focus]);

  /**
   * `flashcardsRef` / `sessionsRef` / `focusRef` mirror the three buckets that
   * actions both read and write, and every write goes through the `commit*`
   * helpers below so the ref is current inside the same tick.
   *
   * Why not just read `prev` inside a `setState` updater? Because an updater runs
   * during the render that follows the event, so anything a caller wants to
   * RETURN (the created card, "was it a duplicate?", minutes banked) is still
   * unset at the time it is read. Under React's batching that made
   * `addFlashcard()`/`importQuestionAsCard()` report failure for cards they had
   * actually saved, `undoLastReview()` answer `false` while `canUndo` was true,
   * and `stopFocus()` hand back 0 minutes after logging a real session. It also
   * put one `setState` inside another updater, which StrictMode double-invokes —
   * that is how a single review could push two undo entries and a stopped timer
   * could log its session twice.
   */
  const flashcardsRef = useRef<Flashcard[]>(flashcards);
  const sessionsRef = useRef<StudySession[]>(studySessions);
  const focusRef = useRef<FocusState>(focus);
  const commitCards = useCallback((next: Flashcard[]) => {
    flashcardsRef.current = next;
    setFlashcards(next);
  }, []);
  const commitSessions = useCallback((next: StudySession[]) => {
    sessionsRef.current = next.slice(0, MAX_SESSIONS_KEPT);
    setStudySessions(sessionsRef.current);
  }, []);
  const commitFocus = useCallback((next: FocusState) => {
    focusRef.current = next;
    setFocus(next);
  }, []);

  // --------------------------------------------------- write-through to local
  useEffect(() => saveLocal(storageKey('flashcards'), stripDemoRecords(flashcards, currentUser)), [flashcards, storageKey, currentUser, saveLocal]);
  useEffect(() => saveLocal(storageKey('studySessions'), stripDemoRecords(studySessions, currentUser)), [studySessions, storageKey, currentUser, saveLocal]);
  useEffect(() => { if (lastUid.current === uid) saveLocal(storageKey('friends'), friendRows); }, [friendRows, storageKey, saveLocal, uid]);
  useEffect(() => { if (lastUid.current === uid) saveLocal(storageKey('studyGroups'), stripDemoRecords(studyGroups, currentUser)); }, [studyGroups, storageKey, currentUser, saveLocal, uid]);
  useEffect(() => saveLocal(storageKey('forumThreads'), stripDemoRecords(forumThreads, currentUser)), [forumThreads, storageKey, currentUser, saveLocal]);
  useEffect(() => saveLocal(storageKey('focusTimer'), focus), [focus, storageKey, saveLocal]);

  // ------------------------------------------------ write-through to Supabase
  useEffect(() => {
    if (currentUser.profileHydrationPending) return;
    upsertCollection('flashcards', stripDemoRecords(flashcards, currentUser) as unknown as Record<string, unknown>[]);
  }, [flashcards, currentUser]);
  useEffect(() => {
    if (currentUser.profileHydrationPending) return;
    upsertCollection('studySessions', stripDemoRecords(studySessions, currentUser) as unknown as Record<string, unknown>[]);
  }, [studySessions, currentUser]);
  useEffect(() => {
    if (currentUser.profileHydrationPending || lastUid.current !== uid) return;
    upsertCollection('friends', friendRows as unknown as Record<string, unknown>[]);
  }, [friendRows, currentUser]);
  // Group writes are explicit server operations, never a stale whole-roster upsert.
  useEffect(() => {
    if (currentUser.profileHydrationPending) return;
    /**
     * AUTHOR-ONLY — and that is the whole story of the permanent sync banner.
     *
     * `forum_threads_update` (migrations 015 → 022) is
     * `USING (user_id = auth.uid()::text)`. This effect used to also send every
     * thread the account had replied to or upvoted, so the first upvote on a
     * classmate's thread produced a guaranteed RLS rejection on EVERY boot /
     * focus retry: `recordCollectionError('forum_threads', …)`, an unlabelled
     * table in the banner ("some of your data"), and a Retry button that could
     * never succeed because the same local row was still queued.
     *
     * Replies and votes on someone else's thread need a server-side RPC (the
     * browser cannot rewrite another author's row); until that lands they stay
     * on this device. Sending them is not "trying harder" — it is a known 42501.
     */
    const writable = stripDemoRecords(forumThreads, currentUser).filter(
      (t) => t.userId === uid
    );
    upsertCollection('forumThreads', writable as unknown as Record<string, unknown>[]);
  }, [forumThreads, currentUser, uid]);

  // ------------------------------------------------------------- hydration
  const hydratedFor = useRef<string>('');
  const [hydratedUid, setHydratedUid] = useState<string>(() => (getStorageMode() === 'supabase' ? '' : uid));
  // Retry counter driven by the shared recovery signal (`refreshSyncErrors`,
  // automatic backoff, reconnect). Without it, an error raised HERE survived the
  // banner's Retry: the effect only ran once per uid, so "retry" re-read
  // AppContext's collections and nothing else.
  const [syncNonce, setSyncNonce] = useState(0);
  useEffect(() => subscribeToSyncRecovery(() => setSyncNonce((n) => n + 1)), []);
  const cardsHydrated = getStorageMode() !== 'supabase' || hydratedUid === uid;
  useEffect(() => {
    if (getStorageMode() !== 'supabase') return;
    const hydrationKey = `${uid}:${syncNonce}`;
    if (hydratedFor.current === hydrationKey) return;
    hydratedFor.current = hydrationKey;
    let cancelled = false;

    const groupReadVersion = groupMutationVersion.current;
    (async () => {
      try {
        const [cardsDb, sessDb, friendsA, friendsB, groupsDb, threadsDb] = await Promise.all([
          fetchCollection<Flashcard>('flashcards', { user_id: uid }),
          fetchCollection<StudySession>('studySessions', { user_id: uid }),
          fetchCollection<FriendEntry>('friends', { user_id: uid }),
          fetchCollection<FriendEntry>('friends', { friend_id: uid }),
          isDemoUser(currentUser) ? fetchCollection<StudyGroup>('studyGroups') : fetchStudyGroupsRemote().catch(() => null),
          fetchCollection<ForumThread>('forumThreads'),
        ]);
        if (cancelled) return;
        const scoped = (rows: any[]) => stripDemoRecords(Array.isArray(rows) ? rows : [], currentUser);
        /**
         * The server copy wins for every id it returned, but rows this device
         * still holds (a session recorded offline, or one the account-mismatch
         * guard is holding back — "Holding 5 studySessions row(s) on this
         * device") must survive hydration. Replacing the list outright deleted
         * exactly the rows that had not managed to sync yet.
         */
        const mergeById = <T extends { id?: string }>(prev: T[], server: T[]): T[] => {
          const serverIds = new Set(server.map((row) => row?.id).filter(Boolean));
          const keep = prev.filter((row) => row?.id && !serverIds.has(row.id));
          return keep.length ? [...server, ...keep] : server;
        };
        // Written through the commit helpers so the refs those actions read
        // inside the same tick stay in step with the state.
        if (cardsDb.length) {
          commitCards(mergeById(flashcardsRef.current, scopeStarterCardIds(scoped(cardsDb), uid)));
        }
        if (sessDb.length) {
          commitSessions(mergeById(sessionsRef.current, scoped(sessDb)));
        }
        // A friendship is one row per side: mine (user_id = me) plus any request
        // somebody else filed against me (friend_id = me).
        const merged = [...scoped(friendsA), ...scoped(friendsB).filter((r) => r.userId !== uid)];
        const dedup = new Map<string, FriendEntry>();
        for (const r of merged) if (r?.id && !dedup.has(r.id)) dedup.set(r.id, r);
        if (merged.length) setFriendRows(Array.from(dedup.values()));
        if (groupsDb && groupReadVersion === groupMutationVersion.current && (!isDemoUser(currentUser) || groupsDb.length)) setStudyGroups(scoped(groupsDb));
        if (threadsDb.length) setForumThreads(scoped(threadsDb));
      } catch {
        /* localStorage remains the render cache; sync is best-effort */
      } finally {
        if (!cancelled) setHydratedUid(uid);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, syncNonce]);

  /**
   * Re-load every study bucket when the signed-in account changes.
   *
   * The `useState` initializers only run once, so after a sign-out → sign-in (or
   * a demo role switch) the provider would keep serving the previous account's
   * cards, maps, sessions and friends from memory. Same class of bug the core
   * AppContext isolates for tests and bookmarks.
   */
  useEffect(() => {
    if (lastUid.current === uid) return;
    lastUid.current = uid;
    if (getStorageMode() === 'supabase') hydratedFor.current = '';
    const demo = isDemoUser(currentUser);
    /**
     * A DEMO PERSONA HYDRATES FROM THE DEMO SCHOOL — NOT FROM THE DEVICE.
     *
     * The effect above ("the demo school's study history") already seeds
     * flashcards, sessions, friends, groups and forum threads from
     * `demoAppData()` in this very commit. Reloading the device bucket here
     * would run after it, in the SAME commit, and overwrite that seed with the
     * empty shared key — which is exactly why a demo visitor saw a full
     * school in the store and an empty forum, zero friends and no groups on
     * screen. When the store has data for this persona, skip the reload.
     */
    if (demo && demoAppData()) return;
    const k = (name: string) => (demo ? name : `${name}_${uid}`);
    setFlashcards(scopeStarterCardIds(loadLocal<Flashcard[]>(k('flashcards'), seedCards()), uid));
    setStudySessions(loadLocal<StudySession[]>(k('studySessions'), []));
    setFriendRows(loadLocal<FriendEntry[]>(k('friends'), []));
    setStudyGroups(getStorageMode() === 'supabase' && !demo ? [] : loadLocal<StudyGroup[]>(k('studyGroups'), []));
    setForumThreads(loadLocal<ForumThread[]>(k('forumThreads'), []));
    undoRef.current = [];
    setCanUndo(false);
  }, [uid]);

  /* ===================== FLASHCARD ACTIONS ===================== */

  const addFlashcard: StudyContextType['addFlashcard'] = useCallback(
    (input) => {
      const front = (input.front || '').trim();
      const back = (input.back || '').trim();
      if (!front || !back) return null;
      const prev = flashcardsRef.current;
      if (prev.length >= MAX_CARDS_TOTAL) return null;
      const created: Flashcard = {
        id: rid('fc'),
        userId: uid,
        deck: (input.deck || 'General').trim().slice(0, 60) || 'General',
        subject: input.subject || 'General',
        front: front.slice(0, 600),
        back: back.slice(0, 2000),
        formula: input.formula?.slice(0, 300) || undefined,
        examTag: currentExam,
        difficulty: input.difficulty || 'High Yield',
        dueAt: null,
        intervalDays: 0,
        repetitions: 0,
        ease: 2.5,
        lapses: 0,
        mastered: false,
        createdAt: nowIso(),
      };
      commitCards([created, ...prev]);
      return created;
    },
    [uid, currentExam, commitCards]
  );

  const updateFlashcard = useCallback(
    (id: string, patch: Partial<Flashcard>) => {
      commitCards(flashcardsRef.current.map((c) => (c.id === id ? { ...c, ...patch, id: c.id, userId: c.userId } : c)));
    },
    [commitCards]
  );

  const deleteFlashcard = useCallback(
    (id: string) => {
      commitCards(flashcardsRef.current.filter((c) => c.id !== id));
      // The study tables have no `deleted_at`, so removing a row locally is not
      // enough: it would be re-read from Postgres on the next load.
      void deleteRow('flashcards', id);
    },
    [commitCards]
  );

  /**
   * Grade a card. Returns the scheduling it was given, so callers can show a
   * truthful "next review in X days" instead of a guess.
   */
  const reviewFlashcard = useCallback(
    (id: string, grade: ReviewGrade): { intervalDays: number; dueAt: string } | null => {
      const prev = flashcardsRef.current;
      const target = prev.find((c) => c.id === id);
      if (!target) return null;
      const next = scheduleCard(target, grade);
      commitCards(prev.map((c) => (c.id === id ? { ...c, ...next } : c)));
      undoRef.current = [{ id, snapshot: target }, ...undoRef.current].slice(0, 20);
      setCanUndo(true);

      // Reviewing is studying: log the effort so the heatmap is not a lie. One
      // 5-minute block per window, not one per card.
      if (grade !== 'again') {
        const recent = sessionsRef.current.some(
          (sess) => sess.source === 'revision' && sess.day === dayKey() && Date.now() - new Date(sess.startedAt).getTime() < 5 * 60_000
        );
        if (!recent) {
          const at = new Date();
          commitSessions([
            {
              id: rid('ss'),
              userId: uid,
              day: dayKey(at),
              startHour: at.getHours(),
              weekday: at.getDay(),
              minutes: 5,
              subject: 'General',
              topic: 'Flashcard revision',
              source: 'revision',
              startedAt: at.toISOString(),
            },
            ...sessionsRef.current,
          ]);
        }
      }
      return { intervalDays: next.intervalDays, dueAt: next.dueAt };
    },
    [uid, commitCards, commitSessions]
  );

  const undoLastReview = useCallback(() => {
    const [head, ...rest] = undoRef.current;
    if (!head) return false;
    undoRef.current = rest;
    setCanUndo(rest.length > 0);
    commitCards(flashcardsRef.current.map((c) => (c.id === head.id ? head.snapshot : c)));
    return true;
  }, [commitCards]);

  /**
   * Toggle the mastered flag. Marking mastered also pulls the card out of the
   * due queue immediately (dueAt pushed a year out) so the studio's due count,
   * progress bar and "Card X of Y" update on the same click — not only after a
   * separate grade. Unmarking restores a due-now state so the card can re-enter
   * the queue without waiting for a schedule rebuild.
   */
  const toggleMastered = useCallback(
    (id: string) =>
      commitCards(
        flashcardsRef.current.map((c) => {
          if (c.id !== id) return c;
          const mastered = !c.mastered;
          if (mastered) {
            return {
              ...c,
              mastered: true,
              dueAt: new Date(Date.now() + 365 * 86_400_000).toISOString(),
              intervalDays: Math.max(c.intervalDays || 0, 30),
              lastReviewedAt: nowIso(),
            };
          }
          return { ...c, mastered: false, dueAt: null, intervalDays: 0 };
        })
      ),
    [commitCards]
  );

  const resetScheduling = useCallback((deck?: string) => {
    const selectedDeck = (deck || '').trim();
    const resetAll = !selectedDeck || selectedDeck === 'All';
    const now = new Date();
    commitCards(
      flashcardsRef.current.map((c) =>
        resetAll || c.deck === selectedDeck ? resetCardSchedule(c, now) : c
      )
    );
    undoRef.current = [];
    setCanUndo(false);
  }, [commitCards]);

  /**
   * Turn a bookmarked PYQ into a card. `false` means "you already have it" — the
   * answer has to be decided here, not after a re-render, because the bookmark
   * queue counts the return value to report how many cards it just made.
   */
  const importQuestionAsCard = useCallback(
    (question: Question, deck?: string) => {
      if (!question?.id) return false;
      const prev = flashcardsRef.current;
      if (prev.some((c) => c.sourceQuestionId === question.id)) return false;
      if (prev.length >= MAX_CARDS_TOTAL) return false;
      const correct = question.options?.[question.correctOptionIndex] ?? '';
      const created: Flashcard = {
        id: rid('fc'),
        userId: uid,
        deck: deck || question.chapter || 'PYQ Bookmarks',
        subject: (question.subject as Flashcard['subject']) || 'General',
        front: question.questionText.slice(0, 600),
        back: `Correct option: ${correct}\n\n${(question.explanation || '').slice(0, 1500)}`,
        formula: question.formulaUsed?.slice(0, 300),
        examTag: `${question.examType} ${question.year}`,
        difficulty:
          question.difficulty === 'Easy' ? 'Frequently Asked' : question.difficulty === 'Medium' ? 'High Yield' : 'Tricky Concept',
        dueAt: null,
        intervalDays: 0,
        repetitions: 0,
        ease: 2.5,
        lapses: 0,
        mastered: false,
        sourceQuestionId: question.id,
        createdAt: nowIso(),
      };
      commitCards([created, ...prev]);
      return true;
    },
    [uid, commitCards]
  );

  const importLibraryCards: StudyContextType['importLibraryCards'] = useCallback(
    (cards, deck, deckId) => {
      const prev = flashcardsRef.current;
      const have = new Set(prev.map((c) => c.id));
      const deckName = (deck || 'General').trim().slice(0, 60) || 'General';
      const room = Math.max(0, MAX_CARDS_TOTAL - prev.length);
      const fresh: Flashcard[] = [];
      let existing = 0;
      for (const card of cards) {
        const id = `fc_lib_${uid}_${deckId}_${card.key}`;
        if (have.has(id)) {
          existing += 1;
          continue;
        }
        if (fresh.length >= room) break;
        const front = (card.front || '').trim();
        const back = (card.back || '').trim();
        if (!front || !back) continue;
        have.add(id);
        fresh.push({
          id,
          userId: uid,
          deck: deckName,
          subject: card.subject || 'General',
          front: front.slice(0, 600),
          back: back.slice(0, 2000),
          formula: card.formula?.slice(0, 300) || undefined,
          examTag: currentExam,
          difficulty: card.difficulty || 'High Yield',
          dueAt: null,
          intervalDays: 0,
          repetitions: 0,
          ease: 2.5,
          lapses: 0,
          mastered: false,
          createdAt: nowIso(),
        });
      }
      if (fresh.length) commitCards([...fresh, ...prev]);
      const skipped = Math.max(0, cards.length - existing - fresh.length);
      return { added: fresh.length, existing, skipped };
    },
    [uid, currentExam, commitCards]
  );

  const generateCardsWithAI = useCallback<StudyContextType['generateCardsWithAI']>(
    async (topic, subject, deck) => {
      // Default to 10 cards — matches the "10-card revision deck" students ask for
      // in the mentor and Revision Hub AI generator.
      const res = await generateStudyContent({ topic, subject, examType: currentExam, count: 10, kind: 'flashcards' });
      if (!res.ok) {
        return {
          ok: false,
          added: 0,
          message:
            res.reason === 'no-provider'
              ? forViewer(
                  'AI provider not configured — set GROQ_API_KEY, GEMINI_API_KEY, NVIDIA_API_KEY or FREEAI_API_KEY in .env, restart the server, then try again.',
                  AI_UNAVAILABLE
                )
              : res.error || 'Nothing came back. Try a narrower topic.',
        };
      }
      let added = 0;
      for (const card of res.flashcards) {
        const created = addFlashcard({
          front: card.front,
          back: card.back,
          formula: card.formula,
          deck: deck || topic,
          subject,
          difficulty: card.difficulty,
        });
        if (created) added += 1;
      }
      return { ok: true, added, message: added ? `Added ${added} card${added === 1 ? '' : 's'} to ${deck || topic}.` : 'No usable cards in that response.' };
    },
    [addFlashcard, currentExam, commitCards]
  );


  /* ======================= TIME TRACKING ======================= */

  const logSession = useCallback<StudyContextType['logSession']>(
    (input) => {
      const minutes = Math.round(Number(input.minutes) || 0);
      if (minutes <= 0) return;
      const at = input.at || new Date();
      commitSessions([
        {
          id: rid('ss'),
          userId: uid,
          day: dayKey(at),
          startHour: at.getHours(),
          weekday: at.getDay(),
          minutes: Math.min(minutes, 600),
          subject: input.subject || 'General',
          topic: (input.topic || '').slice(0, 120) || 'Focus session',
          source: input.source || 'manual',
          startedAt: at.toISOString(),
        },
        ...sessionsRef.current,
      ]);
    },
    [uid, commitSessions]
  );

  const deleteSession = useCallback(
    (id: string) => {
      commitSessions(sessionsRef.current.filter((s) => s.id !== id));
      void deleteRow('studySessions', id);
    },
    [commitSessions]
  );

  const startFocus = useCallback(
    (input: { minutes: number; topic: string; subject?: Flashcard['subject'] }) => {
      commitFocus({
        status: 'running',
        startedAt: Date.now(),
        elapsedBeforePause: 0,
        targetMinutes: Math.min(Math.max(Math.round(input.minutes) || 25, 1), 240),
        topic: (input.topic || '').slice(0, 120) || 'Focus session',
        subject: input.subject || 'General',
      });
    },
    [commitFocus]
  );

  const pauseFocus = useCallback(() => {
    const prev = focusRef.current;
    if (prev.status !== 'running') return;
    commitFocus({
      ...prev,
      status: 'paused',
      elapsedBeforePause: prev.elapsedBeforePause + Math.floor((Date.now() - (prev.startedAt || Date.now())) / 1000),
      startedAt: null,
    });
  }, [commitFocus]);

  const resumeFocus = useCallback(() => {
    const prev = focusRef.current;
    if (prev.status === 'paused') commitFocus({ ...prev, status: 'running', startedAt: Date.now() });
  }, [commitFocus]);

  /**
   * Stop the clock, bank the elapsed time as a study session, return minutes.
   * The return value is what the UI says out loud ("Logged 47 minutes"), so it is
   * computed here rather than left to a render that has not happened yet.
   */
  const stopFocus = useCallback(
    (opts?: { discard?: boolean }) => {
      const prev = focusRef.current;
      const live =
        prev.status === 'running'
          ? prev.elapsedBeforePause + Math.floor((Date.now() - (prev.startedAt || Date.now())) / 1000)
          : prev.elapsedBeforePause;
      const minutes = Math.round(live / 60);
      if (!opts?.discard && minutes > 0) {
        const at = new Date();
        commitSessions([
          {
            id: rid('ss'),
            userId: uid,
            day: dayKey(at),
            startHour: at.getHours(),
            weekday: at.getDay(),
            minutes,
            subject: prev.subject || 'General',
            topic: prev.topic || 'Focus session',
            source: 'focus-timer',
            startedAt: at.toISOString(),
          },
          ...sessionsRef.current,
        ]);
      }
      commitFocus(IDLE_FOCUS);
      return minutes;
    },
    [uid, commitFocus, commitSessions]
  );

  // CBT attempts are already timed — surface them as sessions without storing
  // a second copy, so the heatmap counts exams even if the timer was never used.
  const attemptSessions = useMemo<StudySession[]>(() => {
    const out: StudySession[] = [];
    for (const att of testAttempts || []) {
      const s = sessionFromAttempt(att);
      if (s) out.push(s);
    }
    return out;
  }, [testAttempts]);

  const allSessions = useMemo(() => {
    const seen = new Set<string>();
    const merged: StudySession[] = [];
    for (const s of [...(studySessions || []), ...attemptSessions]) {
      const key = s.id || `${s.day}-${s.minutes}-${s.topic}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (s && s.day && s.minutes > 0) merged.push(s);
    }
    return merged.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  }, [studySessions, attemptSessions]);

  /* =========================== FRIENDS =========================== */

  const friends = useMemo(() => sortFriends(friendRows.filter((r) => r.status === 'friends')), [friendRows]);
  const incomingRequests = useMemo(() => friendRows.filter((r) => r.status === 'incoming'), [friendRows]);
  const outgoingRequests = useMemo(() => friendRows.filter((r) => r.status === 'outgoing'), [friendRows]);

  /**
   * Send a friend request.
   *
   * Supabase mode: the counterpart's inbox is genuinely written — a mirrored row
   * keyed by their id (`<them>--<me>`, status `incoming`) goes into the same
   * table, so the request shows up on their device the next time they load.
   *
   * Local/demo mode: there is no second account to write to. Ids that exist in the
   * seeded class directory resolve to a real profile and are added straight away
   * (a demo classmate is a fixture, not a person who can accept); anything else is
   * recorded as `outgoing` and stays pending, which is the honest state.
   */
  const sendFriendRequest = useCallback<StudyContextType['sendFriendRequest']>(
    async (schoolConnectId, displayName) => {
      const code = String(schoolConnectId || '').trim().toUpperCase();
      if (!isValidIdFormat(code)) {
        return { ok: false, message: 'Use the full School-Connect ID, e.g. SC-STU-4821.' };
      }
      const myCode = (currentUser.schoolConnectId || '').trim().toUpperCase();
      if (code === myCode) return { ok: false, message: 'That is your own ID.' };
      if (friendRows.some((r) => r.friendSchoolConnectId === code)) {
        return { ok: false, message: 'Already in your friends or requests list.' };
      }

      const stamp = nowIso();
      // The seeded class directory only answers inside a DEMO session. Left
      // ungated it short-circuited the backend lookup for real accounts too:
      // `directory ? null : findProfileBySchoolConnectId(...)` meant a real user
      // whose typed ID collided with a fixture never queried Supabase at all, and
      // the request was filed against the fixture's id/name/avatar — so the actual
      // person never received it. Real IDs are minted from the same
      // `SC-STU-1000..9999` space, so collisions are a matter of when, not if.
      const directory = isDemoUser(currentUser)
        ? CLASSMATE_DIRECTORY.find((cm) => cm.schoolConnectId === code)
        : undefined;
      const remote = directory ? null : await findProfileBySchoolConnectId(code);

      if (!directory && !remote && getStorageMode() === 'supabase') {
        return { ok: false, message: `No account found with ID ${code}. Ask your classmate for the ID on their profile.` };
      }

      const name = (directory?.name || remote?.name || displayName || code).trim().slice(0, 60);
      const avatar = directory?.avatar || remote?.avatar || '';
      const role = (remote?.role as UserRole) || 'student';
      const isMutualNow = Boolean(directory) && getStorageMode() !== 'supabase';

      const mine: FriendEntry = {
        id: makeFriendRowId(uid, code),
        userId: uid,
        friendId: remote?.id || directory?.id || code,
        friendName: name,
        friendSchoolConnectId: code,
        friendRole: role,
        friendAvatar: avatar,
        status: isMutualNow ? 'friends' : 'outgoing',
        requestedAt: stamp,
        since: isMutualNow ? stamp : undefined,
      };
      setFriendRows((prev) => [mine, ...prev]);

      // Mirrored row for the other side (only meaningful with a real backend).
      if (getStorageMode() === 'supabase' && remote?.id) {
        const theirs: FriendEntry = {
          id: makeFriendRowId(remote.id, uid),
          userId: remote.id,
          friendId: uid,
          friendName: currentUser.name || 'Classmate',
          friendSchoolConnectId: myCode,
          friendRole: currentUser.role,
          friendAvatar: currentUser.avatar,
          status: 'incoming',
          requestedAt: stamp,
        };
        void upsertCollection('friends', [theirs as unknown as Record<string, unknown>]);
        return { ok: true, message: `Request sent to ${name}. They will see it under Friends → Requests.` };
      }

      return {
        ok: true,
        message: isMutualNow
          ? `${name} added — you can message them now.`
          : `Request for ${code} queued. They see it once they sign in with the same backend.`,
      };
    },
    [currentUser, friendRows, uid]
  );

  const acceptFriendRequest = useCallback((rowId: string) => {
    const row = friendRows.find((r) => r.id === rowId);
    if (!row) return;
    setFriendRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, status: 'friends', since: nowIso() } : r)));

    // Tell the requester their offer was accepted (mirrored row, best effort).
    void upsertCollection('friends', [
      {
        id: makeFriendRowId(row.friendId, uid),
        userId: row.friendId,
        friendId: uid,
        friendName: currentUser.name || 'Classmate',
        friendSchoolConnectId: currentUser.schoolConnectId || '',
        friendRole: currentUser.role,
        friendAvatar: currentUser.avatar,
        status: 'friends',
        requestedAt: row.requestedAt,
        since: nowIso(),
      } as unknown as Record<string, unknown>,
    ]);

    // Opening the peer channel here means "friends" and "chat" are one system,
    // not two lists that never meet.
    void addPeerChatByUniqueId(row.friendSchoolConnectId).then((link) => {
      if (link?.channelId) {
        setFriendRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, channelId: link.channelId } : r)));
      }
    }).catch(() => {
      // Chat linking is best-effort here; the friendship itself is already saved.
    });
  }, [addPeerChatByUniqueId, currentUser, friendRows, uid]);

  // A friendship is stored as two mirrored rows, one per side. Dropping only the
  // row in front of me left the other side listing me as a friend — and because
  // hydration also reads rows where I am the *target*, my own removal would undo
  // itself on the next load. So both sides go together.
  const dropFriendPair = useCallback(
    (rowId: string) => {
      const row = friendRows.find((r) => r.id === rowId);
      setFriendRows((prev) =>
        prev.filter((r) => r.id !== rowId && !(row && r.userId === row.friendId && r.friendId === uid))
      );
      if (row) {
        void deleteRow('friends', row.id);
        void deleteRow('friends', makeFriendRowId(row.friendId, uid));
      }
    },
    [friendRows, uid]
  );

  const declineFriendRequest = useCallback((rowId: string) => dropFriendPair(rowId), [dropFriendPair]);

  const removeFriend = useCallback((rowId: string) => dropFriendPair(rowId), [dropFriendPair]);

  const messageFriend = useCallback<StudyContextType['messageFriend']>(
    async (rowId) => {
      const row = friendRows.find((r) => r.id === rowId);
      if (!row) return null;
      if (row.channelId && channels.some((c) => c.id === row.channelId)) {
        setActiveChannelId(row.channelId);
        setCurrentView('doubt-chat');
        return row.channelId;
      }
      const link = await addPeerChatByUniqueId(row.friendSchoolConnectId);
      if (link?.channelId) {
        setActiveChannelId(link.channelId);
        setCurrentView('doubt-chat');
        setFriendRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, channelId: link.channelId } : r)));
        return link.channelId;
      }
      return null;
    },
    [addPeerChatByUniqueId, channels, setCurrentView, setActiveChannelId, friendRows]
  );

  // Other local-mode tabs update this account's group bucket on join/leave.
  useEffect(() => {
    if (getStorageMode() === 'supabase' && !isDemoUser(currentUser)) return;
    const ownKey = `sc_${storageKey('studyGroups')}`;
    const onStorage = (event: StorageEvent) => {
      if (event.key === ownKey) setStudyGroups(readGroupBucket(ownKey));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [uid, storageKey, currentUser.id]);

  // Refresh membership while the page is open; revoked access should not leave
  // a stale private group/chat visible until the next full reload.
  useEffect(() => {
    if (getStorageMode() !== 'supabase' || isDemoUser(currentUser)) return;
    let cancelled = false;
    const refresh = async () => {
      const version = groupMutationVersion.current;
      try {
        const rows = await fetchStudyGroupsRemote();
        if (cancelled || lastUid.current !== uid || version !== groupMutationVersion.current) return;
        const list = stripDemoRecords(rows, currentUser);
        const old = groupSnapshot.current;
        for (const previous of old) {
          if (previous.userId !== uid && !(previous.memberIds || []).includes(uid)) continue;
          const next = list.find(g => g.id === previous.id);
          if (!next || (next.userId !== uid && !(next.memberIds || []).includes(uid))) syncGroupChannelRef.current(previous.id, null, previous.channelId);
          else if (JSON.stringify(previous.memberIds) !== JSON.stringify(next.memberIds)) syncGroupChannelRef.current(previous.id, next.memberIds, previous.channelId);
        }
        if (JSON.stringify(old) !== JSON.stringify(list)) setStudyGroups(list);
      } catch { /* Keep current state on connection failure; server remains authoritative. */ }
    };
    const onFocus = () => { void refresh(); };
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 30000);
    return () => { cancelled = true; window.removeEventListener('focus', onFocus); window.clearInterval(interval); };
  }, [uid, currentUser.id]);

  /* ========================= STUDY GROUPS ========================= */

  const createGroup = useCallback<StudyContextType['createGroup']>(
    async (input) => {
      const name = (input.name || '').trim().slice(0, 60);
      if (!name) throw new Error('A group needs a name.');
      const group: StudyGroup = {
        id: rid('grp'),
        userId: uid,
        name,
        subject: input.subject || 'General',
        description: (input.description || '').trim().slice(0, 400),
        joinCode: makeJoinCode(`${uid}-${name}-${Date.now()}-${globalThis.crypto?.randomUUID?.() || Math.random()}`),
        isPrivate: Boolean(input.isPrivate),
        memberIds: [uid],
        members: [{ id: uid, name: currentUser.name || 'You', avatar: currentUser.avatar, role: currentUser.role }],
        announcements: [],
        targetExam: (input.targetExam || currentExam) as StudyGroup['targetExam'],
        createdAt: nowIso(),
      };
      groupMutationVersion.current++;
      const saved = getStorageMode() === 'supabase' && !isDemoUser(currentUser) ? await createStudyGroupRemote(group) : group;
      if (lastUid.current !== uid) throw new Error('Account changed. Please reopen groups.');
      setStudyGroups((prev) => [saved, ...prev]);
      return saved;
    },
    [uid, currentUser, currentExam]
  );

  const joinGroupByCode = useCallback<StudyContextType['joinGroupByCode']>(
    async (code) => {
      groupMutationVersion.current++;
      const wanted = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
      if (wanted.length !== 6) return { ok: false, message: 'Join codes are exactly 6 characters.' };
      if (getStorageMode() === 'supabase' && !isDemoUser(currentUser)) {
        try {
          const joined = await joinStudyGroup(wanted);
          if (lastUid.current !== uid) return { ok: false, message: 'Account changed. Please reopen your groups.' };
          syncStudyGroupChannel(joined.id, joined.memberIds, joined.channelId);
          setStudyGroups((prev) => [joined, ...prev.filter((g) => g.id !== joined.id)]);
          return { ok: true, message: `Joined “${joined.name}”.` };
        } catch (error) {
          return { ok: false, message: 'Could not join the group. Check the code and your connection, then retry.' };
        }
      }
      // Local-mode scans read other users' buckets off localStorage; a corrupt
      // bucket used to throw straight out of the click handler, so Join looked
      // like a dead button.
      try {
        const me = { id: uid, name: currentUser.name || 'You', avatar: currentUser.avatar, role: currentUser.role };
        const group = studyGroups.find((g) => (g.joinCode || '').toUpperCase() === wanted);
        if (group) {
          if ((group.memberIds || []).includes(uid)) return { ok: false, message: 'You are already in this group.' };
          const joined: StudyGroup = {
            ...group,
            memberIds: [...group.memberIds, uid],
            members: [...(group.members || []), me],
          };
          syncStudyGroupChannel(group.id, joined.memberIds, joined.channelId);
          setStudyGroups((prev) => prev.map((g) => (g.id === group.id ? joined : g)));
          patchGroupAcrossLocalBuckets(`sc_${storageKey('studyGroups')}`, group.id, () => joined);
          return { ok: true, message: `Joined “${group.name}”.` };
        }
        // ---- LOCAL-mode cross-bucket join (H11) ----
        // The code may belong to another user's group on this same device —
        // scan their buckets. Membership is written into the OWNER's bucket
        // (or the owner never sees the new member) and a copy is kept locally.
        const ownKey = `sc_${storageKey('studyGroups')}`;
        for (const bucket of scanLocalGroupBuckets(ownKey)) {
          const found = bucket.groups.find((g) => (g.joinCode || '').toUpperCase() === wanted);
          if (!found) continue;
          if ((found.memberIds || []).includes(uid)) {
            // On the roster but not in my list (I removed it locally before) —
            // re-adopt it instead of erroring.
            setStudyGroups((prev) => (prev.some((g) => g.id === found.id) ? prev : [found, ...prev]));
            return { ok: true, message: `Rejoined “${found.name}”.` };
          }
          const joined: StudyGroup = {
            ...found,
            memberIds: [...found.memberIds, uid],
            members: [...(found.members || []), me],
          };
          try {
            const ownerGroups = readGroupBucket(bucket.key).map((g) => (g.id === found.id ? joined : g));
            localStorage.setItem(bucket.key, JSON.stringify(ownerGroups));
          } catch {
            return { ok: false, message: 'Could not save the membership on this device. Try again.' };
          }
          syncStudyGroupChannel(found.id, joined.memberIds, joined.channelId);
          patchGroupAcrossLocalBuckets(ownKey, found.id, () => joined);
          setStudyGroups((prev) => [joined, ...prev]);
          return { ok: true, message: `Joined “${found.name}”.` };
        }
        return { ok: false, message: 'No group with that code on this device. Codes are shown on the group card.' };
      } catch {
        return { ok: false, message: 'Could not read the saved groups on this device. Retry.' };
      }
    },
    [studyGroups, uid, currentUser, storageKey, syncStudyGroupChannel]
  );

  const isRemoteGroup = getStorageMode() === 'supabase' && !isDemoUser(currentUser);
  const changeGroup = useCallback(async (groupId: string, action: 'leave'|'remove'|'delete', memberId?: string) => {
    const group = studyGroups.find(g => g.id === groupId);
    if (!group) throw new Error('Group not found. Refresh and try again.');
    if (action === 'leave' && (group.userId === uid || !group.memberIds.includes(uid))) throw new Error('Only members can leave; the owner can delete the group.');
    if ((action === 'delete' || action === 'remove') && group.userId !== uid) throw new Error('Only the group owner can do this.');
    if (action === 'remove' && (!memberId || memberId === uid || !group.memberIds.includes(memberId))) throw new Error('Member not found.');
    groupMutationVersion.current++;
    let updated: StudyGroup | null = null;
    const target = action === 'leave' ? uid : memberId;
    if (isRemoteGroup) {
      updated = await manageStudyGroupRemote(groupId, action, memberId);
      if (lastUid.current !== uid) throw new Error('Account changed. Please reopen groups.');
    } else if (action !== 'delete') {
      updated = { ...group, memberIds: group.memberIds.filter(id => id !== target), members: (group.members || []).filter(m => m.id !== target) };
    }
    syncStudyGroupChannel(groupId, action === 'delete' ? null : updated?.memberIds || null, group.channelId);
    setStudyGroups(prev => action === 'delete' || action === 'leave' ? prev.filter(g => g.id !== groupId) : prev.map(g => g.id === groupId ? updated! : g));
    if (!isRemoteGroup) {
      patchGroupAcrossLocalBuckets(`sc_${storageKey('studyGroups')}`, groupId, g => {
        if (action === 'delete') return null;
        return { ...g, memberIds:g.memberIds.filter(id => id !== target), members:(g.members || []).filter(m => m.id !== target) };
      });
      if (action === 'remove' && target) {
        const targetKey = `sc_studyGroups_${target}`;
        const rows = readGroupBucket(targetKey).filter(g => g.id !== groupId);
        localStorage.setItem(targetKey, JSON.stringify(rows));
      }
    }
  }, [studyGroups, uid, storageKey, isRemoteGroup, syncStudyGroupChannel]);
  const leaveGroup = useCallback((id:string) => changeGroup(id, 'leave'), [changeGroup]);
  const deleteGroup = useCallback((id:string) => changeGroup(id, 'delete'), [changeGroup]);
  const removeGroupMember = useCallback((id:string, memberId:string) => changeGroup(id, 'remove', memberId), [changeGroup]);

  /**
   * Browsable groups (H11): my own plus other users' PUBLIC groups from
   * on-device buckets (local mode). Private groups stay code-only. Recomputed
   * on mount and whenever my own list changes.
   */
  const discoverableGroups = useMemo(() => {
    if (isRemoteGroup) return studyGroups;
    const seen = new Set(studyGroups.map((g) => g.id));
    const extra: StudyGroup[] = [];
    for (const bucket of scanLocalGroupBuckets(`sc_${storageKey('studyGroups')}`)) {
      for (const g of bucket.groups) {
        if (g.isPrivate || seen.has(g.id)) continue;
        seen.add(g.id);
        extra.push(g);
      }
    }
    return [...studyGroups, ...extra];
  }, [studyGroups, storageKey, isRemoteGroup]);

  const postGroupAnnouncement = useCallback(async (groupId: string, text: string) => {
    const body = text.trim().slice(0, 500);
    const group = studyGroups.find(g => g.id === groupId);
    if (!body || !group || group.userId !== uid) throw new Error('Only the owner can post a non-empty announcement.');
    groupMutationVersion.current++;
    const updated = isRemoteGroup
      ? await manageStudyGroupRemote(groupId, 'announce', undefined, body)
      : { ...group, announcements: [{ id:rid('ann'), text:body, authorName:currentUser.name || 'You', at:nowIso() }, ...(group.announcements || [])].slice(0,40) };
    if (!updated || lastUid.current !== uid) throw new Error('Account changed. Please reopen groups.');
    setStudyGroups(prev => prev.map(g => g.id === groupId ? updated : g));
    if (!isRemoteGroup) patchGroupAcrossLocalBuckets(`sc_${storageKey('studyGroups')}`, groupId, g => ({ ...g, announcements:updated.announcements }));
  }, [studyGroups, uid, currentUser.name, isRemoteGroup, storageKey]);

  /**
   * A group's chat is a real channel: it is created once, remembered on the
   * group, and every later click re-uses it so the history is never forked.
   */
  const openGroupChat = useCallback(
    (groupId: string) => {
      const group = studyGroups.find((g) => g.id === groupId);
      if (!group || !(group.memberIds || []).includes(uid)) return;
      if (group.channelId && channels.some((c) => c.id === group.channelId)) {
        setActiveChannelId(group.channelId);
        setCurrentView('doubt-chat');
        return;
      }
      const channelId = `ch_grp_${group.id}`;
      const channel: ChatChannel = {
        id: channelId,
        type: 'class_group',
        title: group.name,
        subtitle: `${group.members.length} members • ${group.subject}`,
        subject: group.subject === 'General' ? undefined : group.subject,
        standardClass: currentUser.standardClass,
        batchName: group.name,
        classId: group.id,
        moderatorId: group.userId,
        moderatorName: group.members.find(m => m.id === group.userId)?.name || 'Group owner',
        // Migration 021: a class group belongs to its creator's school. Without
        // this the channel has no school and no teacher's staff filter can claim
        // it — the group would be invisible to staff instead of scoped to them.
        institutionId: currentUser.institutionId,
        participantIds: group.memberIds,
        avatar: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=150&auto=format&fit=crop&q=80',
        lastMessage: 'Group created — say hello 👋',
        lastMessageTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        unreadCount: 0,
        isPinned: false,
      };
      // AppContext owns `channels`; this is the one place a channel is added, so
      // go through the setter it exposes for it.
      addChannel(channel);
      setActiveChannelId(channelId);
      setCurrentView('doubt-chat');
      setStudyGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, channelId } : g)));
    },
    [studyGroups, channels, currentUser, setActiveChannelId, setCurrentView, addChannel]
  );

  /* ============================ FORUM ============================ */

  const createThread = useCallback<StudyContextType['createThread']>(
    (input) => {
      const thread: ForumThread = {
        id: rid('th'),
        userId: uid,
        title: (input.title || 'Untitled discussion').trim().slice(0, 160),
        body: (input.body || '').trim().slice(0, 4000),
        category: input.category || 'General',
        tags: (input.tags || []).map((t) => t.trim().replace(/^#/, '')).filter(Boolean).slice(0, 5),
        authorName: currentUser.name || 'Student',
        authorRole: currentUser.role,
        authorAvatar: currentUser.avatar,
        createdAt: nowIso(),
        upvotes: [],
        views: 0,
        replies: [],
      };
      setForumThreads((prev) => [thread, ...prev]);
      return thread;
    },
    [uid, currentUser]
  );

  const replyToThread = useCallback(
    (threadId: string, text: string) => {
      const body = text.trim().slice(0, 4000);
      if (!body) return;
      const reply: ForumReply = {
        id: rid('rp'),
        threadId,
        authorId: uid,
        authorName: currentUser.name || 'Student',
        authorRole: currentUser.role,
        authorAvatar: currentUser.avatar,
        text: body,
        createdAt: nowIso(),
        upvotes: [],
      };
      setForumThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, replies: [...(t.replies || []), reply] } : t)));
    },
    [uid, currentUser]
  );

  const upvoteThread = useCallback((threadId: string) => {
    setForumThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, upvotes: t.upvotes.includes(uid) ? t.upvotes.filter((u) => u !== uid) : [...t.upvotes, uid] } : t)));
  }, [uid]);

  const upvoteReply = useCallback((threadId: string, replyId: string) => {
    setForumThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              replies: (t.replies || []).map((r) =>
                r.id === replyId
                  ? { ...r, upvotes: r.upvotes.includes(uid) ? r.upvotes.filter((u) => u !== uid) : [...r.upvotes, uid] }
                  : r
              ),
            }
          : t
      )
    );
  }, [uid]);

  const acceptReply = useCallback((threadId: string, replyId: string) => {
    setForumThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId || t.userId !== uid) return t; // only the asker decides
        const already = t.replies.find((r) => r.id === replyId)?.isAcceptedAnswer;
        return {
          ...t,
          isResolved: !already,
          replies: (t.replies || []).map((r) => ({ ...r, isAcceptedAnswer: r.id === replyId ? !already : false })),
        };
      })
    );
  }, [uid]);

  const deleteThread = useCallback((threadId: string) => {
    const thread = forumThreads.find((t) => t.id === threadId);
    setForumThreads((prev) => prev.filter((t) => t.id !== threadId || t.userId !== uid));
    if (thread && thread.userId === uid) void deleteRow('forumThreads', threadId);
  }, [forumThreads, uid]);

  const viewedToday = useRef<Set<string>>(new Set());
  const registerThreadView = useCallback((threadId: string) => {
    if (viewedToday.current.has(threadId)) return; // one view per session, not per re-render
    viewedToday.current.add(threadId);
    setForumThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, views: (t.views || 0) + 1 } : t)));
  }, []);

  /* ========================== derived ========================== */

  const dueCount = useMemo(() => flashcards.filter((c) => isDue(c)).length, [flashcards]);

  const decks = useMemo(() => {
    const byDeck = new Map<string, Flashcard[]>();
    for (const c of flashcards) {
      const key = c.deck || 'General';
      byDeck.set(key, [...(byDeck.get(key) || []), c]);
    }
    return Array.from(byDeck.entries())
      .map(([name, cards]) => ({
        name,
        total: cards.length,
        due: cards.filter((c) => isDue(c)).length,
        mastered: cards.filter((c) => c.mastered).length,
      }))
      .sort((a, b) => b.due - a.due || a.name.localeCompare(b.name));
  }, [flashcards]);

  const value = useMemo<StudyContextType>(
    () => ({
      flashcards,
      decks,
      dueCount,
      cardsHydrated,
      addFlashcard,
      updateFlashcard,
      deleteFlashcard,
      reviewFlashcard,
      undoLastReview,
      canUndo,
      toggleMastered,
      resetScheduling,
      importQuestionAsCard,
      importLibraryCards,
      generateCardsWithAI,
      studySessions,
      allSessions,
      logSession,
      deleteSession,
      focus,
      startFocus,
      pauseFocus,
      resumeFocus,
      stopFocus,
      friendRows,
      friends,
      incomingRequests,
      outgoingRequests,
      sendFriendRequest,
      acceptFriendRequest,
      declineFriendRequest,
      removeFriend,
      messageFriend,
      studyGroups,
      discoverableGroups,
      createGroup,
      joinGroupByCode,
      leaveGroup,
      deleteGroup,
      removeGroupMember,
      postGroupAnnouncement,
      openGroupChat,
      forumThreads,
      createThread,
      replyToThread,
      upvoteThread,
      upvoteReply,
      acceptReply,
      deleteThread,
      registerThreadView,
    }),
    [
      flashcards, decks, dueCount, cardsHydrated, addFlashcard, updateFlashcard, deleteFlashcard, reviewFlashcard, undoLastReview,
      canUndo,
      toggleMastered, resetScheduling, importQuestionAsCard, importLibraryCards, generateCardsWithAI, studySessions,
      allSessions, logSession, deleteSession, focus, startFocus, pauseFocus, resumeFocus, stopFocus, friendRows, friends,
      incomingRequests, outgoingRequests, sendFriendRequest, acceptFriendRequest, declineFriendRequest, removeFriend,
      messageFriend, studyGroups, discoverableGroups, createGroup, joinGroupByCode, leaveGroup, deleteGroup, removeGroupMember, postGroupAnnouncement, openGroupChat,
      forumThreads, createThread, replyToThread, upvoteThread, upvoteReply, acceptReply, deleteThread, registerThreadView,
    ]
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
};
