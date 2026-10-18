import React from "react";
import { usePreparation } from "../../context/PreparationContext";

/**
 * The shared form tokens for every preparation screen.
 *
 * They used to be slate-on-slate Tailwind consts, which meant a screen could
 * look converted while its inputs were still dark. They now point at the
 * student template's own classes, so one edit fixes every caller.
 */
export const field = "form-control";
export const button = "btn btn-primary";
export const secondary = "btn btn-outline";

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
    <section className="card-desk">
      <header className="card-desk-head">
        <div>
          <h2 className="card-title">{title}</h2>
          {description && <p className="gb-note mb-0">{description}</p>}
        </div>
      </header>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function PrepSyncNotice() {
  const { error, retry, storageStatus } = usePreparation();
  return error ? (
    <div role="status" className="form-warn flex items-center justify-between gap-2">
      <span>{error}</span>
      <button type="button" className="btn btn-sm btn-quiet" onClick={retry}>
        Retry preparation sync
      </button>
    </div>
  ) : (
    <p className="gb-note mb-0" data-testid="preparation-storage-status">
      {storageStatus === "device"
        ? "Device-only storage — cloud sync is not connected. Changes will not sync to another device."
        : storageStatus === "loading"
          ? "Loading preparation data from your cloud account…"
          : storageStatus === "saving"
            ? "Saving preparation changes to your cloud account…"
            : "Preparation data confirmed by the cloud database."}
    </p>
  );
}
