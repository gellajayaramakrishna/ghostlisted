// Pure query logic for the Ghostlisted MCP server. No I/O, no clock, no randomness.
// Input is a Board and Stats already loaded in memory.

import type { Board, BoardJob, BoardSignal, BoardState, CountChange, Stats } from "../board/types";

export const DEFAULT_LIMIT = 10;
export const MIN_LIMIT = 1;
export const MAX_LIMIT = 50;
export const CHECK_JOB_MAX = 5;
export const REPORT_TOP = 5;

export type RenderedJob = {
  company: string;
  title: string;
  location: string;
  url: string;
  state: BoardState;
  score: number;
  firstDate: string;
  firstDateSource: "published" | "first-seen";
  signals: BoardSignal[];
  explanation: string;
};

export type CompanyReport = {
  company: string;
  totals: { jobs: number; alive: number; fading: number; ghost: number };
  stalePercent: number;
  countChange: CountChange | null;
  topPostings: RenderedJob[];
};

/** A query outcome: either a summary line plus data, or a one-line input error. */
export type QueryResult<T> = { ok: true; summary: string; data: T } | { ok: false; error: string };

export type CheckJobInput = { url?: string; company?: string; title?: string };
export type ListHauntedInput = { company?: string; state?: "GHOST" | "FADING"; limit?: number };
export type CompanyReportInput = { company: string };
export type FindLiveJobsInput = { query: string; location?: string; limit?: number };

const BANNED = /fake|scam|lying/gi;

/** Lowercase host, no query, no hash, no trailing slash. Unparseable input falls back to trimmed lowercase text. */
export function normalizeUrl(input: string): string {
  const text = input.trim();
  try {
    const u = new URL(text);
    let path = u.pathname;
    if (path.endsWith("/")) path = path.slice(0, -1);
    return `${u.protocol}//${u.host.toLowerCase()}${path}`;
  } catch {
    return text.toLowerCase();
  }
}

export function clampLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_LIMIT;
  return Math.min(MAX_LIMIT, Math.max(MIN_LIMIT, Math.trunc(limit)));
}

function lower(s: string): string {
  return s.toLowerCase();
}

function companyMatches(job: { company: string; companySlug: string }, wanted: string): boolean {
  const w = lower(wanted.trim());
  return lower(job.company) === w || lower(job.companySlug) === w;
}

function words(query: string): string[] {
  return lower(query).split(/\s+/).filter((w) => w.length > 0);
}

function byScoreThenTitle(a: BoardJob, b: BoardJob): number {
  if (b.score !== a.score) return b.score - a.score;
  if (a.title !== b.title) return a.title < b.title ? -1 : 1;
  return a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0;
}

function byNewestThenTitle(a: BoardJob, b: BoardJob): number {
  if (a.firstDate !== b.firstDate) return a.firstDate < b.firstDate ? 1 : -1;
  if (a.title !== b.title) return a.title < b.title ? -1 : 1;
  return a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0;
}

