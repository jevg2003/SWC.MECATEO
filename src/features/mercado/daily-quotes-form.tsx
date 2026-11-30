"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { dailyQuotesInput, type DailyQuotesFormValues, type QuoteWarning } from "@/contracts/shared/market";
import { bogotaDateKey } from "@/core/time/bogota";
import { ApiError, postDailyQuotes } from "./api";

const FNC_PUBLIC_URL = "https://federaciondecafeteros.org/wp/estadisticas-cafeteras/";

type FieldName = "valueDate" | "fncFr94" | "kcClose" | "pasilla";
const FIELDS: { name: FieldName; label: string; hint: string; type: "date" | "text" }[] = [
  { name: "valueDate", label: "Fecha valor", hint: "Día al que corresponden los precios", type: "date" },
  { name: "fncFr94", label: "Precio interno FNC FR 94", hint: "COP por carga de 125 kg, sin puntos de miles", type: "text" },
  { name: "kcClose", label: "Cierre contrato C", hint: "Centavos de dólar por libra (USc/lb), con punto decimal", type: "text" },
  { name: "pasilla", label: "Precio de la pasilla", hint: "COP por kg", type: "text" },
];

/** Manual daily FNC form (DEC-06). Only rendered for ADMIN or a USER with loads_daily_price. */
export function DailyQuotesForm() {
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<Partial<Record<FieldName, string[]>>>({});
  const [pending, setPending] = useState<{ values: DailyQuotesFormValues; warnings: QuoteWarning[] } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: postDailyQuotes,
    onSuccess: (result, values) => {
      if (result.status === "NEEDS_CONFIRMATION") return setPending({ values, warnings: result.warnings });
      setPending(null);
      setSaved(`Precios del ${result.valueDate} guardados.`);
      void queryClient.invalidateQueries({ queryKey: ["market.snapshot"] });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fields) setErrors(error.fields);
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(null);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = dailyQuotesInput.safeParse({ ...form, confirm: false });
    if (!parsed.success) return setErrors(z.flattenError(parsed.error).fieldErrors);
    setErrors({});
    setPending(null);
    mutation.mutate({ ...parsed.data, confirm: false });
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Cargar precio diario FNC" className="flex max-w-xl flex-col gap-4">
      <FieldSet>
        <FieldLegend>Precio diario FNC</FieldLegend>
        <FieldDescription>
          Copie los datos de la{" "}
          <a href={FNC_PUBLIC_URL} target="_blank" rel="noreferrer" className="underline">
            página pública de la Federación Nacional de Cafeteros
          </a>
          . Se guarda quién los cargó y cuándo.
        </FieldDescription>
        <FieldGroup>
          {FIELDS.map((field) => (
            <Field key={field.name} data-invalid={Boolean(errors[field.name])}>
              <FieldLabel htmlFor={`daily-${field.name}`}>{field.label}</FieldLabel>
              <Input
                id={`daily-${field.name}`}
                name={field.name}
                type={field.type}
                inputMode={field.type === "text" ? "decimal" : undefined}
                defaultValue={field.name === "valueDate" ? bogotaDateKey(new Date()) : undefined}
                aria-invalid={Boolean(errors[field.name])}
              />
              <FieldDescription>{field.hint}</FieldDescription>
              {errors[field.name] && <FieldError>{errors[field.name]?.[0]}</FieldError>}
            </Field>
          ))}
        </FieldGroup>
      </FieldSet>

      {pending && (
        <Alert>
          <AlertTitle>Revise antes de guardar</AlertTitle>
          <AlertDescription>
            <ul className="list-disc ps-4">
              {pending.warnings.map((warning) => (
                <li key={warning.message}>{warning.message}</li>
              ))}
            </ul>
            <Button type="button" size="sm" className="mt-2" disabled={mutation.isPending} onClick={() => mutation.mutate({ ...pending.values, confirm: true })}>
              Confirmar y guardar
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {mutation.error && !(mutation.error instanceof ApiError && mutation.error.fields) && (
        <p role="alert" className="text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm text-muted-foreground">
          {saved}
        </p>
      )}

      <Button type="submit" className="self-start" disabled={mutation.isPending}>
        Guardar
      </Button>
    </form>
  );
}
