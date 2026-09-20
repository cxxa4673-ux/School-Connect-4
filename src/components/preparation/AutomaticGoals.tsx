import React, { useEffect, useState } from "react";
import { useApp } from "../../context/AppContext";
import { usePreparation } from "../../context/PreparationContext";
import { dailyActivity, ownAttempts } from "../../lib/preparation";
import { localDayKey } from "../../lib/dailyGoals";
import { Panel, button, field, PrepSyncNotice } from "./PrepUI";
export function AutomaticGoals() {
  const { currentExam, currentUser, testAttempts } = useApp();
  const { rows, events, put } = usePreparation();
  const [day, setDay] = useState(localDayKey());
  useEffect(() => {
    const timer = window.setInterval(() => setDay(localDayKey()), 30000);
    return () => clearInterval(timer);
  }, []);
  const saved = rows.find(
    (r) => r.kind === "goal" && r.data.exam === currentExam,
  );
  const [questions, setQuestions] = useState(30),
    [tests, setTests] = useState(1);
  const [message, setMessage] = useState("");
  useEffect(() => {
    setQuestions(Number(saved?.data.questions ?? 30));
    setTests(Number(saved?.data.tests ?? 1));
    setMessage("");
  }, [saved?.updatedAt, currentExam]);
  const progress = dailyActivity(
    events,
    ownAttempts(testAttempts, currentUser.id),
    day,
    currentExam,
  );
  return (
    <>
      <PrepSyncNotice />
      <Panel
        title="Automatic daily targets"
        description={`${currentExam} · ${day} · Repeats daily. Checked questions and submitted tests update progress automatically; manual goals below remain separate.`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (
              !Number.isInteger(questions) ||
              questions < 1 ||
              questions > 1000 ||
              !Number.isInteger(tests) ||
              tests < 1 ||
              tests > 20
            ) {
              setMessage("Use 1–1000 questions and 1–20 tests.");
              return;
            }
            put("goal", currentExam, { exam: currentExam, questions, tests });
            setMessage("Daily targets saved.");
          }}
          className="flex flex-wrap gap-3 items-end"
        >
          <label className="text-sm">
            Questions per day
            <input
              className={field}
              type="number"
              min="1"
              max="1000"
              required
              value={questions}
              onChange={(e) => setQuestions(Number(e.target.value))}
            />
          </label>
          <label className="text-sm">
            Tests per day
            <input
              className={field}
              type="number"
              min="1"
              max="20"
              required
              value={tests}
              onChange={(e) => setTests(Number(e.target.value))}
            />
          </label>
          <button className={button}>Save automatic targets</button>
        </form>
        {message && (
          <p role="status" className="text-sm text-blue-300">
            {message}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {(["questions", "tests"] as const).map((k) => {
            const target = Number(saved?.data[k] || 0);
            return (
              <div key={k} className="rounded-xl bg-slate-800 p-4">
                <p className="text-sm capitalize">
                  {k === "questions"
                    ? "Unique questions checked / attempted in tests"
                    : "Tests submitted"}
                </p>
                <p className="text-2xl font-bold my-2">
                  {progress[k]}{" "}
                  <span className="text-sm text-slate-400">
                    / {target || "Target not set"}
                  </span>
                </p>
                {target > 0 && (
                  <>
                    <progress
                      aria-label={`${k} daily progress`}
                      className="w-full accent-blue-500"
                      max={target}
                      value={Math.min(progress[k], target)}
                    />
                    <p className="text-xs text-emerald-400">
                      {progress[k] >= target
                        ? "Daily target achieved!"
                        : `${target - progress[k]} to go`}
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-xs text-slate-400">
          A question counts once per day across practice and tests. Merely
          opening its solution does not count.
        </p>
      </Panel>
    </>
  );
}
