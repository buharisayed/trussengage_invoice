import assert from "node:assert/strict";

const BASE_URL = (process.env.TEST_BASE_URL || "http://127.0.0.1:3099").replace(/\/$/, "");
const APP_PASSWORD = process.env.APP_PASSWORD;

async function run() {
  console.log(`Running comprehensive E2E & security suite against ${BASE_URL} ...`);

  // 1. Unauthenticated page routes must redirect to /login with security headers
  for (const path of ["/", "/editor/new", "/letters/editor/new", "/settings"]) {
    const res = await fetch(`${BASE_URL}${path}`, { redirect: "manual" });
    assert.equal(res.status, 307, `Expected 307 redirect for ${path}, got ${res.status}`);
    const location = res.headers.get("location") || "";
    assert.ok(location.includes("/login"), `Expected redirect to /login for ${path}, got ${location}`);
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.ok((res.headers.get("x-robots-tag") || "").includes("noindex"));
    assert.ok((res.headers.get("content-security-policy") || "").includes("frame-ancestors 'none'"));
  }
  console.log("✔ Unauthenticated page redirects & full security headers (CSP/XFO/NoIndex) verified");

  // 2. Unauthenticated API routes must return 401 and Cache-Control: no-store
  for (const [method, path] of [
    ["GET", "/api/documents"],
    ["POST", "/api/documents"],
    ["GET", "/api/documents/nonexistent"],
    ["PUT", "/api/documents/nonexistent"],
    ["DELETE", "/api/documents/nonexistent"],
    ["GET", "/api/settings"],
    ["PUT", "/api/settings"],
    ["POST", "/api/settings"],
    ["DELETE", "/api/settings"],
    ["GET", "/api/letters"],
    ["POST", "/api/letters"],
    ["GET", "/api/letters/nonexistent"],
    ["PUT", "/api/letters/nonexistent"],
    ["PATCH", "/api/letters/nonexistent"],
    ["DELETE", "/api/letters/nonexistent"],
  ]) {
    const res = await fetch(`${BASE_URL}${path}`, { method });
    assert.equal(res.status, 401, `Expected 401 for ${method} ${path}, got ${res.status}`);
    assert.equal(res.headers.get("cache-control"), "no-store");
  }
  console.log("✔ Unauthenticated API routes return 401 + Cache-Control: no-store");

  // 3. Cross-origin CSRF protection on mutating API routes
  const csrfRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil-attacker.example",
    },
    body: JSON.stringify({ password: "anything" }),
  });
  assert.equal(csrfRes.status, 403, `Expected 403 for cross-origin POST, got ${csrfRes.status}`);
  console.log("✔ Cross-origin CSRF POST rejected with 403");

  // 4. Forged / expired session cookies must be rejected
  for (const badCookie of [
    "te_session=v1.9999999999.forgedsignature",
    "te_session=v1.1000.expired",
    "te_session=malformed",
  ]) {
    const res = await fetch(`${BASE_URL}/api/documents`, {
      headers: { Cookie: badCookie },
    });
    assert.equal(res.status, 401, `Bad cookie (${badCookie}) must return 401`);
  }
  console.log("✔ Forged, expired, and malformed session cookies rejected");

  // 5. robots.txt disallows all crawlers
  const robotsRes = await fetch(`${BASE_URL}/robots.txt`);
  assert.equal(robotsRes.status, 200);
  const robotsText = await robotsRes.text();
  assert.ok(robotsText.includes("Disallow: /"), "robots.txt must include Disallow: /");
  console.log("✔ robots.txt disallows all search engines");

  // 6. Authenticated E2E User Journey & OWASP Input Validation Checks
  assert.ok(APP_PASSWORD, "APP_PASSWORD env var must be set for E2E auth tests");

  const goodLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "203.0.113.50" },
    body: JSON.stringify({ password: APP_PASSWORD }),
  });
  assert.equal(goodLogin.status, 200, "Valid password should return 200");
  const setCookie = goodLogin.headers.get("set-cookie") || "";
  assert.ok(setCookie.includes("te_session="), "Login should set te_session cookie");
  assert.ok(setCookie.toLowerCase().includes("httponly"), "Cookie must be HttpOnly");
  assert.ok(setCookie.toLowerCase().includes("samesite=lax"), "Cookie must be SameSite=Lax");
  const cookiePair = setCookie.split(";")[0];

  // 6a. Authenticated pages render 200
  for (const page of ["/", "/editor/new", "/settings"]) {
    const res = await fetch(`${BASE_URL}${page}`, { headers: { Cookie: cookiePair } });
    assert.equal(res.status, 200, `Authenticated GET ${page} expected 200, got ${res.status}`);
  }

  // 6b. Malicious payloads rejected with 400 (XSS SVG, javascript: URI, SSRF URL, SQLi/Traversal ID, malformed JSON)
  const validDocBase = {
    id: "doc-e2e-sec",
    type: "invoice",
    status: "draft",
    documentNumber: "INV-E2E",
    title: "INVOICE",
    issueDate: "2026-11-30",
    dueDate: "2026-12-14",
    currency: "USD",
    branding: {
      logoDataUrl: "",
      logoSize: 52,
      accentColor: "#2563eb",
      templateId: "modern-minimal",
      fontStyle: "sans",
    },
    from: { name: "Test Co", email: "", phone: "", address: "", taxId: "" },
    to: { name: "Client Co", email: "", phone: "", address: "", taxId: "" },
    customFields: [],
    columns: { showSku: false, showUnit: true, showItemDiscount: false, showItemTax: false },
    items: [
      {
        id: "item-1",
        sku: "",
        name: "Service",
        description: "",
        quantity: 2,
        unit: "hrs",
        rate: 150,
        discountPercent: 0,
        taxPercent: 0,
      },
    ],
    taxMode: "none",
    taxLabel: "Tax",
    overallTaxPercent: 0,
    overallDiscountType: "percent",
    overallDiscountValue: 0,
    shipping: 0,
    amountPaid: 0,
    notes: "",
    terms: "",
    paymentDetails: "",
    signature: { enabled: false, label: "", name: "", title: "", imageDataUrl: "" },
    createdAt: "2026-11-30T00:00:00.000Z",
    updatedAt: "2026-11-30T00:00:00.000Z",
  };

  // SVG XSS logo rejected
  const svgRes = await fetch(`${BASE_URL}/api/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({
      document: {
        ...validDocBase,
        branding: {
          ...validDocBase.branding,
          logoDataUrl: "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
        },
      },
    }),
  });
  assert.equal(svgRes.status, 400, "SVG XSS logo payload must return 400");

  // External SSRF logo rejected
  const ssrfRes = await fetch(`${BASE_URL}/api/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({
      document: {
        ...validDocBase,
        branding: {
          ...validDocBase.branding,
          logoDataUrl: "http://169.254.169.254/latest/meta-data/",
        },
      },
    }),
  });
  assert.equal(ssrfRes.status, 400, "External SSRF image URL must return 400");

  // SQLi / invalid ID rejected
  const sqliRes = await fetch(
    `${BASE_URL}/api/documents/${encodeURIComponent("1'; DROP TABLE documents;--")}`,
    { headers: { Cookie: cookiePair } }
  );
  assert.equal(sqliRes.status, 400, "Invalid/SQLi document ID must return 400");

  // Malformed JSON returns 400 (not 500)
  const badJsonRes = await fetch(`${BASE_URL}/api/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: "{not-valid-json",
  });
  assert.equal(badJsonRes.status, 400, "Malformed JSON must return 400");
  console.log("✔ OWASP input validation (SVG XSS, SSRF URL, SQLi ID, malformed JSON) verified");

  // 6c. Full Invoice & Contact CRUD E2E Flow
  const createRes = await fetch(`${BASE_URL}/api/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({ document: validDocBase, incrementCounter: true }),
  });
  assert.equal(createRes.status, 201);

  const patchRes = await fetch(`${BASE_URL}/api/documents/${validDocBase.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({ status: "sent" }),
  });
  assert.equal(patchRes.status, 200);
  const patchedJson = await patchRes.json();
  assert.equal(patchedJson.document.status, "sent");

  const badPatchRes = await fetch(`${BASE_URL}/api/documents/${validDocBase.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({ status: "invalid-status" }),
  });
  assert.equal(badPatchRes.status, 400);

  const updateRes = await fetch(`${BASE_URL}/api/documents/${validDocBase.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({ document: { ...validDocBase, status: "paid" } }),
  });
  assert.equal(updateRes.status, 200);
  const updatedJson = await updateRes.json();
  assert.equal(updatedJson.document.status, "paid");

  const delDocRes = await fetch(`${BASE_URL}/api/documents/${validDocBase.id}`, {
    method: "DELETE",
    headers: { Cookie: cookiePair },
  });
  assert.equal(delDocRes.status, 200);

  const clientRes = await fetch(`${BASE_URL}/api/settings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({
      client: { id: "client-e2e-1", name: "E2E Client", email: "c@e2e.test" },
    }),
  });
  assert.equal(clientRes.status, 201);

  const delClientRes = await fetch(`${BASE_URL}/api/settings?clientId=client-e2e-1`, {
    method: "DELETE",
    headers: { Cookie: cookiePair },
  });
  assert.equal(delClientRes.status, 200);

  // 6d. HR Letters E2E CRUD + XSS Stamp rejection
  const validLetter = {
    id: "ltr-e2e-1",
    type: "salary-certificate",
    status: "draft",
    referenceNumber: "HR-E2E",
    issueDate: "2026-11-30",
    title: "SALARY CERTIFICATE",
    recipientHeading: "To Whom It May Concern,",
    subject: "Salary Confirmation",
    body: "Sample body text.",
    closing: "Sincerely,",
    showDetailsTable: true,
    detailsTableTitle: "Details",
    detailsRows: [{ id: "r1", label: "Employee", value: "Jane Doe" }],
    branding: validDocBase.branding,
    from: validDocBase.from,
    stamp: { enabled: false, imageDataUrl: "", size: 96, opacity: 0.9, position: "beside" },
    signature: validDocBase.signature,
    footerNote: "",
    createdAt: "2026-11-30T00:00:00.000Z",
    updatedAt: "2026-11-30T00:00:00.000Z",
  };

  const badStampRes = await fetch(`${BASE_URL}/api/letters`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({
      letter: {
        ...validLetter,
        stamp: {
          ...validLetter.stamp,
          enabled: true,
          imageDataUrl: "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
        },
      },
    }),
  });
  assert.equal(badStampRes.status, 400, "XSS SVG stamp must return 400");

  const createLtrRes = await fetch(`${BASE_URL}/api/letters`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({ letter: validLetter, incrementCounter: true }),
  });
  assert.equal(createLtrRes.status, 201);

  const patchLtrRes = await fetch(`${BASE_URL}/api/letters/${validLetter.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookiePair },
    body: JSON.stringify({ status: "signed" }),
  });
  assert.equal(patchLtrRes.status, 200);
  const patchedLtr = await patchLtrRes.json();
  assert.equal(patchedLtr.letter.status, "signed");

  const delLtrRes = await fetch(`${BASE_URL}/api/letters/${validLetter.id}`, {
    method: "DELETE",
    headers: { Cookie: cookiePair },
  });
  assert.equal(delLtrRes.status, 200);
  console.log("✔ Full authenticated E2E CRUD (invoices, HR letters, contacts, PATCH status) verified");

  // 7. Logout invalidates cookie
  const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
    method: "POST",
    headers: { Cookie: cookiePair },
  });
  assert.equal(logoutRes.status, 200);
  assert.ok((logoutRes.headers.get("set-cookie") || "").includes("Max-Age=0"));
  console.log("✔ Logout clears session cookie");

  // 8. Brute-force login rate limiting triggers 429
  const testIp = `198.51.100.${Math.floor(Math.random() * 200) + 10}`;
  let got429 = false;
  let retryAfter = null;
  for (let i = 0; i < 12; i++) {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": testIp },
      body: JSON.stringify({ password: "bad-attempt" }),
    });
    if (res.status === 429) {
      got429 = true;
      retryAfter = res.headers.get("retry-after");
      break;
    }
  }
  assert.equal(got429, true, "Expected 429 Too Many Requests after repeated failed logins");
  assert.ok(Number(retryAfter) >= 1, "Expected positive Retry-After header on 429");
  console.log("✔ Brute-force login rate limiting (429 + Retry-After) verified");

  console.log("\nAll comprehensive E2E & security checks passed!");
}

run().catch((err) => {
  console.error("Security/E2E test failed:", err);
  process.exit(1);
});
