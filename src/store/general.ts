import { create } from "zustand";
import { persist } from "zustand/middleware";

interface GeneralState {
  lastLeaderboardUpdate: number | null;
  ZevaLeaderboardUpdateAt: number | null;
  setLastLeaderboardUpdate: (timestamp: number) => void;
  setZevaLeaderboardUpdateAt: (timestamp: number) => void;
}

export const useGeneralStore = create<GeneralState>()(
  persist(
    (set) => ({
      lastLeaderboardUpdate: null,
      ZevaLeaderboardUpdateAt: null,
      setLastLeaderboardUpdate: (timestamp) =>
        set({ lastLeaderboardUpdate: timestamp }),
      setZevaLeaderboardUpdateAt: (timestamp) =>
        set({ ZevaLeaderboardUpdateAt: timestamp }),
    }),
    {
      name: "general-store",
      partialize: (state) => ({
        lastLeaderboardUpdate: state.lastLeaderboardUpdate,
        ZevaLeaderboardUpdateAt: state.ZevaLeaderboardUpdateAt,
      }),
    }
  )
);
