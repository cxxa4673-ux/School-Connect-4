import { describe, it, expect } from "vitest";
import {
  deriveAvailableExams,
  normalizeExamName,
  resolveExamChoice,
  NEW_EXAM_CHOICE,
  MAX_EXAM_NAME_LENGTH,
} from "../examCatalog";

describe("derived exam catalogue", () => {
  it("unions admin options with every exam that actually has content", () => {
    const exams = deriveAvailableExams(
      ["JEE Main", "NEET UG"],
      [{ examType: "WBJEE" }, { examType: "JEE Main" }],
      [{ id: "test_fac_1", targetExam: "CUET" }],
    );
    expect(exams).toEqual(["CUET", "JEE Main", "NEET UG", "WBJEE"]);
  });

  it("is fully dynamic: a brand-new teacher exam appears without admin action", () => {
    const before = deriveAvailableExams(["JEE Main"], [], []);
    expect(before).toEqual(["JEE Main"]);
    const after = deriveAvailableExams(
      ["JEE Main"],
      [{ examType: "BITSAT" }],
      [],
    );
    expect(after).toEqual(["BITSAT", "JEE Main"]);
  });

  it("deduplicates case-insensitively, keeping the configured spelling", () => {
    expect(
      deriveAvailableExams(
        ["JEE Main"],
        [{ examType: "jee main" }, { examType: "JEE MAIN" }],
        [],
      ),
    ).toEqual(["JEE Main"]);
  });

  it("normalizes whitespace and drops blank/absent exams", () => {
    expect(
      deriveAvailableExams(
        ["  JEE   Main ", "", undefined as unknown as string],
        [{ examType: "  " }, {}],
        [{ id: "t1" }],
      ),
    ).toEqual(["JEE Main"]);
  });

  it("never lets a personal practice drill introduce a new target exam", () => {
    expect(
      deriveAvailableExams(
        ["JEE Main"],
        [],
        [
          {
            id: "practice_11111111-1111-4111-8111-111111111111",
            targetExam: "Phantom Exam",
          },
          { id: "test_fac_9", targetExam: "CUET" },
        ],
      ),
    ).toEqual(["CUET", "JEE Main"]);
  });

  it("collapses whitespace without silently truncating the name", () => {
    expect(normalizeExamName("  WBJEE   2026 ")).toBe("WBJEE 2026");
  });

  it("drops oversized rows defensively instead of poisoning every dropdown", () => {
    expect(deriveAvailableExams(["JEE Main", "x".repeat(500)], [], [])).toEqual(
      ["JEE Main"],
    );
  });
});

describe("composer exam choice", () => {
  it("passes a known selection straight through", () => {
    expect(resolveExamChoice("NEET UG", "", ["JEE Main", "NEET UG"]).exam).toBe(
      "NEET UG",
    );
  });

  it("requires a typed name when the new-exam option is chosen", () => {
    const result = resolveExamChoice(NEW_EXAM_CHOICE, "   ", ["JEE Main"]);
    expect(result.exam).toBeNull();
    expect(result.error).toMatch(/type the new exam name/i);
  });

  it("rejects an over-long name with a clear message", () => {
    const result = resolveExamChoice(NEW_EXAM_CHOICE, "x".repeat(61), []);
    expect(result.exam).toBeNull();
    expect(result.error).toMatch(/characters or fewer/i);
  });

  it("reuses the known spelling instead of creating a duplicate exam", () => {
    expect(
      resolveExamChoice(NEW_EXAM_CHOICE, "jee MAIN", ["JEE Main"]).exam,
    ).toBe("JEE Main");
  });

  it("accepts a genuinely new exam name, trimmed", () => {
    expect(
      resolveExamChoice(NEW_EXAM_CHOICE, "  WBJEE  ", ["JEE Main"]).exam,
    ).toBe("WBJEE");
  });
});
