import { create } from "zustand";
import { persist } from "zustand/middleware";
import { BUILTIN_BACKGROUND } from "../lib/background";

export interface SettingsStore {
  bubbleWrapBuilds: boolean;
  resetOnRelease: boolean;
  viewMode: "list" | "grid";
  alwaysOnTop: boolean;
  background: string;
  setAlwaysOnTop: (alwaysOnTop: boolean) => void;
  setBackground: (background: string) => void;
  toggleBubbleWrapBuilds: () => void;
  toggleResetOnRelease: () => void;
  setViewMode: (mode: "list" | "grid") => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      bubbleWrapBuilds: false,
      resetOnRelease: false,
      viewMode: "list",
      alwaysOnTop: false,
      background: BUILTIN_BACKGROUND,
      setAlwaysOnTop: (alwaysOnTop) => set({ alwaysOnTop }),
      setBackground: (background) => set({ background }),
      toggleBubbleWrapBuilds: () =>
        set((state) => ({ bubbleWrapBuilds: !state.bubbleWrapBuilds })),
      toggleResetOnRelease: () =>
        set((state) => ({ resetOnRelease: !state.resetOnRelease })),
      setViewMode: (mode) => set({ viewMode: mode }),
    }),
    {
      name: "Zeva-settings",
      version: 1,
      migrate: (persisted, version) => {
        const state = persisted as SettingsStore;
        if (version === 0 && state.background === "#000000") {
          state.background = BUILTIN_BACKGROUND;
        }
        return state;
      },
    }
  )
);
