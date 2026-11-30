"use client";

import React from "react";
import type { LetterRecord } from "@/types/document";

interface LetterPreviewProps {
  letter: LetterRecord;
}

export function LetterPreview({ letter }: LetterPreviewProps) {
  const accent = letter.branding.accentColor || "#2563eb";
  const template = letter.branding.templateId || "modern-minimal";

  const fontClass =
    letter.branding.fontStyle === "serif"
      ? "font-serif"
      : letter.branding.fontStyle === "mono-accent"
        ? "font-sans"
        : "font-sans";

  const monoClass =
    letter.branding.fontStyle === "mono-accent" ? "font-mono" : "font-sans tabular-nums";

  const paragraphs = (letter.body || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const renderLogo = (onDark = false) => {
    if (!letter.branding.logoDataUrl) {
      return (
        <div
          className={`inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-sm font-bold tracking-tight ${
            onDark
              ? "bg-white/15 text-white border border-white/25"
              : "bg-slate-100 text-slate-800 border border-slate-200"
          }`}
        >
          {letter.from.name || "Your Company"}
        </div>
      );
    }

    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={letter.branding.logoDataUrl}
        alt={letter.from.name || "Company Logo"}
        style={{ height: `${letter.branding.logoSize || 52}px`, width: "auto" }}
        className={`object-contain ${onDark ? "rounded bg-white/95 p-1.5" : ""}`}
      />
    );
  };

  const renderHeader = () => {
    if (template === "bold-executive") {
      return (
        <div
          style={{ backgroundColor: accent }}
          className="px-12 py-8 text-white flex items-start justify-between gap-6"
        >
          <div className="space-y-2.5">
            {renderLogo(true)}
            <div className="text-xs leading-relaxed text-white/85 whitespace-pre-line">
              <div className="font-semibold text-sm text-white">{letter.from.name}</div>
              {letter.from.address && <div>{letter.from.address}</div>}
            </div>
          </div>
          <div className="text-right text-xs text-white/85 space-y-1 shrink-0">
            {letter.from.email && <div>{letter.from.email}</div>}
            {letter.from.phone && <div>{letter.from.phone}</div>}
            {letter.from.website && <div>{letter.from.website}</div>}
            {letter.from.taxId && <div className="text-white/70">Reg / Tax ID: {letter.from.taxId}</div>}
          </div>
        </div>
      );
    }

    if (template === "editorial-split") {
      return (
        <div className="px-12 pt-10 pb-6 border-b border-slate-200 flex items-start justify-between gap-6">
          <div className="space-y-2.5">
            {renderLogo(false)}
            <div className="text-xs text-slate-500 leading-relaxed whitespace-pre-line">
              <div className="font-semibold text-slate-900 text-sm">{letter.from.name}</div>
              {letter.from.address && <div>{letter.from.address}</div>}
            </div>
          </div>
          <div className="text-right text-xs text-slate-500 space-y-1 shrink-0">
            {letter.from.email && <div>{letter.from.email}</div>}
            {letter.from.phone && <div>{letter.from.phone}</div>}
            {letter.from.website && <div>{letter.from.website}</div>}
            {letter.from.taxId && <div>Reg / Tax ID: {letter.from.taxId}</div>}
          </div>
        </div>
      );
    }

    // modern-minimal
    return (
      <div className="px-12 pt-10 pb-6 border-b border-slate-100">
        <div
          style={{ backgroundColor: accent }}
          className="h-1.5 w-full rounded-full mb-7"
        />
        <div className="flex items-start justify-between gap-6">
          <div className="space-y-2.5">
            {renderLogo(false)}
            <div className="text-xs text-slate-500 leading-relaxed whitespace-pre-line">
              <div className="font-semibold text-slate-900 text-sm">{letter.from.name}</div>
              {letter.from.address && <div>{letter.from.address}</div>}
            </div>
          </div>
          <div className="text-right text-xs text-slate-500 space-y-1 shrink-0">
            {letter.from.email && <div>{letter.from.email}</div>}
            {letter.from.phone && <div>{letter.from.phone}</div>}
            {letter.from.website && <div>{letter.from.website}</div>}
            {letter.from.taxId && <div>Reg / Tax ID: {letter.from.taxId}</div>}
          </div>
        </div>
      </div>
    );
  };

  const hasStamp = letter.stamp.enabled && Boolean(letter.stamp.imageDataUrl);
  const stampSize = letter.stamp.size || 96;
  const stampOpacity = letter.stamp.opacity ?? 0.9;

  return (
    <div
      className={`print-only-container bg-white text-slate-900 w-[210mm] min-h-[297mm] mx-auto shadow-xl border border-slate-200/80 flex flex-col justify-between ${fontClass}`}
    >
      <div>
        {renderHeader()}

        {/* Reference Number & Date Strip */}
        <div className="px-12 pt-6 pb-4 flex items-center justify-between text-xs text-slate-600">
          <div>
            {letter.referenceNumber && (
              <>
                <span className="text-slate-400 font-medium">Ref: </span>
                <span className={`font-semibold text-slate-800 ${monoClass}`}>
                  {letter.referenceNumber}
                </span>
              </>
            )}
          </div>
          <div>
            <span className="text-slate-400 font-medium">Date: </span>
            <span className={`font-semibold text-slate-800 ${monoClass}`}>
              {letter.issueDate}
            </span>
          </div>
        </div>

        {/* Document Title */}
        <div className="px-12 py-4 text-center">
          <h1
            style={{ color: accent }}
            className="text-xl font-bold tracking-[0.14em] uppercase"
          >
            {letter.title || "OFFICIAL LETTER"}
          </h1>
          <div
            style={{ backgroundColor: accent }}
            className="h-0.5 w-16 mx-auto mt-2 rounded-full opacity-75"
          />
        </div>

        {/* Recipient & Subject */}
        <div className="px-12 pt-4 space-y-4 text-[13px] leading-relaxed text-slate-800">
          {letter.recipientHeading && (
            <div className="font-semibold text-slate-900 whitespace-pre-line">
              {letter.recipientHeading}
            </div>
          )}

          {letter.subject && (
            <div className="bg-slate-50 border-l-4 px-4 py-2.5 rounded-r-md" style={{ borderColor: accent }}>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-2">
                Subject:
              </span>
              <span className="font-semibold text-slate-900">{letter.subject}</span>
            </div>
          )}

          {/* Body Paragraphs */}
          <div className="space-y-3.5 pt-1 text-[13px] leading-7 text-slate-700">
            {paragraphs.map((para, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {para}
              </p>
            ))}
          </div>

          {/* Optional Structured Details Table */}
          {letter.showDetailsTable && letter.detailsRows.length > 0 && (
            <div className="pt-3 print-break-inside-avoid">
              {letter.detailsTableTitle && (
                <div
                  style={{ color: accent }}
                  className="text-[11px] font-bold uppercase tracking-wider mb-2"
                >
                  {letter.detailsTableTitle}
                </div>
              )}
              <table className="w-full border border-slate-200 rounded-lg overflow-hidden border-collapse text-xs">
                <tbody className="divide-y divide-slate-200">
                  {letter.detailsRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className={idx % 2 === 0 ? "bg-slate-50/70" : "bg-white"}
                    >
                      <td className="py-2.5 px-4 font-semibold text-slate-700 w-2/5 border-r border-slate-200">
                        {row.label || "—"}
                      </td>
                      <td className="py-2.5 px-4 text-slate-900 font-medium">
                        {row.value || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Closing, Signature & Company Stamp */}
        <div className="px-12 pt-10 pb-6 print-break-inside-avoid">
          {letter.closing && (
            <div className="text-[13px] text-slate-700 mb-6">{letter.closing}</div>
          )}

          <div className="flex items-end justify-between gap-8">
            {/* Signature + Optional Overlapping Stamp */}
            {letter.signature.enabled ? (
              <div className="relative min-w-[210px] pt-2">
                {hasStamp && letter.stamp.position === "overlap" && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={letter.stamp.imageDataUrl}
                    alt="Company Stamp"
                    style={{
                      width: `${stampSize}px`,
                      height: `${stampSize}px`,
                      opacity: stampOpacity,
                    }}
                    className="object-contain absolute -top-4 left-28 pointer-events-none select-none"
                  />
                )}

                {letter.signature.imageDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={letter.signature.imageDataUrl}
                    alt="Authorized Signature"
                    className="h-16 w-auto object-contain mb-1.5 relative z-10"
                  />
                ) : (
                  <div className="h-14" />
                )}

                <div className="border-t border-slate-300 pt-2 relative z-10">
                  <div className="font-bold text-slate-900 text-xs">
                    {letter.signature.name || "Authorized Signatory"}
                  </div>
                  {letter.signature.title && (
                    <div className="text-[11px] text-slate-600">
                      {letter.signature.title}
                    </div>
                  )}
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">
                    {letter.signature.label || "Authorized Signature"}
                  </div>
                </div>
              </div>
            ) : (
              <div />
            )}

            {/* Beside Stamp */}
            {hasStamp && letter.stamp.position === "beside" && (
              <div className="flex flex-col items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={letter.stamp.imageDataUrl}
                  alt="Company Stamp"
                  style={{
                    width: `${stampSize}px`,
                    height: `${stampSize}px`,
                    opacity: stampOpacity,
                  }}
                  className="object-contain"
                />
                <span className="text-[10px] text-slate-400 uppercase tracking-wider mt-1">
                  Company Seal
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Note */}
      <div className="px-12 pb-8 pt-4 border-t border-slate-100 text-[11px] text-slate-400 leading-relaxed print-break-inside-avoid">
        {letter.footerNote && <p>{letter.footerNote}</p>}
      </div>
    </div>
  );
}
