import { describe, it, expect } from "vitest";
import {
  activityDay,
  dailyActivity,
  questionStats,
  ownAttempts,
  chapterKey,
  matchingQuestions,
  selectQuestions,
  validateTemplate,
  mergePrepRecords,
  attemptKind,
  latestAttempt,
  questionHasKey,
  type PracticeEvent,
  type PrepRecord,
  type TestTemplate,
} from "../preparation";
import { parsePracticeQuestionIds } from "../practiceRequest";
import { ncertPdf } from "../../data/ncertBooks";
import type { Question, TestAttempt, Test } from "../../types";
const q: Question = {
  id: "q1",
  subject: "Physics",
  chapter: "Optics",
  topic: "Lens",
  examType: "JEE Main",
  year: 2025,
  questionText: "Q",
  questionType: "single_correct",
  options: ["a", "b"],
  correctOptionIndex: 0,
  explanation: "a",
  difficulty: "Easy",
  tags: [],
};
const at = "2026-09-20T12:00:00.000Z";
const event: PracticeEvent = {
  questionId: "q1",
  exam: "JEE Main",
  subject: "Physics",
  chapter: "Optics",
  topic: "Lens",
  correct: true,
  answer: 0,
  at,
};
const attempt = {
  id: "a1",
  userId: "u1",
  testId: "t1",
  targetExam: "JEE Main",
  completedAt: at,
  questionResponses: {
    q1: { selectedOption: 0, isCorrect: true },
    q2: { selectedOption: 1, isCorrect: false },
    q3: { isCorrect: false },
  },
} as unknown as TestAttempt;
const template: TestTemplate = {
  name: "Drill",
  exam: "JEE Main",
  subjects: [],
  chapters: [],
  difficulty: "All",
  questionType: "All",
  count: 1,
  minutes: 10,
};
describe("preparation activity", () => {
  it("deduplicates question IDs across direct practice and submitted tests", () => {
    expect(
      dailyActivity([event, event], [attempt], activityDay(at), "JEE Main"),
    ).toEqual({ questions: 2, tests: 1 });
  });
  it("isolates exam and local day and excludes sample attempts", () => {
    expect(
      dailyActivity(
        [event],
        [{ ...attempt, isSample: true }],
        activityDay(at),
        "NEET UG",
      ),
    ).toEqual({ questions: 0, tests: 0 });
    expect(
      dailyActivity([event], [attempt], "2020-01-01", "JEE Main").questions,
    ).toBe(0);
  });
  it("excludes other users and sample scorecards", () => {
    expect(
      ownAttempts(
        [attempt, { ...attempt, userId: "u2" }, { ...attempt, isSample: true }],
        "u1",
      ),
    ).toHaveLength(1);
  });
  it("uses the latest answered verdict, not an unattempted verdict", () => {
    const result = questionStats(
      [q, { ...q, id: "q3" }],
      [{ ...event, correct: false }],
      [{ ...attempt, completedAt: "2026-09-21T12:00:00.000Z" }],
    );
    expect(result).toEqual({
      total: 2,
      attempted: 1,
      accuracy: 100,
      coverage: 50,
    });
  });
  it("empty accuracy is unknown rather than a fabricated zero", () => {
    expect(questionStats([], []).accuracy).toBeNull();
    expect(activityDay("bad")).toBe("");
  });
  it("keeps subjects/exams with identical chapter names separate", () => {
    expect(chapterKey("JEE Main", "Physics", "Optics")).not.toBe(
      chapterKey("NEET UG", "Physics", "Optics"),
    );
  });
});
describe("custom practice", () => {
  it("combines exam, chapter, subject, difficulty and type filters", () => {
    const config = {
      ...template,
      subjects: ["Physics"],
      chapters: [chapterKey("JEE Main", "Physics", "Optics")],
      difficulty: "Easy",
      questionType: "single_correct",
    };
    expect(
      matchingQuestions(
        [q, { ...q, id: "other", examType: "NEET UG" }],
        config,
      ),
    ).toEqual([q]);
  });
  it("builds a NEET test from year, sitting, chapter, topic and text without reading the key", () => {
    const paper = '2022-09-04 | NEET-UG | Re-test';
    const safe = {
      ...q, id: 'neet-1', examType: 'NEET UG', year: 2022, shiftOrSet: paper,
      chapter: 'Optics', topic: 'Lens', questionText: 'Refraction at a lens?',
      questionType: 'mcq', correctOptionIndex: undefined, explanation: undefined,
    } as unknown as Question; // Hosted questions_safe intentionally has no key/solution.
    const filters: TestTemplate = {
      ...template, exam: 'NEET UG', subjects: ['Physics'],
      chapters: [chapterKey('NEET UG', 'Physics', 'Optics')], year: 2022,
      paper, topic: 'Lens', searchText: 'REFRACTION', difficulty: 'Easy',
      questionType: 'single_correct',
    };
    const otherYear = { ...safe, id: 'neet-2', year: 2023 };
    const otherPaper = { ...safe, id: 'neet-3', shiftOrSet: '2022-07-17 | NEET-UG | Main' };
    const otherTopic = { ...safe, id: 'neet-4', topic: 'Reflection' };
    const otherText = { ...safe, id: 'neet-5', questionText: 'Another question?' };
    expect(matchingQuestions([safe, otherYear, otherPaper, otherTopic, otherText], filters).map((row) => row.id)).toEqual(['neet-1']);
    expect(matchingQuestions([safe], { ...filters, year: undefined, paper: undefined, topic: undefined, searchText: undefined })).toEqual([safe]);
  });

  it("draws distinct questions without mutating the bank", () => {
    const bank = [q, q, { ...q, id: "q2" }];
    expect(selectQuestions(bank, 200, () => 0)).toHaveLength(2);
    expect(bank[0]).toBe(q);
  });
  it.each([0, -1, 201, 1.5, NaN])("rejects invalid count %s", (count) => {
    expect(validateTemplate({ ...template, count }, 1000)).toBeTruthy();
  });
  it("validates name, duration and available inventory", () => {
    expect(validateTemplate({ ...template, name: " " }, 10)).toBeTruthy();
    expect(validateTemplate({ ...template, minutes: 361 }, 10)).toBeTruthy();
    expect(validateTemplate({ ...template, yearFrom: 2025, yearTo: 2020 }, 10)).toContain("valid year range");
    expect(validateTemplate(template, 0)).toContain("Only 0");
    expect(validateTemplate(template, 1)).toBeNull();
  });
  it("requires numerical keys for numerical questions", () => {
    expect(
      questionHasKey({
        ...q,
        questionType: "numerical",
        correctOptionIndex: 0,
        numericalAnswer: undefined,
      }),
    ).toBe(false);
    expect(
      questionHasKey({ ...q, questionType: "numerical", numericalAnswer: 0 }),
    ).toBe(true);
  });
  it.each([undefined, [], ["q", "q"], [12], [""], Array(201).fill("q")])(
    "rejects malformed server practice requests",
    (value) => expect(parsePracticeQuestionIds(value)).toBeNull(),
  );
  it("accepts only unique nonempty question IDs", () =>
    expect(parsePracticeQuestionIds(["q1", "q2"])).toEqual(["q1", "q2"]));
  it("classifies practice separately from official papers", () => {
    expect(attemptKind({ ...attempt, testId: "practice_abc" }, [])).toBe(
      "Custom",
    );
    expect(
      attemptKind(attempt, [{ id: "t1", testType: "PYQ Paper" } as Test]),
    ).toBe("PYQ");
    expect(attemptKind(attempt, [])).toBe("Other");
  });
});
describe("persistence and reading", () => {
  const row: PrepRecord = {
    id: "u1:collection:x",
    userId: "u1",
    kind: "collection",
    data: { name: "Saved", questionIds: [] },
    updatedAt: at,
  };
  it("preserves new local edits during a late hydrate, excludes other accounts", () => {
    expect(
      mergePrepRecords(
        [{ ...row, updatedAt: "2026-09-21", data: { deleted: true } }],
        [row, { ...row, id: "foreign", userId: "u2" }],
        "u1",
      ),
    ).toEqual([{ ...row, updatedAt: "2026-09-21", data: { deleted: true } }]);
  });
  it("accepts a newer remote edit", () =>
    expect(
      mergePrepRecords([row], [{ ...row, updatedAt: "2026-09-22" }], "u1")[0]
        .updatedAt,
    ).toBe("2026-09-22"));
  it("generates only allowlisted official NCERT links", () => {
    expect(ncertPdf("leph1", 1)).toBe(
      "https://ncert.nic.in/textbook/pdf/leph101.pdf",
    );
    expect(ncertPdf("https://evil", 1)).toBeNull();
    expect(ncertPdf("leph1", -1)).toBeNull();
    expect(ncertPdf("leph1", 100)).toBeNull();
  });
});

