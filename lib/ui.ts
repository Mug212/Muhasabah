import { create } from 'zustand';

// Shared UI state so the check-in sheet can open from anywhere (Home card, notification tap)
export const useUI = create<{
  checkInOpen: boolean; version: number;
  openCheckIn: () => void; closeCheckIn: () => void; bump: () => void;
}>(set => ({
  checkInOpen: false,
  version: 0,
  openCheckIn: () => set({ checkInOpen: true }),
  closeCheckIn: () => set({ checkInOpen: false }),
  bump: () => set(s => ({ version: s.version + 1 })),
}));
