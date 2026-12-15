import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isValidId,
  isValidImageDataUrl,
  isValidLetterStatus,
  validateClientInput,
  validateDocumentInput,
  validateLetterInput,
  validateSettingsInput,
} from "../validation.ts";
import { createDocumentFromSettings, getDefaultSettings } from "../defaults.ts";
import { createLetterFromSettings } from "../letterPresets.ts";

describe("validation: image data URLs & IDs", () => {
  it("accepts empty strings, valid raster base64 data URLs, and clean static SVGs", () => {
    assert.equal(isValidImageDataUrl(""), true);
    assert.equal(isValidImageDataUrl("data:image/png;base64,iVBORw0KGgo="), true);
    assert.equal(isValidImageDataUrl("data:image/jpeg;base64,/9j/4AAQ"), true);
    assert.equal(isValidImageDataUrl("data:image/webp;base64,UklGRh4="), true);
    const safeSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'
    ).toString("base64");
    assert.equal(isValidImageDataUrl(`data:image/svg+xml;base64,${safeSvg}`), true);
  });

  it("rejects SVG XSS payloads, javascript: URIs, and external URLs (SSRF)", () => {
    assert.equal(
      isValidImageDataUrl("data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+"),
      false
    );
    const scriptSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
    ).toString("base64");
    assert.equal(isValidImageDataUrl(`data:image/svg+xml;base64,${scriptSvg}`), false);
    assert.equal(isValidImageDataUrl("javascript:alert(1)"), false);
    assert.equal(isValidImageDataUrl("http://169.254.169.254/latest/meta-data/"), false);
    assert.equal(isValidImageDataUrl("https://evil.example/tracker.png"), false);
    assert.equal(
      isValidImageDataUrl("data:image/png;base64," + "A".repeat(2_100_000)),
      false
    );
  });

  it("validates safe IDs and rejects path traversal / SQLi characters", () => {
    assert.equal(isValidId("doc-123_abc"), true);
    assert.equal(isValidId("../etc/passwd"), false);
    assert.equal(isValidId("1'; DROP TABLE documents;--"), false);
    assert.equal(isValidId(""), false);
    assert.equal(isValidId("a".repeat(200)), false);
  });
});

describe("validation: clients, settings, and documents", () => {
  it("validates clients including CRM fields and rejects unsafe websites or invalid IDs", () => {
    const ok = validateClientInput({
      name: "  Acme Ltd  ",
      companyName: "Acme Holdings",
      email: "a@b.com",
      website: "acme.com",
      birthday: "1992-05-14",
      importantDates: [
        { id: "d1", label: "Contract Renewal", date: "2027-01-10", recurringYearly: true },
      ],
      notes: "VIP client",
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.data.name, "Acme Ltd");
      assert.equal(ok.data.companyName, "Acme Holdings");
      assert.equal(ok.data.birthday, "1992-05-14");
      assert.equal(ok.data.importantDates?.length, 1);
      assert.equal(ok.data.notes, "VIP client");
      assert.ok(ok.data.id.startsWith("client-"));
    }

    assert.equal(validateClientInput({ name: "   " }).ok, false);
    assert.equal(validateClientInput({ id: "../bad", name: "Acme" }).ok, false);
    assert.equal(
      validateClientInput({ name: "Acme", website: "javascript:alert(1)" }).ok,
      false
    );
    assert.equal(validateClientInput(null).ok, false);
  });

  it("validates settings and rejects unsafe logo/signature URLs", () => {
    const base = getDefaultSettings();
    assert.equal(validateSettingsInput(base).ok, true);

    const badLogo = validateSettingsInput({
      ...base,
      logoDataUrl: "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
    });
    assert.equal(badLogo.ok, false);

    const badSig = validateSettingsInput({
      ...base,
      signature: { ...base.signature, imageDataUrl: "javascript:alert(1)" },
    });
    assert.equal(badSig.ok, false);

    // Invalid hex color falls back safely to default accent
    const badColor = validateSettingsInput({ ...base, accentColor: "red; background:url(x)" });
    assert.equal(badColor.ok, true);
    if (badColor.ok) {
      assert.equal(badColor.data.accentColor, "#2563eb");
    }
  });

  it("validates documents and rejects invalid types, statuses, empty items, and unsafe images", () => {
    const doc = createDocumentFromSettings("invoice", getDefaultSettings());
    assert.equal(validateDocumentInput(doc).ok, true);

    assert.equal(validateDocumentInput({ ...doc, type: "hacked" }).ok, false);
    assert.equal(validateDocumentInput({ ...doc, status: "admin" }).ok, false);
    assert.equal(validateDocumentInput({ ...doc, items: [] }).ok, false);
    assert.equal(
      validateDocumentInput({
        ...doc,
        branding: { ...doc.branding, logoDataUrl: "https://attacker.com/x.png" },
      }).ok,
      false
    );
    assert.equal(validateDocumentInput(doc, "../escape").ok, false);
  });

  it("validates HR letters, safe static SVG stamps, and rejects XSS stamps or invalid types", () => {
    const settings = getDefaultSettings();
    const letter = createLetterFromSettings("salary-certificate", settings);
    assert.equal(validateLetterInput(letter).ok, true);
    assert.equal(isValidLetterStatus("issued"), true);
    assert.equal(isValidLetterStatus("bad"), false);

    // Interchangeable types all validate
    for (const type of ["salary-certificate", "noc", "offer-letter", "custom"] as const) {
      assert.equal(validateLetterInput({ ...letter, type }).ok, true);
    }

    // Safe static SVG stamp accepted
    const safeSvg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8"/></svg>'
    ).toString("base64");
    assert.equal(
      validateLetterInput({
        ...letter,
        stamp: { ...letter.stamp, enabled: true, imageDataUrl: `data:image/svg+xml;base64,${safeSvg}` },
      }).ok,
      true
    );

    // XSS SVG stamp rejected
    assert.equal(
      validateLetterInput({
        ...letter,
        stamp: {
          ...letter.stamp,
          enabled: true,
          imageDataUrl: "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
        },
      }).ok,
      false
    );

    assert.equal(validateLetterInput({ ...letter, type: "unknown" }).ok, false);
    assert.equal(validateLetterInput({ ...letter, status: "paid" }).ok, false);
  });
});
