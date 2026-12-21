import { useRef, useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import html2canvas from "html2canvas";
import axios from "axios";
import { useInvoiceStore, genInvoiceNumber } from "../store";
import type { InvoiceTheme } from "../../../shared/types";
import { ArrowLeft } from "lucide-react";

// ── Constants ────────────────────────────────────────────────────────────────

const THEME_OPTIONS: { key: InvoiceTheme; label: string; preview: string }[] = [
  { key: "navy",    label: "Navy",    preview: "#010A13" },
  { key: "minimal", label: "Minimal", preview: "#f8fafc" },
  { key: "ocean",   label: "Ocean",   preview: "linear-gradient(135deg,#010A13,#68A0DB)" },
];

const CURRENCIES = ["IDR", "USD", "EUR", "SGD", "MYR"];

// ── Sub-components ────────────────────────────────────────────────────────────

const SectionHeader = ({ title }: { title: string }) => (
  <div className="flex items-center gap-3 mb-4">
    <div className="h-4 w-1 rounded-full bg-[#68A0DB]" />
    <h3 className="text-xs font-bold uppercase tracking-widest text-[#010A13]">{title}</h3>
  </div>
);

const Field = ({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) => (
  <div className="flex flex-col gap-1">
    <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
      {label}
    </label>
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-300 focus:border-[#68A0DB] focus:outline-none focus:ring-1 focus:ring-[#68A0DB]/30 transition"
    />
  </div>
);

const UploadBox = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block mb-2">
        {label}
      </label>
      <div
        onClick={() => inputRef.current?.click()}
        className="relative flex flex-col items-center justify-center h-24 rounded-xl border-2 border-dashed border-slate-200 cursor-pointer hover:border-[#68A0DB] hover:bg-[#EBF3FC]/30 transition group"
      >
        {value ? (
          <>
            <img src={value} alt={label} className="max-h-16 max-w-full object-contain rounded" />
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(null); }}
              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-100 text-red-500 text-xs font-bold flex items-center justify-center hover:bg-red-200 transition"
            >
              ×
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 text-slate-400 group-hover:text-[#68A0DB] transition">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17,8 12,3 7,8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span className="text-[11px] font-medium">Click to upload</span>
          </div>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  );
};

// ── Toast ─────────────────────────────────────────────────────────────────────

type ToastState = { message: string; type: "success" | "error" } | null;

// ── Main Component ────────────────────────────────────────────────────────────

export default function InvoiceForm({
  previewRef,
}: {
  previewRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { id } = useParams();
  const navigate = useNavigate();

  const {
    activeInvoice: invoice, setField, setFrom, setTo,
    addItem, updateItem, removeItem,
    subtotal, discountAmount, taxAmount, total,
    resetInvoice, invoices, fetchInvoices, saveInvoice, updateInvoiceApi
  } = useInvoiceStore();

  const [loadingType, setLoadingType] = useState<"pdf" | "png" | "save" | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  // ── Load Invoice for Editing ───────────────────────────────
  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  useEffect(() => {
    if (id) {
      const existing = invoices.find((inv) => inv.id === id);
      if (existing) {
        useInvoiceStore.setState({ activeInvoice: existing });
      }
    } else {
      resetInvoice();
    }
  }, [id, invoices, resetInvoice]);

  // ── Toast helper ──────────────────────────────────────────
  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // ── Validation ────────────────────────────────────────────
  const validate = (): boolean => {
    if (!invoice.invoiceNumber.trim()) {
      showToast("Invoice number tidak boleh kosong.", "error");
      return false;
    }
    if (!invoice.to.name.trim()) {
      showToast("Nama client (Bill To) harus diisi.", "error");
      return false;
    }
    if (invoice.items.every((i) => !i.description.trim())) {
      showToast("Tambahkan minimal satu item.", "error");
      return false;
    }
    return true;
  };

  // ── Save/Update Invoice to API ─────────────────────────────
  const handleSaveInvoice = async () => {
    if (!validate()) return;
    setLoadingType("save");
    try {
      if (id) {
        await updateInvoiceApi(id);
        showToast("Invoice berhasil diperbarui!", "success");
      } else {
        await saveInvoice();
        showToast("Invoice berhasil disimpan!", "success");
      }
      setTimeout(() => navigate("/invoices"), 1000);
    } catch {
      showToast("Gagal menyimpan invoice.", "error");
    } finally {
      setLoadingType(null);
    }
  };

  // ── Export PNG ────────────────────────────────────────────────────────────
  const handleExportPNG = async () => {
    if (!validate()) return;
    const el = previewRef.current;
    if (!el) return;
    setLoadingType("png");
    try {
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
      if (!blob) throw new Error("Blob gagal dibuat");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${invoice.invoiceNumber}.png`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("PNG berhasil diunduh!", "success");
    } catch {
      showToast("Gagal export PNG.", "error");
    } finally {
      setLoadingType(null);
    }
  };

  // ── Export PDF ────────────────────────────────────────────────────────────
  const handleExportPDF = async () => {
    if (!validate()) return;
    setLoadingType("pdf");
    try {
      const res = await axios.post("/api/pdf/generate", invoice, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${invoice.invoiceNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("PDF berhasil diunduh!", "success");
    } catch {
      showToast("Gagal export PDF. Pastikan server berjalan.", "error");
    } finally {
      setLoadingType(null);
    }
  };

  // ── Currency formatter ────────────────────────────────────────────────────
  const fmt = (v: number) =>
    invoice.currency === "IDR"
      ? `Rp ${v.toLocaleString("id-ID")}`
      : v.toLocaleString("en-US", { minimumFractionDigits: 0 });

  return (
    <div className="h-full flex flex-col relative bg-white">
      {/* Toast notification */}
      {toast && (
        <div
          className={`absolute top-4 right-4 z-50 px-4 py-2.5 rounded-xl text-white text-xs font-semibold shadow-lg transition-all ${
            toast.type === "success" ? "bg-emerald-500" : "bg-red-500"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Panel Header */}
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/invoices" className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:border-slate-300 transition">
            <ArrowLeft size={14} />
          </Link>
          <div>
            <h2 className="text-sm font-bold text-[#010A13] tracking-wide">
              {id ? "Edit Invoice" : "Invoice Builder"}
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">Fill in the details to save your invoice</p>
          </div>
        </div>
      </div>

      {/* Scrollable form body */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">
        {/* ── Invoice Details ─────────────────────────────────── */}
        <div>
          <SectionHeader title="Invoice Details" />
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block mb-1">
                Invoice Number
              </label>
              <div className="flex gap-2">
                <input
                  value={invoice.invoiceNumber}
                  onChange={(e) => setField("invoiceNumber", e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 font-mono focus:border-[#68A0DB] focus:outline-none focus:ring-1 focus:ring-[#68A0DB]/30 transition"
                />
                <button
                  type="button"
                  onClick={() => setField("invoiceNumber", genInvoiceNumber())}
                  title="Regenerate"
                  className="px-3 rounded-lg border border-slate-200 text-[#68A0DB] hover:bg-[#EBF3FC] transition text-sm font-bold"
                >
                  ↻
                </button>
              </div>
            </div>

            <Field label="Date"     type="date" value={invoice.date}    onChange={(v) => setField("date", v)} />
            <Field label="Due Date" type="date" value={invoice.dueDate} onChange={(v) => setField("dueDate", v)} />

            <div className="col-span-2 flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Currency</label>
              <select
                value={invoice.currency}
                onChange={(e) => setField("currency", e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none focus:ring-1 focus:ring-[#68A0DB]/30 transition"
              >
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            
            {/* Status Field */}
            <div className="col-span-2 flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Status</label>
              <select
                value={invoice.status}
                onChange={(e) => setField("status", e.target.value as any)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none focus:ring-1 focus:ring-[#68A0DB]/30 transition"
              >
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
                <option value="void">Void</option>
              </select>
            </div>

            {/* Payment Terms Field */}
            <div className="col-span-2 flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Payment Terms</label>
              <select
                value={invoice.paymentTerms || "Net 30"}
                onChange={(e) => setField("paymentTerms", e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none focus:ring-1 focus:ring-[#68A0DB]/30 transition"
              >
                <option value="Net 15">Net 15</option>
                <option value="Net 30">Net 30</option>
                <option value="Net 60">Net 60</option>
                <option value="COD">Due on Receipt (COD)</option>
              </select>
            </div>
          </div>
        </div>

        {/* ── From ────────────────────────────────────────────── */}
        <div>
          <SectionHeader title="From (Sender)" />
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Field label="Business Name" value={invoice.from.name}    onChange={(v) => setFrom("name", v)}    placeholder="PT Example Indonesia" />
            </div>
            <Field label="Email"   type="email" value={invoice.from.email || ""}   onChange={(v) => setFrom("email", v)}   placeholder="hello@company.com" />
            <Field label="Phone"              value={invoice.from.phone || ""}   onChange={(v) => setFrom("phone", v)}   placeholder="+62 812 xxxx" />
            <div className="col-span-2">
              <Field label="NPWP (Tax ID)"    value={invoice.from.npwp || ""}   onChange={(v) => setFrom("npwp", v)}    placeholder="01.234.567.8-999.000" />
            </div>
            <div className="col-span-2">
              <Field label="Address" value={invoice.from.address || ""} onChange={(v) => setFrom("address", v)} placeholder="Jl. Example No. 1, Surabaya" />
            </div>
          </div>
        </div>

        {/* ── Bill To ─────────────────────────────────────────── */}
        <div>
          <SectionHeader title="Bill To (Client)" />
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Field label="Client Name" value={invoice.to.name}    onChange={(v) => setTo("name", v)}    placeholder="PT Client Tbk" />
            </div>
            <Field label="Email"   type="email" value={invoice.to.email || ""}   onChange={(v) => setTo("email", v)}   placeholder="client@email.com" />
            <Field label="Phone"              value={invoice.to.phone || ""}   onChange={(v) => setTo("phone", v)}   placeholder="+62 813 xxxx" />
            <div className="col-span-2">
              <Field label="NPWP (Tax ID)"    value={invoice.to.npwp || ""}   onChange={(v) => setTo("npwp", v)}    placeholder="01.234.567.8-999.000" />
            </div>
            <div className="col-span-2">
              <Field label="Address" value={invoice.to.address || ""} onChange={(v) => setTo("address", v)} placeholder="Jl. Client No. 5, Jakarta" />
            </div>
          </div>
        </div>

        {/* ── Line Items ──────────────────────────────────────── */}
        <div>
          <SectionHeader title="Line Items" />
          <div className="space-y-2">
            <div className="grid grid-cols-12 gap-1 px-1">
              <span className="col-span-5 text-[10px] font-bold uppercase tracking-wide text-slate-400">Description</span>
              <span className="col-span-2 text-[10px] font-bold uppercase tracking-wide text-slate-400 text-center">Qty</span>
              <span className="col-span-3 text-[10px] font-bold uppercase tracking-wide text-slate-400 text-right">Price</span>
              <span className="col-span-2 text-[10px] font-bold uppercase tracking-wide text-slate-400 text-right">Amt</span>
            </div>

            {invoice.items.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-12 gap-1 items-center rounded-lg bg-slate-50 border border-slate-100 p-2 group"
              >
                <input
                  className="col-span-5 bg-transparent text-xs text-slate-800 placeholder:text-slate-300 focus:outline-none px-1 py-0.5"
                  placeholder="Item name"
                  value={item.description}
                  onChange={(e) => updateItem(item.id, "description", e.target.value)}
                />
                <input
                  className="col-span-2 bg-transparent text-xs text-slate-700 focus:outline-none text-center px-1 py-0.5"
                  type="number"
                  min={0}
                  value={item.quantity}
                  onChange={(e) => updateItem(item.id, "quantity", parseFloat(e.target.value) || 0)}
                />
                <input
                  className="col-span-3 bg-transparent text-xs text-slate-700 focus:outline-none text-right px-1 py-0.5"
                  type="number"
                  min={0}
                  value={item.unitPrice}
                  onChange={(e) => updateItem(item.id, "unitPrice", parseFloat(e.target.value) || 0)}
                />
                <div className="col-span-2 flex items-center justify-end gap-1">
                  <span className="text-xs font-semibold text-[#68A0DB] truncate text-right">
                    {(item.quantity * item.unitPrice).toLocaleString("id-ID", { maximumFractionDigits: 0 })}
                  </span>
                  {invoice.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="w-4 h-4 flex items-center justify-center text-slate-300 hover:text-red-400 transition opacity-0 group-hover:opacity-100 text-base leading-none"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addItem}
              className="w-full py-2 rounded-lg border-2 border-dashed border-slate-200 text-xs font-semibold text-slate-400 hover:border-[#68A0DB] hover:text-[#68A0DB] hover:bg-[#EBF3FC]/30 transition"
            >
              + Add Item
            </button>
          </div>
        </div>

        {/* ── Discount ────────────────────────────────────────── */}
        <div>
          <SectionHeader title="Discount & Tax" />
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Discount Type</label>
              <div className="flex rounded-lg overflow-hidden border border-slate-200">
                {(["percent", "fixed"] as const).map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setField("discountType", t)}
                    className={`flex-1 py-2 text-xs font-semibold transition ${
                      invoice.discountType === t
                        ? "bg-[#010A13] text-white"
                        : "bg-white text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    {t === "percent" ? "Percent %" : "Fixed Rp"}
                  </button>
                ))}
              </div>
            </div>
            <Field
              label={invoice.discountType === "percent" ? "Discount %" : "Discount Amount"}
              type="number"
              value={invoice.discount}
              onChange={(v) => setField("discount", parseFloat(v) || 0)}
              placeholder="0"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4">
            <Field
              label="VAT / Tax Rate (%)"
              type="number"
              value={invoice.taxRate}
              onChange={(v) => setField("taxRate", parseFloat(v) || 0)}
              placeholder="0"
            />
          </div>

          {/* Live totals summary */}
          <div className="mt-3 rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-2">
            <div className="flex justify-between text-xs text-slate-500">
              <span>Subtotal</span>
              <span className="font-semibold text-slate-700">{fmt(subtotal())}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between text-xs text-slate-500">
                <span>Discount</span>
                <span className="font-semibold text-red-500">- {fmt(discountAmount())}</span>
              </div>
            )}
            {invoice.taxRate > 0 && (
              <div className="flex justify-between text-xs text-slate-500">
                <span>VAT ({invoice.taxRate}%)</span>
                <span className="font-semibold text-emerald-600">+ {fmt(taxAmount())}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-[#010A13] border-t border-slate-200 pt-2">
              <span>Total</span>
              <span className="text-[#68A0DB]">{fmt(total())}</span>
            </div>
          </div>
        </div>

        {/* ── Theme ───────────────────────────────────────────── */}
        <div>
          <SectionHeader title="Theme" />
          <div className="flex gap-2">
            {THEME_OPTIONS.map((t) => (
              <button
                type="button"
                key={t.key}
                onClick={() => setField("theme", t.key)}
                className={`flex-1 flex flex-col items-center gap-1.5 py-2.5 rounded-xl border-2 transition ${
                  invoice.theme === t.key
                    ? "border-[#68A0DB] bg-[#EBF3FC]"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="w-8 h-5 rounded" style={{ background: t.preview }} />
                <span className="text-[11px] font-semibold text-slate-600">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Assets ──────────────────────────────────────────── */}
        <div>
          <SectionHeader title="Assets" />
          <div className="grid grid-cols-2 gap-4">
            <UploadBox label="Company Logo" value={invoice.logo}      onChange={(v) => setField("logo", v)} />
            <UploadBox label="Signature"    value={invoice.signature} onChange={(v) => setField("signature", v)} />
          </div>
        </div>

        {/* ── Notes ───────────────────────────────────────────── */}
        <div>
          <SectionHeader title="Notes" />
          <textarea
            value={invoice.notes}
            onChange={(e) => setField("notes", e.target.value)}
            placeholder="Payment terms, bank account, additional info..."
            rows={3}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-300 focus:border-[#68A0DB] focus:outline-none focus:ring-1 focus:ring-[#68A0DB]/30 transition resize-none"
          />
        </div>
      </div>

      {/* ── Action Buttons ──────────────────────────────────────── */}
      <div className="px-6 py-4 border-t border-slate-100 bg-white space-y-2 shrink-0">
        <button
          type="button"
          onClick={handleSaveInvoice}
          disabled={loadingType !== null}
          className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {loadingType === "save" ? (
            <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
          ) : null}
          {id ? "Save Invoice Updates" : "Save Invoice to Database"}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportPNG}
            disabled={loadingType !== null}
            className="py-2 rounded-xl bg-[#010A13] text-white text-[11px] font-bold hover:bg-[#010A13]/90 active:scale-[0.99] transition flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {loadingType === "png" ? (
              <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7,10 12,15 17,10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            )}
            Export PNG
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={loadingType !== null}
            className="py-2 rounded-xl bg-[#68A0DB] text-white text-[11px] font-bold hover:bg-[#5890cb] active:scale-[0.99] transition flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            {loadingType === "pdf" ? (
              <span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            )}
            Export PDF
          </button>
        </div>
      </div>
    </div>
  );
}
