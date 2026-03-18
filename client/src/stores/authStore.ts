import { create } from "zustand";

interface User {
  name: string;
  email: string;
  role: string; // matches one of the 6 sales personas
}

interface AuthState {
  user: User | null;
  setUser: (user: User) => void;
  clearUser: () => void;
}

// Stub — will be wired to MSAL/Entra ID when auth is implemented.
// Call setUser() after a successful MSAL login, clearUser() on logout.
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  clearUser: () => set({ user: null }),
}));
