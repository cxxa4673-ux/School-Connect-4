import React from "react";
import { usePreparation } from "../../context/PreparationContext";
import { Button } from '../ui/Button';
export const field =
  "w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500";
export const button =
  "rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed";
export const secondary =
  "rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 hover:border-blue-500 disabled:opacity-40";
export function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-900/80 p-5 space-y-4 text-slate-100">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-slate-400">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}
export function PrepSyncNotice() {
  const { error, retry, storageStatus, demoOnly, practiceError, clearPracticeError } = usePreparation();
  return (
    <>
      {practiceError ? (
        <div
          role="alert"
          className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
        >
          <span>{practiceError}</span>
          <Button variant="ghost" className="underline" onClick={clearPracticeError}>
            Dismiss
          </Button>
        </div>
      ) : null}
      {error ? (
    <div
      role="status"
      className="rounded-xl border border-amber-600 bg-amber-950/40 p-3 text-sm text-amber-200"
    >
      {error}{" "}
      <Button variant="ghost" className="underline" onClick={retry}>
        Retry preparation sync
      </Button>
    </div>
  ) : (
    <p
      className="text-xs text-slate-400"
      data-testid="preparation-storage-status"
    >
      {storageStatus === "device"
        ? demoOnly
          ? "Demo data is saved on this device only; it does not sync to your personal cloud account."
          : "Device-only storage — cloud sync is not connected. Changes will not sync to another device."
        : storageStatus === "loading"
          ? "Loading preparation data from your cloud account…"
          : storageStatus === "saving"
            ? "Saving preparation changes to your cloud account…"
            : "Preparation data confirmed by the cloud database."}
    </p>
  )}
    </>
  );
}
