import { create } from "zustand";
import dayjs from "dayjs";
import type { InvoiceData, InvoiceItem, Party } from "../types/invoice";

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
  from: { name: "", email: "", address: "", phone: "" },
  to: { name: "", email: "", address: "", phone: "" },
  items: [newItem()],
  discount: 0,
  discountType: "percent",
  notes: "",
  logo: null,
  signature: null,
  theme: "navy",
  currency: "IDR",
};

interface Store {
  invoice: InvoiceData;
  setField: <K extends keyof InvoiceData>(key: K, value: InvoiceData[K]) => void;
  setFrom: (key: keyof Party, value: string) => void;
  setTo: (key: keyof Party, value: string) => void;
  addItem: () => void;
  updateItem: (id: string, key: keyof InvoiceItem, value: string | number) => void;
  removeItem: (id: string) => void;
  subtotal: () => number;
  discountAmount: () => number;
  total: () => number;
  // Persistence
  saveToLocalStorage: () => void;
  loadFromLocalStorage: () => boolean;
  resetInvoice: () => void;
}

const LS_KEY = "invoicekit_draft";

export const useInvoiceStore = create<Store>((set, get) => ({
  invoice: DEFAULT_INVOICE,

  setField: (key, value) =>
    set((s) => ({ invoice: { ...s.invoice, [key]: value } })),

  setFrom: (key, value) =>
    set((s) => ({
      invoice: { ...s.invoice, from: { ...s.invoice.from, [key]: value } },
    })),

  setTo: (key, value) =>
    set((s) => ({
      invoice: { ...s.invoice, to: { ...s.invoice.to, [key]: value } },
    })),

  addItem: () =>
    set((s) => ({
      invoice: { ...s.invoice, items: [...s.invoice.items, newItem()] },
    })),

  updateItem: (id, key, value) =>
    set((s) => ({
      invoice: {
        ...s.invoice,
        items: s.invoice.items.map((item) =>
          item.id === id ? { ...item, [key]: value } : item
        ),
      },
    })),

  removeItem: (id) =>
    set((s) => ({
      invoice: {
        ...s.invoice,
        items: s.invoice.items.filter((item) => item.id !== id),
      },
    })),

  subtotal: () => {
    const { items } = get().invoice;
    return items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  },

  discountAmount: () => {
    const { discount, discountType } = get().invoice;
    const sub = get().subtotal();
    return discountType === "percent" ? (sub * discount) / 100 : discount;
  },

  total: () => get().subtotal() - get().discountAmount(),

  saveToLocalStorage: () => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(get().invoice));
    } catch (e) {
      console.error("Failed to save draft:", e);
    }
  },

  loadFromLocalStorage: () => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return false;
      const data: InvoiceData = JSON.parse(raw);
      set({ invoice: data });
      return true;
    } catch (e) {
      console.error("Failed to load draft:", e);
      return false;
    }
  },

  resetInvoice: () =>
    set({
      invoice: {
        ...DEFAULT_INVOICE,
        invoiceNumber: genInvoiceNumber(),
        date: dayjs().format("YYYY-MM-DD"),
        dueDate: dayjs().add(30, "day").format("YYYY-MM-DD"),
        items: [newItem()],
      },
    }),
}));