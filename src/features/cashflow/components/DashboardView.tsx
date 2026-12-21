import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  TrendingUp, TrendingDown, DollarSign, Wallet, 
  ArrowUpRight, ArrowDownRight, Plus, FileText, Receipt 
} from "lucide-react";
import { useCashflowStore } from "../store";
import { useInvoiceStore } from "../../invoices/store";
import { useTransactionStore } from "../../transactions/store";
import { formatCurrency, formatDate } from "../../../shared/lib/format";

export default function DashboardView() {
  const navigate = useNavigate();
  const { summary, fetchSummary, loading: cashLoading } = useCashflowStore();
  const { invoices, fetchInvoices, loading: invLoading } = useInvoiceStore();
  const { transactions, fetchTransactions, loading: txLoading } = useTransactionStore();

  useEffect(() => {
    fetchSummary();
    fetchInvoices();
    fetchTransactions();
  }, [fetchSummary, fetchInvoices, fetchTransactions]);

  const recentInvoices = invoices.slice(0, 5);
  const recentTransactions = transactions.slice(0, 5);

  const getStatusClass = (status: string) => {
    switch (status) {
      case "paid": return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "sent": return "bg-blue-50 text-blue-700 border-blue-200";
      case "overdue": return "bg-rose-50 text-rose-700 border-rose-200";
      case "void": return "bg-slate-100 text-slate-600 border-slate-200";
      default: return "bg-amber-50 text-amber-700 border-amber-200"; // draft
    }
  };

  const isLoading = cashLoading || invLoading || txLoading;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#010A13]">Financial Dashboard</h1>
          <p className="text-xs text-slate-500 mt-1">Real-time accounting overview and transactions tracker</p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/invoices/create"
            className="flex items-center gap-2 px-4 py-2.5 bg-[#010A13] text-white text-xs font-bold rounded-xl hover:bg-black/90 active:scale-95 transition"
          >
            <Plus size={14} />
            Create Invoice
          </Link>
          <Link
            to="/transactions"
            className="flex items-center gap-2 px-4 py-2.5 bg-[#68A0DB] text-[#010A13] text-xs font-bold rounded-xl hover:bg-[#68A0DB]/90 active:scale-95 transition"
          >
            <Receipt size={14} />
            Manage Ledger
          </Link>
        </div>
      </div>

      {isLoading && !summary ? (
        <div className="h-64 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 rounded-full border-4 border-[#68A0DB] border-t-transparent animate-spin" />
          <p className="text-xs text-slate-400 font-medium">Gathering financial data...</p>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Balance */}
            <div className="relative overflow-hidden bg-gradient-to-br from-[#010A13] to-[#122e4d] text-white rounded-2xl p-6 shadow-xl">
              <div className="absolute right-0 bottom-0 translate-x-4 translate-y-4 opacity-10 text-white">
                <Wallet size={120} />
              </div>
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-bold tracking-widest uppercase text-[#68A0DB]">Total Balance</span>
                <span className="p-1.5 bg-white/10 rounded-lg text-[#68A0DB]"><Wallet size={14} /></span>
              </div>
              <div className="mt-4">
                <h3 className="text-2xl font-extrabold tracking-tight">{formatCurrency(summary?.totalBalance ?? 0)}</h3>
                <p className="text-[10px] text-slate-400 mt-1">Combined accounts & cash</p>
              </div>
            </div>

            {/* Income */}
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Total Income</span>
                <span className="p-1.5 bg-emerald-50 rounded-lg text-emerald-600"><TrendingUp size={14} /></span>
              </div>
              <div className="mt-4">
                <h3 className="text-2xl font-extrabold text-[#010A13] tracking-tight">{formatCurrency(summary?.totalIncome ?? 0)}</h3>
                <p className="text-[10px] text-slate-400 mt-1">Total revenue collected</p>
              </div>
            </div>

            {/* Expense */}
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Total Expenses</span>
                <span className="p-1.5 bg-rose-50 rounded-lg text-rose-600"><TrendingDown size={14} /></span>
              </div>
              <div className="mt-4">
                <h3 className="text-2xl font-extrabold text-[#010A13] tracking-tight">{formatCurrency(summary?.totalExpense ?? 0)}</h3>
                <p className="text-[10px] text-slate-400 mt-1">Total operational cash out</p>
              </div>
            </div>

            {/* Net Flow */}
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
              <div className="flex justify-between items-start">
                <span className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Net Cash Flow</span>
                <span className={`p-1.5 rounded-lg ${
                  (summary?.netCashFlow ?? 0) >= 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                }`}>
                  <DollarSign size={14} />
                </span>
              </div>
              <div className="mt-4">
                <h3 className={`text-2xl font-extrabold tracking-tight ${
                  (summary?.netCashFlow ?? 0) >= 0 ? "text-emerald-600" : "text-rose-600"
                }`}>
                  {formatCurrency(summary?.netCashFlow ?? 0)}
                </h3>
                <p className="text-[10px] text-slate-400 mt-1">Net profit this period</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Account Balances */}
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-5 lg:col-span-1">
              <div className="flex justify-between items-center">
                <h2 className="text-sm font-bold text-[#010A13] uppercase tracking-wider">Account Balances</h2>
                <Link to="/cashflow" className="text-[10px] font-semibold text-[#68A0DB] hover:underline">Manage</Link>
              </div>
              <div className="space-y-4">
                {summary?.accounts.map(acc => (
                  <div key={acc.id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex justify-between items-center">
                    <div>
                      <p className="text-xs font-bold text-[#010A13]">{acc.name}</p>
                      <p className="text-[9px] text-slate-400 mt-0.5">Opening: {formatCurrency(acc.openingBalance)}</p>
                    </div>
                    <span className="text-xs font-bold text-[#010A13]">{formatCurrency(acc.balance)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Transactions */}
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4 lg:col-span-2">
              <div className="flex justify-between items-center">
                <h2 className="text-sm font-bold text-[#010A13] uppercase tracking-wider">Recent Transactions</h2>
                <Link to="/transactions" className="text-[10px] font-semibold text-[#68A0DB] hover:underline">View All</Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400">
                      <th className="pb-2 font-semibold">Date</th>
                      <th className="pb-2 font-semibold">Description</th>
                      <th className="pb-2 font-semibold">Account</th>
                      <th className="pb-2 font-semibold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-slate-400">No transactions recorded yet.</td>
                      </tr>
                    ) : (
                      recentTransactions.map(tx => (
                        <tr key={tx.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition">
                          <td className="py-3 text-slate-500 font-medium">{formatDate(tx.date)}</td>
                          <td className="py-3">
                            <div className="font-semibold text-slate-800">{tx.notes || "Manual Transaction"}</div>
                            <div className="text-[9px] text-slate-400 mt-0.5 capitalize">{tx.type.replace("_", " ")}</div>
                          </td>
                          <td className="py-3">
                            <span className="px-2 py-0.5 bg-slate-100 rounded text-[9px] font-bold text-slate-600 uppercase">
                              {tx.account.replace("_", " ")}
                            </span>
                          </td>
                          <td className={`py-3 text-right font-bold ${
                            tx.category === "income" ? "text-emerald-600" : "text-rose-600"
                          }`}>
                            <span className="inline-flex items-center gap-0.5">
                              {tx.category === "income" ? "+" : "-"}
                              {formatCurrency(tx.amount)}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Invoices */}
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4 lg:col-span-3">
              <div className="flex justify-between items-center">
                <h2 className="text-sm font-bold text-[#010A13] uppercase tracking-wider">Recent Invoices</h2>
                <Link to="/invoices" className="text-[10px] font-semibold text-[#68A0DB] hover:underline">View All</Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400">
                      <th className="pb-2 font-semibold">Invoice No.</th>
                      <th className="pb-2 font-semibold">Client</th>
                      <th className="pb-2 font-semibold">Due Date</th>
                      <th className="pb-2 font-semibold">Status</th>
                      <th className="pb-2 font-semibold text-right">Total Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400">No invoices generated yet.</td>
                      </tr>
                    ) : (
                      recentInvoices.map(inv => (
                        <tr key={inv.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50 transition">
                          <td className="py-3 font-mono font-bold text-slate-800">{inv.invoiceNumber}</td>
                          <td className="py-3">
                            <div className="font-semibold text-slate-800">{inv.to.name || "Client"}</div>
                            <div className="text-[9px] text-slate-400 mt-0.5">{inv.to.email || "-"}</div>
                          </td>
                          <td className="py-3 text-slate-500 font-medium">{formatDate(inv.dueDate)}</td>
                          <td className="py-3">
                            <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold tracking-wide uppercase ${getStatusClass(inv.status)}`}>
                              {inv.status}
                            </span>
                          </td>
                          <td className="py-3 text-right font-bold text-[#010A13]">{formatCurrency(inv.total ?? 0, inv.currency)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
