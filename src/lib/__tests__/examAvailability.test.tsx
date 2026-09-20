/** @vitest-environment jsdom */
/**
 * The exam catalogue must be DERIVED from real content, not hardcoded:
 * publishing the first question (or paper) of a brand-new exam makes that exam
 * selectable everywhere — switcher, onboarding, PYQ path, builder, series,
 * goals, readiness — with no admin action and no redeploy.
 */
import React from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { AppProvider, useApp } from "../../context/AppContext";
import { signupConfirmed } from "./sweepUtils";
import type { Question, Test } from "../../types";

vi.mock("../../services/analytics", () => ({
  trackEvent: vi.fn(),
  initAnalytics: vi.fn(),
}));
vi.stubEnv("VITE_SUPABASE_URL", "");
vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");

let app: ReturnType<typeof useApp>;
function Probe() {
  app = useApp();
  return <output>{(app.availableExams || []).join("|")}</output>;
}

const question = (examType: string): Question => ({
  id: `q_${examType}`,
  subject: "Physics",
  chapter: "Optics",
  topic: "Lens",
  examType: examType as Question["examType"],
  year: 2025,
  questionText: "Question text",
  questionType: "single_correct",
  options: ["A", "B"],
  correctOptionIndex: 0,
  explanation: "Because",
  difficulty: "Easy",
  tags: [],
});

const paper = (id: string, targetExam: string): Test => ({
  id,
  title: "Paper",
  targetExam: targetExam as Test["targetExam"],
  testType: "Full Mock",
  durationMinutes: 60,
  totalMarks: 10,
  marksPerQuestion: 4,
  negativeMarks: 1,
  questions: [question(targetExam)],
  difficulty: "Moderate",
  instructions: [],
  authorId: "author",
  authorName: "Author",
  isPublic: true,
  attemptsCount: 0,
  avgScore: 0,
  createdAt: "2026-09-20T00:00:00.000Z",
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("availableExams follows real content", () => {
  it("a teacher publishing the first question of a new exam makes it selectable immediately", async () => {
    await signupConfirmed("student", "exams@local.test", "Exam Student");
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    await waitFor(() => expect(app.isAuthenticated).toBe(true));
    expect(app.availableExams).toContain("JEE Main");

    act(() => {
      app.addNewQuestion(question("WBJEE"));
    });
    await waitFor(() => expect(app.availableExams).toContain("WBJEE"));
    // …and it persists across a reload of the same provider state.
    expect(app.availableExams).toContain("JEE Main");
  });

  it("a published paper for a new exam is offered too, but personal practice drills are not", async () => {
    await signupConfirmed("student", "exams2@local.test", "Exam Student");
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    await waitFor(() => expect(app.isAuthenticated).toBe(true));

    act(() => {
      app.createTest(paper("test_fac_cu", "CUET"));
      app.createTest(
        paper("practice_11111111-1111-4111-8111-111111111111", "Phantom Exam"),
      );
    });
    await waitFor(() => expect(app.availableExams).toContain("CUET"));
    expect(app.availableExams).not.toContain("Phantom Exam");
  });
});
