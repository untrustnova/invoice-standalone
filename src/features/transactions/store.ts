import { create } from "zustand";
import { api } from "../../shared/lib/api";
import type { Transaction } from "../../shared/types";

interface TransactionStore {
  transactions: Transaction[];
  loading: boolean;
  
  fetchTransactions: () => Promise<void>;
  addTransaction: (data: Omit<Transaction, "id">) => Promise<Transaction>;
  updateTransaction: (id: string, data: Partial<Transaction>) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;
}

export const useTransactionStore = create<TransactionStore>((set, get) => ({
  transactions: [],
  loading: false,

  fetchTransactions: async () => {
    set({ loading: true });
    try {
      const res = await api.get<Transaction[]>("/transactions");
      // Sort transactions by date descending
      const sorted = res.data.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      set({ transactions: sorted });
    } catch (e) {
      console.error("Failed to fetch transactions", e);
    } finally {
      set({ loading: false });
    }
  },

  addTransaction: async (data) => {
    const res = await api.post<Transaction>("/transactions", data);
    get().fetchTransactions();
    return res.data;
  },

  updateTransaction: async (id, data) => {
    const res = await api.put<Transaction>(`/transactions/${id}`, data);
    get().fetchTransactions();
    return res.data;
  },

  deleteTransaction: async (id) => {
    await api.delete(`/transactions/${id}`);
    get().fetchTransactions();
  },
}));
