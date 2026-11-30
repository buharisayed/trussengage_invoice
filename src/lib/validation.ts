import type {
  ClientRecord,
  CompanySettings,
  DocumentRecord,
  DocumentStatus,
  DocumentType,
  DiscountMode,
  FontStyle,
  LineItem,
  PartyDetails,
  SignatureConfig,
  TaxMode,
  TemplateId,
} from "@/types/document";

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
export const SAFE_IMAGE_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
export const SVG_DATA_URL_REGEX = /^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/;
export const MAX_IMAGE_DATA_URL_LENGTH = 2_000_000;

const DANGEROUS_SVG_PATTERNS = [
  /<script\b/i,
  /<foreignObject\b/i,
  /<iframe\b/i,
  /<object\b/i,
  /<embed\b/i,
  /\bon[a-z]+\s*=/i,
  /javascript\s*:/i,
];

const VALID_TYPES = new Set<DocumentType>(["invoice", "quotation"]);
const VALID_STATUSES = new Set<DocumentStatus>([
  "draft",
  "sent",
  "paid",
  "accepted",
  "declined",
  "overdue",
]);
const VALID_TEMPLATES = new Set<TemplateId>([
  "modern-minimal",
  "bold-executive",
  "editorial-split",
]);
const VALID_FONTS = new Set<FontStyle>(["sans", "serif", "mono-accent"]);
const VALID_TAX_MODES = new Set<TaxMode>(["per-item", "overall", "none"]);
const VALID_DISCOUNT_MODES = new Set<DiscountMode>(["percent", "fixed"]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function cleanStr(v: unknown, maxLen: number): string {
  if (typeof v !== "string") return "";
  return v.slice(0, maxLen);
}

function cleanNum(v: unknown, min = 0, max = 1_000_000_000): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function isSafeStaticSvgDataUrl(value: string): boolean {
  if (!SVG_DATA_URL_REGEX.test(value)) return false;
  try {
    const base64Part = value.slice(value.indexOf(",") + 1);
    const decoded = Buffer.from(base64Part, "base64").toString("utf-8").trimStart();
    if (!decoded.startsWith("<svg") && !decoded.startsWith("<?xml")) {
      return false;
    }
    return !DANGEROUS_SVG_PATTERNS.some((pattern) => pattern.test(decoded));
  } catch {
    return false;
  }
}

export function isValidImageDataUrl(value: unknown): boolean {
  if (value === "" || value === undefined || value === null) return true;
  if (typeof value !== "string") return false;
  if (value.length > MAX_IMAGE_DATA_URL_LENGTH) return false;
  if (SAFE_IMAGE_DATA_URL_REGEX.test(value)) return true;
  return isSafeStaticSvgDataUrl(value);
}

export function isValidStatus(value: unknown): value is DocumentStatus {
  return VALID_STATUSES.has(value as DocumentStatus);
}

export function isValidId(value: unknown): value is string {
  return typeof value === "string" && VALID_ID_REGEX.test(value);
}

function sanitizeParty(raw: unknown): PartyDetails {
  const obj = isRecord(raw) ? raw : {};
  return {
    name: cleanStr(obj.name, 200),
    email: cleanStr(obj.email, 200),
    phone: cleanStr(obj.phone, 64),
    address: cleanStr(obj.address, 500),
    taxId: cleanStr(obj.taxId, 100),
    website: cleanStr(obj.website, 200),
  };
}

function validateSignature(
  raw: unknown
): { ok: true; data: SignatureConfig } | { ok: false; error: string } {
  const obj = isRecord(raw) ? raw : {};
  const imageDataUrl = typeof obj.imageDataUrl === "string" ? obj.imageDataUrl : "";
  if (!isValidImageDataUrl(imageDataUrl)) {
    return {
      ok: false,
      error: "Invalid signature image format. Only PNG, JPEG, WebP, or GIF data URLs under 1.5MB are allowed.",
    };
  }
  return {
    ok: true,
    data: {
      enabled: Boolean(obj.enabled),
      label: cleanStr(obj.label, 100),
      name: cleanStr(obj.name, 150),
      title: cleanStr(obj.title, 150),
      imageDataUrl,
    },
  };
}

export function validateClientInput(
  raw: unknown
): { ok: true; data: ClientRecord } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: "Client payload must be an object" };
  }
  const name = cleanStr(raw.name, 200).trim();
  if (!name) {
    return { ok: false, error: "Client name is required" };
  }
  const id =
    typeof raw.id === "string" && raw.id.length > 0
      ? raw.id
      : `client-${crypto.randomUUID()}`;
  if (!isValidId(id)) {
    return { ok: false, error: "Invalid client ID format" };
  }
  const createdAt =
    typeof raw.createdAt === "string" && !Number.isNaN(Date.parse(raw.createdAt))
      ? raw.createdAt
      : new Date().toISOString();

  return {
    ok: true,
    data: {
      id,
      name,
      email: cleanStr(raw.email, 200),
      phone: cleanStr(raw.phone, 64),
      address: cleanStr(raw.address, 500),
      taxId: cleanStr(raw.taxId, 100),
      createdAt,
    },
  };
}

