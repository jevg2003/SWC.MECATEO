"use client";

import { BotMessageSquareIcon, FileTextIcon, LandmarkIcon, RadarIcon } from "lucide-react";
import { Badge } from "@/components/reui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadarMockup } from "./radar-mockup";

const FRAME = "relative overflow-hidden rounded-2xl border bg-card/60 p-3 sm:p-4";

const CONTRACTS = [
  { title: "Suministro de empaques", entity: "Entidad de ejemplo A", days: 12, tone: "destructive-light" },
  { title: "Servicio de transporte de carga", entity: "Entidad de ejemplo B", days: 34, tone: "warning-light" },
  { title: "Compra de insumos de papelería", entity: "Entidad de ejemplo C", days: 58, tone: "secondary" },
] as const;

function ContractsMock() {
  return (
    <div aria-hidden="true" inert className={FRAME}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Contratos por vencer</span>
        <Badge variant="warning-light" size="lg">Datos de ejemplo</Badge>
      </div>
      <div className="flex flex-col gap-2">
        {CONTRACTS.map((c) => (
          <Card key={c.title} className="gap-0 py-0">
            <CardContent className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{c.title}</span>
                <span className="text-xs text-muted-foreground">{c.entity} · SECOP II</span>
              </div>
              <Badge variant={c.tone} size="lg" className="shrink-0">Vence en {c.days} días</Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function AssistantMock() {
  return (
    <div aria-hidden="true" inert className={FRAME}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Asistente</span>
        <Badge variant="warning-light" size="lg">Datos de ejemplo</Badge>
      </div>
      <div className="flex flex-col gap-3 text-sm">
        <p className="ms-auto max-w-[85%] rounded-2xl rounded-br-sm bg-(--swc-lime) px-3.5 py-2 text-(--swc-ink)">¿Qué cambió esta semana para mi empresa?</p>
        <div className="max-w-[90%] rounded-2xl rounded-bl-sm border bg-card px-3.5 py-2.5">
          <p>La TRM subió 0,4 % y un contrato de tu sector vence en 12 días.</p>
          <p className="mt-1.5 text-xs text-muted-foreground">Fuentes: Superfinanciera · SECOP II</p>
        </div>
      </div>
    </div>
  );
}

function BriefingMock() {
  return (
    <div aria-hidden="true" inert className={FRAME}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Briefing semanal</span>
        <Badge variant="warning-light" size="lg">Datos de ejemplo</Badge>
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="flex flex-col gap-3 py-4">
          {["Macro: la TRM cerró la semana al alza.", "Contratación: 2 contratos por vencer.", "Competidores: 1 contrato nuevo."].map((line) => (
            <div key={line} className="flex items-center gap-2.5 text-sm">
              <span className="size-1.5 shrink-0 rounded-full bg-(--swc-lime)" />
              {line}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

const TABS = [
  { id: "radar", label: "Radar", icon: RadarIcon, caption: "Lo que cambió, ordenado por importancia.", view: <RadarMockup /> },
  { id: "contratos", label: "Contratos", icon: LandmarkIcon, caption: "Qué contratos vencen y cuáles firmó tu competencia.", view: <ContractsMock /> },
  { id: "asistente", label: "Asistente", icon: BotMessageSquareIcon, caption: "Pregunta en tus palabras; responde con tus datos.", view: <AssistantMock /> },
  { id: "briefing", label: "Briefing", icon: FileTextIcon, caption: "Un resumen semanal listo para leer o imprimir.", view: <BriefingMock /> },
] as const;

/** Tabbed tour of the app's main screens, each one a fixed-data mock-up with a one-line caption. */
export function ProductTour() {
  return (
    <Tabs defaultValue="radar" className="mt-8 gap-4">
      <TabsList variant="line" aria-label="Pantallas de la app" className="w-full justify-start overflow-x-auto">
        {TABS.map(({ id, label, icon: Icon }) => (
          <TabsTrigger key={id} value={id} className="flex-none px-2 py-1.5 text-sm sm:px-3 sm:text-base">
            <Icon aria-hidden="true" />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {TABS.map(({ id, caption, view }) => (
        <TabsContent key={id} value={id} className="flex flex-col gap-3">
          <p className="text-base font-medium">{caption}</p>
          {view}
        </TabsContent>
      ))}
    </Tabs>
  );
}
