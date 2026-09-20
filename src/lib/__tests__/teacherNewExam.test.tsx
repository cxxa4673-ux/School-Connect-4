/** @vitest-environment jsdom */
/**
 * Teacher composers must offer EVERY exam that exists (admin list + real bank
 * content) plus a free-text "New exam…" option, so a teacher can introduce the
 * first question of a brand-new exam — which then becomes available to
 * students automatically (see examAvailability.test.tsx).
 */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { TeacherDashboard } from "../../components/dashboard/TeacherDashboard";
import { NEW_EXAM_CHOICE } from "../examCatalog";

const state = vi.hoisted(() => ({
  currentUser: {
    id: "user_tch_new",
    name: "Faculty New",
    email: "faculty@local.test",
    role: "teacher",
    accountType: "independent",
    schoolConnectId: "SC-TCH-1001",
    avatar: "",
    createdAt: "2026-09-01T00:00:00.000Z",
  },
  addNewQuestion: vi.fn(),
  updateQuestion: vi.fn(),
  deleteQuestion: vi.fn(),
  createTest: vi.fn(),
  updateTest: vi.fn(),
  deleteTest: vi.fn(),
  startCBTTest: vi.fn(),
  questions: [] as any[],
  tests: [] as any[],
  testAttempts: [] as any[],
  channels: [] as any[],
  marketplaceItems: [] as any[],
  addMarketplaceItem: vi.fn(),
  removeMarketplaceItem: vi.fn(),
  updateMarketplaceItem: vi.fn(),
  institution: { id: "indep", name: "Independent", batches: [], teachers: [] },
  setCurrentView: vi.fn(),
  setActiveChannelId: vi.fn(),
  // Admin list + a bank-only exam, exactly as AppContext now derives it.
  availableExams: [
    "CBSE Class 12",
    "JEE Main",
    "NEET PG",
    "NEET UG",
  ] as string[],
}));

vi.mock("../../context/AppContext", () => ({ useApp: () => state }));
vi.mock("../../services/analytics", () => ({ trackEvent: vi.fn() }));

const fill = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id) as HTMLElement, {
    target: { value },
  });

function fillValidQuestion() {
  fill("tq-chapter", "Kinematics");
  fill("question-text-markdown-formu", "What is 2 + 2?");
  fill("option-1", "4");
  fill("option-2", "5");
  fill("option-3", "6");
  fill("option-4", "7");
  fireEvent.change(document.getElementById("correct-option") as HTMLElement, {
    target: { value: "0" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("teacher question composer exam choices", () => {
  it("offers bank-derived exams that are not in any hardcoded list", () => {
    render(<TeacherDashboard initialTab="create-question" />);
    const select = document.getElementById("target-exam") as HTMLSelectElement;
    const options = [...select.options].map((o) => o.value);
    expect(options).toContain("NEET PG");
    expect(options).toContain(NEW_EXAM_CHOICE);
  });

  it("publishes the first question of a brand-new exam with the typed name", () => {
    render(<TeacherDashboard initialTab="create-question" />);
    fillValidQuestion();
    fireEvent.change(document.getElementById("target-exam") as HTMLElement, {
      target: { value: NEW_EXAM_CHOICE },
    });
    const custom = screen.getByLabelText("New exam name");
    fireEvent.change(custom, { target: { value: "  WBJEE  " } });
    fireEvent.click(
      screen.getByRole("button", { name: /Publish to Question Bank/i }),
    );
    expect(state.addNewQuestion).toHaveBeenCalledTimes(1);
    expect(state.addNewQuestion.mock.calls[0][0]).toMatchObject({
      examType: "WBJEE",
    });
  });

  it("reuses the known spelling instead of creating a duplicate exam", () => {
    render(<TeacherDashboard initialTab="create-question" />);
    fillValidQuestion();
    fireEvent.change(document.getElementById("target-exam") as HTMLElement, {
      target: { value: NEW_EXAM_CHOICE },
    });
    fireEvent.change(screen.getByLabelText("New exam name"), {
      target: { value: "jee main" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Publish to Question Bank/i }),
    );
    expect(state.addNewQuestion.mock.calls[0][0]).toMatchObject({
      examType: "JEE Main",
    });
  });

  it("refuses to publish the new-exam choice with an empty name", () => {
    render(<TeacherDashboard initialTab="create-question" />);
    fillValidQuestion();
    fireEvent.change(document.getElementById("target-exam") as HTMLElement, {
      target: { value: NEW_EXAM_CHOICE },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Publish to Question Bank/i }),
    );
    expect(state.addNewQuestion).not.toHaveBeenCalled();
    expect(document.body.textContent).toMatch(/type the new exam name/i);
  });

  it("test composer offers the same dynamic exam list", () => {
    render(<TeacherDashboard initialTab="create-test" />);
    const select = document.getElementById(
      "target-exam-2",
    ) as HTMLSelectElement;
    const options = [...select.options].map((o) => o.value);
    expect(options).toContain("NEET PG");
    expect(options).toContain(NEW_EXAM_CHOICE);
  });
});
