import type { ClientRecord } from "@/types/document";

export interface UpcomingClientEvent {
  clientId: string;
  clientName: string;
  companyName?: string;
  label: string;
  date: string; // YYYY-MM-DD (next occurrence)
  daysUntil: number;
  kind: "birthday" | "important-date";
}

export function normalizeWebsiteUrl(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Explicitly block dangerous schemes
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseIsoDateParts(iso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function daysBetweenUtcDates(fromY: number, fromM: number, fromD: number, toY: number, toM: number, toD: number): number {
  const a = Date.UTC(fromY, fromM - 1, fromD);
  const b = Date.UTC(toY, toM - 1, toD);
  return Math.round((b - a) / 86_400_000);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function nextOccurrence(
  isoDate: string,
  recurringYearly: boolean,
  refY: number,
  refM: number,
  refD: number
): { nextDate: string; daysUntil: number } | null {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return null;

  if (!recurringYearly) {
    const days = daysBetweenUtcDates(refY, refM, refD, parts.year, parts.month, parts.day);
    return { nextDate: isoDate, daysUntil: days };
  }

  let targetYear = refY;
  let days = daysBetweenUtcDates(refY, refM, refD, targetYear, parts.month, parts.day);
  if (days < 0) {
    targetYear = refY + 1;
    days = daysBetweenUtcDates(refY, refM, refD, targetYear, parts.month, parts.day);
  }
  return {
    nextDate: `${targetYear}-${pad2(parts.month)}-${pad2(parts.day)}`,
    daysUntil: days,
  };
}

export function getUpcomingClientEvents(
  clients: ClientRecord[],
  withinDays = 30,
  referenceDate = new Date()
): UpcomingClientEvent[] {
  const refY = referenceDate.getUTCFullYear();
  const refM = referenceDate.getUTCMonth() + 1;
  const refD = referenceDate.getUTCDate();
  const events: UpcomingClientEvent[] = [];

  for (const client of clients) {
    if (client.birthday) {
      const next = nextOccurrence(client.birthday, true, refY, refM, refD);
      if (next && next.daysUntil >= 0 && next.daysUntil <= withinDays) {
        events.push({
          clientId: client.id,
          clientName: client.name,
          companyName: client.companyName,
          label: "Birthday",
          date: next.nextDate,
          daysUntil: next.daysUntil,
          kind: "birthday",
        });
      }
    }

    for (const item of client.importantDates ?? []) {
      if (!item.date || !item.label.trim()) continue;
      const next = nextOccurrence(
        item.date,
        Boolean(item.recurringYearly),
        refY,
        refM,
        refD
      );
      if (next && next.daysUntil >= 0 && next.daysUntil <= withinDays) {
        events.push({
          clientId: client.id,
          clientName: client.name,
          companyName: client.companyName,
          label: item.label.trim(),
          date: next.nextDate,
          daysUntil: next.daysUntil,
          kind: "important-date",
        });
      }
    }
  }

  return events.sort((a, b) => a.daysUntil - b.daysUntil);
}
