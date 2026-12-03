import type { Ats } from "../types";

/** Fetches a URL and returns parsed JSON. `getJson` from ../http fits this. */
export type GetJson = (url: string) => Promise<unknown>;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A non-empty string, or a finite number as a string. Otherwise null. */
export function asId(value: unknown): string | null {
  if (typeof value === "string" && value.trim() !== "") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

export function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** ISO date-time string or epoch milliseconds to a UTC ISO string. Null if unusable. */
export function toIso(value: unknown): string | null {
  let ms: number;
  if (typeof value === "number") ms = value;
  else if (typeof value === "string" && value.trim() !== "") ms = Date.parse(value);
  else return null;
  if (!Number.isFinite(ms)) return null;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** uid = ats + company + job id. */
export function makeUid(ats: Ats, company: string, jobId: string): string {
  return `${ats}:${company}:${jobId}`;
}
