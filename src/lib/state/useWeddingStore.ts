import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  MatchWithProfile,
  SwipeDirection,
  WeddingSide,
} from "@/lib/types/domain";

export type GuestTab = "discover" | "matches" | "pass";

export interface QueuedSwipe {
  id: string;
  eventId: string;
  swipedUserId: string;
  direction: SwipeDirection;
  complimentText?: string;
  queuedAt: string;
}

export interface QueuedMessage {
  id: string;
  matchId: string;
  content: string;
  queuedAt: string;
}

interface WeddingUiState {
  activeTab: GuestTab;
  sideFilter: "ALL" | WeddingSide;
  functionFilter: string;
  minAge: number;
  maxAge: number;
  decoyMode: boolean;
  activeChatMatchId: string | null;
  celebrationMatch: MatchWithProfile | null;
  offlineSwipes: QueuedSwipe[];
  offlineMessages: QueuedMessage[];
  setActiveTab: (tab: GuestTab) => void;
  setSideFilter: (side: "ALL" | WeddingSide) => void;
  setFunctionFilter: (fnName: string) => void;
  setAgeRange: (minAge: number, maxAge: number) => void;
  setDecoyMode: (enabled: boolean) => void;
  setActiveChatMatchId: (matchId: string | null) => void;
  setCelebrationMatch: (match: MatchWithProfile | null) => void;
  enqueueSwipe: (swipe: Omit<QueuedSwipe, "id" | "queuedAt">) => void;
  removeQueuedSwipe: (id: string) => void;
  enqueueMessage: (msg: Omit<QueuedMessage, "id" | "queuedAt">) => void;
  removeQueuedMessage: (id: string) => void;
}

export const useWeddingStore = create<WeddingUiState>()(
  persist(
    (set) => ({
      activeTab: "discover",
      sideFilter: "ALL",
      functionFilter: "ALL",
      minAge: 18,
      maxAge: 45,
      decoyMode: false,
      activeChatMatchId: null,
      celebrationMatch: null,
      offlineSwipes: [],
      offlineMessages: [],
      setActiveTab: (activeTab) => set({ activeTab }),
      setSideFilter: (sideFilter) => set({ sideFilter }),
      setFunctionFilter: (functionFilter) => set({ functionFilter }),
      setAgeRange: (minAge, maxAge) => set({ minAge, maxAge }),
      setDecoyMode: (decoyMode) => set({ decoyMode }),
      setActiveChatMatchId: (activeChatMatchId) => set({ activeChatMatchId }),
      setCelebrationMatch: (celebrationMatch) => set({ celebrationMatch }),
      enqueueSwipe: (swipe) =>
        set((state) => ({
          offlineSwipes: [
            ...state.offlineSwipes,
            {
              ...swipe,
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              queuedAt: new Date().toISOString(),
            },
          ],
        })),
      removeQueuedSwipe: (id) =>
        set((state) => ({
          offlineSwipes: state.offlineSwipes.filter((s) => s.id !== id),
        })),
      enqueueMessage: (msg) =>
        set((state) => ({
          offlineMessages: [
            ...state.offlineMessages,
            {
              ...msg,
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              queuedAt: new Date().toISOString(),
            },
          ],
        })),
      removeQueuedMessage: (id) =>
        set((state) => ({
          offlineMessages: state.offlineMessages.filter((m) => m.id !== id),
        })),
    }),
    {
      name: "shaadispark-offline-queue-v1",
      partialize: (state) => ({
        offlineSwipes: state.offlineSwipes,
        offlineMessages: state.offlineMessages,
      }),
    }
  )
);
