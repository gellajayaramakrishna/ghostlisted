// Scoring must not import from /collector (see structure steering), so the
// data shapes it reads are declared here. They match the collector's Job,
// HistoryEntry and History types structurally.

export type ScoringJob = {
  uid: string;
  company: string;
  ats: "greenhouse" | "lever" | "ashby";
  title: string;
  url: string;
  descriptionText: string;
  requisitionKey: string | null;
  firstPublished: string | null;
  updatedAt: string | null;
};

export type ScoringHistoryEntry = {
  firstSeen: string;
  lastSeen: string;
  updatedAts: string[];
  descriptionHash: string;
  contentHashes: string[];
  company: string;
  titleKey: string;
  requisitionKey: string | null;
  firstPublished: string | null;
};

export type ScoringHistory = {
  jobs: Record<string, ScoringHistoryEntry>;
  companyCounts: Record<string, Record<string, number>>;
};

export type Signal = {
  id: string;
  fired: boolean;
  points: number;
  /** Neutral, factual, never empty. */
  evidence: string;
};

export type HauntState = "ALIVE" | "FADING" | "GHOST";

export type ScoringContext = {
  /** YYYY-MM-DD. Passed in; scoring never reads the clock. */
  today: string;
  /** This job's history entry. */
  entry: ScoringHistoryEntry;
  /** Whole history, for REPOST and SHRINKING. */
  history: ScoringHistory;
  /** Hash of this job's normalized description. */
  descriptionHash: string;
};

export type ScoreResult = {
  uid: string;
  score: number;
  state: HauntState;
  signals: Signal[];
  explanation: string;
};
