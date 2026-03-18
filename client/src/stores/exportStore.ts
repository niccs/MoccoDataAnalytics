import { create } from "zustand";

interface ExportState {
  exportJobId: string | null;
  setExportJobId: (id: string | null) => void;
}

export const useExportStore = create<ExportState>((set) => ({
  exportJobId: null,
  setExportJobId: (id) => set({ exportJobId: id }),
}));
