import { TemplateButton } from '../ui/TemplateButton';
import { useState } from "react";
import type { Question } from "../../types";
import { useApp } from "../../context/AppContext";
import { usePreparation } from "../../context/PreparationContext";
import {
  chapterKey,
  matchingQuestions,
  selectQuestions,
  validateTemplate,
  type TestTemplate,
} from "../../lib/preparation";
import { examMatches } from "../../lib/pyqExamMatch";
import { PrepSyncNotice } from "./PrepUI";
import { ArrowLeft, Bookmark, Play, Trophy } from "lucide-react";
import "./CustomTestBuilder.css";
import { Button } from "../ui/Button";
import { useIsMobilePortal } from "../layout/studentMobile/useIsMobilePortal";

interface BuilderProps {
  /** A separately scoped NEET safe-bank read, when the all-exam 5,000-row cap is hit. */
  questionBank?: Question[];
  initialFilters?: Partial<TestTemplate>;
  startExpanded?: boolean;
  /** The focused PYQ workspace renders the builder directly. */
  embedded?: boolean;
  onClose?: () => void;
}
export function CustomTestBuilder(props: BuilderProps = {}) {
  const { currentExam } = useApp();
  return <Builder key={currentExam} {...props} />;
}
function Builder({
  questionBank,
  initialFilters,
  startExpanded = false,
  embedded = false,
  onClose,
}: BuilderProps) {
  const { questions, currentExam, currentUser } = useApp();
  const { rows, put, startPractice } = usePreparation();
  const [config, setConfig] = useState<TestTemplate>(() => ({
    name: "My practice test",
    subjects: [],
    chapters: [],
    difficulty: "All",
    questionType: "All",
    count: 10,
    minutes: 20,
    ...initialFilters,
    // Pre-selected filters cannot silently launch another exam's questions.
    exam: currentExam,
  }));
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(startExpanded);
  const mobilePortal = useIsMobilePortal();
  const patch = (p: Partial<TestTemplate>) => {
    setConfig((c) => ({ ...c, ...p }));
    setMessage("");
  };
  const bank = (questionBank ?? questions).filter((q) =>
    examMatches(q.examType, currentExam),
  );
  const isNeet = examMatches(currentExam, "NEET UG");
  const years = [
    ...new Set(
      bank.map((q) => q.year).filter((y) => Number.isInteger(y) && y > 0),
    ),
  ].sort((a, b) => b - a);
  const inYear = bank.filter(
    (q) =>
      (!config.yearFrom || q.year >= config.yearFrom) &&
      (!config.yearTo || q.year <= config.yearTo) &&
      (!isNeet || !config.year || q.year === config.year),
  );
  const papers = [
    ...new Set(
      inYear
        .map((q) => q.shiftOrSet)
        .filter((label): label is string => !!label?.trim()),
    ),
  ].sort();
  const inPaper = inYear.filter(
    (q) => !isNeet || !config.paper || q.shiftOrSet === config.paper,
  );
  const subjects = [...new Set(inPaper.map((q) => q.subject))];
  const chapters = [
    ...new Map(
      inPaper
        .filter(
          (q) => !config.subjects.length || config.subjects.includes(q.subject),
        )
        .map((q) => [chapterKey(q.examType, q.subject, q.chapter), q]),
    ).entries(),
  ];
  const topics = [
    ...new Set(
      inPaper
        .filter(
          (q) =>
            (!config.subjects.length || config.subjects.includes(q.subject)) &&
            (!config.chapters.length ||
              config.chapters.includes(
                chapterKey(q.examType, q.subject, q.chapter),
              ) ||
              config.chapters.includes(
                chapterKey(currentExam, q.subject, q.chapter),
              )),
        )
        .map((q) => q.topic)
        .filter((topic) => topic?.trim()),
    ),
  ].sort();
  const matches = [
    ...new Map(matchingQuestions(bank, config).map((q) => [q.id, q])).values(),
  ];
  const templates = rows.filter(
    (r) =>
      r.kind === "template" &&
      examMatches(String(r.data.exam || ""), currentExam) &&
      !r.data.deleted,
  );
  /**
   * The phone design's three timing presets. They are expressed in the same
   * `count`/`minutes` fields the form already writes, so a preset is just a
   * one-tap `patch` — no second source of truth for the test.
   */
  const durationPresets: { label: string; count: number; minutes: number }[] = [
    { label: "15 Qs · 30m", count: 15, minutes: 30 },
    { label: "30 Qs · 60m", count: 30, minutes: 60 },
    { label: "75 Qs · 180m", count: 75, minutes: 180 },
  ];

  const run = () => {
    const problem = validateTemplate(config, matches.length);
    if (problem) {
      setMessage(problem);
      return;
    }
    try {
      startPractice(
        selectQuestions(matches, config.count),
        config.name,
        config.minutes,
      );
    } catch (e) {
      setMessage((e as Error).message);
    }
  };
  if (currentUser.role !== "student") return null;
  const changeYearRange = (side: "from" | "to", value: string) => {
    const year = value ? Number(value) : undefined;
    const from = side === "from" ? year : config.yearFrom;
    const to = side === "to" ? year : config.yearTo;
    patch({
      yearFrom: from,
      yearTo: to,
      year: undefined,
      paper: undefined,
      subjects: [],
      chapters: [],
      topic: undefined,
    });
  };
  const save = () => {
    const problem = validateTemplate(config, matches.length);
    if (problem) {
      setMessage(problem);
      return;
    }
    put("template", crypto.randomUUID(), config);
    setMessage("Setup saved.");
  };
  return (
    <div className="custom-test-builder" data-testid="custom-test-builder">
      <PrepSyncNotice />
      {embedded ? (
        <TemplateButton
          type="button"
          className="ctb-back"
          aria-label="Close custom test builder"
          onClick={onClose}
        >
          <ArrowLeft size={15} /> PYQs / Custom Test Builder
        </TemplateButton>
      ) : (
        <div className="ctb-collapsed">
          <h2>Build your own practice test</h2>
          <p>
            Choose chapters, question types and timing. Save a setup for later.
          </p>
          <Button
            variant="secondary"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? "Close builder" : "Open custom-test builder"}
          </Button>
        </div>
      )}
      {(embedded || open) && (
        <>
          <header className="ctb-header">
            <div>
              <h1>Create Your Perfect PYQ Test</h1>
              <p>
                Choose from {bank.length.toLocaleString()} available{" "}
                {currentExam} questions in your bank.
              </p>
            </div>
            <span>{currentExam}</span>
          </header>
          <div className="ctb-layout">
            <div className="ctb-config">
              <section className="ctb-section">
                <h2>1. Select Subjects &amp; Chapters</h2>
                <p>Leave subjects or chapters unselected to include all.</p>
                <fieldset>
                  <legend>Subjects</legend>
                  <div className="ctb-subjects">
                    {subjects.map((s) => {
                      const count = new Set(
                        inPaper
                          .filter((q) => q.subject === s)
                          .map((q) => q.chapter),
                      ).size;
                      return (
                        <label
                          key={s}
                          className={
                            config.subjects.includes(s) ? "selected" : ""
                          }
                        >
                          <input
                            type="checkbox"
                            checked={config.subjects.includes(s)}
                            onChange={(e) =>
                              patch({
                                subjects: e.target.checked
                                  ? [...config.subjects, s]
                                  : config.subjects.filter((v) => v !== s),
                                chapters: [],
                                ...(isNeet ? { topic: undefined } : {}),
                              })
                            }
                          />
                          {s} <span>· {count} chapters</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <fieldset className="ctb-chapters">
                  <legend>Chapters</legend>
                  {chapters.length ? (
                    <div>
                      {chapters.map(([key, q]) => (
                        <label key={key}>
                          <input
                            type="checkbox"
                            checked={config.chapters.includes(key)}
                            onChange={(e) =>
                              patch({
                                chapters: e.target.checked
                                  ? [...config.chapters, key]
                                  : config.chapters.filter((v) => v !== key),
                                ...(isNeet ? { topic: undefined } : {}),
                              })
                            }
                          />
                          <span>
                            {q.subject} · {q.chapter}
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p>No chapters available for the current filters.</p>
                  )}
                </fieldset>
              </section>
              <section className="ctb-section">
                <h2>2. Question Types &amp; Years</h2>
                <div
                  className="ctb-mode"
                  role="group"
                  aria-label="Question type quick filters"
                >
                  {[
                    ["All", "Mixed"],
                    ["single_correct", "Single correct"],
                    ["numerical", "Numerical Only"],
                  ].map(([value, label]) => (
                    <TemplateButton
                      type="button"
                      key={value}
                      aria-pressed={config.questionType === value}
                      onClick={() => patch({ questionType: value })}
                    >
                      {label}
                    </TemplateButton>
                  ))}
                </div>
                <div className="ctb-fields ctb-two">
                  <label>
                    From year
                    <select
                      aria-label="From year"
                      value={config.yearFrom ?? ""}
                      onChange={(e) => changeYearRange("from", e.target.value)}
                    >
                      <option value="">Any year</option>
                      {years.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    To year
                    <select
                      aria-label="To year"
                      value={config.yearTo ?? ""}
                      onChange={(e) => changeYearRange("to", e.target.value)}
                    >
                      <option value="">Any year</option>
                      {years.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p>
                  Year filters exclude questions without a recorded year. Mixed
                  includes all question types.
                </p>
                {config.yearFrom &&
                config.yearTo &&
                config.yearFrom > config.yearTo ? (
                  <p role="status" className="ctb-range-error">
                    Choose a valid year range: the starting year must not be
                    later than the ending year.
                  </p>
                ) : null}
                {isNeet && (
                  <div className="ctb-fields ctb-two">
                    <label>
                      Year
                      <select
                        aria-label="Custom test year"
                        value={config.year ?? ""}
                        onChange={(e) =>
                          patch({
                            year: e.target.value
                              ? Number(e.target.value)
                              : undefined,
                            paper: undefined,
                            subjects: [],
                            chapters: [],
                            topic: undefined,
                          })
                        }
                      >
                        <option value="">All years</option>
                        {years
                          .filter(
                            (y) =>
                              (!config.yearFrom || y >= config.yearFrom) &&
                              (!config.yearTo || y <= config.yearTo),
                          )
                          .map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Paper / sitting
                      <select
                        aria-label="Custom test paper"
                        value={config.paper ?? ""}
                        onChange={(e) =>
                          patch({
                            paper: e.target.value || undefined,
                            subjects: [],
                            chapters: [],
                            topic: undefined,
                          })
                        }
                      >
                        <option value="">All papers and practice</option>
                        {papers.map((paper) => (
                          <option key={paper} value={paper}>
                            {paper}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Topic
                      <select
                        aria-label="Custom test topic"
                        value={config.topic ?? ""}
                        onChange={(e) =>
                          patch({ topic: e.target.value || undefined })
                        }
                      >
                        <option value="">All topics</option>
                        {topics.map((topic) => (
                          <option key={topic} value={topic}>
                            {topic}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Search question text
                      <input
                        aria-label="Custom test question search"
                        type="search"
                        placeholder="Optional question text…"
                        value={config.searchText ?? ""}
                        onChange={(e) => patch({ searchText: e.target.value })}
                      />
                    </label>
                    <p>
                      Correct answers and solutions are shown after submission.
                    </p>
                  </div>
                )}
                <div className="ctb-fields ctb-two">
                  <label>
                    Difficulty
                    <select
                      value={config.difficulty}
                      onChange={(e) => patch({ difficulty: e.target.value })}
                    >
                      {["All", "Easy", "Medium", "Hard"].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Question type
                    <select
                      value={config.questionType}
                      onChange={(e) => patch({ questionType: e.target.value })}
                    >
                      <option value="All">All types</option>
                      <option value="single_correct">Single correct</option>
                      <option value="numerical">Numerical</option>
                      <option value="assertion_reason">
                        Assertion / reason
                      </option>
                      <option value="multi_correct">Multiple correct</option>
                    </select>
                  </label>
                </div>
              </section>
              <section className="ctb-section">
                <h2>3. Timing &amp; Marking</h2>
                <div className="ctb-fields ctb-three">
                  <label>
                    Questions
                    <input
                      type="number"
                      min="1"
                      max="200"
                      value={config.count}
                      onChange={(e) => patch({ count: Number(e.target.value) })}
                    />
                  </label>
                  <label>
                    Minutes
                    <input
                      type="number"
                      min="1"
                      max="360"
                      value={config.minutes}
                      onChange={(e) =>
                        patch({ minutes: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Marking<span className="ctb-fixed">+4 / −1 (fixed)</span>
                  </label>
                </div>
                {mobilePortal && (
                  <div className="mt-3">
                    <p className="mb-1.5 text-xs font-bold">Question Count &amp; Duration</p>
                    <div className="grid grid-cols-3 gap-2">
                      {durationPresets.map((preset) => {
                        const active =
                          config.count === preset.count &&
                          config.minutes === preset.minutes;
                        return (
                          <Button
                            key={preset.label}
                            variant={active ? "primary" : "secondary"}
                            size="sm"
                            aria-pressed={active}
                            onClick={() =>
                              patch({
                                count: preset.count,
                                minutes: preset.minutes,
                              })
                            }
                            className="rounded-xl text-[11px] font-bold"
                          >
                            {preset.label}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <p>
                  Practice scheme is fixed; this is not an official exam-pattern
                  simulation.
                </p>
              </section>
              <section className="ctb-section">
                <h2>Saved setups</h2>
                <div className="ctb-fields ctb-two">
                  <label>
                    Test name
                    <input
                      maxLength={100}
                      value={config.name}
                      onChange={(e) => patch({ name: e.target.value })}
                    />
                  </label>
                  <label>
                    Saved setups
                    <select
                      value=""
                      onChange={(e) => {
                        const r = templates.find(
                          (t) => t.id === e.target.value,
                        );
                        if (r) {
                          setConfig(r.data as unknown as TestTemplate);
                          setMessage("Setup loaded.");
                        }
                      }}
                    >
                      <option value="">Load a setup…</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {String(t.data.name)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {templates.length > 0 && (
                  <details className="ctb-saved">
                    <summary>Manage saved setups</summary>
                    {templates.map((t) => (
                      <div key={t.id}>
                        <span>{String(t.data.name)}</span>
                        <TemplateButton
                          type="button"
                          onClick={() => {
                            if (window.confirm("Delete this saved setup?"))
                              put("template", t.id.split(":template:")[1], {
                                ...t.data,
                                deleted: true,
                              });
                          }}
                        >
                          Delete setup
                        </TemplateButton>
                      </div>
                    ))}
                  </details>
                )}
              </section>
            </div>
            <aside className="ctb-summary">
              <h2>Test Summary</h2>
              <div className="ctb-trophy">
                <Trophy size={27} />
              </div>
              <h3>{config.name || "My practice test"}</h3>
              <dl>
                <div>
                  <dt>Matching questions</dt>
                  <dd>{matches.length}</dd>
                </div>
                <div>
                  <dt>Total questions</dt>
                  <dd>{config.count}</dd>
                </div>
                <div>
                  <dt>Total marks</dt>
                  <dd>
                    {Number.isInteger(config.count) && config.count > 0
                      ? config.count * 4
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{config.minutes} minutes</dd>
                </div>
                <div>
                  <dt>Subjects</dt>
                  <dd>
                    {config.subjects.length
                      ? config.subjects.join(" · ")
                      : "All available"}
                  </dd>
                </div>
                <div>
                  <dt>Difficulty</dt>
                  <dd>
                    {config.difficulty === "All"
                      ? "All available"
                      : config.difficulty}
                  </dd>
                </div>
              </dl>
              <TemplateButton type="button" className="ctb-primary" onClick={run}>
                <Play size={15} /> Start custom test
              </TemplateButton>
              <TemplateButton type="button" className="ctb-save" onClick={save}>
                <Bookmark size={15} /> Save setup
              </TemplateButton>
              {message && (
                <p role="status" className="ctb-message">
                  {message}
                </p>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
