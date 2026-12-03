"use client";

import { useState } from "react";
import type { BoardState, Stats } from "../../board/types";
import { Headline } from "./Headline";
import { JobList, type CompanyInfo } from "./JobList";
import { StateChips } from "./StateChips";

type Props = {
  totals: Stats["totals"];
  generatedFor: string;
  companies: readonly CompanyInfo[];
};

/** Owns the state filter so the hero's chips and the job list share it. */
export function HomeView({ totals, generatedFor, companies }: Props) {
  const [states, setStates] = useState<BoardState[]>([]);
  return (
    <>
      <Headline totals={totals} generatedFor={generatedFor}>
        <StateChips totals={totals} states={states} onStatesChange={setStates} />
      </Headline>
      <JobList companies={companies} today={generatedFor} states={states} onStatesChange={setStates} />
    </>
  );
}
