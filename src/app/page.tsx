import { getDashboardData } from "@/lib/storage";
import { Dashboard } from "@/components/Dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ documents, letters, settings }, query] = await Promise.all([
    getDashboardData(),
    searchParams,
  ]);

  return (
    <Dashboard
      initialDocuments={documents}
      initialLetters={letters}
      settings={settings}
      initialSection={query.tab === "letters" ? "letters" : "billing"}
    />
  );
}
