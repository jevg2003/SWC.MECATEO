"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { DateField, DecimalField } from "@/components/reui/form-fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldDescription, FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { dailyQuotesInput, type DailyQuotesFormValues, type QuoteWarning } from "@/contracts/shared/market";
import { bogotaDateKey } from "@/core/time/bogota";
import { ApiError, postDailyQuotes } from "./api";

const FNC_PUBLIC_URL = "https://federaciondecafeteros.org/wp/estadisticas-cafeteras/";

const FIELDS = [
  { name: "fncFr94", label: "Precio interno FNC FR 94", hint: "COP por carga de 125 kg", decimals: 2 },
  { name: "kcClose", label: "Cierre contrato C", hint: "Centavos de dólar por libra (USc/lb), con coma decimal", decimals: 2 },
  { name: "pasilla", label: "Precio de la pasilla", hint: "COP por kg", decimals: 2 },
] as const;

/** Manual daily FNC form (DEC-06). Only rendered for ADMIN or a USER with loads_daily_price. */
export function DailyQuotesForm() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<{ values: DailyQuotesFormValues; warnings: QuoteWarning[] } | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [today] = useState(() => bogotaDateKey(new Date()));

  const mutation = useMutation({
    mutationFn: postDailyQuotes,
    onSuccess: (result, values) => {
      if (result.status === "NEEDS_CONFIRMATION") return setPending({ values, warnings: result.warnings });
      setPending(null);
      setSaved(`Precios del ${result.valueDate} guardados.`);
      void queryClient.invalidateQueries({ queryKey: ["market.snapshot"] });
    },
  });
  const refused = mutation.error instanceof ApiError ? mutation.error.fields : undefined;

  const form = useForm({
    defaultValues: { valueDate: today, fncFr94: "", kcClose: "", pasilla: "", confirm: false } as DailyQuotesFormValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: dailyQuotesInput },
    onSubmit: ({ value }) => {
      setSaved(null);
      setPending(null);
      mutation.mutate({ ...dailyQuotesInput.parse(value), confirm: false });
    },
  });

  return (
    <form
      noValidate
      aria-label="Cargar precio diario FNC"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FieldSet>
        <FieldLegend className="sr-only">Precio diario FNC</FieldLegend>
        <FieldDescription>
          Copie los datos de la{" "}
          <a href={FNC_PUBLIC_URL} target="_blank" rel="noreferrer" className="underline">
            página pública de la Federación Nacional de Cafeteros
          </a>
          . Se guarda quién los cargó y cuándo.
        </FieldDescription>
        <FieldGroup>
          {/* The warnings were about the values as sent: any edit discards them. */}
          <form.Field name="valueDate" listeners={{ onChange: () => setPending(null) }}>
            {(field) => (
              <DateField field={field} label="Fecha valor" hint="Día al que corresponden los precios" extraError={refused?.valueDate?.[0]} />
            )}
          </form.Field>
          {FIELDS.map(({ name, label, hint, decimals }) => (
            <form.Field key={name} name={name} listeners={{ onChange: () => setPending(null) }}>
              {(field) => <DecimalField field={field} label={label} hint={hint} decimals={decimals} extraError={refused?.[name]?.[0]} />}
            </form.Field>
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
      {mutation.error && !refused && (
        <p role="alert" className="text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm text-muted-foreground">
          {saved}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={mutation.isPending}>
        {mutation.isPending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
