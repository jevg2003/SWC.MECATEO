"use client";

import "@/lib/zod-config";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ChatRuntimeProvider } from "@/features/asistente/chat-runtime";

/** Providers the private pages need. The persisted stores are hydrated by the company gate and the account layout. */
export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <ChatRuntimeProvider>{children}</ChatRuntimeProvider>
    </QueryClientProvider>
  );
}
