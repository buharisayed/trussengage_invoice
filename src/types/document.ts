export type DocumentType = "invoice" | "quotation";

export type DocumentStatus =
  | "draft"
  | "sent"
  | "paid"
  | "accepted"
  | "declined"
  | "overdue";

export type TemplateId = "modern-minimal" | "bold-executive" | "editorial-split";

export type FontStyle = "sans" | "serif" | "mono-accent";

export type TaxMode = "per-item" | "overall" | "none";

export type DiscountMode = "percent" | "fixed";

export interface PartyDetails {
  name: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  website?: string;
}

export interface LineItem {
  id: string;
  sku: string;
  name: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  discountPercent: number;
  taxPercent: number;
}

export interface ColumnConfig {
  showSku: boolean;
  showUnit: boolean;
  showItemDiscount: boolean;
  showItemTax: boolean;
}

export interface CustomField {
  id: string;
  label: string;
  value: string;
}

export interface SignatureConfig {
  enabled: boolean;
  label: string;
  name: string;
  title: string;
  imageDataUrl: string;
}

export interface DocumentBranding {
  logoDataUrl: string;
  logoSize: number; // height in px (e.g. 36 - 96)
  accentColor: string;
  templateId: TemplateId;
  fontStyle: FontStyle;
}

export interface DocumentRecord {
  id: string;
  type: DocumentType;
  status: DocumentStatus;
  documentNumber: string;
  title: string; // e.g., "INVOICE" or "QUOTATION" (editable)
  issueDate: string;
  dueDate: string; // Due date for invoice, Valid until for quotation
  currency: string;
  branding: DocumentBranding;
  from: PartyDetails;
  to: PartyDetails;
  customFields: CustomField[];
  columns: ColumnConfig;
  items: LineItem[];
  taxMode: TaxMode;
  taxLabel: string;
  overallTaxPercent: number;
  overallDiscountType: DiscountMode;
  overallDiscountValue: number;
  shipping: number;
  amountPaid: number;
  notes: string;
  terms: string;
  paymentDetails: string;
  signature: SignatureConfig;
  convertedFromId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientImportantDate {
  id: string;
  label: string;
  date: string; // YYYY-MM-DD
  recurringYearly?: boolean;
}

export interface ClientRecord {
  id: string;
  name: string;
  companyName?: string;
  email: string;
  phone: string;
  website?: string;
  address: string;
  taxId: string;
  birthday?: string; // YYYY-MM-DD
  importantDates?: ClientImportantDate[];
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CompanySettings {
  from: PartyDetails;
  logoDataUrl: string;
  logoSize: number;
  stampDataUrl?: string;
  stampSize?: number;
  accentColor: string;
  templateId: TemplateId;
  fontStyle: FontStyle;
  currency: string;
  taxLabel: string;
  defaultTaxPercent: number;
  invoicePrefix: string;
  quotationPrefix: string;
  letterPrefix?: string;
  nextInvoiceNumber: number;
  nextQuotationNumber: number;
  nextLetterNumber?: number;
  defaultNotes: string;
  defaultTerms: string;
  defaultPaymentDetails: string;
  signature: SignatureConfig;
}

export type LetterType = "salary-certificate" | "noc" | "offer-letter" | "custom";

export type LetterStatus = "draft" | "issued" | "signed" | "archived";

export interface StampConfig {
  enabled: boolean;
  imageDataUrl: string;
  size: number; // px (e.g. 64 - 160)
  opacity: number; // 0.3 - 1
  position: "beside" | "overlap";
}

export interface LetterDetailRow {
  id: string;
  label: string;
  value: string;
}

export interface LetterRecord {
  id: string;
  type: LetterType;
  status: LetterStatus;
  referenceNumber: string;
  issueDate: string;
  title: string;
  recipientHeading: string;
  subject: string;
  body: string;
  closing: string;
  showDetailsTable: boolean;
  detailsTableTitle: string;
  detailsRows: LetterDetailRow[];
  branding: DocumentBranding;
  from: PartyDetails;
  stamp: StampConfig;
  signature: SignatureConfig;
  footerNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface DatabaseSchema {
  settings: CompanySettings;
  clients: ClientRecord[];
  documents: DocumentRecord[];
  letters?: LetterRecord[];
}

