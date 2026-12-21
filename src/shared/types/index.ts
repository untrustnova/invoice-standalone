export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export type DiscountType = "percent" | "fixed";
export type InvoiceTheme = "navy" | "minimal" | "ocean";

export interface Party {
  name: string;
  email: string;
  address: string;
  phone: string;
  npwp?: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  amount: number;
  date: string;
  method: "cash" | "transfer" | "card";
  reference: string;
  notes: string;
}

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "void";

export interface InvoiceData {
  id?: string;
  invoiceNumber: string;
  date: string;
  dueDate: string;
  from: Party;
  to: Party;
  items: InvoiceItem[];
  discount: number;
  discountType: DiscountType;
  taxRate: number;
  tax?: number;
  paymentTerms?: string;
  notes: string;
  logo: string | null;
  signature: string | null;
  theme: InvoiceTheme;
  currency: string;
  status: InvoiceStatus;
  payments?: Payment[];
  subtotal?: number;
  discountAmount?: number;
  total?: number;
  createdAt?: string;
}

export interface Transaction {
  id: string;
  date: string;
  category: "income" | "expense";
  type: "invoice_payment" | "operational" | "salary" | "other";
  amount: number;
  account: string;
  referenceId?: string;
  notes: string;
}

export interface Account {
  id: string;
  name: string;
  balance: number;
  openingBalance: number;
}

export interface CashFlowSummary {
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
  totalBalance: number;
  accounts: Account[];
}
