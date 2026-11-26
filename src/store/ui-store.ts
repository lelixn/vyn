"use client";

import { create } from "zustand";

type Theme = "light" | "dark";

interface UiState {
  theme: Theme;
  mobileNavOpen: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setMobileNavOpen: (open: boolean) => void;
}

function initialTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export const useUiStore = create<UiState>((set) => ({
  theme: "light",
  mobileNavOpen: false,
  setTheme: (theme) => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = theme;
      localStorage.setItem("forma-theme", theme);
    }
    set({ theme });
  },
  toggleTheme: () => set((state) => {
    const next: Theme = state.theme === "dark" ? "light" : "dark";
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next;
      localStorage.setItem("forma-theme", next);
    }
    return { theme: next };
  }),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
}));

export function hydrateTheme() {
  useUiStore.setState({ theme: initialTheme() });
}
