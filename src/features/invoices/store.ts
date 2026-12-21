import { create } from "zustand";
import dayjs from "dayjs";
import { api } from "../../shared/lib/api";
import type { InvoiceData, InvoiceItem, Party } from "../../shared/types";
import { 
  calculateSubtotal, 
  calculateDiscountAmount, 
  calculateTaxAmount, 
  calculateTotal 
} from "../../shared/lib/calculations";

const uid = () => Math.random().toString(36).slice(2, 9);

export const genInvoiceNumber = () => {
  const d = dayjs().format("YYYYMM");
  const n = String(Math.floor(Math.random() * 9000) + 1000);
  return `INV-${d}-${n}`;
};

const newItem = (): InvoiceItem => ({
  id: uid(),
  description: "",
  quantity: 1,
  unitPrice: 0,
});

const DEFAULT_INVOICE: InvoiceData = {
  invoiceNumber: genInvoiceNumber(),
  date: dayjs().format("YYYY-MM-DD"),
  dueDate: dayjs().add(30, "day").format("YYYY-MM-DD"),
  from: { name: "", email: "", address: "", phone: "", npwp: "" },
  to: { name: "", email: "", address: "", phone: "", npwp: "" },
  items: [newItem()],
  discount: 0,
  discountType: "percent",
  taxRate: 0,
  paymentTerms: "Net 30",
  notes: "",
  logo: null,
  signature: null,
  theme: "navy",
  currency: "IDR",
  status: "draft",
};

interface InvoiceStore {
  invoices: InvoiceData[];
  loading: boolean;
  activeInvoice: InvoiceData;
  
  // Builder actions
  setField: <K extends keyof InvoiceData>(key: K, value: InvoiceData[K]) => void;
  setFrom: (key: keyof Party, value: string) => void;
  setTo: (key: keyof Party, value: string) => void;
  addItem: () => void;
  updateItem: (id: string, key: keyof InvoiceItem, value: string | number) => void;
  removeItem: (id: string) => void;
  subtotal: () => number;
  discountAmount: () => number;
  taxAmount: () => number;
  total: () => number;
  resetInvoice: () => void;
  setActiveInvoice: (invoice: InvoiceData) => void;
  
  // API Actions
  fetchInvoices: () => Promise<void>;
  saveInvoice: () => Promise<InvoiceData>;
  updateInvoiceApi: (id: string) => Promise<InvoiceData>;
  deleteInvoiceApi: (id: string) => Promise<void>;
  payInvoiceApi: (id: string, paymentData: { amount: number; date: string; method: string; reference?: string; notes?: string; account: string }) => Promise<void>;
}

export const useInvoiceStore = create<InvoiceStore>((set, get) => ({
  invoices: [],
  loading: false,
  activeInvoice: DEFAULT_INVOICE,

  setField: (key, value) =>
    set((s) => ({ activeInvoice: { ...s.activeInvoice, [key]: value } })),

  setFrom: (key, value) =>
    set((s) => ({
      activeInvoice: { ...s.activeInvoice, from: { ...s.activeInvoice.from, [key]: value } },
    })),

  setTo: (key, value) =>
    set((s) => ({
      activeInvoice: { ...s.activeInvoice, to: { ...s.activeInvoice.to, [key]: value } },
    })),

  addItem: () =>
    set((s) => ({
      activeInvoice: { ...s.activeInvoice, items: [...s.activeInvoice.items, newItem()] },
    })),

  updateItem: (id, key, value) =>
    set((s) => ({
      activeInvoice: {
        ...s.activeInvoice,
        items: s.activeInvoice.items.map((item) =>
          item.id === id ? { ...item, [key]: value } : item
        ),
      },
    })),

  removeItem: (id) =>
    set((s) => ({
      activeInvoice: {
        ...s.activeInvoice,
        items: s.activeInvoice.items.filter((item) => item.id !== id),
      },
    })),

  subtotal: () => {
    const { items } = get().activeInvoice;
    return calculateSubtotal(items);
  },

  discountAmount: () => {
    const { discount, discountType } = get().activeInvoice;
    return calculateDiscountAmount(get().subtotal(), discount, discountType);
  },

  taxAmount: () => {
    const { taxRate } = get().activeInvoice;
    return calculateTaxAmount(get().subtotal(), get().discountAmount(), taxRate);
  },

  total: () => {
    return calculateTotal(get().subtotal(), get().discountAmount(), get().taxAmount());
  },

  resetInvoice: () =>
    set({
      activeInvoice: {
        ...DEFAULT_INVOICE,
        invoiceNumber: genInvoiceNumber(),
        date: dayjs().format("YYYY-MM-DD"),
        dueDate: dayjs().add(30, "day").format("YYYY-MM-DD"),
        items: [newItem()],
      },
    }),

  setActiveInvoice: (invoice) => set({ activeInvoice: invoice }),

  fetchInvoices: async () => {
    set({ loading: true });
    try {
      const res = await api.get<InvoiceData[]>("/invoices");
      set({ invoices: res.data });
    } catch (e) {
      console.error("Failed to fetch invoices", e);
    } finally {
      set({ loading: false });
    }
  },

  saveInvoice: async () => {
    const data = get().activeInvoice;
    const computed = {
      ...data,
      subtotal: get().subtotal(),
      discountAmount: get().discountAmount(),
      tax: get().taxAmount(),
      total: get().total()
    };
    const res = await api.post<InvoiceData>("/invoices", computed);
    get().fetchInvoices();
    return res.data;
  },

  updateInvoiceApi: async (id) => {
    const data = get().activeInvoice;
    const computed = {
      ...data,
      subtotal: get().subtotal(),
      discountAmount: get().discountAmount(),
      tax: get().taxAmount(),
      total: get().total()
    };
    const res = await api.put<InvoiceData>(`/invoices/${id}`, computed);
    get().fetchInvoices();
    return res.data;
  },

  deleteInvoiceApi: async (id) => {
    await api.delete(`/invoices/${id}`);
    get().fetchInvoices();
  },

  payInvoiceApi: async (id, paymentData) => {
    await api.post(`/invoices/${id}/pay`, paymentData);
    get().fetchInvoices();
  },
}));
