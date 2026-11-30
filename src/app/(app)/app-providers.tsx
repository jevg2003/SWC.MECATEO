"use client";

import "@/lib/zod-config";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { StoreHydrator } from "@/stores/store-hydrator";

/** Providers only the app needs (data fetching, persisted stores). */
export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <StoreHydrator />
      <Toaster />
      {children}
    </QueryClientProvider>
  );
}