/** The same field set for every job in every tool (requirement 2.5). */
export function renderJob(job: BoardJob): RenderedJob {
  return {
    company: job.company,
    title: job.title,
    location: job.location,
    url: job.url,
    state: job.state,
    score: job.score,
    firstDate: job.firstDate,
    firstDateSource: job.firstDateSource,
    signals: job.signals.map((s) => ({ id: s.id, points: s.points, evidence: s.evidence })),
    explanation: job.explanation,
  };
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function stateLabel(state: BoardState): string {
  return state === "GHOST" ? "Ghost" : state === "FADING" ? "Fading" : "Alive";
}

export function checkJob(board: Board, input: CheckJobInput): QueryResult<{ matches: RenderedJob[] }> {
  const url = input.url?.trim();
  const title = input.title?.trim();
  let found: BoardJob[];
  if (url) {
    const wanted = normalizeUrl(url);
    found = board.jobs.filter((j) => normalizeUrl(j.url) === wanted);
  } else if (title) {
    const ws = words(title);
    const company = input.company?.trim();
    found = board.jobs.filter((j) => {
      if (company && !companyMatches(j, company)) return false;
      const t = lower(j.title);
      return t.includes(lower(title)) || ws.every((w) => t.includes(w));
    });
  } else {
    return { ok: false, error: "Give a url, or a title (optionally with a company)." };
  }
  const matches = [...found].sort(byScoreThenTitle).slice(0, CHECK_JOB_MAX);
  if (matches.length === 0) {
    return { ok: true, summary: "No matching posting found on the board.", data: { matches: [] } };
  }
  const first = matches[0]!;
  return {
    ok: true,
    summary: `${plural(matches.length, "match", "matches")}. ${stateLabel(first.state)} (score ${first.score}): ${first.title} at ${first.company}.`,
    data: { matches: matches.map(renderJob) },
  };
}

export function listHaunted(board: Board, input: ListHauntedInput): QueryResult<{ jobs: RenderedJob[] }> {
  const limit = clampLimit(input.limit);
  const company = input.company?.trim();
  const jobs = board.jobs
    .filter((j) => (input.state ? j.state === input.state : j.state === "GHOST" || j.state === "FADING"))
    .filter((j) => !company || companyMatches(j, company))
    .sort(byScoreThenTitle)
    .slice(0, limit);
  const what = input.state === "GHOST" ? "ghost" : input.state === "FADING" ? "fading" : "ghost or fading";
  const scope = company ? ` at ${company}` : "";
  return {
    ok: true,
    summary: `${plural(jobs.length, "posting", "postings")} (${what})${scope}, highest score first.`,
    data: { jobs: jobs.map(renderJob) },
  };
}

export function companyReport(board: Board, stats: Stats, input: CompanyReportInput): QueryResult<CompanyReport> {
  const name = input.company?.trim() ?? "";
  if (!name) return { ok: false, error: "Give a company name." };
  const jobs = board.jobs.filter((j) => companyMatches(j, name));
  const entry = stats.companies.find((c) => companyMatches({ company: c.name, companySlug: c.slug }, name));
  if (jobs.length === 0 && !entry) {
    return { ok: false, error: `Company "${name}" was not found on the board.` };
  }
  const count = (s: BoardState) => jobs.filter((j) => j.state === s).length;
  const alive = count("ALIVE");
  const fading = count("FADING");
  const ghost = count("GHOST");
  const total = jobs.length;
  const stalePercent = total === 0 ? 0 : Math.round(((fading + ghost) / total) * 1000) / 10;
  const display = jobs[0]?.company ?? entry?.name ?? name;
  const topPostings = [...jobs].sort(byScoreThenTitle).slice(0, REPORT_TOP).map(renderJob);
  return {
    ok: true,
    summary: `${display}: ${plural(total, "open posting", "open postings")}, ${stalePercent}% with stale signals (${fading} fading, ${ghost} ghost).`,
    data: {
      company: display,
      totals: { jobs: total, alive, fading, ghost },
      stalePercent,
      countChange: entry?.countChange ?? null,
      topPostings,
    },
  };
}

export function findLiveJobs(board: Board, input: FindLiveJobsInput): QueryResult<{ jobs: RenderedJob[] }> {
  const ws = words(input.query ?? "");
  if (ws.length === 0) return { ok: false, error: "Give a query with at least one word." };
  const limit = clampLimit(input.limit);
  const loc = input.location ? lower(input.location.trim()) : "";
  const jobs = board.jobs
    .filter((j) => j.state === "ALIVE")
    .filter((j) => {
      const t = lower(j.title);
      return ws.every((w) => t.includes(w));
    })
    .filter((j) => !loc || lower(j.location).includes(loc))
    .sort(byNewestThenTitle)
    .slice(0, limit);
  return {
    ok: true,
    summary: `${plural(jobs.length, "live posting", "live postings")} matching "${ws.join(" ")}"${loc ? ` in ${input.location!.trim()}` : ""}, newest first.`,
    data: { jobs: jobs.map(renderJob) },
  };
}

/** Summary line, blank line, structured JSON. Banned words are removed from the final text (requirement 2.7). */
export function renderResult<T>(result: QueryResult<T>): string {
  const text = result.ok
    ? `${result.summary}\n\n${JSON.stringify(result.data, null, 2)}`
    : result.error;
  return text.replace(BANNED, "[removed]");
}
