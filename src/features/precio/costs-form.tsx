"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Contracts } from "@/contracts/pricing-admin";
import { costStructureSchema, type CostConcept, type CostStructure } from "@/core/pricing/cost-structure";
import { postCosts } from "./admin-api";
import { CONCEPT_LABELS } from "./admin-labels";

const UNIT_LABELS = { USC_LB_EXC: "USc/lb de excelso", COP_CARGA: "pesos por carga", COP_KG_PERG: "pesos por kg de pergamino" };

const unitOf = ({ concept, cost }: CostConcept) => {
  if (cost?.mode === "FIXED") return UNIT_LABELS[cost.unit];
  return cost?.mode === "PCT" || concept === "COMMISSION" ? "% del ingreso bruto" : UNIT_LABELS.USC_LB_EXC;
};

/** A blank value is pending: no band is published until commission and margin are set. */
const withValue = (item: CostConcept, value: string) => {
  if (!value) return { ...item, cost: null };
  if (item.cost) return { ...item, cost: { ...item.cost, value } };
  return { ...item, cost: item.concept === "COMMISSION" ? { mode: "PCT", value } : { mode: "FIXED", value, unit: "USC_LB_EXC" } };
};

// shortcut: concepts, units and what they apply to are the DEC-04 list; add an editor when the client needs others.
export function CostsForm({ costs }: { costs: Contracts["costs"] }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState(() => costs.value.concepts.map((c) => c.cost?.value ?? ""));
  const [margin, setMargin] = useState(costs.value.marginPct ?? "");
  const [issue, setIssue] = useState<string | null>(null);
  const save = useMutation({ mutationFn: postCosts, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pricing.admin"] }) });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = costStructureSchema.safeParse({
      concepts: costs.value.concepts.map((item, index) => withValue(item, (values[index] ?? "").trim())),
      marginPct: margin.trim() || null,
    } satisfies Record<keyof CostStructure, unknown>);
    setIssue(parsed.success ? null : (parsed.error.issues[0]?.message ?? "Datos no válidos"));
    if (parsed.success) save.mutate(parsed.data);
  }

  return (
    <form noValidate aria-label="Estructura de costos" className="flex max-w-xl flex-col gap-3" onSubmit={onSubmit}>
      <h2 className="text-lg font-semibold">Estructura de costos (versión {costs.version})</h2>
      {costs.value.concepts.map((item, index) => (
        <Field key={`${item.concept}-${index}`}>
          <FieldLabel htmlFor={`cost-${index}`}>
            {CONCEPT_LABELS[item.concept]} ({unitOf(item)})
          </FieldLabel>
          <Input
            id={`cost-${index}`}
            inputMode="decimal"
            placeholder="Pendiente"
            value={values[index]}
            onChange={(event) => setValues((current) => current.map((v, i) => (i === index ? event.target.value : v)))}
          />
        </Field>
      ))}
      <Field>
        <FieldLabel htmlFor="cost-margin">Margen mínimo (% del ingreso bruto)</FieldLabel>
        <Input id="cost-margin" inputMode="decimal" placeholder="Pendiente" value={margin} onChange={(event) => setMargin(event.target.value)} />
      </Field>
      {(issue ?? save.error?.message) && (
        <p role="alert" className="text-sm text-destructive">
          {issue ?? save.error?.message}
        </p>
      )}
      {save.data && <p role="status">Costos guardados (versión {save.data.version}).</p>}
      <Button type="submit" className="self-start" disabled={save.isPending}>
        Guardar costos
      </Button>
    </form>
  );
}
