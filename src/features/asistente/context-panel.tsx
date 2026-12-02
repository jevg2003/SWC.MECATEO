"use client";

import { ArrowLeftIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { PAGE_LABELS, SCOPE_PAGES, type ScopePage } from "@/contracts/assistant";
import { useAssistantUi } from "@/stores/assistant-ui.store";
import { useChatStore } from "@/stores/chat.store";
import { Button } from "@/components/ui/button";

const PAGE_HINT: Record<ScopePage, string> = {
  mercado: "Precios, TRM, historial y alertas",
  precio: "Banda y cálculo del precio máximo",
  operaciones: "Compras y ventas",
  competencia: "Precios de otros compradores",
  entorno: "Noticias de café",
};

function Row({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t py-3 first:border-t-0">
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-[13px] text-muted-foreground">{hint}</p>
      </div>
      {children}
    </div>
  );
}

/** What the assistant may read in this browser: the data of the screens, the company documents and the internet. */
export function ContextPanel() {
  const setView = useAssistantUi((state) => state.setView);
  const scope = useChatStore((state) => state.scope);
  const setDocuments = useChatStore((state) => state.setDocuments);
  const setPages = useChatStore((state) => state.setPages);
  const webSearch = useChatStore((state) => state.webSearch);
  const setWebSearch = useChatStore((state) => state.setWebSearch);

  return (
    <section aria-label="Contexto del asistente" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Contexto</h3>
          <p className="text-[13px] text-muted-foreground">Elija qué puede consultar el asistente.</p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => setView({ kind: "chat" })}>
          <ArrowLeftIcon aria-hidden="true" data-icon="inline-start" />
          Volver al chat
        </Button>
      </div>

      <div className="flex flex-col">
        <div className="border-t py-3">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold">Datos de las pantallas</p>
            <span className="text-[13px] text-muted-foreground">{scope.pages.length} de {SCOPE_PAGES.length}</span>
          </div>
          <p className="mb-1 text-[13px] text-muted-foreground">La pantalla donde está siempre se envía; aquí elige de cuáles más puede leer datos.</p>
          {SCOPE_PAGES.map((page) => (
            <label key={page} className="flex min-h-9 items-center gap-2.5 text-sm">
              <Checkbox
                checked={scope.pages.includes(page)}
                onCheckedChange={(checked) => setPages(checked ? [...scope.pages, page] : scope.pages.filter((item) => item !== page))}
                aria-label={PAGE_LABELS[page]}
              />
              <span className="flex-1">{PAGE_LABELS[page]}</span>
              <span className="text-[13px] text-muted-foreground">{PAGE_HINT[page]}</span>
            </label>
          ))}
        </div>
        <Row title="Documentos de la empresa" hint="Búsqueda en los archivos que el administrador subió a Configuración.">
          <Switch checked={scope.documents} onCheckedChange={setDocuments} aria-label="Documentos de la empresa" />
        </Row>
        <Row title="Internet" hint="Busca también en la web. Mientras esté activo, las herramientas de administrador quedan desactivadas.">
          <Switch checked={webSearch} onCheckedChange={setWebSearch} aria-label="Internet" />
        </Row>
      </div>
      <p className="text-[13px] text-muted-foreground">Lo que el asistente consulte se envía al proveedor de IA. Se guarda solo en este navegador.</p>
    </section>
  );
}
