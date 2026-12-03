/** Cards shown at first, and added by each "Show more". */
export const PAGE_SIZE = 48;

function pageCount(pages: number): number {
  return Number.isFinite(pages) ? Math.max(1, Math.floor(pages)) : 1;
}

/** The first `pages` pages of `items`. Never fewer than one page, never more than exist. */
export function visibleJobs<T>(items: readonly T[], pages: number, pageSize = PAGE_SIZE): T[] {
  return items.slice(0, pageCount(pages) * pageSize);
}

/** True while "Show more" has something to add. */
export function hasMore(total: number, pages: number, pageSize = PAGE_SIZE): boolean {
  return pageCount(pages) * pageSize < total;
}
