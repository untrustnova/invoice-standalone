import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import SidebarLayout from "./shared/components/SidebarLayout";
import DashboardView from "./features/cashflow/components/DashboardView";
import InvoiceList from "./features/invoices/components/InvoiceList";
import InvoiceBuilderView from "./features/invoices/components/InvoiceBuilderView";
import TransactionList from "./features/transactions/components/TransactionList";
import CashFlowReport from "./features/cashflow/components/CashFlowReport";
import BankReconciliation from "./features/cashflow/components/BankReconciliation";
import ProjectCalculator from "./features/cashflow/components/ProjectCalculator";

export default function App() {
  return (
    <BrowserRouter>
      <SidebarLayout>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardView />} />
          <Route path="/invoices" element={<InvoiceList />} />
          <Route path="/invoices/create" element={<InvoiceBuilderView />} />
          <Route path="/invoices/edit/:id" element={<InvoiceBuilderView />} />
          <Route path="/transactions" element={<TransactionList />} />
          <Route path="/cashflow" element={<CashFlowReport />} />
          <Route path="/reconciliation" element={<BankReconciliation />} />
          <Route path="/calculator" element={<ProjectCalculator />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </SidebarLayout>
    </BrowserRouter>
  );
}