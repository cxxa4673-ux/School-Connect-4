import React, { useEffect, useState } from "react";
import { usePreparation } from "../../context/PreparationContext";
import { NCERT_BOOKS, ncertPdf } from "../../data/ncertBooks";
import { Panel, button, secondary, field, PrepSyncNotice } from "./PrepUI";
/** `defaultGrade` comes from the student's profile class (NCERTHub); "All" when unknown. */
export function NCERTReader({ defaultGrade = "All" }: { defaultGrade?: "All" | "11" | "12" } = {}) {
  const { rows, put } = usePreparation();
  const [grade, setGrade] = useState<string>(defaultGrade),
    [subject, setSubject] = useState("All");
  useEffect(() => setGrade(defaultGrade), [defaultGrade]);
  const [book, setBook] = useState<string>(""),
    [chapter, setChapter] = useState(1),
    [page, setPage] = useState(1),
    [showPdf, setShowPdf] = useState(false),
    [message, setMessage] = useState("");
  const entry = NCERT_BOOKS.find((b) => b.id === book);
  const url = ncertPdf(book, chapter);
  const saved = rows.find(
    (r) =>
      r.kind === "reading" &&
      r.data.book === book &&
      r.data.chapter === chapter,
  );
  const open = (id: string, ch?: number) => {
    const history = rows
      .filter((r) => r.kind === "reading" && r.data.book === id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const r = ch ? history.find((r) => r.data.chapter === ch) : history[0];
    setBook(id);
    setChapter(ch || Number(r?.data.chapter || 1));
    setPage(Number(r?.data.page || 1));
    setShowPdf(false);
    setMessage("");
  };
  const save = (completed: boolean) => {
    if (!Number.isInteger(page) || page < 1 || page > 2000) {
      setMessage("Enter a page from 1 to 2000.");
      return;
    }
    put("reading", `${book}:${chapter}`, { book, chapter, page, completed });
    setMessage("Reading position saved.");
  };
  return (
    <>
      <PrepSyncNotice />
      <Panel
        title="NCERT textbook library"
        description="Official English textbook links with a PDF reader and saved reading positions. Chapter summaries remain below."
      >
        <div className="flex flex-wrap gap-3">
          <label>
            Class
            <select
              className={field}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            >
              {["All", "11", "12"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Subject
            <select
              className={field}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              {["All", "Physics", "Chemistry", "Mathematics", "Biology"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
          <a
            className={`${secondary} self-end`}
            href="https://ncert.nic.in/textbook.php"
            target="_blank"
            rel="noopener noreferrer"
          >
            Official NCERT catalog ↗
          </a>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {NCERT_BOOKS.filter(
            (b) =>
              (grade === "All" || String(b.classLevel) === grade) &&
              (subject === "All" || b.subject === subject),
          ).map((b) => {
            const done = rows.filter(
              (r) =>
                r.kind === "reading" &&
                r.data.book === b.id &&
                r.data.completed === true,
            ).length;
            return (
              <button
                key={b.id}
                className={`p-4 text-left rounded-xl border ${book === b.id ? "border-blue-500 bg-blue-950/30" : "border-slate-700 bg-slate-800"}`}
                onClick={() => open(b.id)}
              >
                <p className="text-xs text-blue-400">
                  NCERT · Class {b.classLevel}
                </p>
                <h3 className="font-semibold my-2">{b.name}</h3>
                <p className="text-xs text-slate-400">
                  {done}/{b.chapters} chapter files marked read · Open / resume
                  →
                </p>
              </button>
            );
          })}
        </div>
        {entry && url && (
          <div className="border-t border-slate-700 pt-4 space-y-3">
            <h3 className="font-bold">{entry.name}</h3>
            <div className="flex flex-wrap items-end gap-3">
              <label>
                Chapter file
                <select
                  className={field}
                  value={chapter}
                  onChange={(e) => open(book, Number(e.target.value))}
                >
                  {Array.from({ length: entry.chapters }, (_, i) => (
                    <option key={i} value={i + 1}>
                      File {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                PDF page
                <input
                  className={field}
                  type="number"
                  min="1"
                  max="2000"
                  value={page}
                  onChange={(e) => setPage(Number(e.target.value))}
                />
              </label>
              <button
                className={button}
                onClick={() => {
                  save(saved?.data.completed === true);
                  setShowPdf(true);
                }}
              >
                Save & open reader
              </button>
              <a
                className={secondary}
                href={`${url}#page=${page}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open official PDF ↗
              </a>
              <label className="flex gap-2 items-center text-sm py-2">
                <input
                  type="checkbox"
                  checked={saved?.data.completed === true}
                  onChange={(e) => save(e.target.checked)}
                />
                Chapter read
              </label>
            </div>
            <p className="text-xs text-slate-400">
              Set and save the PDF page manually; cross-origin PDF scrolling
              cannot be tracked. File numbering follows NCERT downloads and can
              differ from printed chapter numbers. If a file has moved or
              embedding is blocked, use the official catalog above.
            </p>
            {message && (
              <p role="status" className="text-sm text-blue-300">
                {message}
              </p>
            )}
            {showPdf && (
              <iframe
                key={`${url}:${saved?.data.page || 1}`}
                title={`${entry.name} chapter file ${chapter}`}
                src={`${url}#page=${saved?.data.page || 1}`}
                className="w-full h-[65vh] rounded-xl bg-white"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
        )}
      </Panel>
    </>
  );
}
