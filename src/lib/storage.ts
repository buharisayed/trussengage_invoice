import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import type {
  ClientRecord,
  CompanySettings,
  DatabaseSchema,
  DocumentRecord,
  DocumentStatus,
  LetterRecord,
  LetterStatus,
} from "@/types/document";
import { getDefaultSettings } from "./defaults.ts";

function getLocalPaths() {
  const dir = process.env.LOCAL_DATA_DIR || path.join(process.cwd(), "data");
  return { dir, dbPath: path.join(dir, "db.json") };
}

export function getStorageMode(): "neon" | "local" {
  return process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0
    ? "neon"
    : "local";
}

export function toIsoTimestamp(value: unknown, fallback = new Date().toISOString()): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return fallback;
}

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }
  return neon(url);
}

let schemaInitialized = false;

function createSeedDatabase(): DatabaseSchema {
  const settings = getDefaultSettings();
  const now = new Date().toISOString();

  const sampleClient: ClientRecord = {
    id: "client-acme",
    name: "Acme Architectural Group",
    email: "accounts@acmearch.io",
    phone: "+1 (555) 890-1234",
    address: "750 Market Street, Floor 9\nSan Francisco, CA 94102",
    taxId: "US-88-449102",
    createdAt: now,
  };

  const sampleQuote: DocumentRecord = {
    id: "doc-sample-quote",
    type: "quotation",
    status: "sent",
    documentNumber: "QUO-1001",
    title: "QUOTATION",
    issueDate: now.slice(0, 10),
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    currency: "USD",
    branding: {
      logoDataUrl: "",
      logoSize: 52,
      accentColor: "#2563eb",
      templateId: "modern-minimal",
      fontStyle: "sans",
    },
    from: { ...settings.from },
    to: {
      name: sampleClient.name,
      email: sampleClient.email,
      phone: sampleClient.phone,
      address: sampleClient.address,
      taxId: sampleClient.taxId,
    },
    customFields: [
      { id: "cf-1", label: "Project", value: "Brand & Web Platform Redesign" },
      { id: "cf-2", label: "Prepared By", value: "Alex Morgan" },
    ],
    columns: {
      showSku: false,
      showUnit: true,
      showItemDiscount: false,
      showItemTax: false,
    },
    items: [
      {
        id: "li-1",
        sku: "DES-01",
        name: "UI/UX Design System",
        description: "Component library, typography scale, and interactive prototypes",
        quantity: 1,
        unit: "pkg",
        rate: 3200,
        discountPercent: 0,
        taxPercent: 0,
      },
      {
        id: "li-2",
        sku: "DEV-02",
        name: "Frontend Engineering",
        description: "Next.js responsive implementation and CMS integration",
        quantity: 40,
        unit: "hrs",
        rate: 125,
        discountPercent: 0,
        taxPercent: 0,
      },
    ],
    taxMode: "overall",
    taxLabel: "Tax",
    overallTaxPercent: 8.5,
    overallDiscountType: "percent",
    overallDiscountValue: 0,
    shipping: 0,
    amountPaid: 0,
    notes: "We look forward to partnering with your team on this project.",
    terms: "Quotation valid for 30 days. 50% deposit required upon acceptance.",
    paymentDetails: "",
    signature: { ...settings.signature },
    createdAt: now,
    updatedAt: now,
  };

  const sampleInvoice: DocumentRecord = {
    ...sampleQuote,
    id: "doc-sample-invoice",
    type: "invoice",
    status: "paid",
    documentNumber: "INV-1001",
    title: "INVOICE",
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    branding: {
      ...sampleQuote.branding,
      templateId: "bold-executive",
      accentColor: "#0f172a",
    },
    customFields: [{ id: "cf-3", label: "PO Number", value: "PO-2026-441" }],
    paymentDetails: settings.defaultPaymentDetails,
    terms: settings.defaultTerms,
    amountPaid: 8897,
  };

  return {
    settings,
    clients: [sampleClient],
    documents: [sampleInvoice, sampleQuote],
    letters: [],
  };
}

