"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import type { z } from "zod";
import type { NumericRules } from "@/components/forms/numeric-input";
import { DateField, DecimalField, SelectField, TextField, type Choice } from "@/components/reui/form-fields";
import { FormIssues } from "@/components/reui/form-issues";
import { Button } from "@/components/ui/button";
import { operationInputSchema, type Operation, type OperationInput } from "@/contracts/operations";
import { CURRENCIES, OPERATION_TYPES, PRICE_UNITS, SALE_TYPES, UNITS } from "@/core/operations/import-row";
import { bogotaDateKey } from "@/core/time/bogota";
import { createOperation, updateOperation } from "./api";

const options = (values: readonly string[]): Choice[] => values.map((value) => ({ value, label: value }));

/** The values as typed; the schema narrows the choices on save. */
function valuesOf(operation: Operation | null): z.input<typeof operationInputSchema> {
  return {
    id_externo: operation?.externalId ?? "",
    fecha: operation?.date ?? bogotaDateKey(new Date()),
    tipo_operacion: operation?.operationType ?? "COMPRA",
    tipo_cafe: operation?.coffeeType ?? "",
    cantidad: operation?.quantity ?? "",
    unidad: operation?.unit ?? "CARGA",
    // A factor taken from the base stays empty, so the edit does not turn it into a typed one.
    factor_rendimiento: operation?.frSource === "row" ? operation.fr : "",
    precio_unitario: operation?.unitPrice ?? "",
    moneda: operation?.currency ?? "COP",
    unidad_precio: operation?.priceUnit ?? "CARGA",
    contraparte: operation?.counterparty ?? "",
    tipo_venta: operation?.saleType ?? "",
    bolsa_usc_lb: operation?.kcUscLb ?? "",
    diferencial_usc_lb: operation?.differentialUscLb ?? "",
    trm: operation?.trm ?? "",
    documento_soporte: operation?.supportDocument ?? "",
    observaciones: operation?.notes ?? "",
    puntaje_taza: operation?.cupScore ?? "",
  } as z.input<typeof operationInputSchema>;
}

interface Props {
  operation: Operation | null;
  coffeeTypes: { code: string; name: string; active: boolean }[];
  onSaved: (message: string) => void;
  onCancel: () => void;
}

/** Manual purchase or sale: the same field names and schema as a row of the import template (DEC-07). */
export function OperationForm({ operation, coffeeTypes, onSaved, onCancel }: Props) {
  const save = useMutation({
    mutationFn: (input: OperationInput) => (operation ? updateOperation(operation.id, input) : createOperation(input)),
    onSuccess: (result) => onSaved(["Operación guardada.", ...result.warnings.map((w) => w.reason)].join(" ")),
  });
  const form = useForm({
    defaultValues: valuesOf(operation),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: operationInputSchema },
    onSubmit: ({ value }) => save.mutate(operationInputSchema.parse(value)),
  });
  const types = coffeeTypes.filter((t) => t.active || t.code === operation?.coffeeType).map((t) => ({ value: t.code, label: t.name }));

  const text = (name: keyof OperationInput, label: string) => (
    <form.Field name={name}>{(field) => <TextField field={field} label={label} />}</form.Field>
  );
  const number = (name: keyof OperationInput, label: string, rules: NumericRules, hint?: string) => (
    <form.Field name={name}>{(field) => <DecimalField field={field} label={label} hint={hint} {...rules} />}</form.Field>
  );
  const select = (name: keyof OperationInput, label: string, items: Choice[]) => (
    <form.Field name={name}>{(field) => <SelectField field={field} label={label} items={items} />}</form.Field>
  );

  return (
    <form
      noValidate
      aria-label={operation ? `Editar operación ${operation.id}` : "Nueva operación"}
      className="flex flex-col gap-3 rounded-lg border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <form.Field name="fecha">{(field) => <DateField field={field} label="Fecha" />}</form.Field>
        <form.Field
          name="tipo_operacion"
          listeners={{
            onChange: ({ value }) => {
              if (value !== "COMPRA") return;
              for (const name of ["tipo_venta", "bolsa_usc_lb", "diferencial_usc_lb", "trm"] as const) form.setFieldValue(name, "");
            },
          }}
        >
          {(field) => <SelectField field={field} label="Tipo de operación" items={options(OPERATION_TYPES)} />}
        </form.Field>
        {select("tipo_cafe", "Tipo de café", types)}
        {number("cantidad", "Cantidad", { decimals: 3 }, "Máximo 3 decimales")}
        {select("unidad", "Unidad", options(UNITS))}
        {number("factor_rendimiento", "Factor de rendimiento", { decimals: 2 }, "Vacío: FR base vigente")}
        {/* Pesos have no cents here; a dollar price does. */}
        <form.Subscribe selector={(state) => state.values.moneda}>
          {(currency) => number("precio_unitario", "Precio unitario", currency === "COP" ? { integer: true } : { decimals: 4 })}
        </form.Subscribe>
        {select("moneda", "Moneda", options(CURRENCIES))}
        {select("unidad_precio", "Unidad del precio", options(PRICE_UNITS))}
        {text("contraparte", "Contraparte")}
        {number("puntaje_taza", "Puntaje de taza", { decimals: 2 }, "De 0 a 100")}
        <form.Subscribe selector={(state) => [state.values.tipo_operacion, state.values.tipo_venta] as const}>
          {([type, saleType]) =>
            type === "VENTA" && (
              <>
                <form.Field
                  name="tipo_venta"
                  listeners={{
                    // The international figures are hidden for a national sale: do not send them.
                    onChange: ({ value }) => {
                      if (value === "INTERNACIONAL") return;
                      for (const name of ["bolsa_usc_lb", "diferencial_usc_lb", "trm"] as const) form.setFieldValue(name, "");
                    },
                  }}
                >
                  {(field) => <SelectField field={field} label="Tipo de venta" items={options(SALE_TYPES)} />}
                </form.Field>
                {saleType === "INTERNACIONAL" && (
                  <>
                    {number("bolsa_usc_lb", "Bolsa (USc/lb)", { decimals: 4 })}
                    {number("diferencial_usc_lb", "Diferencial (USc/lb)", { decimals: 4, negative: true }, "Puede ser negativo")}
                    {number("trm", "TRM", { decimals: 2 }, "Vacía: TRM vigente en la fecha")}
                  </>
                )}
              </>
            )
          }
        </form.Subscribe>
        {text("id_externo", "Identificador externo")}
        {text("documento_soporte", "Documento soporte")}
        {text("observaciones", "Observaciones")}
      </div>
      <FormIssues form={form} schema={operationInputSchema} />
      {save.error && (
        <p role="alert" className="text-sm text-destructive">
          {save.error.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Guardando…" : "Guardar operación"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
