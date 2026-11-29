/** @vitest-environment jsdom */
import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import {
  PreparationProvider,
  usePreparation,
} from "../../context/PreparationContext";
import { AutomaticGoals } from "../../components/preparation/AutomaticGoals";
import { CustomTestBuilder } from "../../components/preparation/CustomTestBuilder";
import { BookmarkCollections } from "../../components/preparation/BookmarkCollections";
import { NCERTHub } from "../../components/study/NCERTHub";
import { requestNcertFocus } from "../ncertFocus";
import { ReadinessOverview } from "../../components/preparation/ReadinessOverview";
import { TestHistoryView } from "../../components/history/TestHistoryView";
import { StructuredSeries } from "../../components/preparation/StructuredSeries";
import { PYQExplorer } from "../../components/pyq/PYQExplorer";
import type { Question } from "../../types";
import { SAMPLE_QUESTIONS } from "../../data/mockData";
import { chapterKey } from "../preparation";
// Source selection is tested here; PDF rendering has its own reader tests.
vi.mock("../../components/study/SinglePagePdfReader", () => ({
  SinglePagePdfReader: ({ src, title }: { src: string; title: string }) => <iframe title={title} src={src} />,
}));
const state = vi.hoisted(() => ({
  currentUser: { id: "student-a", name: "A", role: "student" },
  currentExam: "JEE Main",
  questions: [] as any[],
  syllabus: [],
  testAttempts: [] as any[],
  tests: [] as any[],
  bookmarks: [] as any[],
  createTest: vi.fn(),
  startCBTTest: vi.fn(),
  setCurrentView: vi.fn(),
  viewAttemptResult: vi.fn(),
  toggleBookmark: vi.fn(),
  isBookmarked: () => false,
}));
vi.mock("../../context/AppContext", () => ({ useApp: () => state }));
vi.mock("../../lib/config", () => ({
  getStorageMode: () => "local",
  serverDataPlaneAvailable: () => false,
}));
vi.mock("../../services/preparationStore", async (original) => ({
  ...(await original<typeof import("../../services/preparationStore")>()),
  fetchPreparation: vi.fn(async () => []),
  savePreparation: vi.fn(async () => ({ ok: true })),
}));
const question: Question = {
  id: "q1",
  subject: "Physics",
  chapter: "Optics",
  topic: "Lens",
  examType: "JEE Main",
  year: 2025,
  questionText: "A test question",
  questionType: "single_correct",
  options: ["First", "Second"],
  correctOptionIndex: 0,
  explanation: "First is correct",
  difficulty: "Easy",
  tags: [],
};
function Probe() {
  const p = usePreparation();
  return (
    <>
      <button onClick={() => p.recordAnswer(question, 0, true)}>
        Record correct
      </button>
      <button onClick={() => p.recordAnswer(question, 1, false)}>
        Record wrong
      </button>
      <output data-testid="events">{JSON.stringify(p.events)}</output>
    </>
  );
}
const mount = (node: React.ReactNode) =>
  render(<PreparationProvider>{node}</PreparationProvider>);
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  state.currentUser = { id: "student-a", name: "A", role: "student" };
  state.currentExam = "JEE Main";
  state.questions = [question];
  state.testAttempts = [];
  state.tests = [];
  state.bookmarks = [];
});
afterEach(cleanup);
describe("connected preparation workflows", () => {
  it("stores only the first checked answer daily and survives remount", () => {
    mount(<Probe />);
    fireEvent.click(screen.getByText("Record correct"));
    fireEvent.click(screen.getByText("Record wrong"));
    expect(JSON.parse(screen.getByTestId("events").textContent!)).toHaveLength(
      1,
    );
    cleanup();
    mount(<Probe />);
    expect(
      JSON.parse(screen.getByTestId("events").textContent!)[0].correct,
    ).toBe(true);
  });
  it("switches accounts without reading or overwriting another user cache", () => {
    const view = mount(<Probe />);
    fireEvent.click(screen.getByText("Record correct"));
    state.currentUser = { id: "student-b", name: "B", role: "student" };
    view.rerender(
      <PreparationProvider>
        <Probe />
      </PreparationProvider>,
    );
    expect(screen.getByTestId("events").textContent).toBe("[]");
    fireEvent.click(screen.getByText("Record wrong"));
    expect(
      JSON.parse(localStorage.getItem("sc_preparation_v1_student-a")!).rows[0]
        .data.correct,
    ).toBe(true);
  });
  it("updates automatic targets from checked answers without manual completion", () => {
    mount(
      <>
        <Probe />
        <AutomaticGoals />
      </>,
    );
    fireEvent.change(screen.getByLabelText("Questions per day"), {
      target: { value: "1" },
    });
    fireEvent.click(screen.getByText("Save automatic targets"));
    fireEvent.click(screen.getByText("Record correct"));
    expect(screen.getByText("Daily target achieved!")).toBeTruthy();
  });
  it("filters, validates and launches a saved custom-test setup", () => {
    mount(<CustomTestBuilder />);
    fireEvent.click(screen.getByText("Open custom-test builder"));
    fireEvent.click(screen.getByText("Start custom test"));
    expect(screen.getByRole("status").textContent).toContain("Only 1");
    fireEvent.change(screen.getByLabelText("Questions"), {
      target: { value: "1" },
    });
    fireEvent.click(screen.getByText("Save setup"));
    expect(screen.getByText("Setup saved.")).toBeTruthy();
    fireEvent.click(screen.getByText("Start custom test"));
    expect(state.startCBTTest).toHaveBeenCalledWith(
      expect.objectContaining({
        practiceQuestionIds: ["q1"],
        localOnly: true,
        totalMarks: 4,
      }),
    );
    cleanup();
    mount(<CustomTestBuilder />);
    fireEvent.click(screen.getByText("Open custom-test builder"));
    expect(
      screen.getByRole("option", { name: "My practice test" }),
    ).toBeTruthy();
  });
  it("builds a NEET-only custom test with prefilled year, sitting, chapter and topic", () => {
    state.currentExam = 'NEET UG';
    const paper = '2022-09-04 | NEET-UG | Re-test';
    const neet: Question = {
      ...question, id: 'neet-1', examType: 'NEET UG', subject: 'Biology',
      chapter: 'Cell', topic: 'Cytology', year: 2022, shiftOrSet: paper,
      questionText: 'Cell division question',
    };
    // The global bank can omit old rows; use the independently loaded NEET bank.
    state.questions = [];
    mount(<CustomTestBuilder questionBank={[neet, { ...neet, id: 'neet-2', year: 2023 }]}
      initialFilters={{ year: 2022, paper, subjects: ['Biology'],
        chapters: [chapterKey('NEET UG', 'Biology', 'Cell')],
        topic: 'Cytology', searchText: 'division', difficulty: 'Easy' }} startExpanded />);
    expect((screen.getByLabelText('Custom test year') as HTMLSelectElement).value).toBe('2022');
    expect((screen.getByLabelText('Custom test paper') as HTMLSelectElement).value).toBe(paper);
    expect((screen.getByLabelText('Custom test topic') as HTMLSelectElement).value).toBe('Cytology');
    expect(screen.getByText('Matching questions').nextElementSibling?.textContent).toBe('1');
    fireEvent.change(screen.getByLabelText('Questions'), { target: { value: '1' } });
    fireEvent.click(screen.getByText('Start custom test'));
    expect(state.startCBTTest).toHaveBeenCalledWith(expect.objectContaining({
      targetExam: 'NEET UG', practiceQuestionIds: ['neet-1'], totalMarks: 4,
    }));
  });

  it("filters inclusive year ranges, keeps them in saved setups, and launches matching questions", () => {
    state.questions = [question, {...question, id:'q2', year:2023}, {...question, id:'q3', year:2020}, {...question, id:'q4', year:undefined}];
    mount(<CustomTestBuilder startExpanded />);
    fireEvent.change(screen.getByLabelText('From year'), {target:{value:'2023'}});
    fireEvent.change(screen.getByLabelText('To year'), {target:{value:'2025'}});
    expect(screen.getByText('Matching questions').nextElementSibling?.textContent).toBe('2');
    fireEvent.change(screen.getByLabelText('Questions'), {target:{value:'2'}});
    fireEvent.click(screen.getByText('Save setup'));
    fireEvent.change(screen.getByLabelText('From year'), {target:{value:'2020'}});
    const saved = screen.getByLabelText('Saved setups') as HTMLSelectElement;
    fireEvent.change(saved, {target:{value:saved.options[1].value}});
    expect((screen.getByLabelText('From year') as HTMLSelectElement).value).toBe('2023');
    expect((screen.getByLabelText('To year') as HTMLSelectElement).value).toBe('2025');
    fireEvent.click(screen.getByText('Start custom test'));
    expect(state.startCBTTest).toHaveBeenCalledWith(expect.objectContaining({practiceQuestionIds:expect.arrayContaining(['q1','q2']),totalMarks:8}));
  });

  it("creates bookmark collections and copies selected questions", () => {
    state.bookmarks = [{ id: "b1", questionId: "q1", question }];
    mount(
      <BookmarkCollections
        active=""
        onSelect={() => {}}
        selectedIds={["b1"]}
      />,
    );
    fireEvent.change(screen.getByLabelText("New collection name"), {
      target: { value: "Revise optics" },
    });
    fireEvent.click(screen.getByText("Create collection"));
    const dest = screen.getByLabelText("Destination") as HTMLSelectElement;
    fireEvent.change(dest, { target: { value: dest.options[1].value } });
    fireEvent.click(screen.getByText("Copy selected"));
    expect(screen.getByText("Revise optics · 1")).toBeTruthy();
  });
  it("opens NCERT at the requested subject and follows the student's live exam", () => {
    state.currentUser = { id: "student-x", name: "X", role: "student", standardClass: "Class 12", targetExam: "JEE Main", enrolledExams: ["JEE Main", "NEET"] } as never;
    state.currentExam = "NEET";
    requestNcertFocus({ subject: "Biology", classLevel: 12, query: "cell" });
    const view = mount(<NCERTHub />);
    expect(screen.getByRole("button", {name: "Biology"}).className).toContain("text-emerald-300");
    expect((screen.getByLabelText("Search NCERT chapters") as HTMLInputElement).value).toBe("cell");
    expect(screen.queryByRole("button", {name: "Mathematics"})).toBeNull();
    state.currentExam = "JEE Main";
    view.rerender(<PreparationProvider><NCERTHub /></PreparationProvider>);
    expect(screen.getByRole("button", {name: "Mathematics"})).toBeTruthy();
    expect(screen.queryByRole("button", {name: "Biology"})).toBeNull();
  });
  it("Class 10 student ko Science + Mathematics ki NCERT books milti hain", () => {
    state.currentUser = {
      id: "student-x",
      name: "X",
      role: "student",
      standardClass: "Class 10",
    } as never;
    mount(<NCERTHub />);
    // Class 10 hi scope hai, aur subject NCERT wale (Science + Mathematics)
    expect(screen.getByRole("button", { name: "Class 10 NCERT" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Class 12 NCERT" })).toBeNull();
    expect(screen.getByRole("button", { name: "Science" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mathematics" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Physics" })).toBeNull();

    // Mathematics X = 14 chapters (official jemh101…jemh114)
    fireEvent.click(screen.getByRole("button", { name: "Mathematics" }));
    fireEvent.click(screen.getByRole("button", { name: /Mathematics X/ }));
    expect(screen.getByRole("button", { name: "Chapter 14" })).toBeTruthy();

    // Science X = 13 chapters (official jesc101…jesc113)
    fireEvent.click(screen.getByRole("button", { name: "Science" }));
    fireEvent.click(screen.getByRole("button", { name: /Science X/ }));
    expect(screen.getByRole("button", { name: "Chapter 1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Chapter 13" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Chapter 14" })).toBeNull();
  });

  it("opens NCERT chapters in-app and tracks completion", async () => {
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole("button", { name: "Class 12 NCERT" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Physics XII · Part I\b/ }),
    );
    // proxy se PDF mili → same-origin reader
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => "application/pdf" },
      })),
    );
    // NCERT-style: chapter select karte hi PDF app ke andar open
    fireEvent.click(screen.getByRole("button", { name: "Chapter 1" }));
    await waitFor(() =>
      expect(
        screen
          .getByTitle("Physics XII · Part I Chapter 1")
          .getAttribute("src"),
      ).toContain("/api/ncert/book"),
    );
    expect(
      screen.getByTitle("Physics XII · Part I Chapter 1").getAttribute("src"),
    ).toContain("leph101");
    fireEvent.click(screen.getByLabelText("Chapter 1 read"));
    cleanup();
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole("button", { name: "Class 12 NCERT" }));
    expect(
      screen.getByRole("button", { name: /1\/8 chapters read/ }),
    ).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("proxy fail par Internet Archive ki official copy hi iframe me khulti hai", async () => {
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole("button", { name: "Class 12 NCERT" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Physics XII · Part I\b/ }),
    );
    // proxy dead (502), archive PDF de raha hai → wahi iframe me
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (
          src: string,
        ): Promise<{
          ok: boolean;
          status?: number;
          headers: { get: () => string };
        }> =>
          String(src).includes("web.archive.org")
            ? { ok: true, headers: { get: () => "application/pdf" } }
            : {
                ok: false,
                status: 502,
                headers: { get: () => "application/json" },
              },
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Chapter 3" }));
    await waitFor(() =>
      expect(
        screen
          .getByTitle("Physics XII · Part I Chapter 3")
          .getAttribute("src"),
      ).toContain("web.archive.org/web/2024id_/https://ncert.nic.in/textbook/pdf/leph103.pdf"),
    );
    vi.unstubAllGlobals();
  });

  it("archive probe block ho (CORS) to bhi archive copy hi iframe me aati hai", async () => {
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole("button", { name: "Class 12 NCERT" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Physics XII · Part I\b/ }),
    );
    // proxy 502, archive CORS ki wajah se reject — iframe me CORS lagu nahi
    // hota, isliye archive hi chuni jani chahiye (NCERT down hai aajkal)
    vi.stubGlobal(
      "fetch",
      vi.fn(async (src: string): Promise<unknown> => {
        if (String(src).includes("web.archive.org")) throw new Error("CORS");
        return {
          ok: false,
          status: 502,
          headers: { get: () => "application/json" },
        };
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Chapter 4" }));
    await waitFor(() =>
      expect(
        screen
          .getByTitle("Physics XII · Part I Chapter 4")
          .getAttribute("src"),
      ).toContain("web.archive.org/web/2024id_/https://ncert.nic.in/textbook/pdf/leph104.pdf"),
    );
    vi.unstubAllGlobals();
  });

  it("proxy fail hone par official NCERT PDF usi iframe me direct khulti hai", async () => {
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole("button", { name: "Class 12 NCERT" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Physics XII · Part I\b/ }),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 502,
        headers: { get: () => "application/json" },
      })),
    );
    fireEvent.click(screen.getByRole("button", { name: "Chapter 2" }));
    await waitFor(() =>
      expect(
        screen
          .getByTitle("Physics XII · Part I Chapter 2")
          .getAttribute("src"),
      ).toContain("https://ncert.nic.in/textbook/pdf/leph102.pdf"),
    );
    // book app ke andar hi hai — nayi tab ka sirf fallback link hai
    expect(screen.getByText(/Official NCERT file direct load ho rahi hai/))
      .toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("selected subject ke saare NCERT chapters bina highlights ke dikhte hain", async () => {
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole("button", { name: "Class 12 NCERT" }));
    // All chapters are listed without the removed highlights cards.
    expect(screen.queryByText(/Line-by-Line Highlights/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Read Theory" })).toBeNull();
    expect(screen.getByText("Electric Charges and Fields")).toBeTruthy();
    expect(
      screen.getByText(/Ray Optics and Optical Instruments/),
    ).toBeTruthy();
    // No duplicate chapter rows
    expect(screen.getAllByText("Wave Optics").length).toBe(1);
    // ek click me PDF app ke andar open
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        headers: { get: () => "application/pdf" },
      })),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Open PDF →" })[0],
    );
    await waitFor(() =>
      expect(
        screen.getByTitle("Physics XII · Part I Chapter 1"),
      ).toBeTruthy(),
    );
    vi.unstubAllGlobals();
  });
  it("renders readiness with honest empty values and an actionable next step", () => {
    mount(<ReadinessOverview />);
    expect(
      screen.getByText(
        "Complete some practice to reveal chapter-level insights.",
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByText("Continue preparation"));
    expect(state.setCurrentView).toHaveBeenCalledWith("test-series");
  });
  it("Classroom Tests: filters ek hi row me hain aur test ka data 4 rect stat boxes me aata hai", () => {
    // User report (2026-10-02): "Test category" aur "Attempt status" alag-alag
    // poori rows le rahe the aur test ki details ek lambi dot-line thi jisme
    // text box se bahar nikal jata tha. Fix pin karta hai:
    state.tests = [
      {
        id: "t1",
        targetExam: "JEE Main",
        testType: "Topic Test",
        questions: [question],
        title: "Lens drill",
        durationMinutes: 20,
        totalMarks: 4,
        instructions: [],
      },
    ];
    mount(<StructuredSeries />);

    // Dono filters EK HI grid row me hain (2 columns) — do alag full-width rows nahi.
    const catLabel = screen.getByText("Test category", { exact: false });
    const statusLabel = screen.getByText("Attempt status", { exact: false });
    const catRow = catLabel.closest("div");
    expect(catRow, "filters ka common parent").toBeTruthy();
    expect(catRow!.className).toContain("grid");
    expect(catRow!.className).toContain("sm:grid-cols-2");
    expect(statusLabel.closest("div")).toBe(catRow);

    // Test kholne par 4 stat boxes dikhte hain — Category / Time / Marks / Questions.
    fireEvent.click(screen.getByText("Lens drill"));
    expect(screen.getAllByText("Category").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Time").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Marks").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Questions").length).toBeGreaterThan(0);
    // Values bhi unhi boxes me (dot-separated lambi line ke bajaye) — filter
    // ke <option> me wahi text ho sakta hai, isliye allBy se count check karo.
    expect(screen.getAllByText("Topic Test").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("20m")).toBeTruthy();
    expect(screen.getAllByText("4").length).toBeGreaterThan(0);
    // Stat grid: mobile par 2×2, sm+ par ek row me 4 boxes.
    const statGrid = screen.getByText("Category").closest("div")!.parentElement!;
    expect(statGrid.className).toContain("grid-cols-2");
    expect(statGrid.className).toContain("sm:grid-cols-4");
  });

  it("groups actual series metadata without making up papers", () => {
    state.tests = [
      {
        id: "t1",
        seriesTitle: "Optics bootcamp",
        authorId: "teacher",
        targetExam: "JEE Main",
        testType: "Topic Test",
        questions: [question],
        title: "Lens drill",
        durationMinutes: 20,
        totalMarks: 4,
        instructions: [],
      },
    ];
    mount(<StructuredSeries />);
    expect(screen.getByText("JEE Main · Optics bootcamp")).toBeTruthy();
    fireEvent.click(screen.getByText("Lens drill"));
    fireEvent.click(screen.getByText("Start test"));
    expect(state.startCBTTest).toHaveBeenCalledWith(state.tests[0]);
  });
  it("accepts a numerical PYQ and persists its actual verdict", async () => {
    state.questions = [
      {
        ...question,
        questionType: "numerical",
        numericalAnswer: 2,
        numericalTolerance: 0.01,
        options: [],
      },
    ];
    mount(
      <>
        <PYQExplorer />
        <Probe />
      </>,
    );
    // home → subject → chapter. Years auto-expand on first render now so the
    // numerical input is already on screen; the explicit year click used to
    // toggle it open before auto-expand existed.
    fireEvent.click(screen.getAllByRole("button", { name: "Explore chapters" })[0]);
    fireEvent.click(screen.getByRole("button", { name: /Optics/ }));
    fireEvent.change(screen.getByLabelText("Numerical answer"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByText("Check answer"));
    await waitFor(() =>
      expect(
        JSON.parse(screen.getByTestId("events").textContent!)[0]?.correct,
      ).toBe(true),
    );
  });
  it("renders NEET PYQ explorer with the standard subject and paper layout", () => {
    state.currentExam = 'NEET UG';
    const paper = '2022-09-04 | NEET-UG | Re-test';
    state.questions = [{ ...question, id: 'neet-filter-1', examType: 'NEET UG', year: 2022,
      shiftOrSet: paper, subject: 'Biology', chapter: 'Cell', topic: 'Cytology',
      questionText: 'Cell division?' }];
    mount(<PYQExplorer />);
    expect(screen.queryByText(/NEET-UG · Question & solution filters/)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Biology' })).toBeTruthy();
    expect(screen.getByText('2022-09-04 | NEET-UG | Re-test')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Custom Test' })).toBeTruthy();
  });

  it("does not treat a cached demo 2024 Biology question as a real NEET PYQ", () => {
    state.currentExam = 'NEET UG';
    state.questions = [SAMPLE_QUESTIONS.find((q) => q.id === 'q_bio_1')!];
    mount(<PYQExplorer />);
    expect(screen.getByText('No questions available yet')).toBeTruthy();
    // Metadata-only dated references and the empty filter panel are not shown to students.
    expect(screen.queryByText(/dated paper references/)).toBeNull();
    expect(screen.queryByText(/NEET-UG · Question & solution filters/)).toBeNull();
    expect(screen.queryByText('NEET 2024 Main Paper')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Practice' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Build custom test from these filters' })).toBeNull();
  });

  it("keeps sample NEET 2024 out of the PYQ explorer even for a demo login", () => {
    state.currentExam = 'NEET UG';
    state.currentUser = { id: 'user_stu_1', name: 'Demo Student', role: 'student' };
    state.questions = [SAMPLE_QUESTIONS.find((q) => q.id === 'q_bio_1')!];
    mount(<PYQExplorer />);
    expect(screen.getByText('No questions available yet')).toBeTruthy();
    expect(screen.queryByText(/dated paper references/)).toBeNull();
    expect(screen.queryByText('NEET 2024 Main Paper')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Practice' })).toBeNull();
  });

  it("shows admin-uploaded PYQs even when exam_type is 'NEET' or 'JEE Mains' while profile is 'NEET UG' or 'JEE Main'", () => {
    state.currentExam = 'NEET UG';
    state.questions = [{
      ...question,
      id: 'neet-alias-1',
      examType: 'NEET' as any,
      year: 2023,
      subject: 'Biology',
      chapter: 'Genetics',
      topic: 'Mendel',
      questionText: 'Pea plant cross?',
    }];
    mount(<PYQExplorer />);
    expect(screen.queryByText('No questions available yet')).toBeNull();
    expect(screen.getByText(/1 questions/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Biology' })).toBeTruthy();
  });

  it("paginates history and filters custom attempts", () => {
    state.testAttempts = Array.from({ length: 12 }, (_, i) => ({
      id: `a${i}`,
      testId: i === 0 ? "practice_abc" : `t${i}`,
      userId: "student-a",
      testTitle: `Paper ${i}`,
      targetExam: "JEE Main",
      completedAt: new Date(2026, 8, i + 1).toISOString(),
      score: 10,
      maxScore: 20,
      accuracy: 50,
      timeSpentSeconds: 60,
      correctAnswers: 3,
      incorrectAnswers: 2,
      unattempted: 0,
    }));
    mount(<TestHistoryView />);
    expect(screen.getAllByText(/^Paper \d+$/)).toHaveLength(10);
    fireEvent.click(screen.getByText("Next"));
    expect(screen.getAllByText(/^Paper \d+$/)).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    expect(screen.getAllByText(/^Paper \d+$/)).toHaveLength(1);
  });
});

describe('NCERT reader — source cache aur retry', () => {
  it('jo source ek baar chala, dobara khulte waqt wahi pehle dikhta hai (probe skip)', async () => {
    localStorage.removeItem('sc_ncert_source_v1');
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole('button', { name: 'Class 12 NCERT' }));
    fireEvent.click(screen.getByRole('button', { name: /Physics XII · Part I\b/ }));

    const fetchSpy = vi.fn(async () => ({
      ok: true,
      headers: { get: () => 'application/pdf' },
    }));
    vi.stubGlobal('fetch', fetchSpy);
    fireEvent.click(screen.getByRole('button', { name: 'Chapter 5' }));
    await waitFor(() =>
      expect(
        screen.getByTitle('Physics XII · Part I Chapter 5').getAttribute('src'),
      ).toContain('leph105'),
    );
    const probesFirstTime = fetchSpy.mock.calls.length;
    expect(probesFirstTime).toBeGreaterThan(0);
    cleanup();

    // Dobara wahi chapter: cache se seedha, koi naya probe nahi.
    const fetchSpy2 = vi.fn(async () => ({
      ok: true,
      headers: { get: () => 'application/pdf' },
    }));
    vi.stubGlobal('fetch', fetchSpy2);
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole('button', { name: 'Class 12 NCERT' }));
    fireEvent.click(screen.getByRole('button', { name: /Physics XII · Part I\b/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Chapter 5' }));
    await waitFor(() =>
      expect(
        screen.getByTitle('Physics XII · Part I Chapter 5').getAttribute('src'),
      ).toContain('leph105'),
    );
    expect(fetchSpy2).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    cleanup();
  });

  it('cache me pada dead source par atakta nahi — retry chain dobara chalata hai', async () => {
    // Ek purana (ab dead) cached source pada hai — reader usi par nahi atakna chahiye.
    localStorage.setItem(
      'sc_ncert_source_v1',
      JSON.stringify({ 'leph:6': { src: 'https://dead.example/x.pdf', at: Date.now() } }),
    );
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole('button', { name: 'Class 12 NCERT' }));
    fireEvent.click(screen.getByRole('button', { name: /Physics XII · Part I\b/ }));

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, headers: { get: () => 'application/pdf' } })),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Chapter 6' }));
    await waitFor(() =>
      expect(
        screen.getByTitle('Physics XII · Part I Chapter 6').getAttribute('src'),
      ).toContain('leph106'),
    );
    // Retry button maujood hai (load na hone par user khud bhi try kar sakta hai).
    const retry = screen.getByRole('button', { name: /Dobara try karo/ });
    fireEvent.click(retry);
    await waitFor(() =>
      expect(
        screen.getByTitle('Physics XII · Part I Chapter 6').getAttribute('src'),
      ).toContain('leph106'),
    );
    vi.unstubAllGlobals();
  });
});

