import { describe, it, expect } from "vitest";
import {
  loadScorablePaper,
  storedQuestionIds,
  canReadPaper,
  isMissingFigureColumn,
} from "../../server/preparationPaper";
const q = (id: string, extra = {}) => ({
  id,
  test_id: null,
  question_type: "single_correct",
  exam_type: "JEE Main",
  correct_option_index: 0,
  options: ["A", "B"],
  ...extra,
});
function db(tables: Record<string, any[]>, fail = ""): any {
  return {
    from: (table: string) => {
      let rows = tables[table] || [];
      let single = false;
      const query: any = {
        select: () => query,
        eq: (key: string, v: any) => {
          rows = rows.filter((r) => r[key] === v);
          return query;
        },
        in: (key: string, v: any[]) => {
          rows = rows.filter((r) => v.includes(r[key]));
          return query;
        },
        is: (key: string, v: any) => {
          rows = rows.filter((r) =>
            v === null ? r[key] == null : r[key] === v,
          );
          return query;
        },
        maybeSingle: () => {
          single = true;
          return query;
        },
        then: (resolve: any) =>
          Promise.resolve({
            data: single ? rows[0] || null : rows,
            error: fail === table ? { message: "offline" } : null,
          }).then(resolve),
      };
      return query;
    },
  };
}
const meta = {
  id: "official",
  is_public: true,
  questions: [{ id: "q2" }, { id: "q1" }],
};
const input = { testId: "official", userId: "student" };
const custom = {
  testId: "practice_11111111-1111-4111-8111-111111111111",
  userId: "student",
  questionIds: ["q1"],
};
describe("server uses the stored paper and real answer keys", () => {
  it("scores selected bank questions without requiring their test_id to be rewritten", async () => {
    const result = await loadScorablePaper(
      db({ tests: [meta], questions: [q("q1"), q("q2")] }),
      null,
      { ...input, questionIds: ["injected"] },
    );
    expect(result.questions.map((q) => q.id)).toEqual(["q2", "q1"]);
  });
  it("still supports legacy test_id papers", async () => {
    const result = await loadScorablePaper(
      db({
        tests: [{ ...meta, questions: [] }],
        questions: [q("q1", { test_id: "official" })],
      }),
      null,
      input,
    );
    expect(result.questions).toHaveLength(1);
  });
  it("rejects missing questions instead of awarding a smaller fake total", async () => {
    await expect(
      loadScorablePaper(
        db({ tests: [meta], questions: [q("q1")] }),
        null,
        input,
      ),
    ).rejects.toMatchObject({ code: "INCOMPLETE_PAPER" });
  });
  it("rejects missing answer keys instead of marking everyone wrong", async () => {
    await expect(
      loadScorablePaper(
        db({
          tests: [meta],
          questions: [q("q1"), q("q2", { correct_option_index: null })],
        }),
        null,
        input,
      ),
    ).rejects.toMatchObject({ code: "ANSWER_KEY_INCOMPLETE" });
  });
  it("denies unrelated accounts access to private papers", async () => {
    await expect(
      loadScorablePaper(
        db({ tests: [{ ...meta, is_public: false, author_id: "teacher" }] }),
        null,
        input,
      ),
    ).rejects.toMatchObject({ status: 403 });
  });
  it("allows the assigned institution and author, but never deleted papers", () => {
    expect(
      canReadPaper(
        { ...meta, is_public: false, institution_id: "school" },
        "a",
        "school",
      ),
    ).toBe(true);
    expect(
      canReadPaper({ ...meta, is_public: false, author_id: "a" }, "a"),
    ).toBe(true);
    expect(
      canReadPaper({ ...meta, institution_id: "other" }, "a", "school"),
    ).toBe(false);
    expect(canReadPaper({ ...meta, deleted_at: "now" }, "a")).toBe(false);
  });
  it("fails closed when cloud test metadata cannot be read", async () => {
    await expect(
      loadScorablePaper(db({ tests: [meta] }, "tests"), null, input),
    ).rejects.toMatchObject({ status: 503 });
  });
  it("scores a custom public bank selection with fixed marks", async () => {
    const result = await loadScorablePaper(
      db({ questions: [q("q1")] }),
      db({ questions_safe: [q("q1")] }),
      custom,
    );
    expect(result.meta).toMatchObject({
      marks_per_question: 4,
      negative_marks: 1,
      target_exam: "JEE Main",
    });
  });
  it("refuses private-paper questions even if the safe view exposes their IDs", async () => {
    await expect(
      loadScorablePaper(
        db({
          tests: [{ id: "private", is_public: false }],
          questions: [q("q1")],
        }),
        db({ questions_safe: [q("q1", { test_id: "private" })] }),
        custom,
      ),
    ).rejects.toMatchObject({ status: 403 });
  });
  it("refuses mixed exam custom drills", async () => {
    await expect(
      loadScorablePaper(
        db({ questions: [q("q1"), q("q2", { exam_type: "NEET" })] }),
        db({ questions_safe: [q("q1"), q("q2")] }),
        { ...custom, questionIds: ["q1", "q2"] },
      ),
    ).rejects.toMatchObject({ code: "INVALID_PRACTICE" });
  });
  it("does not silently fall back to an unrelated legacy paper for malformed selections", () => {
    expect(() => storedQuestionIds([{ id: "q1" }, {}])).toThrow();
    expect(() => storedQuestionIds(["q1", "q1"])).toThrow();
  });
});

