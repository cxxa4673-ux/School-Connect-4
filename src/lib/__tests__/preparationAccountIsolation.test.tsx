/** @vitest-environment jsdom */
import React from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { AppProvider, useApp } from "../../context/AppContext";
import { signupConfirmed } from "./sweepUtils";
vi.mock("../../services/analytics", () => ({
  trackEvent: vi.fn(),
  initAnalytics: vi.fn(),
}));
vi.stubEnv("VITE_SUPABASE_URL", "");
vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
let app: ReturnType<typeof useApp>;
function Probe() {
  app = useApp();
  return <output>{app.currentUser.id}</output>;
}
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("AppContext owner transitions", () => {
  it("never even transiently writes the previous user’s collections into the next bucket", async () => {
    await signupConfirmed("student", "isolation@local.test", "Student A");
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    await waitFor(() => expect(app.isAuthenticated).toBe(true));
    const a = app.currentUser;
    act(() => {
      app.addDailyGoal({
        title: "Only A",
        type: "custom",
        target: 1,
        current: 0,
        completed: false,
      } as any);
    });
    const goalsA = localStorage.getItem(`sc_dailyGoals_${a.id}`);
    expect(goalsA).toContain("Only A");
    const b = {
      ...a,
      id: "real-owner-b",
      email: "b@local.test",
      name: "Student B",
    };
    localStorage.setItem(
      `sc_dailyGoals_${b.id}`,
      JSON.stringify([
        {
          id: "b-goal",
          userId: b.id,
          title: "Only B",
          type: "custom",
          target: 1,
          current: 0,
          completed: false,
        },
      ]),
    );
    const writes: { key: string; value: string }[] = [];
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key,
      value,
    ) {
      writes.push({ key, value });
      original.call(this, key, value);
    });
    act(() => app.setCurrentUser(b));
    await waitFor(() => expect(app.dailyGoals[0]?.title).toBe("Only B"));
    expect(
      writes
        .filter((w) => w.key === `sc_dailyGoals_${b.id}`)
        .every((w) => !w.value.includes("Only A")),
    ).toBe(true);
    expect(localStorage.getItem(`sc_dailyGoals_${a.id}`)).toBe(goalsA);
    act(() => app.setCurrentUser(a));
    await waitFor(() =>
      expect(app.dailyGoals.some((g) => g.title === "Only A")).toBe(true),
    );
  });
  it("boots from its scoped buckets, never copies shared demo goals/bookmarks/tests over them", async () => {
    await signupConfirmed("student", "reload@local.test", "Reload Student");
    const { restoreLocalSession } = await import("../../services/authService");
    const profile = restoreLocalSession();
    if (!profile) throw new Error("Local signup did not restore a profile");
    expect(profile.id).toBeTruthy();
    localStorage.setItem(
      "sc_dailyGoals",
      JSON.stringify([
        { id: "poison", userId: profile.id, title: "Shared poison" },
      ]),
    );
    localStorage.setItem(
      `sc_dailyGoals_${profile.id}`,
      JSON.stringify([
        { id: "own", userId: profile.id, title: "My real goal" },
      ]),
    );
    const writes: string[] = [];
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key,
      value,
    ) {
      if (key === `sc_dailyGoals_${profile.id}`) writes.push(value);
      original.call(this, key, value);
    });
    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
    await waitFor(() => expect(app.isAuthenticated).toBe(true));
    expect(app.dailyGoals[0]?.title).toBe("My real goal");
    expect(writes.every((v) => !v.includes("Shared poison"))).toBe(true);
  });
});