describe('NCERT Hub — padhna jaari rakho', () => {
  it('jahan chhoda tha wahi dikhta hai aur ek click me khulta hai', async () => {
    mount(<NCERTHub />);
    fireEvent.click(screen.getByRole('button', { name: 'Class 12 NCERT' }));
    fireEvent.click(screen.getByRole('button', { name: /Physics XII · Part I\b/ }));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, headers: { get: () => 'application/pdf' } })),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Chapter 3' }));
    await waitFor(() =>
      expect(
        screen.getByTitle('Physics XII · Part I Chapter 3').getAttribute('src'),
      ).toContain('leph103'),
    );
    cleanup();

    // DOBARA khulne par: strip dikhta hai, aur click par wahi chapter khulta hai.
    mount(<NCERTHub />);
    const strip = screen.getByRole('button', { name: 'Padhna jaari rakho — Chapter 3' });
    expect(strip.textContent).toContain('Physics XII · Part I');
    fireEvent.click(strip);
    await waitFor(() =>
      expect(
        screen.getByTitle('Physics XII · Part I Chapter 3').getAttribute('src'),
      ).toContain('leph103'),
    );
    vi.unstubAllGlobals();
  });

  it('jo chapter padh liya wo "yaad kar lo" ke roop me dikhta hai', async () => {
    localStorage.setItem(
      'sc_preparation_v1_student-a',
      JSON.stringify({
        rows: [
          {
            id: 'reading:leph1:2',
            kind: 'reading',
            key: 'leph1:2',
            userId: 'student-a',
            data: { book: 'leph1', chapter: 2, completed: true },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        events: [],
      }),
    );
    mount(<NCERTHub />);
    expect(screen.getByText('Yaad kar lo — yahi chapter padha tha')).toBeTruthy();
    expect(screen.getByText(/Physics XII · Part I · Chapter 2/)).toBeTruthy();
  });

  it('is class ki book na ho to School Library aur Book Store ke raste dikhte hain', () => {
    state.currentUser = {
      id: 'student-a',
      name: 'A',
      role: 'student',
      standardClass: 'Class 9',
    } as never;
    const onShowSchoolLibrary = vi.fn();
    mount(<NCERTHub onShowSchoolLibrary={onShowSchoolLibrary} />);

    // Class 9 ke liye abhi books nahi hain — aur Class 10 tak NCERT ka subject
    // Science hi hai (Physics sirf 11–12 me alag book hoti hai).
    expect(
      screen.getByText(/Class 9 · Science ki NCERT book file abhi app me nahi hai/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'School Library kholo' }));
    expect(onShowSchoolLibrary).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Book Store/ }));
    expect(state.setCurrentView).toHaveBeenCalledWith('book-store');
  });
});
