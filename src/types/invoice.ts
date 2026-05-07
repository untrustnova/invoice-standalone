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
}

export interface InvoiceData {
  invoiceNumber: string;
  date: string;
  dueDate: string;
  from: Party;
  to: Party;
  items: InvoiceItem[];
  discount: number;
  discountType: DiscountType;
  notes: string;
  logo: string | null;
  signature: string | null;
  theme: InvoiceTheme;
  currency: string;
}