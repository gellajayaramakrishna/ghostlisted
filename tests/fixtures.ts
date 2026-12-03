import type { BoardJob } from "../board/types";
import type {
  ScoringContext,
  ScoringHistory,
  ScoringHistoryEntry,
  ScoringJob,
} from "../scoring/types";

export const TODAY = "2025-06-01";

/** Independent of scoring/date.ts so tests do not rely on the code under test. */
export function daysBefore(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

export function makeJob(over: Partial<ScoringJob> = {}): ScoringJob {
  return {
    uid: "greenhouse:acme:1",
    company: "Acme",
    ats: "greenhouse",
    title: "Software Engineer",
    url: "https://example.com/jobs/1",
    descriptionText: "Build things.",
    requisitionKey: null,
    firstPublished: null,
    updatedAt: null,
    ...over,
  };
}

export function makeEntry(over: Partial<ScoringHistoryEntry> = {}): ScoringHistoryEntry {
  return {
    firstSeen: TODAY,
    lastSeen: TODAY,
    updatedAts: [],
    descriptionHash: "hash-1",
    contentHashes: ["content-1"],
    company: "Acme",
    titleKey: "software engineer",
    requisitionKey: null,
    firstPublished: null,
    ...over,
  };
}

export function makeCtx(
  over: Partial<Omit<ScoringContext, "history">> & { history?: Partial<ScoringHistory> } = {},
): ScoringContext {
  const { history, ...rest } = over;
  return {
    today: TODAY,
    entry: makeEntry(),
    descriptionHash: "hash-1",
    ...rest,
    history: { jobs: {}, companyCounts: {}, ...history },
  };
}

export function makeBoardJob(over: Partial<BoardJob> = {}): BoardJob {
  return {
    uid: "greenhouse:Acme:1",
    company: "Acme",
    companySlug: "acme",
    ats: "greenhouse",
    title: "Software Engineer",
    location: "Remote",
    url: "https://example.com/jobs/1",
    score: 0,
    state: "ALIVE",
    signals: [],
    firstDate: TODAY,
    firstDateSource: "first-seen",
    explanation: "No stale signals were found in the available data.",
    timeline: [],
    ...over,
  };
}
