import { beforeEach, describe, it, expect, vi } from "vitest";
const state = vi.hoisted(() => ({
  reply: { data: [] as any[], error: null as any },
  uid: "a",
  query: {} as any,
  from: vi.fn(),
}));
vi.mock("../config", () => ({ getStorageMode: () => "supabase" }));
vi.mock("../supabase", () => ({
  getSupabase: () => ({
    from: state.from,
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: state.uid } } },
      }),
    },
  }),
}));
import {
  readPreparationRows,
  writePreparationRows,
} from "../../services/dataService";
beforeEach(() => {
  state.reply = { data: [], error: null };
  state.uid = "a";
  state.query = {};
  for (const k of ["select", "eq", "order", "range", "upsert"])
    state.query[k] = vi.fn(() => state.query);
  state.query.then = (resolve: any) =>
    Promise.resolve(state.reply).then(resolve);
  state.from.mockReset().mockReturnValue(state.query);
});
describe("strict cloud transport", () => {
  it("throws on missing tables / RLS errors instead of returning a fake empty account", async () => {
    state.reply.error = { message: "table missing" };
    await expect(readPreparationRows("a")).rejects.toThrow(/could not be read/);
  });
  it("accepts a real empty account and scopes the request to the owner", async () => {
    expect(await readPreparationRows("a")).toEqual([]);
    expect(state.query.eq).toHaveBeenCalledWith("user_id", "a");
  });
  it("reads beyond the legacy 5000-row limit without losing a partial page", async () => {
    state.query.range.mockImplementation((start: number) => {
      state.reply.data = Array.from(
        { length: start < 6000 ? 1000 : 12 },
        (_, i) => ({
          id: String(start + i),
          user_id: "a",
          updated_at: "now",
          kind: "practice",
          data: {},
        }),
      );
      return state.query;
    });
    expect(await readPreparationRows("a")).toHaveLength(6012);
  });
  it("does not accept a different active session as the writer", async () => {
    state.uid = "b";
    expect(
      (
        await writePreparationRows([
          {
            id: "a:goal:x",
            userId: "a",
            kind: "goal",
            updatedAt: "now",
            data: {},
          },
        ])
      ).ok,
    ).toBe(false);
    expect(state.from).not.toHaveBeenCalled();
  });
  it("requires every upserted row to be returned by the database", async () => {
    expect(
      (
        await writePreparationRows([
          {
            id: "a:goal:x",
            userId: "a",
            kind: "goal",
            updatedAt: "now",
            data: {},
          },
        ])
      ).ok,
    ).toBe(false);
    expect(state.query.select).toHaveBeenCalledWith(
      "id,user_id,kind,data,updated_at",
    );
  });
});
