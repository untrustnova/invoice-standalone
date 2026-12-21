import { useState, useEffect } from "react";
import { useTransactionStore } from "../../transactions/store";
import { formatCurrency, formatDate } from "../../../shared/lib/format";
import { CheckCircle, AlertTriangle, HelpCircle, FileText, Upload, Plus, Play } from "lucide-react";

interface StatementRow {
  id: string;
  date: string;
  description: string;
  amount: number;
  category: "income" | "expense";
}

interface MatchResult {
  statementTx: StatementRow;
  ledgerTx?: any;
  status: "matched" | "unmatched_bank" | "unmatched_ledger";
}

export default function BankReconciliation() {
  const { transactions, fetchTransactions, addTransaction } = useTransactionStore();
  const [csvText, setCsvText] = useState("");
  const [statement, setStatement] = useState<StatementRow[]>([]);
  const [reconciledList, setReconciledList] = useState<MatchResult[]>([]);
  const [unmatchedLedger, setUnmatchedLedger] = useState<any[]>([]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const loadMockStatement = () => {
    const mock = 
      "2026-07-08,Payment for Invoice #INV-202607-1234,15000000,income\n" +
      "2026-07-07,Office electricity payment,450000,expense\n" +
      "2026-07-06,Bank service fee,50000,expense\n" +
      "2026-07-05,Capital injection,25000000,income";
    setCsvText(mock);
  };

  const handleParseAndMatch = () => {
    // 1. Parse CSV
    const rows: StatementRow[] = [];
    const lines = csvText.split("\n");
    lines.forEach((line, index) => {
      if (!line.trim()) return;
      const parts = line.split(",");
      if (parts.length >= 3) {
        const date = parts[0].trim();
        const description = parts[1].trim();
        const amount = parseFloat(parts[2].trim()) || 0;
        const category = (parts[3]?.trim().toLowerCase() === "expense" ? "expense" : "income") as "income" | "expense";
        
        rows.push({
          id: `stmt-${index}-${Math.random().toString(36).slice(2, 5)}`,
          date,
          description,
          amount,
          category,
        });
      }
    });

    setStatement(rows);
    performMatching(rows);
  };

  const performMatching = (stmtRows: StatementRow[]) => {
    const matchedLedgerIds = new Set<string>();
    const results: MatchResult[] = [];

    // Match each statement transaction against ledger transactions
    stmtRows.forEach(stmt => {
      // Find candidate in ledger: same category, same amount, date within +/- 3 days
      const match = transactions.find(ledger => {
        if (matchedLedgerIds.has(ledger.id)) return false;
        if (ledger.category !== stmt.category) return false;
        if (Math.abs(ledger.amount - stmt.amount) > 0.01) return false; // float comparison
        
        // Date difference check (+/- 3 days)
        const stmtTime = new Date(stmt.date).getTime();
        const ledgerTime = new Date(ledger.date).getTime();
        const diffDays = Math.abs(stmtTime - ledgerTime) / (1000 * 60 * 60 * 24);
        return diffDays <= 3;
      });

      if (match) {
        matchedLedgerIds.add(match.id);
        results.push({
          statementTx: stmt,
          ledgerTx: match,
          status: "matched",
        });
      } else {
        results.push({
          statementTx: stmt,
          status: "unmatched_bank",
        });
      }
    });

    // Unmatched ledger entries
    const unmatched = transactions.filter(ledger => !matchedLedgerIds.has(ledger.id));
    
    setReconciledList(results);
    setUnmatchedLedger(unmatched);
  };

  const handleCreateFromBank = async (bankTx: StatementRow) => {
    try {
      await addTransaction({
        date: bankTx.date,
        category: bankTx.category,
        type: bankTx.category === "income" ? "other" : "operational",
        amount: bankTx.amount,
        account: "bank_bca", // default destination account
        notes: `[Reconciled] ${bankTx.description}`,
      });
      
      // Re-trigger matching on current statement
      alert("Missing transaction successfully logged! Re-running matching...");
      // Fetch latest transactions and then match again
      setTimeout(() => {
        handleParseAndMatch();
      }, 500);
    } catch (e) {
      alert("Error adding transaction");
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#010A13]">Bank Reconciliation</h1>
        <p className="text-xs text-slate-500 mt-1">
          Upload bank statement mutations to reconcile and verify transaction books correctness
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Statement Input Panel */}
        <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4 lg:col-span-1">
          <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider flex items-center gap-1.5">
            <Upload size={14} className="text-[#68A0DB]" />
            Input Statement CSV
          </h2>
          
          <div className="space-y-2">
            <label className="text-[10px] text-slate-400 font-bold uppercase block">
              Format: YYYY-MM-DD, Description, Amount, category(income/expense)
            </label>
            <textarea
              rows={8}
              placeholder="e.g. 2026-07-08, Client BCA Transfer, 15000000, income"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 font-mono focus:border-[#68A0DB] focus:outline-none transition resize-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={loadMockStatement}
              className="flex-1 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              Load Demo Mutasi
            </button>
            <button
              onClick={handleParseAndMatch}
              className="flex-1 py-2 bg-[#010A13] text-white rounded-xl text-xs font-bold hover:bg-black/90 active:scale-95 transition flex items-center justify-center gap-1"
            >
              <Play size={12} />
              Reconcile
            </button>
          </div>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-2 space-y-6">
          {/* Matched Summary */}
          {reconciledList.length > 0 && (
            <div className="grid grid-cols-3 gap-4 border border-slate-100 p-4 rounded-xl bg-slate-50/50">
              <div className="text-center">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Matched</span>
                <span className="text-sm font-bold text-emerald-600 mt-1 block">
                  {reconciledList.filter(r => r.status === "matched").length} Entries
                </span>
              </div>
              <div className="text-center border-x border-slate-200">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Missing in Ledger</span>
                <span className="text-sm font-bold text-amber-600 mt-1 block">
                  {reconciledList.filter(r => r.status === "unmatched_bank").length} Entries
                </span>
              </div>
              <div className="text-center">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Pending Clear</span>
                <span className="text-sm font-bold text-rose-600 mt-1 block">
                  {unmatchedLedger.length} Entries
                </span>
              </div>
            </div>
          )}

          {/* Statement Reconciliation Table */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider">Statement Matching Result</h2>
            
            <div className="overflow-x-auto border border-slate-50 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-semibold">
                    <th className="px-4 py-2.5">Mutation (Bank)</th>
                    <th className="px-4 py-2.5">Ledger Matches</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reconciledList.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400 font-medium">
                        Please load and run statement mutations reconciliation.
                      </td>
                    </tr>
                  ) : (
                    reconciledList.map(item => (
                      <tr key={item.statementTx.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800">{item.statementTx.description}</div>
                          <div className="text-[9px] text-slate-400 mt-0.5">
                            {formatDate(item.statementTx.date)} • {formatCurrency(item.statementTx.amount)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {item.ledgerTx ? (
                            <>
                              <div className="font-bold text-slate-700">{item.ledgerTx.notes}</div>
                              <div className="text-[9px] text-slate-400 mt-0.5">
                                {formatDate(item.ledgerTx.date)} • {formatCurrency(item.ledgerTx.amount)}
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-400 italic">No matching entry found</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider ${
                            item.status === "matched"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                              : "bg-amber-50 text-amber-700 border border-amber-100"
                          }`}>
                            {item.status === "matched" ? (
                              <>
                                <CheckCircle size={10} />
                                Reconciled
                              </>
                            ) : (
                              <>
                                <AlertTriangle size={10} />
                                Missing
                              </>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {item.status === "unmatched_bank" && (
                            <button
                              onClick={() => handleCreateFromBank(item.statementTx)}
                              className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[10px] font-bold hover:bg-emerald-700 transition active:scale-95 inline-flex items-center gap-1"
                            >
                              <Plus size={10} />
                              Log Mutation
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Unmatched Local Ledger Entries */}
          {unmatchedLedger.length > 0 && (
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-xs font-bold text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
                <HelpCircle size={14} />
                Unmatched Local Ledger Entries
              </h2>
              <p className="text-[10px] text-slate-500 mt-0.5">
                These entries exist in your local books ledger but were not detected in the uploaded bank mutation list.
              </p>
              
              <div className="overflow-x-auto border border-slate-50 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-semibold">
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Notes</th>
                      <th className="px-4 py-2.5">Account</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unmatchedLedger.map(tx => (
                      <tr key={tx.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition">
                        <td className="px-4 py-3 text-slate-500 font-medium">{formatDate(tx.date)}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{tx.notes}</td>
                        <td className="px-4 py-3 uppercase text-[9px] font-bold text-slate-500">{tx.account}</td>
                        <td className={`px-4 py-3 text-right font-bold ${
                          tx.category === "income" ? "text-emerald-600" : "text-rose-600"
                        }`}>
                          {tx.category === "income" ? "+" : "-"} {formatCurrency(tx.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
