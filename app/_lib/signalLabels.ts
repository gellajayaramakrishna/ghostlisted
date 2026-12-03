// Display names and the points table for each signal. The About page renders
// SIGNAL_INFO, and tests/about.test.ts checks every number against the real
// scoring code, so this table cannot drift from the rules.

export type SignalRule = {
  when: string;
  points: number;
  /** For AGE: the first and last day of the range. `null` means no upper end. */
  days?: readonly [number, number | null];
};

export type SignalInfo = {
  id: string;
  label: string;
  summary: string;
  rules: readonly SignalRule[];
};

export const SIGNAL_INFO: readonly SignalInfo[] = [
  {
    id: "AGE",
    label: "Posting age",
    summary:
      "Days since the posting was first published. When a board gives no publish date, we count from the day we first saw it.",
    rules: [
      { when: "0 to 30 days", points: 0, days: [0, 30] },
      { when: "31 to 90 days", points: 15, days: [31, 90] },
      { when: "91 to 180 days", points: 30, days: [91, 180] },
      { when: "181 days or more", points: 45, days: [181, null] },
    ],
  },
  {
    id: "REPOST",
    label: "Earlier posting of the same role",
    summary:
      "Another posting with the same requisition key, or the same company, title and description, was first dated at least 14 days earlier. Postings dated within 14 days of each other are treated as one role listed in several places.",
    rules: [{ when: "An earlier posting is found", points: 25 }],
  },
  {
    id: "EVERGREEN",
    label: "Talent-pool wording",
    summary: "The title or description uses wording that describes an ongoing talent pool rather than one open role.",
    rules: [{ when: "One or more phrases found", points: 15 }],
  },
  {
    id: "SHRINKING",
    label: "Company has fewer open jobs",
    summary:
      "The company's number of open jobs fell by 30% or more compared with 14 days earlier, or with the earliest day we have.",
    rules: [{ when: "Open jobs fell 30% or more", points: 10 }],
  },
  {
    id: "UPDATE_CHURN",
    label: "Updated without content change",
    summary: "The posting's updated date changed 3 or more times while its title and description stayed the same.",
    rules: [{ when: "3 or more date changes", points: 10 }],
  },
];

export const SIGNAL_LABELS: Readonly<Record<string, string>> = Object.fromEntries(
  SIGNAL_INFO.map((info) => [info.id, info.label]),
);

/** The display name for a signal id. Unknown ids show as they are. */
export function signalLabel(id: string): string {
  return SIGNAL_LABELS[id] ?? id;
}
