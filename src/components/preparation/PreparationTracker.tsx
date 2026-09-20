import React, { useState } from "react";
import { useApp } from "../../context/AppContext";
import { usePreparation } from "../../context/PreparationContext";
import { chapterKey, ownAttempts, questionStats } from "../../lib/preparation";
import { Panel, field, PrepSyncNotice } from "./PrepUI";
export function PreparationTracker() {
  const { syllabus, questions, currentExam, currentUser, testAttempts } =
    useApp();
  const { rows, events, put } = usePreparation();
  const [search, setSearch] = useState("");
  const chapters = [
    ...new Map(
      [
        ...syllabus.map((c) => ({ subject: c.subject, chapter: c.name })),
        ...questions
          .filter((q) => q.examType === currentExam)
          .map((q) => ({ subject: q.subject, chapter: q.chapter })),
      ].map((c) => [chapterKey(currentExam, c.subject, c.chapter), c]),
    ).values(),
  ];
  const attempts = ownAttempts(testAttempts, currentUser.id, currentExam);
  return (
    <>
      <PrepSyncNotice />
      <Panel
        title="Four-stage preparation tracker"
        description={`${currentExam} · Theory, general practice and revision are self-reported. PYQ coverage comes from actual attempts in the available question bank.`}
      >
        <label className="block text-sm">
          Find chapter
          <input
            className={field}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Subject or chapter"
          />
        </label>
        {!chapters.length && (
          <p>No syllabus or question-bank chapters available yet.</p>
        )}
        <div className="max-h-[520px] overflow-auto space-y-3">
          {chapters
            .filter((c) =>
              `${c.subject} ${c.chapter}`
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((c) => {
              const key = chapterKey(currentExam, c.subject, c.chapter);
              const saved =
                rows.find((r) => r.kind === "stages" && r.data.key === key)
                  ?.data || {};
              const stats = questionStats(
                questions.filter(
                  (q) =>
                    q.examType === currentExam &&
                    q.subject === c.subject &&
                    q.chapter === c.chapter,
                ),
                events,
                attempts,
              );
              return (
                <div
                  key={key}
                  className="rounded-xl border border-slate-700 p-4"
                >
                  <p className="text-xs text-blue-400">{c.subject}</p>
                  <h3 className="font-semibold mb-3">{c.chapter}</h3>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {(["theory", "practice", "revision"] as const).map(
                      (stage) => (
                        <label
                          key={stage}
                          className="flex items-center gap-2 text-sm capitalize"
                        >
                          <input
                            className="accent-blue-500 w-4 h-4"
                            type="checkbox"
                            checked={saved[stage] === true}
                            onChange={(e) =>
                              put("stages", key, {
                                ...saved,
                                key,
                                exam: currentExam,
                                subject: c.subject,
                                chapter: c.chapter,
                                [stage]: e.target.checked,
                              })
                            }
                          />
                          {stage === "theory" ? "Lecture / theory" : stage}
                        </label>
                      ),
                    )}
                    <div className="text-xs">
                      <span>
                        PYQ {stats.attempted}/{stats.total} ·{" "}
                        {stats.total ? `${stats.coverage}%` : "No questions"}
                      </span>
                      <progress
                        aria-label={`${c.chapter} PYQ coverage`}
                        className="w-full accent-amber-500"
                        max="100"
                        value={stats.coverage}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </Panel>
    </>
  );
}
