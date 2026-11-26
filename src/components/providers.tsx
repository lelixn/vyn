"use client";

import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";
import { useEffect, type ReactNode } from "react";
import { hydrateTheme } from "@/store/ui-store";

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => { hydrateTheme(); }, []);
  return (
    <SessionProvider>
      {children}
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: "var(--surface)",
            color: "var(--ink)",
            border: "1px solid var(--line)",
            borderRadius: 6,
            fontFamily: "var(--font-sans)",
          },
        }}
      />
    </SessionProvider>
  );
}
