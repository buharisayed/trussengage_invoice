"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Cake,
  CalendarDays,
  Edit3,
  ExternalLink,
  FileCheck2,
  FilePlus2,
  Globe,
  Mail,
  Phone,
  Plus,
  Search,
  StickyNote,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  getUpcomingClientEvents,
  normalizeWebsiteUrl,
} from "@/lib/clientDates";
import type { ClientImportantDate, ClientRecord } from "@/types/document";

interface ClientDirectoryProps {
  clients: ClientRecord[];
  onClientsChange: (clients: ClientRecord[]) => void;
  onError: (msg: string) => void;
}

interface ClientFormState {
  id?: string;
  name: string;
  companyName: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  taxId: string;
  birthday: string;
  importantDates: ClientImportantDate[];
  notes: string;
  createdAt?: string;
}

function emptyForm(): ClientFormState {
  return {
    name: "",
    companyName: "",
    email: "",
    phone: "",
    website: "",
    address: "",
    taxId: "",
    birthday: "",
    importantDates: [],
    notes: "",
  };
}

function fromClient(c: ClientRecord): ClientFormState {
  return {
    id: c.id,
    name: c.name || "",
    companyName: c.companyName || "",
    email: c.email || "",
    phone: c.phone || "",
    website: c.website || "",
    address: c.address || "",
    taxId: c.taxId || "",
    birthday: c.birthday || "",
    importantDates: (c.importantDates ?? []).map((d) => ({ ...d })),
    notes: c.notes || "",
    createdAt: c.createdAt,
  };
}

