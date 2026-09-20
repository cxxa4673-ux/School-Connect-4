import { describe, it, expect } from "vitest";
import {
  loadScorablePaper,
  storedQuestionIds,
  canReadPaper,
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
