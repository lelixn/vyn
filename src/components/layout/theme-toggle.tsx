"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { useUiStore } from "@/store/ui-store";

export function ThemeToggle() {
  const { theme, toggleTheme, setTheme } = useUiStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("forma-theme") as "light" | "dark" | null;
    const preferred = stored ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(preferred);
    setMounted(true);
  }, [setTheme]);

  return (
    <IconButton label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={toggleTheme}>
      {mounted && theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
    </IconButton>
  );
}
