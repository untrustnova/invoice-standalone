import { create } from "zustand";
import { api } from "../../shared/lib/api";
import type { CashFlowSummary } from "../../shared/types";

interface CashflowStore {
  summary: CashFlowSummary | null;
  loading: boolean;
  
  fetchSummary: () => Promise<void>;
  setOpeningBalances: (balances: Record<string, number>) => Promise<void>;
}

export const useCashflowStore = create<CashflowStore>((set, get) => ({
  summary: null,
  loading: false,

  fetchSummary: async () => {
    set({ loading: true });
    try {
      const res = await api.get<CashFlowSummary>("/cashflow/summary");
      set({ summary: res.data });
    } catch (e) {
      console.error("Failed to fetch cashflow summary", e);
    } finally {
      set({ loading: false });
    }
  },

  setOpeningBalances: async (balances) => {
    set({ loading: true });
    try {
      await api.post("/cashflow/settings", { openingBalances: balances });
      await get().fetchSummary();
    } catch (e) {
      console.error("Failed to set opening balances", e);
    } finally {
      set({ loading: false });
    }
  },
}));
