import type { Metadata } from "next";
import { EntornoTabs } from "./entorno-tabs";

export const metadata: Metadata = { title: "Avisos y noticias" };

export default function EntornoPage() {
  return <EntornoTabs />;
}
