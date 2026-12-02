"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { z } from "zod";
import { DateField, DecimalField, SelectField, TextField, type Choice } from "@/components/reui/form-fields";
import { Badge } from "@/components/reui/badge";
import { AsideLayout } from "@/components/layouts/aside-layout";
import { PageHeader } from "@/components/shell/page-header";
import { RegionEmpty } from "@/components/states/region-empty";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  addCompetitorInput,
  addPriceInput,
  competitionOutput,
  competitorIdOutput,
  COMPETITION_UNITS,
  COMPETITOR_KINDS,
  CONFIDENCES,
  type Competition,
  type Competitor,
} from "@/contracts/competition";
import { bogotaDateKey } from "@/core/time/bogota";
import { fetchCatalog } from "@/features/configuracion/api";
import { fetchJson } from "@/features/mercado/api";

const QUERY_KEY = ["competition.list"];
const options = (values: readonly string[]): Choice[] => values.map((value) => ({ value, label: value }));
const send = (path: "" | "/competitors", method: "POST" | "PATCH", body: unknown) =>
  fetchJson(`/api/competition${path}`, competitorIdOutput, { method, body: JSON.stringify(body) });
const money = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

export function CompetenciaView({ isAdmin }: { isAdmin: boolean }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: () => fetchJson("/api/competition", competitionOutput), retry: false });
  const catalog = useQuery({ queryKey: ["catalog.list"], queryFn: fetchCatalog });
  const refresh = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });
  const toggle = useMutation({ mutationFn: (body: { id: string; active: boolean }) => send("/competitors", "PATCH", body), onSettled: refresh });

  if (query.isError) return <p role="alert" className="text-sm text-destructive">No se pudo cargar la competencia.</p>;
  if (!query.data) return <p className="text-sm text-muted-foreground">Cargando competencia…</p>;
  const typeName = (code: string) => catalog.data?.coffeeTypes.find((t) => t.code === code)?.name ?? code;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <PageHeader title="Competencia" description="A cuánto compran los demás compradores de su zona, con la fecha y la fuente de cada dato." />
      <AsideLayout
        asideWidth={360}
        main={
          <>
            <CompetitorList data={query.data} typeName={typeName} onToggle={isAdmin ? (body) => toggle.mutate(body) : undefined} />
            {toggle.error && <p role="alert" className="text-sm text-destructive">{toggle.error.message}</p>}
          </>
        }
        aside={
          <div className="flex flex-col gap-4">
            <PriceForm
              isAdmin={isAdmin}
              competitors={query.data.competitors.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))}
              coffeeTypes={(catalog.data?.coffeeTypes ?? []).filter((t) => t.active && t.enabled).map((t) => ({ value: t.code, label: t.name }))}
              onSaved={refresh}
            />
            {isAdmin && <CompetitorForm onSaved={refresh} />}
          </div>
        }
      />
    </div>
  );
}

