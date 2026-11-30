"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";

/** Root providers: theme only. App-only providers live in `(app)/app-providers.tsx`. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} storageKey="cafe:theme">
      {children}
    </ThemeProvider>
  );
}
