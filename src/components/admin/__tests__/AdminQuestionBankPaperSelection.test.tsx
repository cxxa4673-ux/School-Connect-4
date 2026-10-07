// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { AdminQuestionBankPanel } from "../AdminQuestionBankPanel";
import { listPlatformQuestions, uploadPlatformQuestions } from "../../../services/platformContentService";

vi.mock("../../../context/AppContext", () => ({
  useApp: () => ({
    currentUser: { id: "owner", email: "owner@example.com", role: "admin" },
  }),
}));

vi.mock("../../../services/platformContentService", () => ({
  listPlatformQuestions: vi.fn(),
  updatePlatformQuestion: vi.fn(),
  uploadPlatformQuestions: vi.fn(),
  withdrawPlatformQuestion: vi.fn(),
  parseBulkImport: vi.fn(),
  purgeQuestionBank: vi.fn(),
}));

describe("admin Single Add question form", () => {
  it("opens single add form and creates a question with verified fields", async () => {
    vi.mocked(listPlatformQuestions).mockResolvedValue({
      ok: true,
      data: { questions: [], total: 0 },
    });
    vi.mocked(uploadPlatformQuestions).mockResolvedValue({
      ok: true,
      message: "Question add ho gaya.",
    });

    render(<AdminQuestionBankPanel />);
    await screen.findByText("Is filter mein abhi questions nahi hain.");

    fireEvent.click(screen.getByRole("button", { name: "Single Add" }));
    expect(screen.getByPlaceholderText("Question ka text…")).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText("Question ka text…"), {
      target: { value: "What is Ohm's law?" },
    });
    fireEvent.change(screen.getByLabelText("Edit option A"), {
      target: { value: "V = IR" },
    });
    fireEvent.change(screen.getByLabelText("Edit option B"), {
      target: { value: "V = I/R" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Set correct answer A" }));
    fireEvent.change(screen.getByLabelText("Question chapter"), {
      target: { value: "Current Electricity" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Bank me add karein" }));

    await act(async () => {
      await Promise.resolve();
    });

    expect(uploadPlatformQuestions).toHaveBeenCalledWith(
      expect.objectContaining({
        questionText: "What is Ohm's law?",
        chapter: "Current Electricity",
        correctOptionIndex: 0,
      }),
      expect.objectContaining({ id: "owner" })
    );
  });
});
