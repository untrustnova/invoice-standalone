import { useEffect, useState } from "react";
import { useCashflowStore } from "../store";
import { useTransactionStore } from "../../transactions/store";
import { formatCurrency, formatDate } from "../../../shared/lib/format";
import { TrendingUp, TrendingDown, Settings, AlertCircle, Calendar } from "lucide-react";

export default function CashFlowReport() {
  const { summary, fetchSummary, setOpeningBalances, loading: cashLoading } = useCashflowStore();
  const { transactions, fetchTransactions, loading: txLoading } = useTransactionStore();

  const [isEditingBalances, setIsEditingBalances] = useState(false);
  const [balances, setBalances] = useState<Record<string, number>>({
    cash: 0,
    bank_bca: 0,
    bank_mandiri: 0,
  });

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    fetchSummary();
    fetchTransactions();
  }, [fetchSummary, fetchTransactions]);

  useEffect(() => {
    if (summary) {
      const initialBalances: Record<string, number> = {};
      summary.accounts.forEach(acc => {
        initialBalances[acc.id] = acc.openingBalance ?? 0;
      });
      setBalances(initialBalances);
    }
  }, [summary]);

  const handleSaveBalances = async (e: React.FormEvent) => {
    e.preventDefault();
    await setOpeningBalances(balances);
    setIsEditingBalances(false);
  };

  const handleBalanceChange = (id: string, val: string) => {
    setBalances(prev => ({
      ...prev,
      [id]: parseFloat(val) || 0
    }));
  };

  // Filter transactions by period
  const filteredTxs = transactions.filter(tx => {
    if (startDate && new Date(tx.date) < new Date(startDate)) return false;
    if (endDate && new Date(tx.date) > new Date(endDate)) return false;
    return true;
  });

  // Calculate statistics for filtered transactions
  const totalIncome = filteredTxs
    .filter(t => t.category === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = filteredTxs
    .filter(t => t.category === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const netCashFlow = totalIncome - totalExpense;

  const isLoading = cashLoading || txLoading;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-[#010A13]">Cash Flow Statement</h1>
          <p className="text-xs text-slate-500 mt-1">Review cash flow statements and adjust opening balances</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: Summary & Opening Balance Setup */}
        <div className="space-y-6 lg:col-span-1">
          {/* Opening Balance Settings Card */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider flex items-center gap-1.5">
                <Settings size={14} className="text-[#68A0DB]" />
                Opening Balances
              </h2>
              {!isEditingBalances && (
                <button
                  onClick={() => setIsEditingBalances(true)}
                  className="text-[10px] font-bold text-[#68A0DB] hover:underline"
                >
                  Edit
                </button>
              )}
            </div>

            {isEditingBalances ? (
              <form onSubmit={handleSaveBalances} className="space-y-3">
                {summary?.accounts.map(acc => (
                  <div key={acc.id} className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">{acc.name}</label>
                    <input
                      type="number"
                      value={balances[acc.id] ?? 0}
                      onChange={(e) => handleBalanceChange(acc.id, e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                    />
                  </div>
                ))}
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingBalances(false)}
                    className="flex-1 py-1.5 text-[10px] font-bold border border-slate-200 rounded-lg hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-1.5 text-[10px] font-bold bg-[#010A13] text-white rounded-lg hover:bg-black/90 active:scale-95 transition"
                  >
                    Save Settings
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-3">
                {summary?.accounts.map(acc => (
                  <div key={acc.id} className="flex justify-between text-xs py-1 border-b border-slate-50 last:border-0">
                    <span className="text-slate-500">{acc.name}</span>
                    <span className="font-semibold text-slate-800">{formatCurrency(acc.openingBalance)}</span>
                  </div>
                ))}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-start gap-2 mt-2">
                  <AlertCircle size={14} className="text-[#68A0DB] shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    Opening balances define starting cash at the beginning of the prototyping period. Total balance incorporates these figures.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Accounts Summary Card */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider">Account Ledger</h2>
            <div className="space-y-3">
              {summary?.accounts.map(acc => (
                <div key={acc.id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex justify-between items-center">
                  <div>
                    <span className="text-xs font-bold text-[#010A13]">{acc.name}</span>
                    <span className="block text-[9px] text-slate-400 mt-0.5">Computed Balance</span>
                  </div>
                  <span className="text-xs font-bold text-[#010A13]">{formatCurrency(acc.balance)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Statement Period Filter & Statement Table */}
        <div className="space-y-6 lg:col-span-2">
          {/* Date Period Selector Card */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider flex items-center gap-1.5">
              <Calendar size={14} className="text-[#68A0DB]" />
              Filter Period
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
                />
              </div>
            </div>
            {(startDate || endDate) && (
              <button
                onClick={() => { setStartDate(""); setEndDate(""); }}
                className="text-[10px] text-[#68A0DB] font-semibold hover:underline"
              >
                Reset Dates
              </button>
            )}
          </div>

          {/* Cash Flow Statement Report */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider">Period Report Statement</h2>
              <span className="text-[10px] font-bold text-slate-400">
                {startDate && endDate ? `${formatDate(startDate)} to ${formatDate(endDate)}` : "All Time"}
              </span>
            </div>

            {/* Micro Statistics */}
            <div className="grid grid-cols-3 gap-4 border border-slate-100 p-4 rounded-xl bg-slate-50/50">
              <div className="text-center">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Period Revenue</span>
                <span className="text-sm font-bold text-emerald-600 mt-1 block">+{formatCurrency(totalIncome)}</span>
              </div>
              <div className="text-center border-x border-slate-200">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Period Expense</span>
                <span className="text-sm font-bold text-rose-600 mt-1 block">-{formatCurrency(totalExpense)}</span>
              </div>
              <div className="text-center">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Net Period Flow</span>
                <span className={`text-sm font-bold mt-1 block ${netCashFlow >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  {netCashFlow >= 0 ? "+" : ""}{formatCurrency(netCashFlow)}
                </span>
              </div>
            </div>

            {/* List Table */}
            <div className="space-y-3">
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Historical Flow</h3>
              <div className="overflow-x-auto border border-slate-100 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-semibold">
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Details</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTxs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                          No transactions inside this period.
                        </td>
                      </tr>
                    ) : (
                      filteredTxs.map(t => (
                        <tr key={t.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition">
                          <td className="px-4 py-3 text-slate-500 font-medium">{formatDate(t.date)}</td>
                          <td className="px-4 py-3">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border ${
                              t.category === "income" 
                                ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                                : "bg-rose-50 text-rose-700 border-rose-100"
                            }`}>
                              {t.category === "income" ? "IN" : "OUT"}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-600 capitalize">{t.type.replace("_", " ")}</td>
                          <td className="px-4 py-3 text-slate-700 font-medium">{t.notes}</td>
                          <td className={`px-4 py-3 text-right font-bold ${
                            t.category === "income" ? "text-emerald-600" : "text-rose-600"
                          }`}>
                            {t.category === "income" ? "+" : "-"} {formatCurrency(t.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
