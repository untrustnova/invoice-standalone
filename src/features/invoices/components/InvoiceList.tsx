import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FileText, Plus, Download, Edit3, Trash2, CreditCard, Search, X } from "lucide-react";
import { useInvoiceStore } from "../store";
import { useCashflowStore } from "../../cashflow/store";
import { formatCurrency, formatDate } from "../../../shared/lib/format";
import axios from "axios";

export default function InvoiceList() {
  const navigate = useNavigate();
  const { invoices, fetchInvoices, deleteInvoiceApi, payInvoiceApi, loading } = useInvoiceStore();
  const { summary, fetchSummary } = useCashflowStore();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  
  // Pay Modal State
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState(new Date().toISOString().split("T")[0]);
  const [payMethod, setPayMethod] = useState<"cash" | "transfer" | "card">("transfer");
  const [payAccount, setPayAccount] = useState("bank_bca");
  const [payReference, setPayReference] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [payLoading, setPayLoading] = useState(false);

  useEffect(() => {
    fetchInvoices();
    fetchSummary();
  }, [fetchInvoices, fetchSummary]);

  const getStatusClass = (status: string) => {
    switch (status) {
      case "paid": return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "sent": return "bg-blue-50 text-blue-700 border-blue-200";
      case "overdue": return "bg-rose-50 text-rose-700 border-rose-200";
      case "void": return "bg-slate-100 text-slate-600 border-slate-200";
      default: return "bg-amber-50 text-amber-700 border-amber-200"; // draft
    }
  };

  const handleDownloadPDF = async (invoice: any) => {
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
    } catch (e) {
      alert("Failed to download PDF. Is the backend server running?");
    }
  };

  const handleOpenPayModal = (invoice: any) => {
    const totalPaid = (invoice.payments ?? []).reduce((sum: number, p: any) => sum + p.amount, 0);
    const remaining = invoice.total - totalPaid;
    setPayInvoiceId(invoice.id);
    setPayAmount(remaining > 0 ? remaining : invoice.total);
    setPayAccount("bank_bca");
    setPayMethod("transfer");
    setPayReference("");
    setPayNotes("");
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoiceId) return;
    setPayLoading(true);
    try {
      await payInvoiceApi(payInvoiceId, {
        amount: payAmount,
        date: payDate,
        method: payMethod,
        reference: payReference,
        notes: payNotes,
        account: payAccount
      });
      await fetchSummary();
      setPayInvoiceId(null);
    } catch (err) {
      alert("Error recording payment");
    } finally {
      setPayLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this invoice? This will keep transaction ledger historical figures intact but delete the invoice record.")) {
      await deleteInvoiceApi(id);
      await fetchSummary();
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    const matchSearch = 
      inv.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      inv.to.name.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || inv.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#010A13]">Invoices List</h1>
          <p className="text-xs text-slate-500 mt-1">Manage and track your billed customers</p>
        </div>
        <Link
          to="/invoices/create"
          className="flex items-center gap-2 px-4 py-2.5 bg-[#010A13] text-white text-xs font-bold rounded-xl hover:bg-black/90 active:scale-95 transition"
        >
          <Plus size={14} />
          Create Invoice
        </Link>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 border border-slate-100 rounded-2xl flex flex-col md:flex-row gap-4 items-center justify-between">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <span className="absolute left-3 top-2.5 text-slate-400"><Search size={16} /></span>
          <input
            type="text"
            placeholder="Search invoice # or client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl bg-slate-50 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#68A0DB] focus:border-[#68A0DB] transition"
          />
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
          {["all", "draft", "sent", "paid", "overdue", "void"].map(status => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                statusFilter === status
                  ? "bg-[#010A13] text-white"
                  : "bg-slate-50 text-slate-500 hover:bg-slate-100"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* List Table */}
      <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
        {loading && invoices.length === 0 ? (
          <div className="h-48 flex items-center justify-center">
            <div className="w-8 h-8 rounded-full border-4 border-[#68A0DB] border-t-transparent animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Invoice No.</th>
                  <th className="px-6 py-4">Client</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Due Date</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Total Amount</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-medium">
                      No invoices match the filters.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map(inv => (
                    <tr key={inv.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition">
                      <td className="px-6 py-4 font-mono font-bold text-[#010A13]">{inv.invoiceNumber}</td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-800">{inv.to.name}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{inv.to.email || "-"}</div>
                      </td>
                      <td className="px-6 py-4 text-slate-500 font-medium">{formatDate(inv.date)}</td>
                      <td className="px-6 py-4 text-slate-500 font-medium">{formatDate(inv.dueDate)}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold tracking-wide uppercase ${getStatusClass(inv.status)}`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-[#010A13]">
                        {formatCurrency(inv.total ?? 0, inv.currency)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center items-center gap-1.5">
                          {inv.status !== "paid" && inv.status !== "void" && (
                            <button
                              onClick={() => handleOpenPayModal(inv)}
                              title="Record Payment"
                              className="p-1.5 border border-emerald-100 bg-emerald-50 rounded-lg text-emerald-600 hover:bg-emerald-100 transition active:scale-90"
                            >
                              <CreditCard size={13} />
                            </button>
                          )}
                          <Link
                            to={`/invoices/edit/${inv.id}`}
                            title="Edit Invoice"
                            className="p-1.5 border border-slate-200 bg-white rounded-lg text-slate-500 hover:border-[#68A0DB] hover:text-[#68A0DB] transition active:scale-90"
                          >
                            <Edit3 size={13} />
                          </Link>
                          <button
                            onClick={() => handleDownloadPDF(inv)}
                            title="Download PDF"
                            className="p-1.5 border border-slate-200 bg-white rounded-lg text-slate-500 hover:border-[#68A0DB] hover:text-[#68A0DB] transition active:scale-90"
                          >
                            <Download size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(inv.id!)}
                            title="Delete"
                            className="p-1.5 border border-red-100 bg-red-50 rounded-lg text-red-500 hover:bg-red-100 transition active:scale-90"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pay Modal */}
      {payInvoiceId && (
        <div className="fixed inset-0 z-50 bg-[#010A13]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4 bg-[#010A13] text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm">Record Payment</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Log invoice payment into cash flow ledger</p>
              </div>
              <button onClick={() => setPayInvoiceId(null)} className="text-slate-400 hover:text-white transition">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePaySubmit} className="p-6 space-y-4">
              {/* Amount */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Payment Amount</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none focus:ring-1 focus:ring-[#68A0DB]/30 transition"
                />
              </div>

              {/* Date */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Payment Date</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none focus:ring-1 focus:ring-[#68A0DB]/30 transition"
                />
              </div>

              {/* Account */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Destination Account</label>
                <select
                  value={payAccount}
                  onChange={(e) => {
                    const acc = e.target.value;
                    setPayAccount(acc);
                    if (acc === "cash") setPayMethod("cash");
                    else setPayMethod("transfer");
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                >
                  {summary?.accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                  ))}
                </select>
              </div>

              {/* Method */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Payment Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                >
                  <option value="cash">Cash</option>
                  <option value="transfer">Bank Transfer</option>
                  <option value="card">Credit Card</option>
                </select>
              </div>

              {/* Reference */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Reference (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. BCA Transfer Ref, Check No."
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                />
              </div>

              {/* Notes */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="Additional payment details..."
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPayInvoiceId(null)}
                  className="flex-1 py-2 text-xs font-bold border border-slate-200 rounded-xl hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payLoading}
                  className="flex-1 py-2 text-xs font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 active:scale-95 transition disabled:opacity-60"
                >
                  {payLoading ? "Saving..." : "Record Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
