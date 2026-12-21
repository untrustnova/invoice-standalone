import { useRef } from "react";
import InvoiceForm from "./InvoiceForm";
import InvoicePreview from "./InvoicePreview";

export default function InvoiceBuilderView() {
  const previewRef = useRef<HTMLDivElement>(null);

  return (
    <div className="h-full flex overflow-hidden bg-slate-50">
      {/* Left Panel: Invoice Editor Form */}
      <div
        className="w-100 shrink-0 border-r border-slate-200 bg-white overflow-hidden flex flex-col"
        style={{ boxShadow: "2px 0 12px rgba(0,0,0,0.04)" }}
      >
        <InvoiceForm previewRef={previewRef} />
      </div>

      {/* Right Panel: Scrollable Real-Time Preview */}
      <div className="flex-1 overflow-auto bg-[#e8edf2] flex flex-col items-center py-8 px-6">
        {/* Label */}
        <div className="mb-5 flex items-center gap-2 shrink-0">
          <div className="h-px w-10 bg-slate-400/40" />
          <span className="text-[10px] font-bold uppercase tracking-[3px] text-slate-400">
            Live Preview
          </span>
          <div className="h-px w-10 bg-slate-400/40" />
        </div>

        {/* Invoice Page Container */}
        <div className="shrink-0 shadow-lg">
          <InvoicePreview ref={previewRef} />
        </div>

        {/* Footer info */}
        <div className="mt-6 text-center space-y-1 shrink-0">
          <p className="text-[11px] text-slate-500">
            Rendered at A4 dimensions. Make sure to <span className="font-semibold text-emerald-600">Save</span> before exiting.
          </p>
        </div>
      </div>
    </div>
  );
}
