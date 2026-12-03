export type Ats = "greenhouse" | "lever" | "ashby";

export type Company = {
  /** Stable key. Used in uids and history. Never change it. */
  name: string;
  /** Optional name shown to people. Falls back to `name`. */
  displayName?: string;
  ats: Ats;
  token: string;
};

/** One normalized posting. Same shape for every ATS. */
export type Job = {
  uid: string;
  company: string;
  ats: Ats;
  title: string;
  location: string;
  url: string;
  descriptionText: string;
  /** Greenhouse internal_job_id, otherwise null. */
  requisitionKey: string | null;
  /** ISO date-time, or null when the ATS does not supply it. */
  firstPublished: string | null;
  /** ISO date-time, or null when the ATS does not supply it. */
  updatedAt: string | null;
  /** ISO date-time of the fetch. */
  fetchedAt: string;
};

/**
 * A job as stored in data/snapshots/YYYY-MM-DD.json. The description text is
 * not stored. Its hash is, and so are the EVERGREEN phrases found in it, which
 * is all scoring needs from the text.
 */
export type SnapshotJob = Omit<Job, "descriptionText"> & {
  /** Same hash as HistoryEntry.descriptionHash. */
  descriptionHash: string;
  /** EVERGREEN phrases found in the description, in EVERGREEN_PHRASES order. */
  evergreenPhrases: string[];
};

/** One entry per uid in data/history.json. Dates are YYYY-MM-DD. */
export type HistoryEntry = {
  firstSeen: string;
  lastSeen: string;
  /** Distinct updatedAt values, in the order seen. */
  updatedAts: string[];
  /** Hash of the latest normalized description. */
  descriptionHash: string;
  /** Distinct hashes of normalized title + description. */
  contentHashes: string[];
  company: string;
  /** Normalized title. */
  titleKey: string;
  requisitionKey: string | null;
  /** YYYY-MM-DD, filled in when known. */
  firstPublished: string | null;
};

export type History = {
  /** Keyed by uid. */
  jobs: Record<string, HistoryEntry>;
  /** company -> YYYY-MM-DD -> total open jobs. */
  companyCounts: Record<string, Record<string, number>>;
};

/** One entry in data/pending-details.json (oldest first). */
export type PendingDetail = {
  uid: string;
  token: string;
  jobId: string;
};
