import React, { useState } from "react";
import { useApp } from "../../context/AppContext";
import { usePreparation } from "../../context/PreparationContext";
import { ownAttempts, questionStats, chapterKey } from "../../lib/preparation";
import { Panel, button, field, PrepSyncNotice } from "./PrepUI";
export function ReadinessOverview() {
  const { currentExam, currentUser, questions, testAttempts, setCurrentView } =
    useApp();
  const { events } = usePreparation();
  const [days, setDays] = useState(30);
  const cutoff = new Date(Date.now() - days * 86400000).toISOString();
  const attempts = ownAttempts(
    testAttempts,
    currentUser.id,
    currentExam,
  ).filter((a) => a.completedAt >= cutoff);
  const recent = events.filter((e) => e.exam === currentExam && e.at >= cutoff);
  const bank = questions.filter((q) => q.examType === currentExam);
  const stats = questionStats(bank, recent, attempts);
  const answered = attempts.reduce((n, a) => n + a.attemptedQuestions, 0);
  const seconds = attempts.reduce((n, a) => n + a.timeSpentSeconds, 0);
  const chapters = [
    ...new Set(bank.map((q) => chapterKey(currentExam, q.subject, q.chapter))),
  ]
    .map((key) => {
      const qs = bank.filter(
        (q) => chapterKey(currentExam, q.subject, q.chapter) === key,
      );
      return {
        key,
        name: `${qs[0].subject} · ${qs[0].chapter}`,
        ...questionStats(qs, recent, attempts),
      };
    })
    .filter((c) => c.attempted > 0)
    .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100))
    .slice(0, 5);
  return (
    <>
      <PrepSyncNotice />
      <Panel
        title="Exam readiness overview"
        description={`${currentExam} · Actual activity, not a predicted percentile or rank. Coverage refers only to your available question bank.`}
      >
        <label className="block max-w-xs text-sm">
          Reporting period
          <select
            className={field}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            ["PYQ coverage", bank.length ? `${stats.coverage}%` : "—"],
            [
              "Latest-answer accuracy",
              stats.accuracy === null ? "—" : `${stats.accuracy}%`,
            ],
            ["Submitted tests", attempts.length],
            [
              "Test time / attempted Q",
              answered ? `${Math.round(seconds / answered)}s` : "—",
            ],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-800 p-4">
              <p className="text-xs text-slate-400">{label}</p>
              <p className="mt-2 text-2xl font-bold">{value}</p>
            </div>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <h3 className="font-semibold mb-2">Chapters to review first</h3>
            {chapters.length ? (
              chapters.map((c) => (
                <div
                  key={c.key}
                  className="flex justify-between gap-3 py-2 text-sm border-b border-slate-800"
                >
                  <span>{c.name}</span>
                  <span>
                    {c.accuracy}% · {c.attempted} Q
                  </span>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-400">
                Complete some practice to reveal chapter-level insights.
              </p>
            )}
          </div>
          <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 p-4">
            <h3 className="font-semibold">Your next action</h3>
            <p className="text-sm my-3 text-slate-300">
              {chapters.some((c) => (c.accuracy ?? 100) < 60)
                ? "Review the lowest-accuracy chapter, then try a targeted practice set."
                : !attempts.length
                  ? "Take a timed test to establish your speed and accuracy baseline."
                  : "Build a test from chapters you have not attempted yet."}
            </p>
            <button
              className={button}
              onClick={() =>
                setCurrentView(
                  chapters.some((c) => (c.accuracy ?? 100) < 60)
                    ? "pyq"
                    : "test-series",
                )
              }
            >
              Continue preparation
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-400">
          Small samples are not proof of mastery. Test time includes time on
          unanswered questions.
        </p>
      </Panel>
    </>
  );
}