export function CompetitorList({
  data,
  typeName,
  onToggle,
}: {
  data: Competition;
  typeName: (code: string) => string;
  onToggle?: (body: { id: string; active: boolean }) => void;
}) {
  if (data.competitors.length === 0) return <RegionEmpty title="Sin competidores" description="El Administrador agrega los competidores de la empresa." />;
  if (data.coverage.withData === 0) {
    return (
      <section data-tour="competencia.lista" className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-1 rounded-[10px] border bg-card p-[18px]">
          <p className="font-semibold">Todavía no hay precios de competidores</p>
          <p className="text-sm text-muted-foreground">Los precios de Almacafé (FNC) por ciudad se capturan solos cada día hábil, a partir de hoy. Los de otras compradoras no tienen fuente pública: regístrelos en el formulario de la derecha con el competidor, el precio por carga, la fecha y de dónde sacó el dato.</p>
        </div>
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">{data.competitors.length} competidores registrados</summary>
          <ul aria-label="Competidores" className="mt-2 flex flex-col gap-1">
            {data.competitors.map((item: Competitor) => (
              <li key={item.id}>
                {item.name}
                {item.region ? ` · ${item.region}` : ""}
              </li>
            ))}
          </ul>
        </details>
      </section>
    );
  }
  return (
    <section data-tour="competencia.lista" className="flex min-w-0 flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Datos vigentes para {data.coverage.withData} de {data.coverage.total} competidores. Un dato de más de 7 días está desactualizado. Nada se captura automáticamente.
      </p>
      <ul aria-label="Competidores" className="flex flex-col divide-y divide-divider border-y border-divider">
        {data.competitors.map((item: Competitor) => (
          <li key={item.id} className="flex min-w-0 flex-col gap-1 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1 text-sm font-medium break-words">
                {item.url ? (
                  <a href={item.url} target="_blank" rel="noreferrer" className="underline">{item.name}</a>
                ) : (
                  item.name
                )}
                <span className="font-normal text-muted-foreground"> · {item.kind}{item.region ? ` · ${item.region}` : ""}{item.active ? "" : " · inactivo"}</span>
              </span>
              {onToggle && (
                <Button variant="outline" size="sm" aria-label={`${item.active ? "Desactivar" : "Activar"} ${item.name}`} onClick={() => onToggle({ id: item.id, active: !item.active })}>
                  {item.active ? "Desactivar" : "Activar"}
                </Button>
              )}
            </div>
            {item.prices.length === 0 && <p className="text-sm text-muted-foreground">sin dato disponible</p>}
            {item.prices.map((row) => (
              <p key={`${row.coffeeType}|${row.point}`} className="flex flex-wrap items-center gap-2 text-sm">
                <span>
                  ${money.format(Number(row.price))} por {row.unit.toLowerCase()} · {typeName(row.coffeeType)}
                  {row.point ? ` · ${row.point}` : ""}
                  {row.fr ? ` · FR ${row.fr}` : ""} · {row.date}
                </span>
                <Badge variant={row.origin === "AUTO" ? "primary-light" : "invert-light"}>{row.origin}</Badge>
                <Badge variant="invert-light">{row.confidence}</Badge>
                {row.stale && <Badge variant="warning-light">Desactualizado</Badge>}
                {row.sourceUrl ? (
                  <a href={row.sourceUrl} target="_blank" rel="noreferrer" className="text-xs underline">Fuente</a>
                ) : (
                  <span className="text-xs text-muted-foreground">reportado por {row.enteredBy}</span>
                )}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

interface PriceFormProps {
  isAdmin: boolean;
  competitors: Choice[];
  coffeeTypes: Choice[];
  onSaved: () => void;
}

function PriceForm({ isAdmin, competitors, coffeeTypes, onSaved }: PriceFormProps) {
  const [today] = useState(() => bogotaDateKey(new Date()));
  const save = useMutation({ mutationFn: (body: unknown) => send("", "POST", body), onSuccess: () => (form.reset(), onSaved()) });
  const form = useForm({
    defaultValues: {
      competitorId: "",
      date: today,
      point: "",
      coffeeType: "",
      price: "",
      unit: "CARGA",
      fr: "",
      sourceUrl: "",
      confidence: "reportado",
    } as z.input<typeof addPriceInput>,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: addPriceInput },
    onSubmit: ({ value }) => save.mutate(addPriceInput.parse(value)),
  });

  return (
    <form
      noValidate
      aria-label="Registrar precio de competencia"
      data-tour="competencia.registrar"
      className="flex flex-col gap-3.5 rounded-[10px] border bg-card p-[18px]"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <h2 className="text-base font-semibold">Registrar un precio</h2>
      <FieldGroup className="grid gap-3 sm:grid-cols-2">
        <form.Field name="competitorId">{(field) => <SelectField field={field} schema={addPriceInput} label="Competidor" items={competitors} />}</form.Field>
        <form.Field name="date">{(field) => <DateField field={field} schema={addPriceInput} label="Fecha del dato" />}</form.Field>
        <form.Field name="coffeeType">{(field) => <SelectField field={field} schema={addPriceInput} label="Tipo de café" items={coffeeTypes} />}</form.Field>
        <form.Field name="price">{(field) => <DecimalField field={field} schema={addPriceInput} label="Precio (COP)" decimals={2} />}</form.Field>
        <form.Field name="unit">{(field) => <SelectField field={field} schema={addPriceInput} label="Unidad" items={options(COMPETITION_UNITS)} />}</form.Field>
        <form.Field name="fr">{(field) => <DecimalField field={field} schema={addPriceInput} label="Factor de rendimiento" decimals={2} />}</form.Field>
        <form.Field name="point">{(field) => <TextField field={field} schema={addPriceInput} label="Punto o ciudad" />}</form.Field>
        <form.Field name="sourceUrl">{(field) => <TextField field={field} schema={addPriceInput} label="Dirección de la fuente" type="url" />}</form.Field>
        {isAdmin && <form.Field name="confidence">{(field) => <SelectField field={field} schema={addPriceInput} label="Confianza" items={options(CONFIDENCES)} />}</form.Field>}
      </FieldGroup>
      {save.error && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
      <Button type="submit" className="w-full" disabled={save.isPending}>Guardar precio</Button>
    </form>
  );
}

function CompetitorForm({ onSaved }: { onSaved: () => void }) {
  const save = useMutation({ mutationFn: (body: unknown) => send("/competitors", "POST", body), onSuccess: () => (form.reset(), onSaved()) });
  const form = useForm({
    defaultValues: { name: "", kind: "" as z.input<typeof addCompetitorInput>["kind"], url: "", region: "" } as z.input<typeof addCompetitorInput>,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: addCompetitorInput },
    onSubmit: ({ value }) => save.mutate(addCompetitorInput.parse(value)),
  });

  return (
    <form
      noValidate
      aria-label="Agregar competidor"
      className="flex flex-col gap-3.5 rounded-[10px] border bg-card p-[18px]"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <h2 className="text-base font-semibold">Agregar competidor</h2>
      <FieldGroup className="grid gap-3 sm:grid-cols-2">
        <form.Field name="name">{(field) => <TextField field={field} schema={addCompetitorInput} label="Nombre" />}</form.Field>
        <form.Field name="kind">{(field) => <SelectField field={field} schema={addCompetitorInput} label="Tipo" items={options(COMPETITOR_KINDS)} />}</form.Field>
        <form.Field name="url">{(field) => <TextField field={field} schema={addCompetitorInput} label="Sitio web" type="url" />}</form.Field>
        <form.Field name="region">{(field) => <TextField field={field} schema={addCompetitorInput} label="Región" />}</form.Field>
      </FieldGroup>
      {save.error && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
      <Button type="submit" variant="outline" className="w-full" disabled={save.isPending}>Agregar</Button>
    </form>
  );
}
