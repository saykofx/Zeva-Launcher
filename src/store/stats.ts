import { create } from "zustand";

interface StatsStore {
  playerCount: number;
  setPlayerCount: (count: number) => void;
  fetchPlayerCount: () => Promise<void>;
}

export const useStatsStore = create<StatsStore>((set) => ({
  playerCount: 0,
  setPlayerCount: (playerCount) => set({ playerCount }),
  fetchPlayerCount: async () => {
    try {
      const response = await fetch("http://127.0.0.1:3551");
      if (response.ok) {
        const data = await response.json();
        if (data?.Clients?.amount !== undefined) {
          set({ playerCount: data.Clients.amount });
        }
      }
    } catch (err) {
      console.error("Failed to fetch player count", err);
    }
  },
}));