async function ensureLettersTable() {
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS letters (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      reference_number TEXT NOT NULL,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

async function ensureNeonSchema() {
  if (schemaInitialized) return;
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS app_settings (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      status TEXT NOT NULL,
      document_number TEXT NOT NULL,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await ensureLettersTable();

  const existingSettings = await sql`SELECT id FROM app_settings WHERE id = 'default'`;
  if (existingSettings.length === 0) {
    const seed = createSeedDatabase();
    await sql`
      INSERT INTO app_settings (id, data)
      VALUES ('default', ${JSON.stringify(seed.settings)}::jsonb)
      ON CONFLICT (id) DO NOTHING
    `;
    for (const c of seed.clients) {
      await sql`
        INSERT INTO clients (id, name, data, created_at)
        VALUES (${c.id}, ${c.name}, ${JSON.stringify(c)}::jsonb, ${c.createdAt}::timestamptz)
        ON CONFLICT (id) DO NOTHING
      `;
    }
    for (const d of seed.documents) {
      await sql`
        INSERT INTO documents (id, type, status, document_number, data, created_at, updated_at)
        VALUES (
          ${d.id},
          ${d.type},
          ${d.status},
          ${d.documentNumber},
          ${JSON.stringify(d)}::jsonb,
          ${d.createdAt}::timestamptz,
          ${d.updatedAt}::timestamptz
        )
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }

  schemaInitialized = true;
}

// Local JSON fallback helpers
function readLocalDatabase(): DatabaseSchema {
  const { dir, dbPath } = getLocalPaths();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(dbPath)) {
    const seed = createSeedDatabase();
    fs.writeFileSync(dbPath, JSON.stringify(seed, null, 2), "utf-8");
    return seed;
  }
  const raw = fs.readFileSync(dbPath, "utf-8");
  return JSON.parse(raw) as DatabaseSchema;
}

function writeLocalDatabase(db: DatabaseSchema): void {
  const { dir, dbPath } = getLocalPaths();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${dbPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf-8");
  fs.renameSync(tmpPath, dbPath);
}

// Public async storage API
export async function getDashboardData(): Promise<{
  documents: DocumentRecord[];
  letters: LetterRecord[];
  clients: ClientRecord[];
  settings: CompanySettings;
}> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`
        SELECT
          (SELECT COALESCE(json_agg(data ORDER BY updated_at DESC), '[]'::json) FROM documents) AS documents,
          (SELECT COALESCE(json_agg(data ORDER BY updated_at DESC), '[]'::json) FROM letters) AS letters,
          (SELECT COALESCE(json_agg(data ORDER BY created_at DESC), '[]'::json) FROM clients) AS clients,
          (SELECT data FROM app_settings WHERE id = 'default' LIMIT 1) AS settings
      `;
      const row = rows[0] as
        | {
            documents?: DocumentRecord[];
            letters?: LetterRecord[];
            clients?: ClientRecord[];
            settings?: CompanySettings | null;
          }
        | undefined;
      return {
        documents: row?.documents ?? [],
        letters: row?.letters ?? [],
        clients: row?.clients ?? [],
        settings: row?.settings ?? getDefaultSettings(),
      };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "42P01") {
        await ensureNeonSchema();
        await ensureLettersTable();
        return getDashboardData();
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  const documents = [...db.documents].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  const letters = [...(db.letters ?? [])].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  return { documents, letters, clients: db.clients, settings: db.settings };
}

export async function listDocuments(): Promise<DocumentRecord[]> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`
        SELECT data FROM documents ORDER BY updated_at DESC
      `;
      return rows.map((r) => r.data as DocumentRecord);
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return listDocuments();
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  return db.documents.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getDocumentById(
  id: string
): Promise<DocumentRecord | undefined> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`SELECT data FROM documents WHERE id = ${id}`;
      return rows[0]?.data as DocumentRecord | undefined;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return getDocumentById(id);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  return db.documents.find((d) => d.id === id);
}

export async function upsertDocument(
  doc: DocumentRecord,
  incrementCounter = false
): Promise<DocumentRecord> {
  const now = new Date().toISOString();

  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const existing = await sql`SELECT created_at FROM documents WHERE id = ${doc.id}`;
      const isNew = existing.length === 0;
      const record: DocumentRecord = {
        ...doc,
        createdAt: isNew
          ? toIsoTimestamp(doc.createdAt, now)
          : toIsoTimestamp(existing[0].created_at, now),
        updatedAt: now,
      };

      await sql`
        INSERT INTO documents (id, type, status, document_number, data, created_at, updated_at)
        VALUES (
          ${record.id},
          ${record.type},
          ${record.status},
          ${record.documentNumber},
          ${JSON.stringify(record)}::jsonb,
          ${record.createdAt}::timestamptz,
          ${record.updatedAt}::timestamptz
        )
        ON CONFLICT (id) DO UPDATE SET
          type = EXCLUDED.type,
          status = EXCLUDED.status,
          document_number = EXCLUDED.document_number,
          data = EXCLUDED.data,
          updated_at = EXCLUDED.updated_at
      `;

      if (isNew && incrementCounter) {
        const { settings } = await getSettingsAndClients();
        if (record.type === "invoice") {
          settings.nextInvoiceNumber += 1;
        } else {
          settings.nextQuotationNumber += 1;
        }
        await updateSettings(settings);
      }

      return record;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return upsertDocument(doc, incrementCounter);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  const idx = db.documents.findIndex((d) => d.id === doc.id);
  const record: DocumentRecord = {
    ...doc,
    updatedAt: now,
    createdAt: idx >= 0 ? db.documents[idx].createdAt : doc.createdAt || now,
  };

  if (idx >= 0) {
    db.documents[idx] = record;
  } else {
    db.documents.unshift(record);
    if (incrementCounter) {
      if (record.type === "invoice") {
        db.settings.nextInvoiceNumber += 1;
      } else {
        db.settings.nextQuotationNumber += 1;
      }
    }
  }

  writeLocalDatabase(db);
  return record;
}

export async function updateDocumentStatus(
  id: string,
  status: DocumentStatus
): Promise<DocumentRecord | undefined> {
  const now = new Date().toISOString();

  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`
        UPDATE documents
        SET
          status = ${status},
          data = jsonb_set(
            jsonb_set(data, '{status}', to_jsonb(${status}::text)),
            '{updatedAt}',
            to_jsonb(${now}::text)
          ),
          updated_at = ${now}::timestamptz
        WHERE id = ${id}
        RETURNING data
      `;
      return rows[0]?.data as DocumentRecord | undefined;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return updateDocumentStatus(id, status);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  const idx = db.documents.findIndex((d) => d.id === id);
  if (idx < 0) return undefined;
  const updated: DocumentRecord = {
    ...db.documents[idx],
    status,
    updatedAt: now,
  };
  db.documents[idx] = updated;
  writeLocalDatabase(db);
  return updated;
}

export async function deleteDocumentById(id: string): Promise<boolean> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`DELETE FROM documents WHERE id = ${id} RETURNING id`;
      return rows.length > 0;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return deleteDocumentById(id);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  const before = db.documents.length;
  db.documents = db.documents.filter((d) => d.id !== id);
  if (db.documents.length !== before) {
    writeLocalDatabase(db);
    return true;
  }
  return false;
}

export async function getSettingsAndClients(): Promise<{
  settings: CompanySettings;
  clients: ClientRecord[];
}> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`
        SELECT
          (SELECT data FROM app_settings WHERE id = 'default' LIMIT 1) AS settings,
          (SELECT COALESCE(json_agg(data ORDER BY created_at DESC), '[]'::json) FROM clients) AS clients
      `;
      const row = rows[0] as
        | { settings?: CompanySettings | null; clients?: ClientRecord[] }
        | undefined;
      return {
        settings: row?.settings ?? getDefaultSettings(),
        clients: row?.clients ?? [],
      };
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return getSettingsAndClients();
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  return { settings: db.settings, clients: db.clients };
}

export async function updateSettings(
  settings: CompanySettings
): Promise<CompanySettings> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      await sql`
        INSERT INTO app_settings (id, data, updated_at)
        VALUES ('default', ${JSON.stringify(settings)}::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE SET
          data = EXCLUDED.data,
          updated_at = NOW()
      `;
      return settings;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return updateSettings(settings);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  db.settings = settings;
  writeLocalDatabase(db);
  return db.settings;
}

function isSameClient(a: ClientRecord, b: ClientRecord): boolean {
  if (a.id === b.id) return true;
  const emailA = (a.email || "").trim().toLowerCase();
  const emailB = (b.email || "").trim().toLowerCase();
  const nameA = a.name.trim().toLowerCase();
  const nameB = b.name.trim().toLowerCase();
  if (emailA && emailB && emailA === emailB && nameA === nameB) return true;
  if (!emailA && !emailB && nameA === nameB) {
    const compA = (a.companyName || "").trim().toLowerCase();
    const compB = (b.companyName || "").trim().toLowerCase();
    if (compA === compB) return true;
  }
  return false;
}

export async function upsertClient(client: ClientRecord): Promise<ClientRecord[]> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const { clients: existingClients } = await getSettingsAndClients();
      const match = existingClients.find((c) => isSameClient(c, client));
      const merged: ClientRecord = match
        ? {
            ...match,
            ...client,
            id: match.id,
            companyName: client.companyName ?? match.companyName,
            website: client.website ?? match.website,
            birthday: client.birthday ?? match.birthday,
            importantDates:
              client.importantDates && client.importantDates.length > 0
                ? client.importantDates
                : match.importantDates,
            notes: client.notes ?? match.notes,
            createdAt: match.createdAt,
            updatedAt: new Date().toISOString(),
          }
        : client;

      await sql`
        INSERT INTO clients (id, name, data, created_at)
        VALUES (
          ${merged.id},
          ${merged.name},
          ${JSON.stringify(merged)}::jsonb,
          ${toIsoTimestamp(merged.createdAt)}::timestamptz
        )
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          data = EXCLUDED.data
      `;
      const { clients } = await getSettingsAndClients();
      return clients;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return upsertClient(client);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  const idx = db.clients.findIndex((c) => isSameClient(c, client));
  if (idx >= 0) {
    const match = db.clients[idx];
    db.clients[idx] = {
      ...match,
      ...client,
      id: match.id,
      createdAt: match.createdAt,
      updatedAt: new Date().toISOString(),
    };
  } else {
    db.clients.unshift(client);
  }
  writeLocalDatabase(db);
  return db.clients;
}

export async function deleteClientById(id: string): Promise<ClientRecord[]> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      await sql`DELETE FROM clients WHERE id = ${id}`;
      const { clients } = await getSettingsAndClients();
      return clients;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureNeonSchema();
        return deleteClientById(id);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  db.clients = db.clients.filter((c) => c.id !== id);
  writeLocalDatabase(db);
  return db.clients;
}

// HR Letters & Certificates storage API
export async function listLetters(): Promise<LetterRecord[]> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`SELECT data FROM letters ORDER BY updated_at DESC`;
      return rows.map((r) => r.data as LetterRecord);
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureLettersTable();
        return listLetters();
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  return [...(db.letters ?? [])].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getLetterById(id: string): Promise<LetterRecord | undefined> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`SELECT data FROM letters WHERE id = ${id}`;
      return rows[0]?.data as LetterRecord | undefined;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureLettersTable();
        return getLetterById(id);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  return (db.letters ?? []).find((l) => l.id === id);
}

export async function upsertLetter(
  letter: LetterRecord,
  incrementCounter = false
): Promise<LetterRecord> {
  const now = new Date().toISOString();

  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const existing = await sql`SELECT created_at FROM letters WHERE id = ${letter.id}`;
      const isNew = existing.length === 0;
      const record: LetterRecord = {
        ...letter,
        createdAt: isNew
          ? toIsoTimestamp(letter.createdAt, now)
          : toIsoTimestamp(existing[0].created_at, now),
        updatedAt: now,
      };

      await sql`
        INSERT INTO letters (id, type, status, reference_number, data, created_at, updated_at)
        VALUES (
          ${record.id},
          ${record.type},
          ${record.status},
          ${record.referenceNumber},
          ${JSON.stringify(record)}::jsonb,
          ${record.createdAt}::timestamptz,
          ${record.updatedAt}::timestamptz
        )
        ON CONFLICT (id) DO UPDATE SET
          type = EXCLUDED.type,
          status = EXCLUDED.status,
          reference_number = EXCLUDED.reference_number,
          data = EXCLUDED.data,
          updated_at = EXCLUDED.updated_at
      `;

      if (isNew && incrementCounter) {
        const { settings } = await getSettingsAndClients();
        settings.nextLetterNumber = (settings.nextLetterNumber ?? 1001) + 1;
        await updateSettings(settings);
      }

      return record;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureLettersTable();
        return upsertLetter(letter, incrementCounter);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  const letters = db.letters ?? [];
  const idx = letters.findIndex((l) => l.id === letter.id);
  const record: LetterRecord = {
    ...letter,
    updatedAt: now,
    createdAt: idx >= 0 ? letters[idx].createdAt : letter.createdAt || now,
  };

  if (idx >= 0) {
    letters[idx] = record;
  } else {
    letters.unshift(record);
    if (incrementCounter) {
      db.settings.nextLetterNumber = (db.settings.nextLetterNumber ?? 1001) + 1;
    }
  }
  db.letters = letters;
  writeLocalDatabase(db);
  return record;
}

export async function updateLetterStatus(
  id: string,
  status: LetterStatus
): Promise<LetterRecord | undefined> {
  const now = new Date().toISOString();

  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`
        UPDATE letters
        SET
          status = ${status},
          data = jsonb_set(
            jsonb_set(data, '{status}', to_jsonb(${status}::text)),
            '{updatedAt}',
            to_jsonb(${now}::text)
          ),
          updated_at = ${now}::timestamptz
        WHERE id = ${id}
        RETURNING data
      `;
      return rows[0]?.data as LetterRecord | undefined;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureLettersTable();
        return updateLetterStatus(id, status);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  const letters = db.letters ?? [];
  const idx = letters.findIndex((l) => l.id === id);
  if (idx < 0) return undefined;
  const updated: LetterRecord = {
    ...letters[idx],
    status,
    updatedAt: now,
  };
  letters[idx] = updated;
  db.letters = letters;
  writeLocalDatabase(db);
  return updated;
}

export async function deleteLetterById(id: string): Promise<boolean> {
  if (getStorageMode() === "neon") {
    const sql = getSql();
    try {
      const rows = await sql`DELETE FROM letters WHERE id = ${id} RETURNING id`;
      return rows.length > 0;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "42P01") {
        await ensureLettersTable();
        return deleteLetterById(id);
      }
      throw err;
    }
  }

  const db = readLocalDatabase();
  const letters = db.letters ?? [];
  const before = letters.length;
  db.letters = letters.filter((l) => l.id !== id);
  if (db.letters.length !== before) {
    writeLocalDatabase(db);
    return true;
  }
  return false;
}
