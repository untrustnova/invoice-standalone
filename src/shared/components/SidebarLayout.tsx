import React from "react";
import { NavLink } from "react-router-dom";
import { LayoutDashboard, FileText, Receipt, TrendingUp, CheckSquare, Calculator } from "lucide-react";

export default function SidebarLayout({ children }: { children: React.ReactNode }) {
  const navItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/invoices", label: "Invoices", icon: FileText },
    { to: "/transactions", label: "Transactions", icon: Receipt },
    { to: "/cashflow", label: "Cash Flow", icon: TrendingUp },
    { to: "/reconciliation", label: "Reconciliation", icon: CheckSquare },
    { to: "/calculator", label: "Project Calculator", icon: Calculator },
  ];

  return (
    <div className="h-screen w-screen flex bg-slate-100 overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-[#010A13] text-white flex flex-col justify-between shrink-0 border-r border-[#68A0DB]/10">
        <div>
          {/* Header/Logo */}
          <div className="px-6 py-5 flex items-center gap-3 border-b border-[#68A0DB]/10">
            <div className="w-8 h-8 rounded-lg bg-[#68A0DB] flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#010A13" strokeWidth="2.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-widest uppercase text-white leading-none">InvoiceKit</h1>
              <p className="text-[10px] text-[#68A0DB] mt-0.5">Finance Management</p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="mt-6 px-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 text-xs font-semibold rounded-xl transition duration-200 ${
                      isActive
                        ? "bg-[#68A0DB] text-[#010A13] shadow-md shadow-[#68A0DB]/20"
                        : "text-slate-400 hover:text-white hover:bg-[#68A0DB]/10"
                    }`
                  }
                >
                  <Icon size={16} />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-[#68A0DB]/10 text-center">
          <p className="text-[10px] text-slate-500">InvoiceKit Standalone v2.0</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto bg-slate-50">
          {children}
        </div>
      </main>
    </div>
  );
}
