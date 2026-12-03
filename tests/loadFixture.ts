import { readFileSync } from "node:fs";

/** Read a JSON file from tests/fixtures/. Tests never call real APIs. */
export function loadFixture(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
}
