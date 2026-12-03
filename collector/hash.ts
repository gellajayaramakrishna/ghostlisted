import { createHash } from "node:crypto";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const isHex = body[1] === "x" || body[1] === "X";
      const code = parseInt(body.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}

/**
 * Decode entities, strip HTML tags, lowercase, collapse whitespace, trim.
 * Entities are decoded first so Greenhouse's escaped HTML is stripped too.
 */
export function normalizeText(text: string): string {
  return decodeEntities(text)
    .replace(/<[^>]*>/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** SHA-256 hex of the normalized text. */
export function hashText(text: string): string {
  return createHash("sha256").update(normalizeText(text), "utf8").digest("hex");
}

/** SHA-256 hex of the exact input. No normalization (URLs are case-sensitive). */
export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/**
 * Real HTML to display text: strip tags, decode entities, collapse whitespace.
 * Keeps case. Tags are stripped before decoding so "&lt;" in text survives.
 */
export function htmlToText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}
