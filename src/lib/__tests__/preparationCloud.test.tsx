/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  PreparationProvider,
  usePreparation,
} from "../../context/PreparationContext";
import { PrepSyncNotice } from "../../components/preparation/PrepUI";
import {
  cachePreparation,
  loadPreparation,
} from "../../services/preparationStore";
const state = vi.hoisted(() => ({
  uid: "a",
  auth: true,
  mode: "supabase",
  read: vi.fn(),
  save: vi.fn(),
}));
vi.mock("../../context/AppContext", () => ({
  useApp: () => ({
    currentUser: { id: state.uid },
    isAuthenticated: state.auth,
    testAttempts: [],
    createTest: vi.fn(),
    startCBTTest: vi.fn(),
  }),
}));
vi.mock("../../lib/config", () => ({ getStorageMode: () => state.mode }));
vi.mock("../../services/preparationStore", async (original) => ({
  ...(await original<any>()),
  fetchPreparation: state.read,
  savePreparation: state.save,
}));
let prep: ReturnType<typeof usePreparation>;
function Probe() {
  prep = usePreparation();
  return (
    <>
      <PrepSyncNotice />
      <output data-testid="rows">{JSON.stringify(prep.rows)}</output>
    </>
  );
}
const tree = () => (
  <PreparationProvider>
    <Probe />
  </PreparationProvider>
);
const advance = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(400);
  });
};
const row = (
  uid = "a",
  at = "2026-09-20T12:00:00.000Z",
  data = { name: "Cloud" },
) => ({
  id: `${uid}:collection:one`,
  userId: uid,
  kind: "collection" as const,
  data,
  updatedAt: at,
});
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  state.uid = "a";
  state.auth = true;
  state.mode = "supabase";
  state.read.mockReset().mockResolvedValue([]);
  state.save
    .mockReset()
    .mockImplementation(async (rows) => ({ ok: true, rows }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe("real preparation cloud lifecycle", () => {
  it("keeps demo persona changes on the device without querying or writing the real cloud account", async () => {
    state.uid = "demo_student_123";
    render(tree());
    act(() => prep.put("goal", "today", { title: "Practice" }));
    await advance();
    expect(prep.storageStatus).toBe("device");
    expect(screen.getByText(/Demo data is saved on this device only/)).toBeTruthy();
    expect(loadPreparation(state.uid).rows).toHaveLength(1);
    expect(state.read).not.toHaveBeenCalled();
    expect(state.save).not.toHaveBeenCalled();
  });
  it("reports a failed cloud read and does not upload an unhydrated snapshot", async () => {
    cachePreparation("a", [row()], [row().id]);
    state.read.mockRejectedValue(new Error("table missing"));
    render(tree());
    await advance();
    expect(prep.storageStatus).toBe("error");
    expect(prep.error).toMatch(/not been confirmed/);
    expect(state.save).not.toHaveBeenCalled();
    expect(loadPreparation("a").dirty).toEqual([row().id]);
  });
  it("retries, acknowledges actual rows, and persists the cloud version", async () => {
    cachePreparation("a", [row()], [row().id]);
    state.save.mockResolvedValueOnce({ ok: false });
    render(tree());
    await advance();
    expect(prep.storageStatus).toBe("error");
    act(() => prep.retry());
    await advance();
    expect(prep.storageStatus).toBe("synced");
    expect(loadPreparation("a").dirty).toEqual([]);
    expect(screen.getByText(/confirmed by the cloud/)).toBeTruthy();
  });
  it("does not accept an ok response without acknowledged rows", async () => {
    cachePreparation("a", [row()], [row().id]);
    state.save.mockResolvedValue({ ok: true });
    render(tree());
    await advance();
    expect(prep.storageStatus).toBe("error");
    expect(loadPreparation("a").dirty).toHaveLength(1);
  });
  it("reads before saving and keeps a newer remote deletion rather than resurrecting a collection", async () => {
    cachePreparation("a", [row()], [row().id]);
    state.read.mockResolvedValue([
      { ...row("a", "2026-09-20T13:00:00.000Z"), data: { deleted: true } },
    ]);
    render(tree());
    await advance();
    expect(state.save.mock.calls[0][0][0].data.deleted).toBe(true);
    expect(prep.rows[0].data.deleted).toBe(true);
    expect(loadPreparation("a").dirty).toEqual([]);
  });
  it("adopts the database winner when another device already recorded the first answer", async () => {
    cachePreparation("a", [row()], [row().id]);
    const accepted = {
      ...row(),
      data: { name: "First cloud winner" },
      updatedAt: "2026-09-19T12:00:00.000Z",
    };
    state.save.mockResolvedValue({ ok: true, rows: [accepted] });
    render(tree());
    await advance();
    expect(prep.rows[0]).toEqual(accepted);
    expect(loadPreparation("a").rows[0]).toEqual(accepted);
  });
  it("does not erase a later edit while an older write is in flight", async () => {
    let finish: any;
    state.save.mockImplementationOnce(() => new Promise((r) => (finish = r)));
    cachePreparation("a", [row()], [row().id]);
    render(tree());
    await advance();
    act(() => prep.put("collection", "one", { name: "New edit" }));
    await act(async () => finish({ ok: true, rows: [row()] }));
    await advance();
    expect(prep.rows[0].data.name).toBe("New edit");
    expect(loadPreparation("a").dirty).toEqual([]);
  });
  it("ignores an old owner’s late response and never writes it to the next account", async () => {
    let finish: any;
    state.read.mockImplementationOnce(() => new Promise((r) => (finish = r)));
    const ui = render(tree());
    await advance();
    state.uid = "b";
    ui.rerender(tree());
    await act(async () => finish([row()]));
    await advance();
    expect(prep.rows).toEqual([]);
    expect(loadPreparation("b").rows).toEqual([]);
    expect(state.save).not.toHaveBeenCalled();
  });
  it("ignores an answer callback retained by the previous account", async () => {
    const ui = render(tree());
    const previousPut = prep.put;
    state.uid = "b";
    ui.rerender(tree());
    act(() => previousPut("goal", "old", { questionTarget: 999 }));
    expect(prep.rows).toEqual([]);
    expect(loadPreparation("b").rows).toEqual([]);
  });
  it("does not read or write before authentication", async () => {
    state.auth = false;
    render(tree());
    await advance();
    expect(state.read).not.toHaveBeenCalled();
    expect(state.save).not.toHaveBeenCalled();
  });
  it("clearly labels local mode and persists edits across remount without network", async () => {
    state.mode = "local";
    const ui = render(tree());
    act(() => prep.put("collection", "one", { name: "Device" }));
    ui.unmount();
    render(tree());
    await advance();
    expect(prep.rows[0].data.name).toBe("Device");
    expect(screen.getByText(/Device-only storage/)).toBeTruthy();
    expect(state.read).not.toHaveBeenCalled();
  });
  it("surfaces storage quota failures instead of claiming device persistence", () => {
    render(tree());
    const spy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
    act(() => prep.put("collection", "one", { name: "Memory" }));
    expect(prep.error).toMatch(/only in memory/);
    spy.mockRestore();
  });
});
