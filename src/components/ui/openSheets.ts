import { create } from 'zustand';

// How many small sheets (SheetModal) are up. gorhom draws them above every screen, outside the
// navigator, so while one is up the screens behind are hidden from screen readers
// (HiddenBehindSheets; TEST_FINDINGS E20).
interface OpenSheets {
  count: number;
  opened: () => void;
  closed: () => void;
}

export const useOpenSheets = create<OpenSheets>((set) => ({
  count: 0,
  opened: () => set((s) => ({ count: s.count + 1 })),
  closed: () => set((s) => ({ count: Math.max(0, s.count - 1) })),
}));
