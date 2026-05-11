import { useRef } from "react";
import InvoiceForm from "./components/InvoiceForm";
import InvoicePreview from "./components/InvoicePreview";

export default function App() {
  const previewRef = useRef<HTMLDivElement>(null);

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden">

      {/* ── App Header ──────────────────────────────────────── */}
      <header className="shrink-0 bg-[#010A13] text-white px-6 py-3.5 flex items-center justify-between z-10 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#68A0DB] flex items-center justify-center">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#010A13" strokeWidth="2.5">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-widest uppercase text-white leading-none">
              InvoiceKit
            </h1>
            <p className="text-[10px] text-[#68A0DB] mt-0.5">Invoice Generator</p>
          </div>
        </div>

        <a
          href="https://github.com/untrustnova/invoice-standalone"
          className="text-[10px] font-semibold text-[#68A0DB] border border-[#68A0DB] px-3 py-1 rounded hover:bg-[#68A0DB]/10 transition"
          onClick={(e) => {
            e.preventDefault();
            previewRef.current?.scrollIntoView({ behavior: "smooth" });
          }}
        >
          Github Repo
        </a>

      </header>

      {/* ── Main Two-Panel ────────────────────────────────────── */}
      <main className="flex-1 flex overflow-hidden">

        {/* LEFT: Form Panel — fixed 400px */}
        <div
          className="w-100 shrink-0 border-r border-slate-200 bg-white overflow-hidden flex flex-col"
          style={{ boxShadow: "2px 0 12px rgba(0,0,0,0.04)" }}
        >
          <InvoiceForm previewRef={previewRef} />
        </div>

   
        <div className="flex-1 overflow-auto bg-[#e8edf2] flex flex-col items-center py-8 px-6">

          {/* Preview label */}
          <div className="mb-5 flex items-center gap-2 shrink-0">
            <div className="h-px w-10 bg-slate-400/40" />
            <span className="text-[10px] font-bold uppercase tracking-[3px] text-slate-400">
              Preview
            </span>
            <div className="h-px w-10 bg-slate-400/40" />
          </div>

          {/* Invoice — rendered at true 794px, zero transform */}
          <div className="shrink-0">
            <InvoicePreview ref={previewRef} />
          </div>

          {/* Hint */}
          <div className="mt-6 text-center space-y-1 shrink-0">
            <p className="text-[11px] text-slate-500">
              Use{" "}
              <span className="font-semibold text-[#68A0DB]">Export PNG</span>
              {" "}or{" "}
              <span className="font-semibold text-[#68A0DB]">Export PDF</span>
              {" "}to save
            </p>
            <p className="text-[10px] text-slate-400">
              * PDF membutuhkan Bun server:{" "}
              <code className="bg-slate-300/50 text-slate-500 px-1.5 py-0.5 rounded text-[10px]">
                bun run server/index.ts
              </code>
            </p>
          </div>

        </div>
      </main>
    </div>
  );
}