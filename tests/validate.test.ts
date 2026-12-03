import { describe, expect, it } from "vitest";
import { HttpError } from "../collector/http";
import { boardUrl, validateCompanies } from "../collector/validate";
import type { Company } from "../collector/types";

const gh: Company = { name: "Gone", ats: "greenhouse", token: "gone" };
const lv: Company = { name: "Flaky", ats: "lever", token: "flaky" };
const ab: Company = { name: "Fine", ats: "ashby", token: "fine" };

describe("validateCompanies (requirements 3.1 to 3.4)", () => {
  it("requests every board once", async () => {
    const urls: string[] = [];
    await validateCompanies([gh, lv, ab], async (url) => {
      urls.push(url);
      return {};
    });
    expect(urls).toEqual([boardUrl(gh), boardUrl(lv), boardUrl(ab)]);
  });

  it("removes a company whose board returns 404 and logs its name", async () => {
    const log: string[] = [];
    const result = await validateCompanies(
      [gh, ab],
      async (url) => {
        if (url === boardUrl(gh)) throw new HttpError(404, url);
        return {};
      },
      (m) => log.push(m),
    );
    expect(result.removed).toEqual([gh]);
    expect(result.kept).toEqual([ab]);
    expect(log.join("\n")).toContain("Gone");
  });

  it("keeps a company on any other error and warns", async () => {
    const result = await validateCompanies([lv, gh, ab], async (url) => {
      if (url === boardUrl(lv)) throw new HttpError(500, url);
      if (url === boardUrl(gh)) throw new TypeError("fetch failed");
      return {};
    });
    expect(result.removed).toEqual([]);
    expect(result.kept).toEqual([lv, gh, ab]);
    expect(result.warnings.map((w) => w.company.name)).toEqual(["Flaky", "Gone"]);
  });

  it("keeps the original order of kept companies", async () => {
    const result = await validateCompanies([ab, gh, lv], async (url) => {
      if (url === boardUrl(gh)) throw new HttpError(404, url);
      return {};
    });
    expect(result.kept).toEqual([ab, lv]);
  });
});