/**
 * The diagram/graph link (`questions.image_url`, migration 20261005120000) on
 * the scorable read.
 *
 * Two ways this could go wrong, and both are cheap to reintroduce:
 *   • the read forgets the column → the review screen silently loses the figure
 *     the student just answered with;
 *   • the read demands the column with no fallback → every submission on a
 *     project that has not run the migration yet answers 503 and scores nobody.
 * So the figure is asked for first, and ONLY a missing-figure error retries.
 */
describe("the figure column on the scorable read", () => {
  const FIGURE = "https://drive.google.com/uc?export=view&id=abc123";
  const SAFE_COLS = [
    "id", "test_id", "subject", "chapter", "topic", "question_text", "question_type",
    "exam_type", "year", "options", "correct_option_index", "numerical_answer",
    "numerical_tolerance", "explanation", "difficulty", "formula_used", "key_concept",
  ];
  const figureRow = (id: string) => ({
    id, test_id: "official", subject: "Physics", chapter: "Optics", topic: "Ray",
    question_text: `Q ${id}`, question_type: "single_correct", exam_type: "JEE Main",
    year: 2022, options: ["A", "B"], correct_option_index: 0, numerical_answer: null,
    numerical_tolerance: null, explanation: "because", difficulty: "Medium",
    formula_used: null, key_concept: null, deleted_at: null, image_url: FIGURE,
  });

  /** A `questions` table that knows only the columns it was given: naming any
   *  other one fails with PostgREST's exact wording. */
  function paperDb(columns: string[], rows: Record<string, unknown>[], hardFail?: string) {
    const selects: string[] = [];
    const failing = (message: string): any => ({
      is: () => failing(message),
      eq: () => failing(message),
      in: () => failing(message),
      then: (resolve: (v: unknown) => void) =>
        Promise.resolve({ data: null, error: { message } }).then(resolve),
    });
    const db: any = {
      from: (name: string) => {
        let rowsHere = name === "questions" ? rows : [{ ...meta }];
        let requested: string[] | null = null;
        const query: any = {
          select: (list: string) => {
            if (name !== "questions") return query;
            selects.push(list);
            if (hardFail) return failing(hardFail);
            requested = list.split(",").map((c) => c.trim());
            const missing = requested.find((c) => !columns.includes(c));
            return missing ? failing(`column questions.${missing} does not exist`) : query;
          },
          is: () => query,
          eq: (_k: string, v: string) => {
            rowsHere = rowsHere.filter((r: any) => r[name === "questions" ? "test_id" : "id"] === v);
            return query;
          },
          in: (_k: string, v: string[]) => {
            rowsHere = rowsHere.filter((r: any) => v.includes(r.id));
            return query;
          },
          maybeSingle: () => Promise.resolve({ data: rowsHere[0] ?? null, error: null }),
          then: (resolve: (v: unknown) => void) =>
            // PostgREST hands back exactly the columns that were named, which is
            // what makes the fallback observable here.
            Promise.resolve({
              data: requested
                ? rowsHere.map((r: any) =>
                    Object.fromEntries(Object.entries(r).filter(([k]) => (requested as string[]).includes(k)))
                  )
                : rowsHere,
              error: null,
            }).then(resolve),
        };
        return query;
      },
    };
    return { db, selects };
  }

  it("asks for the figure column and keeps it on the paper", async () => {
    const { db, selects } = paperDb([...SAFE_COLS, "image_url"], [figureRow("q1"), figureRow("q2")]);
    const result = await loadScorablePaper(db, null, input);
    expect(selects).toHaveLength(1);
    expect(selects[0].endsWith(",image_url")).toBe(true);
    expect(result.questions.map((r: any) => r.image_url)).toEqual([FIGURE, FIGURE]);
  });

  it("still scores a paper on a project that has not applied 20261005120000", async () => {
    const { db, selects } = paperDb(SAFE_COLS, [figureRow("q1"), figureRow("q2")]);
    const result = await loadScorablePaper(db, null, input);
    // First attempt asked for the figure, the retry dropped exactly that.
    expect(selects).toHaveLength(2);
    expect(selects[1]).not.toContain("image_url");
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0]).not.toHaveProperty("image_url");
  });

  it("does not retry an unrelated read failure into a different error", async () => {
    const { db, selects } = paperDb(
      [...SAFE_COLS, "image_url"],
      [figureRow("q1")],
      "permission denied for table questions",
    );
    await expect(loadScorablePaper(db, null, input)).rejects.toMatchObject({
      status: 503,
      code: "ANSWER_KEY_UNAVAILABLE",
    });
    // No silent second query hoping the real problem goes away.
    expect(selects).toHaveLength(1);
  });

  it("recognises only the missing-figure wording", async () => {
    expect(isMissingFigureColumn({ message: "column questions.image_url does not exist" })).toBe(true);
    expect(isMissingFigureColumn({ message: 'column "image_url" does not exist' })).toBe(true);
    // A different absent column must never trigger the figure fallback.
    expect(isMissingFigureColumn({ message: "column questions.created_at does not exist" })).toBe(false);
    expect(isMissingFigureColumn({ message: "permission denied for view questions_safe" })).toBe(false);
    expect(isMissingFigureColumn(null)).toBe(false);
  });
});
