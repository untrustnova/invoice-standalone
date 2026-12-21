import { useState, useEffect } from "react";
import { useTransactionStore } from "../../transactions/store";
import { useCashflowStore } from "../store";
import { formatCurrency } from "../../../shared/lib/format";
import { 
  calculateNetProfit, 
  calculateStudioShare, 
  calculateTeamShare, 
  calculateIndividualShare 
} from "../../../shared/lib/calculations";
import { Calculator, Shield, Users, Receipt, Landmark } from "lucide-react";

export default function ProjectCalculator() {
  const { addTransaction } = useTransactionStore();
  const { summary, fetchSummary } = useCashflowStore();

  const [projectName, setProjectName] = useState("");
  const [projectValue, setProjectValue] = useState(0);
  const [operationalCost, setOperationalCost] = useState(0);
  const [studioPercent, setStudioPercent] = useState(25);
  
  // Account logging choice
  const [targetAccount, setTargetAccount] = useState("bank_bca");
  const [logOperational, setLogOperational] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  // Derived Values
  const teamPercent = 100 - studioPercent;
  const netProfit = calculateNetProfit(projectValue, operationalCost);
  
  // Calculate shares (applying logic from calculations helper)
  // Ensure we don't calculate on negative net profits or handle gracefully
  const activeNetProfit = netProfit > 0 ? netProfit : 0;
  const studioShare = calculateStudioShare(activeNetProfit, studioPercent);
  const teamShare = calculateTeamShare(activeNetProfit, teamPercent);
  const individualShare = calculateIndividualShare(teamShare);

  const handleLogToLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) {
      alert("Please enter a project name.");
      return;
    }
    if (projectValue <= 0) {
      alert("Project value must be greater than zero.");
      return;
    }
    if (netProfit <= 0) {
      alert("Project net profit is zero or negative. Profit split cannot be logged.");
      return;
    }

    setSubmitting(true);
    try {
      // 1. Log Studio Cash Protection Share
      await addTransaction({
        date: new Date().toISOString().split("T")[0],
        category: "income",
        type: "other",
        amount: studioShare,
        account: targetAccount,
        notes: `[Proteksi Studio] Share (${studioPercent}%) - Proj: ${projectName}`,
      });

      // 2. Log Operational Costs if checked and > 0
      if (logOperational && operationalCost > 0) {
        await addTransaction({
          date: new Date().toISOString().split("T")[0],
          category: "expense",
          type: "operational",
          amount: operationalCost,
          account: targetAccount,
          notes: `[Biaya Operasional] Proj: ${projectName}`,
        });
      }

      await fetchSummary();
      setSuccessMsg("Kalkulasi pembagian hasil berhasil dibukukan ke Ledger keuangan!");
      setTimeout(() => setSuccessMsg(""), 4000);
      
      // Reset form
      setProjectName("");
      setProjectValue(0);
      setOperationalCost(0);
    } catch (e) {
      alert("Gagal membukukan transaksi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#010A13]">Kalkulator Bagi Hasil Project</h1>
        <p className="text-xs text-slate-500 mt-1">
          Sistem pembagian hasil internal UntrustNova / TMinT berdasarkan model "Sama Rata + Proteksi Studio (5 Orang)"
        </p>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold shadow-sm">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Parameters Panel */}
        <form onSubmit={handleLogToLedger} className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-5 lg:col-span-5">
          <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider flex items-center gap-1.5">
            <Calculator size={14} className="text-[#68A0DB]" />
            Parameter Project
          </h2>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nama Project</label>
            <input
              type="text"
              required
              placeholder="e.g. Website E-Commerce Client A"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nilai Project (Gross)</label>
            <input
              type="number"
              required
              min={1}
              placeholder="Masukkan nilai kontrak"
              value={projectValue || ""}
              onChange={(e) => setProjectValue(parseFloat(e.target.value) || 0)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Biaya Operasional (Domain, Hosting, Aset)</label>
            <input
              type="number"
              min={0}
              placeholder="0"
              value={operationalCost || ""}
              onChange={(e) => setOperationalCost(parseFloat(e.target.value) || 0)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Proteksi Kas Studio (%)</label>
            <input
              type="number"
              required
              min={0}
              max={100}
              value={studioPercent}
              onChange={(e) => setStudioPercent(parseFloat(e.target.value) || 0)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
            />
          </div>

          <hr className="border-slate-100" />

          {/* Ledger Logging Settings */}
          <div className="space-y-4 pt-1">
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Landmark size={13} />
              Buku Keuangan Ledger
            </h3>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Akun Penerima (Kas Studio)</label>
              <select
                value={targetAccount}
                onChange={(e) => setTargetAccount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#68A0DB] focus:outline-none transition"
              >
                {summary?.accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="logOper"
                checked={logOperational}
                onChange={(e) => setLogOperational(e.target.checked)}
                className="rounded border-slate-200 text-[#68A0DB] focus:ring-[#68A0DB]"
              />
              <label htmlFor="logOper" className="text-[11px] font-semibold text-slate-500 cursor-pointer">
                Log Biaya Operasional sebagai Pengeluaran
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting || netProfit <= 0}
              className="w-full py-2.5 bg-[#010A13] text-white text-xs font-bold rounded-xl hover:bg-black/90 active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? "Membukukan..." : "Buku Kas Kas & Biaya"}
            </button>
          </div>
        </form>

        {/* Results / Breakdown Display Panel */}
        <div className="space-y-6 lg:col-span-7">
          {/* Formula Context Card */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-3">
            <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider flex items-center gap-1.5">
              <Shield size={14} className="text-[#68A0DB]" />
              Kebijakan Bagi Hasil (Strict Policy)
            </h2>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Model kompensasi ini adalah <strong>Sama Rata untuk 5 orang anggota tim</strong> (PM, Programmer, Designer). 
              Formula kompensasi meritokratis atau equity vesting tidak didukung demi menjaga keutuhan startup. 
              Variabel pajak atau asuransi tidak akan dihitung kecuali dimasukkan dalam biaya operasional secara mandiri.
            </p>
          </div>

          {/* Calculations Breakdown Card */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-xs font-bold text-[#010A13] uppercase tracking-wider">Breakdown Alokasi Keuangan</h2>
            
            <div className="space-y-3">
              {/* Gross */}
              <div className="flex justify-between text-xs py-2 border-b border-slate-50">
                <span className="text-slate-500 font-medium">Nilai Project (Bruto)</span>
                <span className="font-bold text-slate-800">{formatCurrency(projectValue)}</span>
              </div>

              {/* Operational */}
              <div className="flex justify-between text-xs py-2 border-b border-slate-50">
                <span className="text-slate-500 font-medium">Biaya Operasional</span>
                <span className="font-semibold text-rose-500">- {formatCurrency(operationalCost)}</span>
              </div>

              {/* Net Profit */}
              <div className="flex justify-between text-xs py-2.5 border-b border-slate-50 bg-slate-50 px-2 rounded-lg">
                <span className="text-[#010A13] font-bold">Laba Bersih Project</span>
                <span className="font-extrabold text-[#010A13]">{formatCurrency(netProfit > 0 ? netProfit : 0)}</span>
              </div>

              {/* Studio share */}
              <div className="flex justify-between text-xs py-2 border-b border-slate-50">
                <span className="text-slate-500 font-medium">Proteksi Kas Studio ({studioPercent}%)</span>
                <span className="font-bold text-emerald-600">+{formatCurrency(studioShare)}</span>
              </div>

              {/* Team share */}
              <div className="flex justify-between text-xs py-2 border-b border-slate-50">
                <span className="text-slate-500 font-medium">Total Fee Tim ({teamPercent}%)</span>
                <span className="font-bold text-slate-800">{formatCurrency(teamShare)}</span>
              </div>

              {/* Individual share */}
              <div className="p-4 bg-[#EBF3FC]/60 border border-[#68A0DB]/10 rounded-xl space-y-3 mt-4">
                <div className="flex items-center gap-2 text-[#010A13] font-bold text-xs">
                  <Users size={16} className="text-[#68A0DB]" />
                  <span>Fee Per Individu (5 Anggota Tim)</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Porsi Sama Rata</span>
                  <span className="text-lg font-black text-[#68A0DB]">{formatCurrency(individualShare)}</span>
                </div>
                <p className="text-[9px] text-slate-400 mt-1 leading-relaxed">
                  * 5 Anggota Tim mendapatkan porsi kompensasi yang bernilai sama persis untuk menjamin keadilan.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
