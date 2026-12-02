import type { ReactNode } from "react";
import { StoreHydrator } from "@/stores/store-hydrator";
import { AppProviders } from "../(app)/app-providers";

/** Private pages outside the sidebar (company picker, onboarding); each page lays itself out. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <AppProviders>
      <StoreHydrator />
      {children}
    </AppProviders>
  );
}
