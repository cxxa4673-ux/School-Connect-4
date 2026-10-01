import React, { useState } from "react";
import { useApp } from "../../context/AppContext";
import { usePreparation } from "../../context/PreparationContext";
import {
  chapterKey,
  matchingQuestions,
  selectQuestions,
  validateTemplate,
  type TestTemplate,
} from "../../lib/preparation";
import { Panel, button, field, secondary, PrepSyncNotice } from "./PrepUI";
import { Button } from '../ui/Button';
export function CustomTestBuilder() {
  const { currentExam } = useApp();
  return <Builder key={currentExam} />;
}
function Builder() {
  const { questions, currentExam, currentUser } = useApp();
  const { rows, put, startPractice } = usePreparation();
  const [config, setConfig] = useState<TestTemplate>({
    name: "My practice test",
    exam: currentExam,
    subjects: [],
    chapters: [],
    difficulty: "All",
    questionType: "All",
    count: 10,
    minutes: 20,
  });
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const patch = (p: Partial<TestTemplate>) => {
    setConfig((c) => ({ ...c, ...p }));
    setMessage("");
  };
  const bank = questions.filter((q) => q.examType === currentExam);
  const subjects = [...new Set(bank.map((q) => q.subject))];
  const chapters = [
    ...new Map(
      bank
        .filter(
          (q) => !config.subjects.length || config.subjects.includes(q.subject),
        )
        .map((q) => [chapterKey(q.examType, q.subject, q.chapter), q]),
    ).entries(),
  ];
  const matches = matchingQuestions(bank, config);
  const templates = rows.filter(
    (r) =>
      r.kind === "template" && r.data.exam === currentExam && !r.data.deleted,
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
        <Button variant="ghost"
          className={secondary}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close builder" : "Open custom-test builder"}
        </Button>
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
                        })
                      }
                    />
                    {q.subject} · {q.chapter}
                  </label>
                ))}
              </div>
            </fieldset>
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
            <p className="text-sm text-blue-300">
              {matches.length} matching questions · Practice scheme: +4 / −1.
              Not an official exam-pattern simulation.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost"
                className={button}
                disabled={!matches.length}
                onClick={run}
              >
                Start custom test
              </Button>
              <Button variant="ghost"
                className={secondary}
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
              </Button>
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
                    <Button variant="ghost"
                      className="text-rose-300"
                      onClick={() => {
                        if (window.confirm("Delete this saved setup?"))
                          put("template", t.id.split(":template:")[1], {
                            ...t.data,
                            deleted: true,
                          });
                      }}
                    >
                      Delete setup
                    </Button>
                  </div>
                ))}
              </details>
            )}
            {message && (
              <p role="status" className="text-sm text-amber-300">
                {message}
              </p>
            )}
          </div>
        )}
      </Panel>
    </>
  );
}
