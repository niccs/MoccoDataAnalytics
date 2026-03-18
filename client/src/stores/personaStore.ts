import { create } from "zustand";
import type { PersonaRole } from "./personas.ts";

interface PersonaStoreState {
  role: PersonaRole;
  setRole: (role: PersonaRole) => void;
}

// Tracks the active persona role so drilldown pages (ClientDetailPage, ClientMenuPage)
// can adjust their behaviour (e.g. SM sees read-only, no action buttons).
// Each dashboard page wrapper sets its role on mount via useEffect.
export const usePersonaStore = create<PersonaStoreState>((set) => ({
  role: "SE",
  setRole: (role) => set({ role }),
}));
