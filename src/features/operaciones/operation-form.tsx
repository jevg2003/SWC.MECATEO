"use client";

import { revalidateLogic, useForm, type AnyFieldApi } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useId } from "react";
import type { z } from "zod";
import { DateField, TextField, useFieldMeta } from "@/components/reui/form-fields";
import { FormIssues } from "@/components/reui/form-issues";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { operationInputSchema, type Operation, type OperationInput } from "@/contracts/operations";
import { CURRENCIES, OPERATION_TYPES, PRICE_UNITS, SALE_TYPES, UNITS } from "@/core/operations/import-row";
import { bogotaDateKey } from "@/core/time/bogota";
import { createOperation, updateOperation } from "./api";

interface Option {
  value: string;
  label: string;
}
const options = (values: readonly string[]): Option[] => values.map((value) => ({ value, label: value }));

function SelectField({ field, label, items }: { field: AnyFieldApi; label: string; items: Option[] }) {
  const id = useId();
  const invalid = !field.state.meta.isValid;
  const { required } = useFieldMeta(field);
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={items} value={(field.state.value as string) || null} onValueChange={(value) => field.handleChange(String(value ?? ""))}>
        <SelectTrigger id={id} className="w-full" aria-required={required || undefined} aria-invalid={invalid || undefined} onBlur={field.handleBlur}>
          <SelectValue placeholder="Seleccione" />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {invalid && <FieldError errors={field.state.meta.errors} />}
    </Field>
  );
}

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

  const text = (name: keyof OperationInput, label: string, decimal = false, hint?: string) => (
    <form.Field name={name}>
      {(field) => <TextField field={field} label={label} inputMode={decimal ? "decimal" : undefined} hint={hint} />}
    </form.Field>
  );
  const select = (name: keyof OperationInput, label: string, items: Option[]) => (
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
        {text("cantidad", "Cantidad", true, "Con punto decimal, máximo 3 decimales")}
        {select("unidad", "Unidad", options(UNITS))}
        {text("factor_rendimiento", "Factor de rendimiento", true, "Vacío: FR base vigente")}
        {text("precio_unitario", "Precio unitario", true, "Con punto decimal, sin puntos de miles")}
        {select("moneda", "Moneda", options(CURRENCIES))}
        {select("unidad_precio", "Unidad del precio", options(PRICE_UNITS))}
        {text("contraparte", "Contraparte")}
        <form.Subscribe selector={(state) => [state.values.tipo_operacion, state.values.tipo_venta] as const}>
          {([type, saleType]) =>
            type === "VENTA" && (
              <>
                {select("tipo_venta", "Tipo de venta", options(SALE_TYPES))}
                {saleType === "INTERNACIONAL" && (
                  <>
                    {text("bolsa_usc_lb", "Bolsa (USc/lb)", true)}
                    {text("diferencial_usc_lb", "Diferencial (USc/lb)", true, "Puede ser negativo")}
                    {text("trm", "TRM", true, "Vacía: TRM vigente en la fecha")}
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
          Guardar operación
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
