import { HomeView } from "./_components/HomeView";
import type { CompanyInfo } from "./_components/JobList";
import { readStats } from "./_lib/serverData";

export default function HomePage() {
  const stats = readStats();
  const companies: CompanyInfo[] = stats.companies.map(({ slug, name, jobs, countChange }) => ({
    slug,
    name,
    jobs,
    countChange,
  }));

  return (
<HomeView totals={stats.totals} generatedFor={stats.generatedFor} companies={companies} />
  );
}
