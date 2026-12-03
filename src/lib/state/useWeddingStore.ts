import { create } from "zustand";
import type { MatchWithProfile, WeddingSide } from "@/lib/types/domain";

export type GuestTab = "discover" | "matches" | "pass";

interface WeddingUiState {
  activeTab: GuestTab;
  sideFilter: "ALL" | WeddingSide;
  minAge: number;
  maxAge: number;
  activeChatMatchId: string | null;
  celebrationMatch: MatchWithProfile | null;
  setActiveTab: (tab: GuestTab) => void;
  setSideFilter: (side: "ALL" | WeddingSide) => void;
  setAgeRange: (minAge: number, maxAge: number) => void;
  setActiveChatMatchId: (matchId: string | null) => void;
  setCelebrationMatch: (match: MatchWithProfile | null) => void;
}

export const useWeddingStore = create<WeddingUiState>((set) => ({
  activeTab: "discover",
  sideFilter: "ALL",
  minAge: 18,
  maxAge: 45,
  activeChatMatchId: null,
  celebrationMatch: null,
  setActiveTab: (activeTab) => set({ activeTab }),
  setSideFilter: (sideFilter) => set({ sideFilter }),
  setAgeRange: (minAge, maxAge) => set({ minAge, maxAge }),
  setActiveChatMatchId: (activeChatMatchId) => set({ activeChatMatchId }),
  setCelebrationMatch: (celebrationMatch) => set({ celebrationMatch }),
}));
