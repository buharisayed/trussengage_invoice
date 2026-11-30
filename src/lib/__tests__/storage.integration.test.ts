import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  deleteClientById,
  deleteDocumentById,
  getDashboardData,
  getDocumentById,
  getSettingsAndClients,
  getStorageMode,
  listDocuments,
  toIsoTimestamp,
  updateSettings,
  upsertClient,
  upsertDocument,
} from "../storage.ts";
import { createDocumentFromSettings, getDefaultSettings } from "../defaults.ts";

describe("storage integration (isolated local mode)", () => {
  let tmpDir: string;
  const prevDbUrl = process.env.DATABASE_URL;
  const prevLocalDir = process.env.LOCAL_DATA_DIR;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "trussengage-test-"));
    delete process.env.DATABASE_URL;
    process.env.LOCAL_DATA_DIR = tmpDir;
  });

  after(() => {
    process.env.DATABASE_URL = prevDbUrl;
    if (prevLocalDir === undefined) {
      delete process.env.LOCAL_DATA_DIR;
    } else {
      process.env.LOCAL_DATA_DIR = prevLocalDir;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("seeds initial data and performs full document CRUD + counter increment", async () => {
    assert.equal(getStorageMode(), "local");

    const initial = await getDashboardData();
    assert.ok(initial.documents.length >= 2);
    const startNextInv = initial.settings.nextInvoiceNumber;

    const newDoc = createDocumentFromSettings("invoice", initial.settings);
    newDoc.to.name = "Integration Corp";
    const created = await upsertDocument(newDoc, true);
    assert.equal(created.id, newDoc.id);
    assert.equal(created.to.name, "Integration Corp");

    // Counter incremented
    const afterCreate = await getSettingsAndClients();
    assert.equal(afterCreate.settings.nextInvoiceNumber, startNextInv + 1);

    // Read back & update status preserving createdAt
    const fetched = await getDocumentById(newDoc.id);
    assert.ok(fetched);
    assert.equal(fetched.status, "draft");

    const updated = await upsertDocument({ ...fetched, status: "paid" }, false);
    assert.equal(updated.status, "paid");
    assert.equal(updated.createdAt, created.createdAt);

    // List contains updated doc
    const all = await listDocuments();
    assert.ok(all.some((d) => d.id === newDoc.id && d.status === "paid"));

    // Delete & verify gone
    assert.equal(await deleteDocumentById(newDoc.id), true);
    assert.equal(await deleteDocumentById(newDoc.id), false);
    assert.equal(await getDocumentById(newDoc.id), undefined);
  });

  it("converts JS Date objects and Date.toString() values to strict ISO timestamps for Postgres", () => {
    const d = new Date("2026-11-16T06:33:22.000Z");
    assert.equal(toIsoTimestamp(d), "2026-11-16T06:33:22.000Z");
    assert.equal(
      toIsoTimestamp("Mon Nov 16 2026 06:33:22 GMT+0000 (Coordinated Universal Time)"),
      "2026-11-16T06:33:22.000Z"
    );
    assert.equal(toIsoTimestamp("not-a-date", "2026-01-01T00:00:00.000Z"), "2026-01-01T00:00:00.000Z");
  });

  it("updates settings and performs full client CRUD", async () => {
    const customSettings = {
      ...getDefaultSettings(),
      currency: "EUR",
      taxLabel: "VAT",
    };
    const saved = await updateSettings(customSettings);
    assert.equal(saved.currency, "EUR");

    const clientsAfterAdd = await upsertClient({
      id: "client-int-1",
      name: "Swiss Partner AG",
      email: "billing@swiss.ch",
      phone: "+41 12 345 67 89",
      address: "Zurich",
      taxId: "CHE-123",
      createdAt: new Date().toISOString(),
    });
    assert.ok(clientsAfterAdd.some((c) => c.id === "client-int-1"));

    const clientsAfterDel = await deleteClientById("client-int-1");
    assert.equal(
      clientsAfterDel.some((c) => c.id === "client-int-1"),
      false
    );
  });
});
