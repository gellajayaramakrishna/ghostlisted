import fc from "fast-check";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COPY, STATE_META, firstDateLabel, headlineText } from "../app/_lib/copy";
import { SIGNAL_INFO } from "../app/_lib/signalLabels";
import { buildBoard } from "../board/buildBoard";
import { arbBoardInput } from "./boardArbitraries";

// Product rule: never say a company is lying or that a job is fake, fraudulent or a scam.
const BANNED = /\b(fake|fakes|scam|scams|scammer|fraud\w*|lying|liar\w*)\b/i;

const root = path.resolve(import.meta.dirname, "..");

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) found.push(...sourceFiles(full));
    else if (/\.(ts|tsx|css|md)$/.test(name)) found.push(full);
  }
  return found;
}

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

describe("wording (requirement 7.6)", () => {
  it("scans a sensible number of source files", () => {
    expect(sourceFiles(path.join(root, "app")).length).toBeGreaterThan(5);
    expect(sourceFiles(path.join(root, "board")).length).toBeGreaterThan(3);
  });

  it.each(["app", "board"])("no banned word in any file under %s/", (dir) => {
    for (const file of sourceFiles(path.join(root, dir))) {
      const text = readFileSync(file, "utf8");
      const hit = BANNED.exec(text);
      expect(hit, `${path.relative(root, file)} contains "${hit?.[0]}"`).toBeNull();
    }
  });

  it("no banned word in shared copy, state text, signal text or the headline", () => {
    const all = [
      ...strings(COPY),
      ...strings(STATE_META),
      ...strings(SIGNAL_INFO),
      headlineText(1, 2),
      COPY.headlineNote,
      firstDateLabel({ firstDate: "2025-01-01", firstDateSource: "first-seen", ats: "ashby" }, "2026-01-01"),
      firstDateLabel({ firstDate: "2025-01-01", firstDateSource: "published", ats: "ashby" }, "2026-01-01"),
    ];
    for (const text of all) expect(text).not.toMatch(BANNED);
  });

  it("the check itself catches the words it bans", () => {
    for (const word of ["fake", "Scam", "fraudulent", "lying", "liar"]) expect(BANNED.test(`This is ${word}.`)).toBe(true);
    expect(BANNED.test("Updated date changed 3 times.")).toBe(false);
  });

  it("no banned word in any generated evidence, explanation or timeline text", () => {
    fc.assert(
      fc.property(arbBoardInput, (input) => {
        const { board } = buildBoard({ history: input.history, jobs: input.jobs, today: input.today });
        for (const job of board.jobs) {
          expect(job.explanation).not.toMatch(BANNED);
          for (const s of job.signals) expect(s.evidence).not.toMatch(BANNED);
          for (const e of job.timeline) expect(e.text).not.toMatch(BANNED);
        }
      }),
      { numRuns: 200 },
    );
  });
});
