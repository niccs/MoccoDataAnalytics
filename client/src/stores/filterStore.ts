import { create } from "zustand";

interface FilterState {
  rawSearch: string;
  priority: string; // "all" | "P1" | "P2" | "P3"
  type: string; // "all" | "Restaurant" | "Pub" | "Café" | "Club" | "Takeaway" | "Bar"
  setRawSearch: (v: string) => void;
  setPriority: (v: string) => void;
  setType: (v: string) => void;
}

export const useFilterStore = create<FilterState>((set) => ({
  rawSearch: "",
  priority: "all",
  type: "all",
  setRawSearch: (v) => set({ rawSearch: v }),
  setPriority: (v) => set({ priority: v }),
  setType: (v) => set({ type: v }),
}));
