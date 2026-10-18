import React, { useState } from "react";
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
import { Panel, button, field, secondary, PrepSyncNotice } from "./PrepUI";

interface BuilderProps {
  /** A separately scoped NEET safe-bank read, when the all-exam 5,000-row cap is hit. */
  questionBank?: Question[];
  initialFilters?: Partial<TestTemplate>;
  startExpanded?: boolean;
}
export function CustomTestBuilder(props: BuilderProps = {}) {
  const { currentExam } = useApp();
  return <Builder key={currentExam} {...props} />;
}
function Builder({ questionBank, initialFilters, startExpanded = false }: BuilderProps) {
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
  const patch = (p: Partial<TestTemplate>) => {
    setConfig((c) => ({ ...c, ...p }));
    setMessage("");
  };
  const bank = (questionBank ?? questions).filter((q) => examMatches(q.examType, currentExam));
  const isNeet = examMatches(currentExam, 'NEET UG');
  const years = [...new Set(bank.map((q) => q.year).filter((y) => Number.isInteger(y) && y > 0))].sort((a, b) => b - a);
  const inYear = bank.filter((q) => !isNeet || !config.year || q.year === config.year);
  const papers = [...new Set(inYear.map((q) => q.shiftOrSet).filter((label): label is string => !!label?.trim()))].sort();
  const inPaper = inYear.filter((q) => !isNeet || !config.paper || q.shiftOrSet === config.paper);
  const subjects = [...new Set(inPaper.map((q) => q.subject))];
  const chapters = [
    ...new Map(
      inPaper
        .filter((q) => !config.subjects.length || config.subjects.includes(q.subject))
        .map((q) => [chapterKey(q.examType, q.subject, q.chapter), q]),
    ).entries(),
  ];
  const topics = [...new Set(inPaper
    .filter((q) => (!config.subjects.length || config.subjects.includes(q.subject)) &&
      (!config.chapters.length ||
        config.chapters.includes(chapterKey(q.examType, q.subject, q.chapter)) ||
        config.chapters.includes(chapterKey(currentExam, q.subject, q.chapter))))
    .map((q) => q.topic).filter((topic) => topic?.trim()))].sort();
  const matches = matchingQuestions(bank, config);
  const templates = rows.filter(
    (r) =>
      r.kind === "template" && examMatches(String(r.data.exam || ''), currentExam) && !r.data.deleted,
  );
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
  return (
    <>
      <PrepSyncNotice />
      <Panel
        title="Build your own practice test"
        description="Choose chapters, question types and timing. Save a setup and draw a fresh random set whenever you return."
      >
        <button
          type="button"
          className="btn btn-outline"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close builder" : "Open custom-test builder"}
        </button>
        {open && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <label>
                Test name
                <input
                  className={field}
                  maxLength={100}
                  value={config.name}
                  onChange={(e) => patch({ name: e.target.value })}
                />
              </label>
              <label>
                Saved setups
                <select
                  className={field}
                  value=""
                  onChange={(e) => {
                    const r = templates.find((t) => t.id === e.target.value);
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
            {isNeet && (
              <div className="grid sm:grid-cols-2 gap-3">
                <label>
                  Year
                  <select aria-label="Custom test year" className={field} value={config.year ?? ''}
                    onChange={(e) => patch({ year: e.target.value ? Number(e.target.value) : undefined, paper: undefined, subjects: [], chapters: [], topic: undefined })}>
                    <option value="">All years</option>
                    {years.map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                </label>
                <label>
                  Paper / sitting
                  <select aria-label="Custom test paper" className={field} value={config.paper ?? ''}
                    onChange={(e) => patch({ paper: e.target.value || undefined, subjects: [], chapters: [], topic: undefined })}>
                    <option value="">All papers and practice</option>
                    {papers.map((paper) => <option key={paper} value={paper}>{paper}</option>)}
                  </select>
                </label>
              </div>
            )}
            <fieldset>
              <legend className="text-sm mb-2">
                Subjects (none selected = all)
              </legend>
              <div className="flex flex-wrap gap-4">
                {subjects.map((s) => (
                  <label className="text-sm flex gap-2 items-center" key={s}>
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
                    {s}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm mb-2">
                Chapters (none selected = all)
              </legend>
              <div className="max-h-44 overflow-auto grid sm:grid-cols-2 gap-2">
                {chapters.map(([key, q]) => (
                  <label className="text-sm flex gap-2" key={key}>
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
                    {q.subject} · {q.chapter}
                  </label>
                ))}
              </div>
            </fieldset>
            {isNeet && (
              <div className="grid sm:grid-cols-2 gap-3">
                <label>
                  Topic
                  <select aria-label="Custom test topic" className={field} value={config.topic ?? ''}
                    onChange={(e) => patch({ topic: e.target.value || undefined })}>
                    <option value="">All topics</option>
                    {topics.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
                  </select>
                </label>
                <label>
                  Search question text
                  <input aria-label="Custom test question search" type="search" className={field}
                    placeholder="Optional question text…" value={config.searchText ?? ''}
                    onChange={(e) => patch({ searchText: e.target.value })} />
                </label>
                <p className="sm:col-span-2 text-xs text-[var(--muted)]">Correct answers aur detailed solutions test submit ke baad hi dikhte hain; unhe pehle se filter nahi karte.</p>
              </div>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <label>
                Difficulty
                <select
                  className={field}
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
                  className={field}
                  value={config.questionType}
                  onChange={(e) => patch({ questionType: e.target.value })}
                >
                  <option value="All">All types</option>
                  <option value="single_correct">Single correct</option>
                  <option value="numerical">Numerical</option>
                  <option value="assertion_reason">Assertion / reason</option>
                </select>
              </label>
              <label>
                Questions
                <input
                  className={field}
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
                  className={field}
                  type="number"
                  min="1"
                  max="360"
                  value={config.minutes}
                  onChange={(e) => patch({ minutes: Number(e.target.value) })}
                />
              </label>
            </div>
            <p className="text-sm text-[var(--ink-2)]">
              {matches.length} matching questions · Practice scheme: +4 / −1.
              Not an official exam-pattern simulation.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!matches.length}
                onClick={run}
              >
                Start custom test
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  const problem = validateTemplate(config, matches.length);
                  if (problem) {
                    setMessage(problem);
                    return;
                  }
                  put("template", crypto.randomUUID(), config);
                  setMessage("Setup saved.");
                }}
              >
                Save setup
              </button>
            </div>
            {templates.length > 0 && (
              <details>
                <summary className="text-sm cursor-pointer">
                  Manage saved setups
                </summary>
                {templates.map((t) => (
                  <div
                    key={t.id}
                    className="flex justify-between gap-3 mt-2 text-sm"
                  >
                    <span>{String(t.data.name)}</span>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm text-[var(--danger)]"
                      onClick={() => {
                        if (window.confirm("Delete this saved setup?"))
                          put("template", t.id.split(":template:")[1], {
                            ...t.data,
                            deleted: true,
                          });
                      }}
                    >
                      Delete setup
                    </button>
                  </div>
                ))}
              </details>
            )}
            {message && (
              <p role="status" className="text-sm text-[var(--warn-ink)]">
                {message}
              </p>
            )}
          </div>
        )}
      </Panel>
    </>
  );
}