export function validateSettingsInput(
  raw: unknown
): { ok: true; data: CompanySettings } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: "Settings payload must be an object" };
  }
  const logoDataUrl = typeof raw.logoDataUrl === "string" ? raw.logoDataUrl : "";
  if (!isValidImageDataUrl(logoDataUrl)) {
    return {
      ok: false,
      error: "Invalid logo image format. Only PNG, JPEG, WebP, or GIF data URLs under 1.5MB are allowed.",
    };
  }
  const accentColor =
    typeof raw.accentColor === "string" && HEX_COLOR_REGEX.test(raw.accentColor)
      ? raw.accentColor
      : "#2563eb";
  const templateId = VALID_TEMPLATES.has(raw.templateId as TemplateId)
    ? (raw.templateId as TemplateId)
    : "modern-minimal";
  const fontStyle = VALID_FONTS.has(raw.fontStyle as FontStyle)
    ? (raw.fontStyle as FontStyle)
    : "sans";

  const sig = validateSignature(raw.signature);
  if (!sig.ok) return sig;

  return {
    ok: true,
    data: {
      from: sanitizeParty(raw.from),
      logoDataUrl,
      logoSize: cleanNum(raw.logoSize, 20, 160),
      accentColor,
      templateId,
      fontStyle,
      currency: cleanStr(raw.currency, 10) || "USD",
      taxLabel: cleanStr(raw.taxLabel, 50) || "Tax",
      defaultTaxPercent: cleanNum(raw.defaultTaxPercent, 0, 100),
      invoicePrefix: cleanStr(raw.invoicePrefix, 20),
      quotationPrefix: cleanStr(raw.quotationPrefix, 20),
      nextInvoiceNumber: Math.floor(cleanNum(raw.nextInvoiceNumber, 1, 999_999_999)),
      nextQuotationNumber: Math.floor(cleanNum(raw.nextQuotationNumber, 1, 999_999_999)),
      defaultNotes: cleanStr(raw.defaultNotes, 2000),
      defaultTerms: cleanStr(raw.defaultTerms, 4000),
      defaultPaymentDetails: cleanStr(raw.defaultPaymentDetails, 2000),
      signature: sig.data,
    },
  };
}

