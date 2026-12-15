"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  Download,
  FileText,
  ImagePlus,
  Plus,
  RefreshCw,
  Save,
  Stamp,
  Table2,
  Trash2,
} from "lucide-react";
import { readAndCompressImage } from "@/lib/image";
import {
  createLetterDetailRow,
  getLetterPreset,
  LETTER_PRESETS,
} from "@/lib/letterPresets";
import { LetterPreview } from "@/components/templates/LetterPreview";
import type {
  CompanySettings,
  FontStyle,
  LetterRecord,
  LetterStatus,
  LetterType,
  TemplateId,
} from "@/types/document";

interface LetterEditorWorkspaceProps {
  initialLetter: LetterRecord;
  isNew: boolean;
  initialSettings: CompanySettings;
  autoPrint?: boolean;
}

type LetterTab = "content" | "details" | "stamp" | "letterhead";

const ACCENT_PRESETS = [
  "#2563eb",
  "#0f172a",
  "#059669",
  "#7c3aed",
  "#dc2626",
  "#d97706",
  "#0891b2",
];

const LETTER_STATUS_OPTIONS: { value: LetterStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "issued", label: "Issued" },
  { value: "signed", label: "Signed" },
  { value: "archived", label: "Archived" },
];

const LETTER_TYPES: { id: LetterType; label: string }[] = [
  { id: "salary-certificate", label: "Salary Certificate" },
  { id: "noc", label: "NOC" },
  { id: "offer-letter", label: "Offer Letter" },
  { id: "custom", label: "Custom" },
];

