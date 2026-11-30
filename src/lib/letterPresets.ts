import type {
  CompanySettings,
  LetterDetailRow,
  LetterRecord,
  LetterType,
} from "@/types/document";
import { formatDocNumber, todayISO } from "./defaults.ts";

export interface LetterPreset {
  type: LetterType;
  label: string;
  shortCode: string;
  title: string;
  recipientHeading: string;
  subject: string;
  body: string;
  closing: string;
  showDetailsTable: boolean;
  detailsTableTitle: string;
  detailsRows: Omit<LetterDetailRow, "id">[];
  footerNote: string;
}

export const LETTER_PRESETS: Record<LetterType, LetterPreset> = {
  "salary-certificate": {
    type: "salary-certificate",
    label: "Salary Certificate",
    shortCode: "SAL",
    title: "SALARY CERTIFICATE",
    recipientHeading: "To Whom It May Concern,",
    subject: "Confirmation of Employment and Monthly Remuneration",
    body: `This is to certify that Mr./Ms. [Employee Full Name], holding Passport / ID No. [ID Number], is currently employed with our organization in a full-time capacity as [Job Title / Designation] since [Joining Date].

Their current monthly compensation package is detailed below.

This certificate is issued upon the employee's request for official / banking purposes without any financial obligation or liability on the part of the company.`,
    closing: "Sincerely,",
    showDetailsTable: true,
    detailsTableTitle: "Employment & Salary Breakdown",
    detailsRows: [
      { label: "Employee Name", value: "[Employee Full Name]" },
      { label: "Designation", value: "[Job Title]" },
      { label: "Passport / ID No.", value: "[ID Number]" },
      { label: "Date of Joining", value: "[Joining Date]" },
      { label: "Basic Salary", value: "[Amount]" },
      { label: "Allowances", value: "[Amount]" },
      { label: "Total Monthly Salary", value: "[Total Amount]" },
    ],
    footerNote:
      "For verification of this certificate, please contact our HR / Administration department using the letterhead details above.",
  },
  noc: {
    type: "noc",
    label: "No Objection Certificate (NOC)",
    shortCode: "NOC",
    title: "NO OBJECTION CERTIFICATE",
    recipientHeading: "To Whom It May Concern,",
    subject: "No Objection Certificate for [Purpose — e.g. Visa / Travel / Higher Studies]",
    body: `This is to certify that Mr./Ms. [Employee Full Name], bearing Passport / ID No. [ID Number], is employed with our organization as [Job Title / Designation] since [Joining Date].

We hereby confirm that the company has no objection to [Employee Full Name] proceeding with [state exact purpose, e.g., applying for a tourist/business visa / attending a course / opening an account] during the period [Start Date] to [End Date].

Their employment remains active and in good standing with our organization. This certificate is issued upon request with no legal or financial liability on the company.`,
    closing: "Yours faithfully,",
    showDetailsTable: true,
    detailsTableTitle: "Employee & NOC Details",
    detailsRows: [
      { label: "Employee Name", value: "[Employee Full Name]" },
      { label: "Designation", value: "[Job Title]" },
      { label: "Passport / ID No.", value: "[ID Number]" },
      { label: "Purpose of NOC", value: "[Visa / Travel / Banking / Other]" },
      { label: "Approved Dates", value: "[Start Date — End Date]" },
    ],
    footerNote:
      "This No Objection Certificate is valid for the stated purpose only and may be verified via our official contact channels.",
  },
  "offer-letter": {
    type: "offer-letter",
    label: "Offer Letter",
    shortCode: "OFR",
    title: "OFFER OF EMPLOYMENT",
    recipientHeading: "Dear [Candidate Full Name],",
    subject: "Employment Offer — [Job Title / Position]",
    body: `We are pleased to extend an offer of employment for the position of [Job Title] with our company. We were impressed with your background and skills and believe you will make a valuable contribution to our team.

Your employment will commence on [Start Date], reporting to [Manager Name / Title], based at [Work Location / Remote]. Key terms of your compensation and employment are summarized below.

Please indicate your acceptance of this offer by signing and returning a copy of this letter on or before [Offer Expiry Date]. We look forward to welcoming you aboard.`,
    closing: "Warm regards,",
    showDetailsTable: true,
    detailsTableTitle: "Offer Summary",
    detailsRows: [
      { label: "Position", value: "[Job Title]" },
      { label: "Department", value: "[Department]" },
      { label: "Employment Type", value: "Full-Time" },
      { label: "Start Date", value: "[Start Date]" },
      { label: "Compensation", value: "[Monthly / Annual Salary]" },
      { label: "Probation Period", value: "3 Months" },
      { label: "Work Location", value: "[Office / Hybrid / Remote]" },
    ],
    footerNote:
      "This offer is contingent upon satisfactory verification of credentials and execution of the standard employment agreement.",
  },
  custom: {
    type: "custom",
    label: "Custom Letter",
    shortCode: "LTR",
    title: "OFFICIAL LETTER",
    recipientHeading: "To Whom It May Concern,",
    subject: "[Subject Line]",
    body: `Write your letter content here. You can add multiple paragraphs, customize the title, include or hide the structured details table below, and attach your company stamp and authorized signature.`,
    closing: "Sincerely,",
    showDetailsTable: false,
    detailsTableTitle: "Additional Details",
    detailsRows: [{ label: "Reference", value: "" }],
    footerNote: "",
  },
};

export function createLetterDetailRow(label = "", value = ""): LetterDetailRow {
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `row-${crypto.randomUUID()}`
      : `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, label, value };
}

export function getLetterPreset(type: LetterType): LetterPreset {
  return LETTER_PRESETS[type] || LETTER_PRESETS["salary-certificate"];
}

export function createLetterFromSettings(
  type: LetterType,
  settings: CompanySettings,
  overrideNumber?: string
): LetterRecord {
  const preset = getLetterPreset(type);
  const now = new Date().toISOString();
  const prefix = settings.letterPrefix ?? "HR-";
  const nextNum = settings.nextLetterNumber ?? 1001;
  const referenceNumber = overrideNumber ?? formatDocNumber(prefix, nextNum);

  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `ltr-${crypto.randomUUID()}`
      : `ltr-${Date.now()}`;

  return {
    id,
    type,
    status: "draft",
    referenceNumber,
    issueDate: todayISO(),
    title: preset.title,
    recipientHeading: preset.recipientHeading,
    subject: preset.subject,
    body: preset.body,
    closing: preset.closing,
    showDetailsTable: preset.showDetailsTable,
    detailsTableTitle: preset.detailsTableTitle,
    detailsRows: preset.detailsRows.map((r) => createLetterDetailRow(r.label, r.value)),
    branding: {
      logoDataUrl: settings.logoDataUrl,
      logoSize: settings.logoSize,
      accentColor: settings.accentColor,
      templateId: settings.templateId,
      fontStyle: settings.fontStyle,
    },
    from: { ...settings.from },
    stamp: {
      enabled: Boolean(settings.stampDataUrl),
      imageDataUrl: settings.stampDataUrl || "",
      size: settings.stampSize || 96,
      opacity: 0.9,
      position: "beside",
    },
    signature: { ...settings.signature },
    footerNote: preset.footerNote,
    createdAt: now,
    updatedAt: now,
  };
}
