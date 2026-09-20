import React, { useState } from "react";
import { useApp } from "../../context/AppContext";
import { usePreparation } from "../../context/PreparationContext";
import { type Collection } from "../../lib/preparation";
import { Panel, button, secondary, field } from "./PrepUI";
export function BookmarkCollections({
  active,
  onSelect,
  selectedIds,
}: {
  active: string;
  onSelect: (id: string) => void;
  selectedIds: string[];
}) {
  const { bookmarks } = useApp();
  const { rows, put } = usePreparation();
  const [name, setName] = useState(""),
    [destination, setDestination] = useState(""),
    [message, setMessage] = useState("");
  const groups = rows.filter((r) => r.kind === "collection" && !r.data.deleted);
  const selected = groups.find((g) => g.id === active);
  const selectedQuestions = bookmarks
    .filter((b) => selectedIds.includes(b.id))
    .map((b) => b.questionId);
  const update = (id: string, data: Collection) =>
    put("collection", id.split(":collection:")[1], data);
  const transfer = (move: boolean) => {
    const dest = groups.find((g) => g.id === destination);
    if (
      !dest ||
      !selectedQuestions.length ||
      (move && (!selected || selected.id === dest.id))
    )
      return;
    update(dest.id, {
      ...(dest.data as unknown as Collection),
      questionIds: [
        ...new Set([
          ...(dest.data.questionIds as string[]),
          ...selectedQuestions,
        ]),
      ],
    });
    if (move && selected)
      update(selected.id, {
        ...(selected.data as unknown as Collection),
        questionIds: (selected.data.questionIds as string[]).filter(
          (id) => !selectedQuestions.includes(id),
        ),
      });
    setMessage(
      `${selectedQuestions.length} question(s) ${move ? "moved" : "copied"} to ${dest.data.name}.`,
    );
  };
  return (
    <Panel
      title="Bookmark collections"
      description="Organise saved questions into named collections. Select questions below to copy or move them; deleting a collection never deletes your bookmarks."
    >
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const clean = name.trim();
          if (!clean) return;
          if (
            groups.some(
              (g) => String(g.data.name).toLowerCase() === clean.toLowerCase(),
            )
          ) {
            setMessage("A collection with this name already exists.");
            return;
          }
          put("collection", crypto.randomUUID(), {
            name: clean,
            questionIds: [],
          });
          setName("");
          setMessage("Collection created.");
        }}
      >
        <input
          className={field}
          aria-label="New collection name"
          placeholder="e.g. Organic chemistry mistakes"
          maxLength={80}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className={button}>Create collection</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <button
          className={active ? secondary : button}
          onClick={() => onSelect("")}
        >
          All bookmarks
        </button>
        {groups.map((g) => (
          <button
            key={g.id}
            className={active === g.id ? button : secondary}
            onClick={() => onSelect(g.id)}
          >
            {String(g.data.name)} ·{" "}
            {
              bookmarks.filter((b) =>
                (g.data.questionIds as string[]).includes(b.questionId),
              ).length
            }
          </button>
        ))}
      </div>
      {selected && (
        <div className="flex gap-3 text-sm">
          <button
            className="text-blue-300"
            onClick={() => {
              const value = window
                .prompt("Rename collection", String(selected.data.name))
                ?.trim();
              if (
                value &&
                value.length <= 80 &&
                !groups.some(
                  (g) =>
                    g.id !== selected.id &&
                    String(g.data.name).toLowerCase() === value.toLowerCase(),
                )
              )
                update(selected.id, {
                  ...(selected.data as unknown as Collection),
                  name: value,
                });
            }}
          >
            Rename collection
          </button>
          <button
            className="text-rose-300"
            onClick={() => {
              if (
                window.confirm(
                  "Delete this collection? Saved questions will remain.",
                )
              ) {
                update(selected.id, {
                  ...(selected.data as unknown as Collection),
                  deleted: true,
                });
                onSelect("");
              }
            }}
          >
            Delete collection
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-2 items-center">
        <label className="text-sm">
          Destination
          <select
            className={field}
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          >
            <option value="">Choose collection</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {String(g.data.name)}
              </option>
            ))}
          </select>
        </label>
        <button
          className={secondary}
          disabled={!selectedQuestions.length || !destination}
          onClick={() => transfer(false)}
        >
          Copy selected
        </button>
        <button
          className={secondary}
          disabled={
            !selectedQuestions.length ||
            !destination ||
            !selected ||
            destination === active
          }
          onClick={() => transfer(true)}
        >
          Move selected
        </button>
      </div>
      {message && (
        <p role="status" className="text-sm text-blue-300">
          {message}
        </p>
      )}
    </Panel>
  );
}
