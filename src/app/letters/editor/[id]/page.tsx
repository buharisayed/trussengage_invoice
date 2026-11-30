import { notFound } from "next/navigation";
import { LetterEditorWorkspace } from "@/components/LetterEditorWorkspace";
import { createLetterFromSettings } from "@/lib/letterPresets";
import { getLetterById, getSettingsAndClients } from "@/lib/storage";
import type { LetterType } from "@/types/document";

export const dynamic = "force-dynamic";

const VALID_TYPES: LetterType[] = [
  "salary-certificate",
  "noc",
  "offer-letter",
  "custom",
];

export default async function LetterEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string; print?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { settings } = await getSettingsAndClients();

  if (id === "new") {
    const letterType: LetterType = VALID_TYPES.includes(query.type as LetterType)
      ? (query.type as LetterType)
      : "salary-certificate";
    const initialLetter = createLetterFromSettings(letterType, settings);
    return (
      <LetterEditorWorkspace
        initialLetter={initialLetter}
        isNew={true}
        initialSettings={settings}
      />
    );
  }

  const existing = await getLetterById(id);
  if (!existing) {
    notFound();
  }

  return (
    <LetterEditorWorkspace
      initialLetter={existing}
      isNew={false}
      initialSettings={settings}
      autoPrint={query.print === "1"}
    />
  );
}
