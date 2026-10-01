import React, { useState } from "react";
import { useApp } from "../../context/AppContext";
import { ownAttempts } from "../../lib/preparation";
import { Panel, button, field, secondary } from "./PrepUI";
import { Button } from '../ui/Button';
export function StructuredSeries() {
  const {
    tests,
    currentExam,
    currentUser,
    testAttempts,
    startCBTTest,
    setCurrentView,
  } = useApp();
  const [selected, setSelected] = useState(""),
    [status, setStatus] = useState("All");
  // Existing authored papers form truthful exam/type collections, not invented paid products or schedules.
  const papers = tests.filter(
    (t) =>
      t.targetExam === currentExam &&
      !t.id.startsWith("practice_") &&
      !t.localOnly,
  );
  const groupKey = (t: (typeof papers)[number]) =>
    t.seriesTitle ? `${t.authorId || "public"}::${t.seriesTitle}` : t.testType;
  const groupName = (key: string) =>
    papers.find((t) => groupKey(t) === key)?.seriesTitle || key;
  const types = [...new Set(papers.map(groupKey))];
  const [testType, setTestType] = useState("All");
  const attempts = ownAttempts(testAttempts, currentUser.id, currentExam);
  const active = types.includes(selected as (typeof types)[number])
    ? selected
    : "";
  const list = papers.filter(
    (t) =>
      (testType === "All" || t.testType === testType) &&
      (!active || groupKey(t) === active) &&
      (status === "All" ||
        (status === "Completed") === attempts.some((a) => a.testId === t.id)),
  );
  return (
    <Panel
      title="Explore test collections"
      description={`${currentExam} · Named teacher series and exam/type collections. Browse the syllabus, optional recommended dates and your completion progress.`}
    >
      {!types.length ? (
        <p className="text-sm text-slate-400">
          No published collections for this exam yet. Use the custom-test
          builder with available questions, or ask your teacher to publish
          tests.
        </p>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {types.map((type) => {
              const group = papers.filter((t) => groupKey(t) === type);
              const completed = group.filter((t) =>
                attempts.some((a) => a.testId === t.id),
              ).length;
              return (
                <Button variant="ghost"
                  key={type}
                  aria-pressed={active === type}
                  className={`text-left rounded-xl border p-4 ${active === type ? "border-blue-500 bg-blue-950/30" : "border-slate-700 bg-slate-800"}`}
                  onClick={() => setSelected(active === type ? "" : type)}
                >
                  <h3 className="font-semibold">
                    {currentExam} · {groupName(type)}
                  </h3>
                  <p className="text-sm my-2">
                    {group.length} tests ·{" "}
                    {group.reduce((n, t) => n + (t.questions?.length || 0), 0)}{" "}
                    questions
                  </p>
                  <progress
                    className="w-full accent-blue-500"
                    aria-label={`${type} completion`}
                    max={group.length}
                    value={completed}
                  />
                  <p className="text-xs text-slate-400">
                    {completed}/{group.length} completed · Explore collection →
                  </p>
                </Button>
              );
            })}
          </div>
          <label className="block max-w-xs text-sm">
            Test category
            <select
              className={field}
              value={testType}
              onChange={(e) => setTestType(e.target.value)}
            >
              {["All", ...new Set(papers.map((t) => t.testType))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="block max-w-xs text-sm">
            Attempt status
            <select
              className={field}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {["All", "Unattempted", "Completed"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <div className="max-h-96 overflow-auto space-y-3">
            {list.map((test) => {
              const done = attempts.filter((a) => a.testId === test.id);
              return (
                <details
                  key={test.id}
                  className="border border-slate-700 rounded-xl p-4"
                >
                  <summary className="cursor-pointer font-semibold">
                    {test.title}{" "}
                    <span className="text-xs text-blue-400">
                      {done.length ? "Completed" : "Not attempted"}
                    </span>
                  </summary>
                  <p className="text-sm text-slate-400 my-3">
                    {test.testType} · {test.subject || "Mixed subjects"} ·{" "}
                    {test.chapter || "Full syllabus"} · {test.durationMinutes}{" "}
                    minutes · {test.totalMarks} marks
                  </p>
                  {test.scheduledAt && (
                    <p className="text-xs text-blue-300 mb-3">
                      Recommended date:{" "}
                      {new Date(test.scheduledAt).toLocaleString()} (practice is
                      available anytime)
                    </p>
                  )}
                  <ul className="text-xs text-slate-400 list-disc pl-4 mb-3">
                    {test.instructions.map((v, i) => (
                      <li key={i}>{v}</li>
                    ))}
                  </ul>
                  {done.length > 0 && (
                    <p className="text-sm mb-2">
                      Best score: {Math.max(...done.map((a) => a.score))} ·{" "}
                      {done.length} attempt(s)
                    </p>
                  )}
                  <Button variant="ghost"
                    className={button}
                    onClick={() =>
                      currentUser.role === "parent"
                        ? setCurrentView("parent-mirror")
                        : startCBTTest(test)
                    }
                  >
                    {currentUser.role === "parent"
                      ? "View child results"
                      : done.length
                        ? "Retake test"
                        : "Start test"}
                  </Button>
                </details>
              );
            })}
            {!list.length && (
              <p className="text-sm text-slate-400">
                No tests match this status.
              </p>
            )}
          </div>
          {active && (
            <Button variant="ghost" className={secondary} onClick={() => setSelected("")}>
              Show all collections
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}
