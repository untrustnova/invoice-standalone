import { useEffect, useState } from "react";
import { Search, Plus, Trash2, Edit3, X, TrendingUp, TrendingDown } from "lucide-react";
import { useTransactionStore } from "../store";
import { useCashflowStore } from "../../cashflow/store";
import { formatCurrency, formatDate } from "../../../shared/lib/format";

export default function TransactionList() {
  const { transactions, fetchTransactions, addTransaction, updateTransaction, deleteTransaction, loading } = useTransactionStore();
  const { summary, fetchSummary } = useCashflowStore();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Modal / Form state
  const [isOpenForm, setIsOpenForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  
  // Fields
  const [txDate, setTxDate] = useState(new Date().toISOString().split("T")[0]);
  const [txCategory, setTxCategory] = useState<"income" | "expense">("expense");
  const [txType, setTxType] = useState<"operational" | "salary" | "other" | "invoice_payment">("operational");
  const [txAmount, setTxAmount] = useState(0);
  const [txAccount, setTxAccount] = useState("bank_bca");
  const [txNotes, setTxNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchTransactions();
    fetchSummary();
  }, [fetchTransactions, fetchSummary]);

  const handleOpenAdd = () => {
    setEditId(null);
    setTxDate(new Date().toISOString().split("T")[0]);
    setTxCategory("expense");
    setTxType("operational");
    setTxAmount(0);
    setTxAccount("bank_bca");
    setTxNotes("");
    setIsOpenForm(true);
  };

  const handleOpenEdit = (tx: any) => {
    setEditId(tx.id);
    setTxDate(tx.date);
    setTxCategory(tx.category);
    setTxType(tx.type);
    setTxAmount(tx.amount);
    setTxAccount(tx.account);
    setTxNotes(tx.notes);
    setIsOpenForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (txAmount <= 0) {
      alert("Amount must be greater than zero");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        date: txDate,
        category: txCategory,
        type: txType,
        amount: txAmount,
        account: txAccount,
        notes: txNotes,
      };

      if (editId) {
        await updateTransaction(editId, payload);
      } else {
        await addTransaction(payload);
      }
      await fetchSummary();
      setIsOpenForm(false);
    } catch (err) {
      alert("Error saving transaction");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this transaction ledger entry?")) {
      await deleteTransaction(id);
      await fetchSummary();
    }
  };

  const filteredTransactions = transactions.filter(tx => {
    const matchSearch = tx.notes.toLowerCase().includes(search.toLowerCase());
    const matchCategory = categoryFilter === "all" || tx.category === categoryFilter;
    return matchSearch && matchCategory;
  });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#010A13]">Transactions Ledger</h1>
          <p className="text-xs text-slate-500 mt-1">Review ledger transactions and log manual cash entries</p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#010A13] text-white text-xs font-bold rounded-xl hover:bg-black/90 active:scale-95 transition"
        >
          <Plus size={14} />
          Log Transaction
        </button>
      </div>

      {/* Filter and search bar */}
      <div className="bg-white p-4 border border-slate-100 rounded-2xl flex flex-col md:flex-row gap-4 items-center justify-between shadow-sm">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <span className="absolute left-3 top-2.5 text-slate-400"><Search size={16} /></span>
          <input
            type="text"
            placeholder="Search notes or reference..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl bg-slate-50 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#68A0DB] focus:border-[#68A0DB] transition"
          />
        </div>

        {/* Category Filters */}
        <div className="flex gap-1.5 w-full md:w-auto">
          {["all", "income", "expense"].map(cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                categoryFilter === cat
                  ? "bg-[#010A13] text-white"
                  : "bg-slate-50 text-slate-500 hover:bg-slate-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
        {loading && transactions.length === 0 ? (
          <div className="h-48 flex items-center justify-center">
            <div className="w-8 h-8 rounded-full border-4 border-[#68A0DB] border-t-transparent animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Account</th>
                  <th className="px-6 py-4">Notes</th>
                  <th className="px-6 py-4 text-right">Amount</th>
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-medium">
                      No ledger records found.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map(tx => (
                    <tr key={tx.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition">
                      <td className="px-6 py-4 text-slate-500 font-medium">{formatDate(tx.date)}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-bold uppercase tracking-wide ${
                          tx.category === "income" 
                            ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                            : "bg-rose-50 text-rose-700 border-rose-100"
                        }`}>
                          {tx.category === "income" ? (
                            <>
                              <TrendingUp size={10} />
                              IN
                            </>
                          ) : (
                            <>
                              <TrendingDown size={10} />
                              OUT
                            </>
                          )}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-700 capitalize">{tx.type.replace("_", " ")}</td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-0.5 bg-slate-100 border border-slate-200/40 rounded text-[9px] font-bold text-slate-600 uppercase">
                          {tx.account.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-800">{tx.notes}</div>
                        {tx.referenceId && (
                          <div className="text-[9px] text-slate-400 mt-0.5">Linked to invoice ID: {tx.referenceId}</div>
                        )}
                      </td>
                      <td className={`px-6 py-4 text-right font-bold ${
                        tx.category === "income" ? "text-emerald-600" : "text-rose-600"
                      }`}>
                        {tx.category === "income" ? "+" : "-"} {formatCurrency(tx.amount)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center items-center gap-1.5">
                          {/* Disable editing for invoice automated payments to prevent desync */}
                          {tx.type !== "invoice_payment" ? (
                            <>
                              <button
                                onClick={() => handleOpenEdit(tx)}
                                title="Edit"
                                className="p-1.5 border border-slate-200 bg-white rounded-lg text-slate-500 hover:border-[#68A0DB] hover:text-[#68A0DB] transition active:scale-90"
                              >
                                <Edit3 size={13} />
                              </button>
                              <button
                                onClick={() => handleDelete(tx.id)}
                                title="Delete"
                                className="p-1.5 border border-red-100 bg-red-50 rounded-lg text-red-500 hover:bg-red-100 transition active:scale-90"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          ) : (
                            <span className="text-[9px] font-bold text-slate-400 uppercase italic">Automated</span>
                          )}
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

      {/* Collapsible/Modal Entry Form */}
      {isOpenForm && (
        <div className="fixed inset-0 z-50 bg-[#010A13]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden animate-scale-up">
            <div className="px-6 py-4 bg-[#010A13] text-white flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm">{editId ? "Edit Ledger Entry" : "Log Ledger Entry"}</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">Record capital adjustments or manual business entries</p>
              </div>
              <button onClick={() => setIsOpenForm(false)} className="text-slate-400 hover:text-white transition">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Category */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Transaction Category</label>
                <div className="flex rounded-lg overflow-hidden border border-slate-200">
                  <button
                    type="button"
                    onClick={() => { setTxCategory("income"); setTxType("other"); }}
                    className={`flex-1 py-2 text-xs font-semibold transition ${
                      txCategory === "income" ? "bg-emerald-600 text-white" : "bg-white text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    Income (Pemasukan)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTxCategory("expense"); setTxType("operational"); }}
                    className={`flex-1 py-2 text-xs font-semibold transition ${
                      txCategory === "expense" ? "bg-rose-600 text-white" : "bg-white text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    Expense (Pengeluaran)
                  </button>
                </div>
              </div>

              {/* Amount */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Amount</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={txAmount}
                  onChange={(e) => setTxAmount(parseFloat(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                />
              </div>

              {/* Date */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date</label>
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                />
              </div>

              {/* Account */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Financial Account</label>
                <select
                  value={txAccount}
                  onChange={(e) => setTxAccount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                >
                  {summary?.accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                  ))}
                </select>
              </div>

              {/* Type */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Transaction Type</label>
                <select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as any)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                >
                  {txCategory === "income" ? (
                    <>
                      <option value="other">Other Income</option>
                      <option value="invoice_payment">Invoice Payment</option>
                    </>
                  ) : (
                    <>
                      <option value="operational">Operational</option>
                      <option value="salary">Salary</option>
                      <option value="other">Other Expense</option>
                    </>
                  )}
                </select>
              </div>

              {/* Notes */}
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Notes / Notes</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Office electricity payment, capital injection"
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsOpenForm(false)}
                  className="flex-1 py-2 text-xs font-bold border border-slate-200 rounded-xl hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 text-xs font-bold bg-[#010A13] text-white rounded-xl hover:bg-black/90 active:scale-95 transition disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Save Entry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
