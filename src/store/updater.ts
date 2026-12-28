import { create } from "zustand";

export type UpdateStatus = 'idle' | 'checking' | 'downloading' | 'patching';

interface UpdateState {
  updateInfo: any | null;
  status: UpdateStatus;
  setUpdateInfo: (info: any) => void;
  setStatus: (status: UpdateStatus) => void;
  clearUpdateInfo: () => void;
}

export const useUpdateStore = create<UpdateState>((set) => ({
  updateInfo: null,
  status: 'idle',
  setUpdateInfo: (info) => set({ updateInfo: info }),
  setStatus: (status) => set({ status }),
  clearUpdateInfo: () => set({ updateInfo: null }),
}));
