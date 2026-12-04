import { create } from "zustand";
import type { MatchWithPartner, WeddingSide } from "@/lib/types/domain";

export type GuestTab = "discover" | "matches";

interface WeddingUiState {
  activeTab: GuestTab;
  sideFilter: "ALL" | WeddingSide;
  activeChatMatchId: string | null;
  celebrationMatch: MatchWithPartner | null;
  setActiveTab: (tab: GuestTab) => void;
  setSideFilter: (side: "ALL" | WeddingSide) => void;
  setActiveChatMatchId: (matchId: string | null) => void;
  setCelebrationMatch: (match: MatchWithPartner | null) => void;
}

export const useWeddingStore = create<WeddingUiState>((set) => ({
  activeTab: "discover",
  sideFilter: "ALL",
  activeChatMatchId: null,
  celebrationMatch: null,
  setActiveTab: (activeTab) => set({ activeTab }),
  setSideFilter: (sideFilter) => set({ sideFilter }),
  setActiveChatMatchId: (activeChatMatchId) => set({ activeChatMatchId }),
  setCelebrationMatch: (celebrationMatch) => set({ celebrationMatch }),
}));
