import { getDashboardData } from "@/lib/storage";
import { Dashboard } from "@/components/Dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ documents, letters, clients, settings }, query] = await Promise.all([
    getDashboardData(),
    searchParams,
  ]);

  const initialSection =
    query.tab === "letters"
      ? "letters"
      : query.tab === "clients"
        ? "clients"
        : "billing";

  return (
    <Dashboard
      initialDocuments={documents}
      initialLetters={letters}
      initialClients={clients}
      settings={settings}
      initialSection={initialSection}
    />
  );
}
