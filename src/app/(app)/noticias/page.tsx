"use client";

import { NewspaperIcon } from "lucide-react";
import { PageTabs } from "@/components/shell/page-tabs";
import { NoticiasView } from "@/features/noticias/noticias-view";

export default function NoticiasPage() {
  return (
    <PageTabs
      title="Noticias"
      tabs={[
        { value: "noticias", label: "Noticias", icon: NewspaperIcon, content: <NoticiasView /> },
      ]}
    />
  );
}
