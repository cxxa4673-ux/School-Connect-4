import { useState } from "react";
import { formatAppDateTime } from '../../lib/appDate';
import { useApp } from "../../context/AppContext";
import { ownAttempts } from "../../lib/preparation";
import { Panel, button, field, secondary } from "./PrepUI";
import { Button } from '../ui/Button';
import { examMatches } from '../../lib/pyqExamMatch';
import { createTestAudienceGate } from '../../lib/testListAudience';
export function StructuredSeries() {
  const {
    tests,
    currentExam,
    currentUser,
    testAttempts,
    institution,
    startCBTTest,
    setCurrentView,
  } = useApp();
  const [selected, setSelected] = useState(""),
    [status, setStatus] = useState("All");
  /**
   * WHO MAY SEE WHICH PAPER.
   *
   * This list used to filter by exam only. Inside a school that meant a student
   * in 12A saw — and could start — a paper a teacher had targeted at 12B, a
   * draft nobody published, or a class-tagged paper for another class: the
   * catalogue and the Classroom Tests tab disagreed about the same paper. The
   * rule lives in `lib/testAudience` and is built once here, exactly like
   * `TestSeriesList` / `TestSeriesListDesk`, so every list answers the same way.
   */
  const audience = createTestAudienceGate(currentUser, institution, testAttempts);
  // Existing authored papers form truthful exam/type collections, not invented paid products or schedules.
  const papers = tests.filter(
    (t) =>
      examMatches(t.targetExam, currentExam) &&
      !t.id.startsWith("practice_") &&
      !t.localOnly &&
      // The audience rule is a SCHOOL rule. A platform/prep paper (no
      // institution, e.g. a custom test this device created) belongs to the
      // catalogue exactly as before; a school paper must pass the gate, or a
      // 12B-targeted paper would still be listed — and startable — for 12A.
      (!t.institutionId || audience.canSee(t)),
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
        <p className="text-sm text-[var(--muted)]">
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
                  wrap
                  className={`text-left rounded-xl border p-4 overflow-hidden ${active === type ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[var(--line)] bg-[var(--surface-2)]"}`}
                  onClick={() => setSelected(active === type ? "" : type)} stateful>
                  {/* FIX: lamba series/exam naam card se bahar nikal jata tha —
                      wrap hone do, clip mat karo (title attribute poora naam dikhata hai). */}
                  <h3 className="font-semibold break-words" title={`${currentExam} · ${groupName(type)}`}>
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
                  <p className="text-xs text-[var(--muted)]">
                    {completed}/{group.length} completed · Explore collection →
                  </p>
                </Button>
              );
            })}
          </div>
          {/* FIX: dono filters alag-alag poori row lete the aur aage ka hissa
              khaali reh jata tha — ab dono ek hi row ke 2 boxes hain. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-sm">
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
            <label className="block text-sm">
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
          </div>
          <div className="max-h-96 overflow-auto space-y-3">
            {list.map((test) => {
              const done = attempts.filter((a) => a.testId === test.id);
              return (
                <details
                  key={test.id}
                  className="border border-[var(--line)] bg-[var(--surface-2)] rounded-xl p-4"
                >
                  {/* FIX: lamba title + status ek line se nikal jate the — flex
                      row me title truncate/2-line, status chip apni jagah. */}
                  <summary className="cursor-pointer font-semibold flex items-center justify-between gap-3">
                    <span className="min-w-0 break-words">{test.title}</span>
                    <span className="shrink-0 text-xs text-[var(--brand-ink)]">
                      {done.length ? "Completed" : "Not attempted"}
                    </span>
                  </summary>
                  {/* 4 rect stat boxes — chhoti screen par 2 rows × 2 columns,
                      badi par ek row me 4. Pehle ye sab ek lambi dot-line tha. */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 my-3">
                    <div className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-center">
                      <span className="text-xs text-[var(--muted)] block truncate" title={test.testType}>Category</span>
                      <span className="font-bold text-[var(--ink)] font-mono text-xs truncate" title={test.testType}>{test.testType}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-center">
                      <span className="text-xs text-[var(--muted)] block">Time</span>
                      <span className="font-bold text-[var(--brand-ink)] font-mono text-xs">{test.durationMinutes}m</span>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-center">
                      <span className="text-xs text-[var(--muted)] block">Marks</span>
                      <span className="font-bold text-[var(--brand-ink)] font-mono text-xs">{test.totalMarks}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-center">
                      <span className="text-xs text-[var(--muted)] block">Questions</span>
                      <span className="font-bold text-[var(--ink)] font-mono text-xs">{test.questions?.length || 0}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[var(--muted)] my-3 break-words">
                    {test.subject || "Mixed subjects"} ·{" "}
                    {test.chapter || "Full syllabus"}
                  </p>
                  {test.scheduledAt && (
                    <p className="text-xs text-[var(--brand-ink)] mb-3">
                      Recommended date:{" "}
                      {formatAppDateTime(test.scheduledAt)} (practice is
                      available anytime)
                    </p>
                  )}
                  <ul className="text-xs text-[var(--muted)] list-disc pl-4 mb-3">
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
                  {currentUser.role !== "parent" && audience.attemptsLeftFor(test) === 0 ? (
                    // A capped paper must not offer a live Start: the server
                    // refuses the attempt, so the button was a dead end.
                    <p className="text-xs font-semibold text-amber-300" role="status">
                      All {test.maxAttempts} attempts used
                    </p>
                  ) : (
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
                  )}
                </details>
              );
            })}
            {!list.length && (
              <p className="text-sm text-[var(--muted)]">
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
