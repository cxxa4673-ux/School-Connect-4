import type { PrepRecord } from "../lib/preparation";
import { readPreparationRows, writePreparationRows } from "./dataService";
const key = (uid: string) => `sc_preparation_v1_${uid}`;
export function loadPreparation(uid: string): {
  rows: PrepRecord[];
  dirty: string[];
} {
  try {
    const value = JSON.parse(localStorage.getItem(key(uid)) || "{}");
    return {
      rows: Array.isArray(value.rows)
        ? value.rows.filter(
            (r: PrepRecord) =>
              r?.userId === uid && r.data && typeof r.updatedAt === "string",
          )
        : [],
      dirty: Array.isArray(value.dirty) ? value.dirty : [],
    };
  } catch {
    return { rows: [], dirty: [] };
  }
}
export function cachePreparation(
  uid: string,
  rows: PrepRecord[],
  dirty: string[],
) {
  try {
    localStorage.setItem(key(uid), JSON.stringify({ rows, dirty }));
    return true;
  } catch {
    return false;
  }
}
export const fetchPreparation = (uid: string) => readPreparationRows(uid);
export const savePreparation = (rows: PrepRecord[]) =>
  writePreparationRows(rows);