/**
 * "Last Attempted Test Analysis" in the AI panel.
 *
 * `testAttempts` is stored newest-FIRST, so reading `arr[arr.length - 1]` gave
 * the student's very first paper. The card said "you recently completed" and
 * the Diagnose button then analysed a months-old mock.
 */
describe("latestAttempt — the card and the Diagnose button agree", () => {
  const mk = (id: string, completedAt?: string) => ({ id, completedAt });

  it("returns the newest attempt even when the list is oldest-first", () => {
    const list = [
      mk("old", "2026-02-01T10:00:00.000Z"),
      mk("new", "2026-03-01T10:00:00.000Z"),
      mk("mid", "2026-02-15T10:00:00.000Z"),
    ];
    expect(latestAttempt(list)?.id).toBe("new");
  });

  it("is order-independent — newest-first and shuffled lists agree", () => {
    const newestFirst = [
      mk("a", "2026-03-01T10:00:00.000Z"),
      mk("b", "2026-02-01T10:00:00.000Z"),
      mk("c", "2026-01-01T10:00:00.000Z"),
    ];
    const shuffled = [newestFirst[2], newestFirst[0], newestFirst[1]];
    expect(latestAttempt(newestFirst)?.id).toBe("a");
    expect(latestAttempt(shuffled)?.id).toBe("a");
  });

  it("keeps the newest of a parent mirror that flattens several children", () => {
    const mirror = [
      mk("child-1", "2026-03-02T10:00:00.000Z"),
      mk("child-2", "2026-03-09T10:00:00.000Z"),
      mk("child-1-old", "2026-01-09T10:00:00.000Z"),
    ];
    expect(latestAttempt(mirror)?.id).toBe("child-2");
  });

  it("does not let an undated row win, and never returns a bogus empty card", () => {
    expect(latestAttempt([mk("dated", "2026-02-01T10:00:00.000Z"), mk("undated")])?.id).toBe("dated");
    expect(latestAttempt([mk("undated"), mk("also-undated")])?.id).toBe("undated");
    expect(latestAttempt([])).toBeNull();
    expect(latestAttempt(null)).toBeNull();
    expect(latestAttempt(undefined)).toBeNull();
  });
});
