"use client";

import { DatabaseIcon, FileTextIcon, InfoIcon, SlidersHorizontalIcon, UsersIcon } from "lucide-react";
import { DocumentLayout } from "@/components/layouts/document-layout";
import { PageTabs } from "@/components/shell/page-tabs";
import { AcercaView } from "@/features/acerca/acerca-view";
import { DocumentosTab } from "@/features/configuracion/documentos/documentos-tab";
import { ReglasTab } from "@/features/configuracion/reglas-tab";
import { UsuariosTab } from "@/features/configuracion/usuarios/usuarios-tab";
import { FuentesView } from "@/features/fuentes/fuentes-view";

export function ConfiguracionTabs() {
  return (
    <PageTabs
      tour="configuracion"
      title="Configuración"
      description="Reglas, usuarios, documentos del asistente y fuentes de datos de la empresa. Solo la ve el administrador."
      tabs={[
        { value: "reglas", label: "Reglas y preferencias", icon: SlidersHorizontalIcon, content: <DocumentLayout><ReglasTab /></DocumentLayout> },
        { value: "usuarios", label: "Usuarios", icon: UsersIcon, content: <DocumentLayout><UsuariosTab /></DocumentLayout> },
        { value: "documentos", label: "Documentos", icon: FileTextIcon, content: <DocumentLayout><DocumentosTab /></DocumentLayout> },
        { value: "fuentes", label: "Fuentes", icon: DatabaseIcon, content: <DocumentLayout><FuentesView /></DocumentLayout> },
        { value: "acerca", label: "Acerca de", icon: InfoIcon, content: <DocumentLayout><AcercaView /></DocumentLayout> },
      ]}
    />
  );
}
