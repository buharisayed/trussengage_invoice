import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getUpcomingClientEvents,
  normalizeWebsiteUrl,
} from "../clientDates.ts";
import type { ClientRecord } from "../../types/document.ts";

describe("normalizeWebsiteUrl", () => {
  it("normalizes bare domains and valid http/https URLs", () => {
    assert.equal(normalizeWebsiteUrl("acme.com"), "https://acme.com/");
    assert.equal(normalizeWebsiteUrl("https://trussengage.com/about"), "https://trussengage.com/about");
    assert.equal(normalizeWebsiteUrl("http://example.org"), "http://example.org/");
    assert.equal(normalizeWebsiteUrl(""), null);
  });

  it("blocks dangerous protocols (javascript:, data:, file:)", () => {
    assert.equal(normalizeWebsiteUrl("javascript:alert(1)"), null);
    assert.equal(normalizeWebsiteUrl("data:text/html,<script>alert(1)</script>"), null);
    assert.equal(normalizeWebsiteUrl("file:///etc/passwd"), null);
  });
});

describe("getUpcomingClientEvents", () => {
  const sampleClients: ClientRecord[] = [
    {
      id: "c1",
      name: "Alice Smith",
      companyName: "Alice Co",
      email: "",
      phone: "",
      address: "",
      taxId: "",
      birthday: "1990-01-05",
      importantDates: [
        {
          id: "d1",
          label: "Domain Renewal",
          date: "2026-12-25",
          recurringYearly: true,
        },
        {
          id: "d2",
          label: "Past One-Time Event",
          date: "2026-12-01",
          recurringYearly: false,
        },
      ],
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];

  it("returns upcoming birthdays across year-wrap and ignores past one-time events", () => {
    const ref = new Date("2026-12-20T00:00:00.000Z");
    const events = getUpcomingClientEvents(sampleClients, 30, ref);

    assert.equal(events.length, 2);
    assert.equal(events[0].label, "Domain Renewal");
    assert.equal(events[0].daysUntil, 5);
    assert.equal(events[1].label, "Birthday");
    assert.equal(events[1].date, "2027-01-05");
    assert.equal(events[1].daysUntil, 16);
  });
});
