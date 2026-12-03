import { logger } from '../lib/logger';
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useApp } from "./AppContext";
import {
  cachePreparation,
  fetchPreparation,
  loadPreparation,
  savePreparation,
} from "../services/preparationStore";
import { getStorageMode, serverDataPlaneAvailable } from "../lib/config";
import {
  mergePrepRecords,
  questionHasKey,
  type PrepRecord,
  type PracticeEvent,
} from "../lib/preparation";
import type { Question, Test } from "../types";
import { isDemoUser } from "../lib/userScope";
import { localDayKey } from "../lib/dailyGoals";

type Context = {
  demoOnly: boolean;
  storageStatus: "device" | "loading" | "saving" | "synced" | "error";
  rows: PrepRecord[];
  events: PracticeEvent[];
  error: string;
  /** Set when a practice launch could not load question text; shown by <PrepSyncNotice />. */
  practiceError: string;
  clearPracticeError: () => void;
  retry: () => void;
  put: (kind: PrepRecord["kind"], key: string, data: object) => void;
  /** `answer` is one option index, or a set for multi_correct (WBJEE Category III). */
  recordAnswer: (q: Question, answer: number | number[], correct: boolean) => void;
  startPractice: (
    questions: Question[],
    title: string,
    minutes?: number,
    options?: PracticeOptions,
  ) => void;
};
/** Optional labelling for a personal practice test (defaults = chapter drill). */
export interface PracticeOptions {
  testType?: Test["testType"];
  subject?: Test["subject"];
  chapter?: string;
  instructions?: string[];
  difficulty?: Test["difficulty"];
}
const PreparationContext = createContext<Context | null>(null);
export function PreparationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser } = useApp();
  // Keep descendants mounted during sign-in; the store resets synchronously by owner below.
  return (
    <AccountPreparation uid={currentUser.id}>{children}</AccountPreparation>
  );
}
function AccountPreparation({
  uid,
  children,
}: {
  uid: string;
  children: React.ReactNode;
}) {
  const { currentUser, createTest, startCBTTest, isAuthenticated, hydrateQuestions } = useApp();
  // Demo personas are local sandboxes, not the signed-in cloud account.
  const demoOnly = isDemoUser(currentUser);
  const [initial] = useState(() => loadPreparation(uid));
  const [rows, setRows] = useState(initial.rows);
  const rowsRef = useRef(rows);
  const dirty = useRef(new Set(initial.dirty));
  const [error, setError] = useState("");
  const [practiceError, setPracticeError] = useState("");
  const [tick, setTick] = useState(0);
  const [storageStatus, setStorageStatus] = useState<Context["storageStatus"]>(
    !demoOnly && getStorageMode() === "supabase" ? "loading" : "device",
  );
  const [cacheError, setCacheError] = useState("");
  const syncQueue = useRef<Promise<void>>(Promise.resolve());
  const alive = useRef(true);
  const ownerRef = useRef(uid);
  const [owner, setOwner] = useState(uid);
  // React rerenders this component before its children when own state changes
  // during render. No frame can expose the previous account's rows, and the
  // auth form is not remounted midway through its success/OTP flow.
  if (owner !== uid) {
    const next = loadPreparation(uid);
    ownerRef.current = uid;
    rowsRef.current = next.rows;
    dirty.current = new Set(next.dirty);
    setOwner(uid);
    setRows(next.rows);
    setError("");
    setPracticeError("");
    setCacheError("");
    setStorageStatus(!demoOnly && getStorageMode() === "supabase" ? "loading" : "device");
  }
  const retry = () => setTick((v) => v + 1);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const persistCache = () => {
    const saved = cachePreparation(uid, rowsRef.current, [...dirty.current]);
    setCacheError(
      saved
        ? ""
        : "Device storage is full. Pending changes are only in memory; keep this page open and retry after freeing space.",
    );
  };
  const syncError =
    "Cloud sync is unavailable. Pending changes have not been confirmed by the database. Check your connection, session and preparation migration, then retry.";
  useEffect(() => {
    if (!uid || !isAuthenticated || demoOnly || getStorageMode() !== "supabase") return;
    let cancelled = false;
    const active = () =>
      !cancelled && alive.current && ownerRef.current === uid;
    const timer = window.setTimeout(() => {
      // Serialize network jobs: an older save can never land after a newer save
      // from this tab. Database trigger handles competing devices as well.
      syncQueue.current = syncQueue.current
        .catch(() => {})
        .then(async () => {
          if (!active()) return;
          try {
            setStorageStatus("loading");
            const remote = await fetchPreparation(uid);
            if (!active()) return;
            // Read before writing: offline stale snapshots cannot overwrite fresh cloud rows.
            rowsRef.current = mergePrepRecords(rowsRef.current, remote, uid);
            setRows(rowsRef.current);
            persistCache();
            const pending = rowsRef.current.filter((r) =>
              dirty.current.has(r.id),
            );
            if (pending.length) setStorageStatus("saving");
            for (let i = 0; i < pending.length; i += 100) {
              if (!active()) return;
              const batch = pending.slice(i, i + 100);
              const result = await savePreparation(batch);
              if (!active()) return;
              if (
                !result.ok ||
                !result.rows ||
                result.rows.length !== batch.length
              )
                throw new Error("Save not acknowledged");
              for (const sent of batch) {
                const accepted = result.rows.find(
                  (r) => r.id === sent.id && r.userId === uid,
                );
                if (!accepted) throw new Error("Incomplete acknowledgment");
                // Only replace the version sent, not a newer edit made during this request.
                if (
                  rowsRef.current.find((r) => r.id === sent.id)?.updatedAt ===
                  sent.updatedAt
                ) {
                  rowsRef.current = rowsRef.current.map((r) =>
                    r.id === sent.id ? accepted : r,
                  );
                  dirty.current.delete(sent.id);
                }
              }
              setRows(rowsRef.current);
              persistCache();
            }
            if (active()) {
              setError("");
              setStorageStatus(dirty.current.size ? "saving" : "synced");
            }
          } catch {
            if (active()) {
              setError(syncError);
              setStorageStatus("error");
            }
          }
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [uid, tick, isAuthenticated, demoOnly]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "hidden") retry();
    };
    window.addEventListener("online", retry);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const put = (kind: PrepRecord["kind"], key: string, data: object) => {
    if (!alive.current || ownerRef.current !== uid) return;
    const id = `${uid}:${kind}:${key}`;
    const previous = rowsRef.current.find((r) => r.id === id);
    const row: PrepRecord = {
      id,
      userId: uid,
      kind,
      data: { ...data },
      updatedAt: new Date(
        Math.max(Date.now(), Date.parse(previous?.updatedAt || "") + 1 || 0),
      ).toISOString(),
    };
    rowsRef.current = [...rowsRef.current.filter((r) => r.id !== id), row];
    dirty.current.add(id);
    setRows(rowsRef.current);
    if (!demoOnly && getStorageMode() === "supabase") setStorageStatus("saving");
    persistCache();
    retry();
  };
  const recordAnswer = (q: Question, answer: number | number[], correct: boolean) => {
    // First checked answer per question/day; changing an answer after seeing the solution cannot inflate accuracy.
    const key = `${localDayKey()}:${q.id}`;
    if (rowsRef.current.some((r) => r.id === `${uid}:practice:${key}`)) return;
    put("practice", key, {
      questionId: q.id,
      exam: q.examType,
      subject: q.subject,
      chapter: q.chapter,
      topic: q.topic,
      correct,
      answer,
      at: new Date().toISOString(),
    });
  };
  const startPractice = (
    questions: Question[],
    title: string,
    minutes = Math.min(360, Math.max(5, Math.ceil(questions.length * 1.5))),
    options: PracticeOptions = {},
  ) => {
    // 200 is the server's practice-paper ceiling (`parsePracticeQuestionIds`).
    if (!questions.length || questions.length > 200)
      throw new Error("Choose between 1 and 200 questions. For a longer drill, split across topics.");
    if (new Set(questions.map((q) => q.examType)).size !== 1)
      throw new Error("Choose questions from one exam at a time.");
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 360)
      throw new Error("Choose a duration of 1–360 minutes.");
    // Cloud mode hands screens a COMPACT bank (tags only, no text). A drill
    // built from such rows must fetch the question text first — never the
    // answers, which still arrive only via submit / check. Validation above
    // stays synchronous so callers keep their try/catch; the paper opens as
    // soon as the text lands.
    const stubs = questions.filter((q) => !q.questionText);
    if (stubs.length && typeof hydrateQuestions === "function") {
      void hydrateQuestions(questions)
        .then((full) => {
          const ready = full.filter((q) => q.questionText);
          if (!ready.length) {
            // Never launch a paper of blank rows and never fail silently —
            // tell the student (PrepSyncNotice) so they can retry the tap.
            setPracticeError(
              "Question text could not be loaded — check your connection and try again.",
            );
            return;
          }
          setPracticeError("");
          launch(ready, title, minutes, options);
        })
        .catch((err) => {
          logger.warn("practice start failed", err);
          setPracticeError(
            "Question text could not be loaded — check your connection and try again.",
          );
        });
      return;
    }
    launch(questions, title, minutes, options);
  };

  const launch = (
    questions: Question[],
    title: string,
    minutes: number,
    options: PracticeOptions,
  ) => {
    const localOnly = questions.every(questionHasKey);
    if (!localOnly && !serverDataPlaneAvailable())
      throw new Error(
        "These questions need the scoring server. Connect the backend before starting.",
      );
    const test: Test = {
      id: `practice_${crypto.randomUUID()}`,
      title: title.slice(0, 120),
      targetExam: questions[0].examType,
      testType: options.testType || "Chapter Test",
      ...(options.subject ? { subject: options.subject } : {}),
      ...(options.chapter ? { chapter: options.chapter.slice(0, 160) } : {}),
      durationMinutes: minutes,
      totalMarks: questions.length * 4,
      marksPerQuestion: 4,
      negativeMarks: 1,
      questions,
      difficulty: options.difficulty || "Moderate",
      instructions: [
        ...(options.instructions || []).map((line) => line.slice(0, 240)),
        "Personal practice drill, not an official exam or ranked attempt.",
        "+4 correct; −1 incorrect; 0 unattempted.",
      ],
      authorId: currentUser.id,
      authorName: currentUser.name,
      isPublic: false,
      attemptsCount: 0,
      avgScore: 0,
      localOnly,
      practiceQuestionIds: questions.map((q) => q.id),
      createdAt: new Date().toISOString(),
    };
    createTest(test);
    startCBTTest(test);
  };
  return (
    <PreparationContext.Provider
      value={{
        storageStatus,
        demoOnly,
        rows,
        events: rows
          .filter((r) => r.kind === "practice")
          .map((r) => r.data as unknown as PracticeEvent),
        error: cacheError || error,
        practiceError,
        clearPracticeError: () => setPracticeError(""),
        retry: () => {
          persistCache();
          retry();
        },
        put,
        recordAnswer,
        startPractice,
      }}
    >
      {children}
    </PreparationContext.Provider>
  );
}
export function usePreparation() {
  const context = useContext(PreparationContext);
  if (!context) throw new Error("PreparationProvider is required");
  return context;
}
