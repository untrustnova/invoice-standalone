import { useRef } from "react";
import InvoiceForm from "./components/InvoiceForm";
import InvoicePreview from "./components/InvoicePreview";

export default function App() {
  const previewRef = useRef<HTMLDivElement>(null);

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden">
      {/* App Header */}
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
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#68A0DB] animate-pulse" />
          <span className="text-[11px] text-slate-400">Live Preview</span>
        </div>
      </header>

      {/* Two-panel layout */}
      <main className="flex-1 flex overflow-hidden">
        {/* LEFT: Form Panel */}
        <div
          className="w-105 shrink-0 border-r border-slate-200 bg-white overflow-hidden flex flex-col"
          style={{ boxShadow: "2px 0 12px rgba(0,0,0,0.04)" }}
        >
          <InvoiceForm previewRef={previewRef} />
        </div>

        {/* RIGHT: Preview Panel */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-10 flex justify-center">
          <div className="flex flex-col items-center">
            <div className="mb-5 flex items-center gap-2">
              <div className="h-px w-12 bg-slate-300" />
              <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
                Preview
              </span>
              <div className="h-px w-12 bg-slate-300" />
            </div>

            <InvoicePreview ref={previewRef} />

            <div className="mt-5 text-center space-y-1">
              <p className="text-[11px] text-slate-400">
                Use{" "}
                <span className="font-semibold text-[#68A0DB]">Export PNG</span>
                {" "}or{" "}
                <span className="font-semibold text-[#68A0DB]">Export PDF</span>
                {" "}to save
              </p>
              <p className="text-[10px] text-slate-300">
                * PDF membutuhkan Bun server:{" "}
                <code className="bg-slate-200 text-slate-500 px-1 py-0.5 rounded">
                  bun run server/index.ts
                </code>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}