export function validateDocumentInput(
  raw: unknown,
  overrideId?: string
): { ok: true; data: DocumentRecord } | { ok: false; error: string } {
  if (!isRecord(raw)) {
    return { ok: false, error: "Document payload must be an object" };
  }

  const id = overrideId ?? raw.id;
  if (!isValidId(id)) {
    return { ok: false, error: "Invalid document ID format" };
  }

  if (!VALID_TYPES.has(raw.type as DocumentType)) {
    return { ok: false, error: "Invalid document type" };
  }
  const type = raw.type as DocumentType;

  if (!VALID_STATUSES.has(raw.status as DocumentStatus)) {
    return { ok: false, error: "Invalid document status" };
  }
  const status = raw.status as DocumentStatus;

  const brandingRaw = isRecord(raw.branding) ? raw.branding : {};
  const logoDataUrl =
    typeof brandingRaw.logoDataUrl === "string" ? brandingRaw.logoDataUrl : "";
  if (!isValidImageDataUrl(logoDataUrl)) {
    return {
      ok: false,
      error: "Invalid logo image format. Only PNG, JPEG, WebP, or GIF data URLs under 1.5MB are allowed.",
    };
  }
  const accentColor =
    typeof brandingRaw.accentColor === "string" &&
    HEX_COLOR_REGEX.test(brandingRaw.accentColor)
      ? brandingRaw.accentColor
      : "#2563eb";
  const templateId = VALID_TEMPLATES.has(brandingRaw.templateId as TemplateId)
    ? (brandingRaw.templateId as TemplateId)
    : "modern-minimal";
  const fontStyle = VALID_FONTS.has(brandingRaw.fontStyle as FontStyle)
    ? (brandingRaw.fontStyle as FontStyle)
    : "sans";

  const sig = validateSignature(raw.signature);
  if (!sig.ok) return sig;

  if (!Array.isArray(raw.items) || raw.items.length === 0 || raw.items.length > 200) {
    return { ok: false, error: "Document must contain between 1 and 200 line items" };
  }

  const items: LineItem[] = raw.items.map((itemRaw, index) => {
    const it = isRecord(itemRaw) ? itemRaw : {};
    const itemId = isValidId(it.id) ? it.id : `item-${index + 1}`;
    return {
      id: itemId,
      sku: cleanStr(it.sku, 64),
      name: cleanStr(it.name, 200),
      description: cleanStr(it.description, 1000),
      quantity: cleanNum(it.quantity, 0, 1_000_000),
      unit: cleanStr(it.unit, 32),
      rate: cleanNum(it.rate, 0, 1_000_000_000),
      discountPercent: cleanNum(it.discountPercent, 0, 100),
      taxPercent: cleanNum(it.taxPercent, 0, 100),
    };
  });

  const rawCustomFields = Array.isArray(raw.customFields) ? raw.customFields : [];
  if (rawCustomFields.length > 50) {
    return { ok: false, error: "Too many custom fields (max 50)" };
  }
  const customFields = rawCustomFields.map((cfRaw, index) => {
    const cf = isRecord(cfRaw) ? cfRaw : {};
    return {
      id: isValidId(cf.id) ? cf.id : `cf-${index + 1}`,
      label: cleanStr(cf.label, 100),
      value: cleanStr(cf.value, 300),
    };
  });

  const colsRaw = isRecord(raw.columns) ? raw.columns : {};
  const taxMode = VALID_TAX_MODES.has(raw.taxMode as TaxMode)
    ? (raw.taxMode as TaxMode)
    : "none";
  const overallDiscountType = VALID_DISCOUNT_MODES.has(
    raw.overallDiscountType as DiscountMode
  )
    ? (raw.overallDiscountType as DiscountMode)
    : "percent";

  const now = new Date().toISOString();
  const createdAt =
    typeof raw.createdAt === "string" && !Number.isNaN(Date.parse(raw.createdAt))
      ? raw.createdAt
      : now;

  return {
    ok: true,
    data: {
      id,
      type,
      status,
      documentNumber: cleanStr(raw.documentNumber, 64),
      title: cleanStr(raw.title, 64) || (type === "invoice" ? "INVOICE" : "QUOTATION"),
      issueDate: cleanStr(raw.issueDate, 32),
      dueDate: cleanStr(raw.dueDate, 32),
      currency: cleanStr(raw.currency, 10) || "USD",
      branding: {
        logoDataUrl,
        logoSize: cleanNum(brandingRaw.logoSize, 20, 160),
        accentColor,
        templateId,
        fontStyle,
      },
      from: sanitizeParty(raw.from),
      to: sanitizeParty(raw.to),
      customFields,
      columns: {
        showSku: Boolean(colsRaw.showSku),
        showUnit: Boolean(colsRaw.showUnit),
        showItemDiscount: Boolean(colsRaw.showItemDiscount),
        showItemTax: Boolean(colsRaw.showItemTax),
      },
      items,
      taxMode,
      taxLabel: cleanStr(raw.taxLabel, 50) || "Tax",
      overallTaxPercent: cleanNum(raw.overallTaxPercent, 0, 100),
      overallDiscountType,
      overallDiscountValue: cleanNum(raw.overallDiscountValue, 0, 1_000_000_000),
      shipping: cleanNum(raw.shipping, 0, 1_000_000_000),
      amountPaid: cleanNum(raw.amountPaid, 0, 1_000_000_000),
      notes: cleanStr(raw.notes, 2000),
      terms: cleanStr(raw.terms, 4000),
      paymentDetails: cleanStr(raw.paymentDetails, 2000),
      signature: sig.data,
      convertedFromId: isValidId(raw.convertedFromId) ? raw.convertedFromId : undefined,
      createdAt,
      updatedAt: now,
    },
  };
}
