// Shapes of public/board.json and public/stats.json. Pure types, shared by the
// build script and the app. Dates are UTC days, YYYY-MM-DD.

export type BoardState = "ALIVE" | "FADING" | "GHOST";

export type BoardAts = "greenhouse" | "lever" | "ashby";

export type TimelineEvent = {
  /** YYYY-MM-DD. Used for ordering and for the machine-readable date. */
  date: string;
  kind: "first-published" | "first-seen" | "earlier-posting" | "updated";
  /** Plain words. Never contains an internal id. */
  text: string;
  /** For an earlier posting that is still open: the link to it. http or https only. */
  url?: string;
};

/** A fired signal. Non-fired signals are not stored. */
export type BoardSignal = { id: string; points: number; evidence: string };

/** One job in board.json. No description text, by design. */
export type BoardJob = {
  uid: string;
  company: string;
  companySlug: string;
  ats: BoardAts;
  title: string;
  location: string;
  url: string;
  score: number;
  state: BoardState;
  signals: BoardSignal[];
  firstDate: string;
  firstDateSource: "published" | "first-seen";
  explanation: string;
  /** Ascending by date. The company count change is merged in at display time. */
  timeline: TimelineEvent[];
};

/** Jobs are sorted by uid. */
export type Board = { generatedFor: string; jobs: BoardJob[] };

export type CountChange = { fromDate: string; fromCount: number; toDate: string; toCount: number };

export type CompanyStats = {
  name: string;
  slug: string;
  ats: BoardAts;
  jobs: number;
  alive: number;
  fading: number;
  ghost: number;
  countChange: CountChange | null;
};

export type Stats = {
  /** The snapshot date. */
  generatedFor: string;
  totals: {
    jobs: number;
    alive: number;
    fading: number;
    ghost: number;
    /** Jobs with a score above 0, which means at least one fired signal. */
    withSignals: number;
  };
  companies: CompanyStats[];
};

/** The exact set of fields every BoardJob has. Used by the build and by tests. */
export const BOARD_JOB_FIELDS = [
  "uid",
  "company",
  "companySlug",
  "ats",
  "title",
  "location",
  "url",
  "score",
  "state",
  "signals",
  "firstDate",
  "firstDateSource",
  "explanation",
  "timeline",
] as const;