export function LetterEditorWorkspace({
  initialLetter,
  isNew,
  initialSettings,
  autoPrint = false,
}: LetterEditorWorkspaceProps) {
  const router = useRouter();
  const [letter, setLetter] = useState<LetterRecord>(initialLetter);
  const [settings, setSettings] = useState<CompanySettings>(initialSettings);
  const [activeTab, setActiveTab] = useState<LetterTab>("content");
  const [zoom, setZoom] = useState<number>(0.75);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: "success" | "error" } | null>(
    null
  );
  const [hasCreated, setHasCreated] = useState(!isNew);

  useEffect(() => {
    if (autoPrint) {
      const timer = setTimeout(() => {
        window.print();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [autoPrint]);

  const showToast = (msg: string, kind: "success" | "error" = "success") => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), kind === "error" ? 4500 : 2500);
  };

  const handleSave = async (): Promise<boolean> => {
    setSaving(true);
    try {
      if (!hasCreated) {
        const res = await fetch("/api/letters", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ letter, incrementCounter: true }),
        });
        if (res.status === 401) {
          showToast("Session expired — please log in again", "error");
          router.push("/login");
          return false;
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Save failed (HTTP ${res.status})`);
        }
        const data = await res.json();
        setLetter(data.letter);
        setHasCreated(true);
        showToast("Letter saved", "success");
        router.replace(`/letters/editor/${data.letter.id}`);
      } else {
        const res = await fetch(`/api/letters/${letter.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ letter }),
        });
        if (res.status === 401) {
          showToast("Session expired — please log in again", "error");
          router.push("/login");
          return false;
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `Update failed (HTTP ${res.status})`);
        }
        const data = await res.json();
        setLetter(data.letter);
        showToast("Changes saved", "success");
      }
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error saving letter", "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus: LetterStatus) => {
    const prev = letter;
    setLetter({ ...letter, status: newStatus });
    if (!hasCreated) return;
    try {
      const res = await fetch(`/api/letters/${letter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.status === 401) {
        showToast("Session expired — please log in again", "error");
        router.push("/login");
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setLetter(prev);
        throw new Error(errData.error || `Status update failed (HTTP ${res.status})`);
      }
      const data = await res.json();
      setLetter(data.letter);
      showToast("Status updated", "success");
    } catch (err) {
      setLetter(prev);
      showToast(err instanceof Error ? err.message : "Error updating status", "error");
    }
  };

  const handleExportPdf = async () => {
    await handleSave();
    const prevTitle = document.title;
    document.title = `${letter.referenceNumber || "Letter"} - ${letter.title || "Document"}`;
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.title = prevTitle;
      }, 500);
    }, 150);
  };

  // Interchangeable type switch: changes type/title without erasing custom content unless user clicks "Load Preset"
  const handleSwitchType = (newType: LetterType) => {
    const preset = getLetterPreset(newType);
    setLetter((prev) => ({
      ...prev,
      type: newType,
      title: preset.title,
    }));
  };

  const handleApplyPreset = (type: LetterType) => {
    const preset = getLetterPreset(type);
    setLetter((prev) => ({
      ...prev,
      type,
      title: preset.title,
      recipientHeading: preset.recipientHeading,
      subject: preset.subject,
      body: preset.body,
      closing: preset.closing,
      showDetailsTable: preset.showDetailsTable,
      detailsTableTitle: preset.detailsTableTitle,
      detailsRows: preset.detailsRows.map((r) =>
        createLetterDetailRow(r.label, r.value)
      ),
      footerNote: preset.footerNote,
    }));
    showToast(`Loaded ${preset.label} template`, "success");
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImage(file, 800);
      setLetter((prev) => ({
        ...prev,
        branding: { ...prev.branding, logoDataUrl: dataUrl },
      }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load logo", "error");
    }
  };

  const handleStampUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImage(file, 600);
      setLetter((prev) => ({
        ...prev,
        stamp: { ...prev.stamp, imageDataUrl: dataUrl, enabled: true },
      }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load stamp", "error");
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImage(file, 600);
      setLetter((prev) => ({
        ...prev,
        signature: { ...prev.signature, imageDataUrl: dataUrl, enabled: true },
      }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load signature", "error");
    }
  };

  const handleSaveDefaults = async () => {
    const updated: CompanySettings = {
      ...settings,
      from: { ...letter.from },
      logoDataUrl: letter.branding.logoDataUrl,
      logoSize: letter.branding.logoSize,
      stampDataUrl: letter.stamp.imageDataUrl,
      stampSize: letter.stamp.size,
      accentColor: letter.branding.accentColor,
      templateId: letter.branding.templateId,
      fontStyle: letter.branding.fontStyle,
      signature: { ...letter.signature },
    };
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: updated }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to save defaults (HTTP ${res.status})`);
      }
      setSettings(updated);
      showToast("Saved letterhead, stamp & signature as default", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save defaults",
        "error"
      );
    }
  };

  const presetMeta = LETTER_PRESETS[letter.type] || LETTER_PRESETS["salary-certificate"];

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 print:block print:min-h-0 print:bg-white">
      {/* Top Toolbar */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/?tab=letters"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
          <div className="h-5 w-px bg-slate-200" />
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide bg-teal-50 text-teal-700 border border-teal-200">
              {presetMeta.shortCode}
            </span>
            <span className="font-mono font-semibold text-slate-900 text-sm truncate">
              {letter.referenceNumber}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {toast && (
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border ${
                toast.kind === "error"
                  ? "text-red-700 bg-red-50 border-red-200"
                  : "text-emerald-700 bg-emerald-50 border-emerald-200"
              }`}
            >
              {toast.kind === "success" && <Check className="w-3.5 h-3.5" />}
              {toast.msg}
            </span>
          )}

          <select
            value={letter.status}
            onChange={(e) => handleStatusChange(e.target.value as LetterStatus)}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {LETTER_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Status: {opt.label}
              </option>
            ))}
          </select>

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 transition shadow-sm"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>

          <button
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>Save as PDF</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 print:block">
        {/* Left Editor Panel */}
        <aside className="no-print lg:col-span-5 xl:col-span-4 bg-white border-r border-slate-200 flex flex-col lg:h-[calc(100vh-4rem)] lg:sticky lg:top-16">
          <nav className="grid grid-cols-4 border-b border-slate-200 bg-slate-50/70 p-1 gap-1">
            {[
              { id: "content", label: "Content", icon: FileText },
              { id: "details", label: "Details", icon: Table2 },
              { id: "stamp", label: "Stamp & Sign", icon: Stamp },
              { id: "letterhead", label: "Letterhead", icon: Building2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as LetterTab)}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-md text-[11px] font-medium transition ${
                    active
                      ? "bg-white text-blue-600 shadow-sm border border-slate-200/80"
                      : "text-slate-500 hover:text-slate-800 hover:bg-white/60"
                  }`}
                >
                  <Icon className="w-4 h-4 mb-0.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {activeTab === "content" && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      Document Type (Interchangeable)
                    </label>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(letter.type)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
                      title="Fill starter text & fields for selected type"
                    >
                      <RefreshCw className="w-3 h-3" /> Load Starter Text
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {LETTER_TYPES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSwitchType(t.id)}
                        className={`py-2 px-2.5 rounded-lg text-xs font-medium border transition ${
                          letter.type === t.id
                            ? "bg-blue-50 border-blue-500 text-blue-700"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Document Heading / Title
                  </label>
                  <input
                    type="text"
                    value={letter.title}
                    onChange={(e) => setLetter({ ...letter, title: e.target.value })}
                    placeholder="SALARY CERTIFICATE"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reference Number
                    </label>
                    <input
                      type="text"
                      value={letter.referenceNumber}
                      onChange={(e) =>
                        setLetter({ ...letter, referenceNumber: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Issue Date
                    </label>
                    <input
                      type="date"
                      value={letter.issueDate}
                      onChange={(e) =>
                        setLetter({ ...letter, issueDate: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Salutation / Recipient Heading
                  </label>
                  <textarea
                    rows={2}
                    value={letter.recipientHeading}
                    onChange={(e) =>
                      setLetter({ ...letter, recipientHeading: e.target.value })
                    }
                    placeholder="To Whom It May Concern,"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject Line (Optional)
                  </label>
                  <input
                    type="text"
                    value={letter.subject}
                    onChange={(e) => setLetter({ ...letter, subject: e.target.value })}
                    placeholder="Subject..."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Letter Body Content
                  </label>
                  <textarea
                    rows={10}
                    value={letter.body}
                    onChange={(e) => setLetter({ ...letter, body: e.target.value })}
                    placeholder="Write your full letter content here. Use blank lines to separate paragraphs."
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Closing Line
                    </label>
                    <input
                      type="text"
                      value={letter.closing}
                      onChange={(e) =>
                        setLetter({ ...letter, closing: e.target.value })
                      }
                      placeholder="Sincerely,"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Footer Verification Note
                    </label>
                    <textarea
                      rows={2}
                      value={letter.footerNote}
                      onChange={(e) =>
                        setLetter({ ...letter, footerNote: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </>
            )}

            {activeTab === "details" && (
              <>
                <div className="flex items-center justify-between bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <div>
                    <div className="text-xs font-semibold text-slate-800">
                      Include Structured Details Table
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Great for Employee Info, Salary Breakdown, or Offer Terms
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={letter.showDetailsTable}
                    onChange={(e) =>
                      setLetter({ ...letter, showDetailsTable: e.target.checked })
                    }
                    className="w-4 h-4 rounded accent-blue-600"
                  />
                </div>

                {letter.showDetailsTable && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Table Heading
                      </label>
                      <input
                        type="text"
                        value={letter.detailsTableTitle}
                        onChange={(e) =>
                          setLetter({ ...letter, detailsTableTitle: e.target.value })
                        }
                        placeholder="Employment & Salary Breakdown"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="space-y-2.5">
                      {letter.detailsRows.map((row) => (
                        <div key={row.id} className="flex gap-2 items-center">
                          <input
                            type="text"
                            value={row.label}
                            onChange={(e) =>
                              setLetter({
                                ...letter,
                                detailsRows: letter.detailsRows.map((r) =>
                                  r.id === row.id ? { ...r, label: e.target.value } : r
                                ),
                              })
                            }
                            placeholder="Label (e.g. Basic Salary)"
                            className="w-5/12 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={row.value}
                            onChange={(e) =>
                              setLetter({
                                ...letter,
                                detailsRows: letter.detailsRows.map((r) =>
                                  r.id === row.id ? { ...r, value: e.target.value } : r
                                ),
                              })
                            }
                            placeholder="Value"
                            className="flex-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setLetter({
                                ...letter,
                                detailsRows: letter.detailsRows.filter(
                                  (r) => r.id !== row.id
                                ),
                              })
                            }
                            className="p-1.5 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          setLetter({
                            ...letter,
                            detailsRows: [
                              ...letter.detailsRows,
                              createLetterDetailRow("", ""),
                            ],
                          })
                        }
                        className="w-full py-2 rounded-xl border border-dashed border-blue-300 bg-blue-50/50 text-blue-700 text-xs font-semibold hover:bg-blue-50 transition flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" /> Add Detail Row
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {activeTab === "stamp" && (
              <>
                {/* Company Stamp Upload */}
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Company Stamp / Official Seal
                    </span>
                    <input
                      type="checkbox"
                      checked={letter.stamp.enabled}
                      onChange={(e) =>
                        setLetter({
                          ...letter,
                          stamp: { ...letter.stamp, enabled: e.target.checked },
                        })
                      }
                      className="rounded accent-blue-600"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600 transition">
                      <ImagePlus className="w-4 h-4" />
                      <span>
                        {letter.stamp.imageDataUrl
                          ? "Replace Company Stamp"
                          : "Upload Stamp (PNG/JPG/SVG)"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleStampUpload}
                        className="hidden"
                      />
                    </label>
                    {letter.stamp.imageDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setLetter({
                            ...letter,
                            stamp: { ...letter.stamp, imageDataUrl: "", enabled: false },
                          })
                        }
                        className="text-xs text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {letter.stamp.imageDataUrl && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                          <span>Stamp Size</span>
                          <span>{letter.stamp.size}px</span>
                        </div>
                        <input
                          type="range"
                          min={56}
                          max={160}
                          value={letter.stamp.size}
                          onChange={(e) =>
                            setLetter({
                              ...letter,
                              stamp: { ...letter.stamp, size: Number(e.target.value) },
                            })
                          }
                          className="w-full accent-blue-600"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                          <span>Stamp Opacity</span>
                          <span>{Math.round((letter.stamp.opacity ?? 0.9) * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={30}
                          max={100}
                          value={Math.round((letter.stamp.opacity ?? 0.9) * 100)}
                          onChange={(e) =>
                            setLetter({
                              ...letter,
                              stamp: {
                                ...letter.stamp,
                                opacity: Number(e.target.value) / 100,
                              },
                            })
                          }
                          className="w-full accent-blue-600"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Stamp Placement
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { id: "beside", label: "Beside Signature" },
                            { id: "overlap", label: "Overlap Signature" },
                          ].map((pos) => (
                            <button
                              key={pos.id}
                              type="button"
                              onClick={() =>
                                setLetter({
                                  ...letter,
                                  stamp: {
                                    ...letter.stamp,
                                    position: pos.id as "beside" | "overlap",
                                  },
                                })
                              }
                              className={`py-1.5 px-2 rounded-lg text-xs font-medium border ${
                                letter.stamp.position === pos.id
                                  ? "bg-blue-50 border-blue-500 text-blue-700"
                                  : "bg-white border-slate-200 text-slate-600"
                              }`}
                            >
                              {pos.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Authorized Signature */}
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Authorized Signature
                    </span>
                    <input
                      type="checkbox"
                      checked={letter.signature.enabled}
                      onChange={(e) =>
                        setLetter({
                          ...letter,
                          signature: { ...letter.signature, enabled: e.target.checked },
                        })
                      }
                      className="rounded accent-blue-600"
                    />
                  </div>

                  {letter.signature.enabled && (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-3">
                        <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600 transition">
                          <ImagePlus className="w-4 h-4" />
                          <span>
                            {letter.signature.imageDataUrl
                              ? "Replace Signature Image"
                              : "Upload Signature (PNG/JPG/SVG)"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleSignatureUpload}
                            className="hidden"
                          />
                        </label>
                        {letter.signature.imageDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setLetter({
                                ...letter,
                                signature: { ...letter.signature, imageDataUrl: "" },
                              })
                            }
                            className="text-xs text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Signatory Name"
                          value={letter.signature.name}
                          onChange={(e) =>
                            setLetter({
                              ...letter,
                              signature: { ...letter.signature, name: e.target.value },
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Title / Designation"
                          value={letter.signature.title}
                          onChange={(e) =>
                            setLetter({
                              ...letter,
                              signature: { ...letter.signature, title: e.target.value },
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                        />
                      </div>

                      <input
                        type="text"
                        placeholder="Label (e.g. Authorized Signatory)"
                        value={letter.signature.label}
                        onChange={(e) =>
                          setLetter({
                            ...letter,
                            signature: { ...letter.signature, label: e.target.value },
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSaveDefaults}
                  className="w-full py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Save Stamp, Signature & Letterhead as Default
                </button>
              </>
            )}

            {activeTab === "letterhead" && (
              <>
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">
                      Company Logo
                    </span>
                    {letter.branding.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setLetter({
                            ...letter,
                            branding: { ...letter.branding, logoDataUrl: "" },
                          })
                        }
                        className="text-xs text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <label className="cursor-pointer flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600 transition">
                    <ImagePlus className="w-4 h-4" />
                    <span>
                      {letter.branding.logoDataUrl ? "Replace Logo" : "Upload Logo"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {letter.branding.logoDataUrl && (
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span>Logo Height</span>
                        <span>{letter.branding.logoSize}px</span>
                      </div>
                      <input
                        type="range"
                        min={28}
                        max={96}
                        value={letter.branding.logoSize}
                        onChange={(e) =>
                          setLetter({
                            ...letter,
                            branding: {
                              ...letter.branding,
                              logoSize: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-blue-600"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Company Letterhead Info
                  </h3>
                  <input
                    type="text"
                    placeholder="Company Name"
                    value={letter.from.name}
                    onChange={(e) =>
                      setLetter({
                        ...letter,
                        from: { ...letter.from, name: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="email"
                      placeholder="Email"
                      value={letter.from.email}
                      onChange={(e) =>
                        setLetter({
                          ...letter,
                          from: { ...letter.from, email: e.target.value },
                        })
                      }
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Phone"
                      value={letter.from.phone}
                      onChange={(e) =>
                        setLetter({
                          ...letter,
                          from: { ...letter.from, phone: e.target.value },
                        })
                      }
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Company Address"
                    value={letter.from.address}
                    onChange={(e) =>
                      setLetter({
                        ...letter,
                        from: { ...letter.from, address: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Registration / Tax ID"
                    value={letter.from.taxId}
                    onChange={(e) =>
                      setLetter({
                        ...letter,
                        from: { ...letter.from, taxId: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Letterhead Template
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "modern-minimal", label: "Minimal" },
                      { id: "bold-executive", label: "Bold" },
                      { id: "editorial-split", label: "Editorial" },
                    ].map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          setLetter({
                            ...letter,
                            branding: {
                              ...letter.branding,
                              templateId: tpl.id as TemplateId,
                            },
                          })
                        }
                        className={`py-2 px-2 rounded-lg text-xs font-medium border ${
                          letter.branding.templateId === tpl.id
                            ? "bg-blue-50 border-blue-500 text-blue-700"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Brand Accent Color
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {ACCENT_PRESETS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() =>
                          setLetter({
                            ...letter,
                            branding: { ...letter.branding, accentColor: color },
                          })
                        }
                        style={{ backgroundColor: color }}
                        className={`w-7 h-7 rounded-full border-2 transition ${
                          letter.branding.accentColor === color
                            ? "border-slate-900 scale-110"
                            : "border-white shadow-sm"
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={letter.branding.accentColor}
                      onChange={(e) =>
                        setLetter({
                          ...letter,
                          branding: { ...letter.branding, accentColor: e.target.value },
                        })
                      }
                      className="w-8 h-8 rounded cursor-pointer border border-slate-200"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Typography Style
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "sans", label: "Clean Sans" },
                      { id: "serif", label: "Formal Serif" },
                      { id: "mono-accent", label: "Tech Mono" },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          setLetter({
                            ...letter,
                            branding: {
                              ...letter.branding,
                              fontStyle: f.id as FontStyle,
                            },
                          })
                        }
                        className={`py-2 px-2 rounded-lg text-xs font-medium border ${
                          letter.branding.fontStyle === f.id
                            ? "bg-blue-50 border-blue-500 text-blue-700"
                            : "bg-white border-slate-200 text-slate-600"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Right Live A4 Preview */}
        <main className="lg:col-span-7 xl:col-span-8 p-4 lg:p-8 overflow-auto flex flex-col items-center print:block print:w-full print:p-0 print:m-0 print:overflow-visible">
          <div className="no-print w-full max-w-[210mm] flex items-center justify-between mb-4">
            <span className="text-xs font-medium text-slate-500">
              Live A4 Letter Print Preview
            </span>
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
              {[0.65, 0.75, 0.9, 1].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  className={`px-2 py-1 rounded text-xs font-medium transition ${
                    zoom === z
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: "top center",
            }}
            className="print-scale-reset transition-transform duration-150"
          >
            <LetterPreview letter={letter} />
          </div>
        </main>
      </div>
    </div>
  );
}
