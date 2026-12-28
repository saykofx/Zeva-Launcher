import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { merge } from "lodash";
import { User } from "../app/types/user";

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

interface UserStore {
  accessToken: string | null;
  currentUser: User | null;
  /** Set when BE reports account/HWID/IP ban — disables Launch. */
  banReason: string | null;
  authenticate: (token: string, userData?: User) => void;
  signOut: () => void;
  setAccessToken: (token: string | null) => void;
  setUser: (userData: User) => void;
  patchUser: (changes: DeepPartial<User>) => void;
  setBanReason: (reason: string | null) => void;
  hasValidSession: () => { valid: boolean; error?: string };
  clearSession: () => void;
  reset: () => void;
}

const initialState = {
  accessToken: null,
  currentUser: null,
  banReason: null as string | null,
};

export const useUserStore = create<UserStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      authenticate: (token, userData) => {
        console.log("[UserStore] Authenticating user");
        set({ accessToken: token, currentUser: userData ?? null });
      },

      signOut: () => {
        console.log("[UserStore] Signing out user");
        set(() => initialState);
      },

      setAccessToken: (token) => {
        set({ accessToken: token });
      },

      setUser: (userData) => {
        set({ currentUser: userData });
      },

      patchUser: (changes) => {
        set((state) => {
          if (!state.currentUser) return {};
          const updatedUser = merge({}, state.currentUser, changes);
          return { currentUser: updatedUser };
        });
      },

      setBanReason: (reason) => {
        set({ banReason: reason });
      },

      hasValidSession: () => {
        const { accessToken, currentUser } = get();

        if (!accessToken && !currentUser) {
          return { valid: false };
        }

        if (!accessToken && currentUser) {
          return { valid: false, error: "Missing access token" };
        }

        if (accessToken) {
          return { valid: true };
        }

        return { valid: false };
      },

      clearSession: () => {
        set(() => initialState);
      },

      reset: () => {
        set(() => initialState);
      },
    }),
    {
      name: "user-store",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        accessToken: state.accessToken,
        currentUser: state.currentUser,
      }),
    }
  )
);
