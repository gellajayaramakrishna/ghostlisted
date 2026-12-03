import { describe, expect, it } from "vitest";
import { buildBoard } from "../board/buildBoard";
import { companyDisplayName } from "../board/displayName";
import { parseCompanies } from "../collector/snapshot";
import type { SnapshotJob } from "../collector/types";
import type { ScoringHistory } from "../scoring/types";
import { makeEntry } from "./fixtures";

const TODAY = "2025-06-01";
const job = (company: string, uid: string): SnapshotJob => ({
  uid,
  company,
  ats: "greenhouse",
  title: "Engineer",
  location: "Remote",
  url: `https://example.com/${uid}`,
  requisitionKey: null,
  firstPublished: null,
  updatedAt: null,
  fetchedAt: `${TODAY}T06:00:00.000Z`,
  descriptionHash: "h",
  evergreenPhrases: [],
});
const history: ScoringHistory = {
  jobs: {
    "greenhouse:Scaleai:1": makeEntry({ company: "Scaleai", firstSeen: TODAY }),
    "greenhouse:Plain:1": makeEntry({ company: "Plain", firstSeen: TODAY }),
  },
  companyCounts: { Scaleai: { [TODAY]: 1 }, Plain: { [TODAY]: 1 } },
};
const jobs = [job("Scaleai", "greenhouse:Scaleai:1"), job("Plain", "greenhouse:Plain:1")];

describe("company display names", () => {
  it("falls back to name when displayName is missing or blank", () => {
    expect(companyDisplayName({ name: "Plain" })).toBe("Plain");
    expect(companyDisplayName({ name: "Plain", displayName: "  " })).toBe("Plain");
    expect(companyDisplayName({ name: "Scaleai", displayName: "Scale AI" })).toBe("Scale AI");
  });

  it("shows displayName in board and stats but keeps slugs and history keys on name", () => {
    const companies = [{ name: "Scaleai", displayName: "Scale AI" }, { name: "Plain" }];
    const { board, stats } = buildBoard({ history, jobs, today: TODAY, companies });
    const scale = board.jobs.find((j) => j.uid === "greenhouse:Scaleai:1")!;
    expect(scale.company).toBe("Scale AI");
    expect(scale.companySlug).toBe("scaleai");
    expect(board.jobs.find((j) => j.uid === "greenhouse:Plain:1")!.company).toBe("Plain");
    expect(stats.companies.map((c) => c.name).sort()).toEqual(["Plain", "Scale AI"]);
    expect(stats.companies.find((c) => c.name === "Scale AI")!.countChange).toEqual(
      buildBoard({ history, jobs, today: TODAY }).stats.companies.find((c) => c.name === "Scaleai")!.countChange,
    );
  });

  it("parseCompanies keeps displayName and rejects a blank one", () => {
    const base = { name: "A", ats: "lever", token: "a" };
    expect(parseCompanies([{ ...base, displayName: "A Inc" }])[0]!.displayName).toBe("A Inc");
    expect(parseCompanies([base])[0]!.displayName).toBeUndefined();
    expect(() => parseCompanies([{ ...base, displayName: "" }])).toThrow(/displayName/);
  });
});