export function ClientDirectory({
  clients,
  onClientsChange,
  onError,
}: ClientDirectoryProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ClientFormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const upcomingEvents = useMemo(
    () => getUpcomingClientEvents(clients, 30),
    [clients]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => {
      return (
        c.name.toLowerCase().includes(q) ||
        (c.companyName || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.website || "").toLowerCase().includes(q) ||
        (c.notes || "").toLowerCase().includes(q)
      );
    });
  }, [clients, search]);

  const openAddModal = () => {
    setForm(emptyForm());
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (client: ClientRecord) => {
    setForm(fromClient(client));
    setModalError(null);
    setModalOpen(true);
  };

  const addImportantDateRow = () => {
    setForm((prev) => ({
      ...prev,
      importantDates: [
        ...prev.importantDates,
        {
          id: `date-${crypto.randomUUID()}`,
          label: "",
          date: "",
          recurringYearly: true,
        },
      ],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setModalError("Client name is required.");
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      const payload: ClientRecord = {
        id: form.id || `client-${crypto.randomUUID()}`,
        name: form.name.trim(),
        companyName: form.companyName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        website: form.website.trim(),
        address: form.address,
        taxId: form.taxId.trim(),
        birthday: form.birthday.trim(),
        importantDates: form.importantDates.filter(
          (d) => d.label.trim() || d.date.trim()
        ),
        notes: form.notes,
        createdAt: form.createdAt || new Date().toISOString(),
      };

      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client: payload }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to save client (HTTP ${res.status})`);
      }
      const data = await res.json();
      onClientsChange(data.clients);
      setModalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Error saving client");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/settings?clientId=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) {
        onError("Failed to delete client");
        return;
      }
      const data = await res.json();
      onClientsChange(data.clients);
    } catch {
      onError("Network error while deleting client");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Upcoming Birthdays & Important Dates Strip */}
      {upcomingEvents.length > 0 && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
            <CalendarDays className="w-4 h-4 text-amber-600" />
            Upcoming Birthdays & Important Dates (Next 30 Days)
          </div>
          <div className="flex flex-wrap gap-2">
            {upcomingEvents.map((ev, idx) => (
              <div
                key={`${ev.clientId}-${ev.label}-${idx}`}
                className="inline-flex items-center gap-2 bg-white border border-amber-200/80 rounded-xl px-3 py-1.5 text-xs shadow-sm"
              >
                {ev.kind === "birthday" ? (
                  <Cake className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                ) : (
                  <CalendarDays className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
                <span className="font-semibold text-slate-900">
                  {ev.clientName}
                </span>
                <span className="text-slate-500">· {ev.label}</span>
                <span className="font-mono text-[11px] text-slate-500">
                  ({ev.date})
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                  {ev.daysUntil === 0
                    ? "Today"
                    : ev.daysUntil === 1
                      ? "Tomorrow"
                      : `In ${ev.daysUntil}d`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Add Client Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, company, website, notes..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-sm"
        >
          <UserPlus className="w-4 h-4" />
          Add Client
        </button>
      </div>

      {/* Clients Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 py-16 text-center px-4 shadow-sm">
          <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-900">
            {clients.length === 0 ? "No clients in your database yet" : "No matching clients"}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Save client contacts, companies, websites, birthdays, key dates, and notes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => {
            const safeWebsite = normalizeWebsiteUrl(c.website);
            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 truncate">
                        {c.name}
                      </h3>
                      {c.companyName && (
                        <div className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md mt-1 max-w-full truncate">
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{c.companyName}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        title="Edit Client"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleDelete(c.id)}
                        title="Delete Client"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-1.5 text-xs text-slate-600">
                    {c.email && (
                      <div className="flex items-center gap-2 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{c.email}</span>
                      </div>
                    )}
                    {c.phone && (
                      <div className="flex items-center gap-2 truncate">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{c.phone}</span>
                      </div>
                    )}
                    {safeWebsite && (
                      <div className="flex items-center gap-2 truncate">
                        <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <a
                          href={safeWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline inline-flex items-center gap-1 truncate"
                        >
                          <span className="truncate">{c.website}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Birthday & Important Dates */}
                  {(c.birthday || (c.importantDates && c.importantDates.length > 0)) && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {c.birthday && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-pink-50 text-pink-700 border border-pink-200/80 px-2 py-0.5 rounded-full">
                          <Cake className="w-3 h-3" />
                          {c.birthday}
                        </span>
                      )}
                      {(c.importantDates ?? []).map((d) => (
                        <span
                          key={d.id}
                          className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200/80 px-2 py-0.5 rounded-full"
                        >
                          <CalendarDays className="w-3 h-3" />
                          {d.label}: {d.date}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Notes Preview */}
                  {c.notes && (
                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 text-xs text-slate-600 flex items-start gap-2">
                      <StickyNote className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <p className="line-clamp-3 whitespace-pre-line">{c.notes}</p>
                    </div>
                  )}
                </div>

                {/* Quick Billing Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                  <Link
                    href={`/editor/new?type=invoice&clientId=${encodeURIComponent(c.id)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 transition"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    + Invoice
                  </Link>
                  <Link
                    href={`/editor/new?type=quotation&clientId=${encodeURIComponent(c.id)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    + Quote
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Client Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {form.id ? "Edit Client Profile" : "Add New Client"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto p-6 space-y-4"
            >
              {modalError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Client Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={form.companyName}
                    onChange={(e) =>
                      setForm({ ...form, companyName: e.target.value })
                    }
                    placeholder="e.g. Acme Studio LLC"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="sarah@acme.com"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+1 (555) 123-4567"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Website
                  </label>
                  <input
                    type="text"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="https://acme.com"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Client Birthday
                  </label>
                  <input
                    type="date"
                    value={form.birthday}
                    onChange={(e) => setForm({ ...form, birthday: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tax ID / VAT / GST
                  </label>
                  <input
                    type="text"
                    value={form.taxId}
                    onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Address
                  </label>
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Billing or office address"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Important Dates */}
              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    Important Dates (Renewals, Anniversaries, Milestones)
                  </label>
                  <button
                    type="button"
                    onClick={addImportantDateRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Date
                  </button>
                </div>

                {form.importantDates.map((d) => (
                  <div
                    key={d.id}
                    className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-xl border border-slate-200/70"
                  >
                    <input
                      type="text"
                      value={d.label}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          importantDates: form.importantDates.map((row) =>
                            row.id === d.id ? { ...row, label: e.target.value } : row
                          ),
                        })
                      }
                      placeholder="Label (e.g. Domain Renewal)"
                      className="col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="date"
                      value={d.date}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          importantDates: form.importantDates.map((row) =>
                            row.id === d.id ? { ...row, date: e.target.value } : row
                          ),
                        })
                      }
                      className="col-span-4 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                    />
                    <label className="col-span-2 flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(d.recurringYearly)}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            importantDates: form.importantDates.map((row) =>
                              row.id === d.id
                                ? { ...row, recurringYearly: e.target.checked }
                                : row
                            ),
                          })
                        }
                        className="rounded accent-indigo-600"
                      />
                      Yearly
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          importantDates: form.importantDates.filter(
                            (row) => row.id !== d.id
                          ),
                        })
                      }
                      className="col-span-1 p-1 text-slate-400 hover:text-red-600 justify-self-end"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {form.importantDates.length === 0 && (
                  <p className="text-xs text-slate-400">
                    No important dates added yet.
                  </p>
                )}
              </div>

              {/* Notes */}
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Preferences, project history, payment terms, personal notes..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-60 transition shadow-sm"
                >
                  {saving ? "Saving..." : form.id ? "Save Changes" : "Save Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
