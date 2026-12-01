"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DecimalField } from "@/components/reui/form-fields";
import { Button } from "@/components/ui/button";
import type { Contracts } from "@/contracts/pricing-admin";
import { costStructureSchema, type CostConcept, type CostStructure } from "@/core/pricing/cost-structure";
import { postCosts } from "./admin-api";
import { CONCEPT_LABELS } from "./admin-labels";

const UNIT_LABELS = { USC_LB_EXC: "USc/lb de excelso", COP_CARGA: "pesos por carga", COP_KG_PERG: "pesos por kg de pergamino" };

const isPercent = ({ concept, cost }: CostConcept) => (cost ? cost.mode === "PCT" : concept === "COMMISSION");

const unitOf = (item: CostConcept) => {
  if (isPercent(item)) return "% del ingreso bruto";
  return item.cost?.mode === "FIXED" ? UNIT_LABELS[item.cost.unit] : UNIT_LABELS.USC_LB_EXC;
};

const rulesOf = (item: CostConcept) => {
  if (isPercent(item)) return { decimals: 2 };
  return item.cost?.mode === "FIXED" && item.cost.unit !== "USC_LB_EXC" ? { integer: true } : { decimals: 4 };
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
  const save = useMutation({ mutationFn: postCosts, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pricing.admin"] }) });
  const { concepts } = costs.value;
  const toStructure = ({ values, margin }: { values: string[]; margin: string }) =>
    ({
      concepts: concepts.map((item, index) => withValue(item, values[index] ?? "")),
      marginPct: margin || null,
    }) satisfies Record<keyof CostStructure, unknown>;

  const form = useForm({
    defaultValues: { values: concepts.map((c) => c.cost?.value ?? ""), margin: costs.value.marginPct ?? "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: ({ value }) => {
        const issues = costStructureSchema.safeParse(toStructure(value)).error?.issues;
        if (!issues) return undefined;
        const fields = issues.map((i) => [i.path[0] === "marginPct" ? "margin" : `values[${String(i.path[1])}]`, { message: i.message }]);
        return { fields: Object.fromEntries(fields) };
      },
    },
    onSubmit: ({ value }) => save.mutate(costStructureSchema.parse(toStructure(value))),
  });

  return (
    <form
      noValidate
      aria-label="Estructura de costos"
      className="flex max-w-xl flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <h2 className="text-lg font-semibold">Estructura de costos (versión {costs.version})</h2>
      {concepts.map((item, index) => (
        <form.Field key={`${item.concept}-${index}`} name={`values[${index}]`}>
          {(field) => (
            <DecimalField field={field} label={`${CONCEPT_LABELS[item.concept]} (${unitOf(item)})`} placeholder="Pendiente" required={false} {...rulesOf(item)} />
          )}
        </form.Field>
      ))}
      <form.Field name="margin">
        {(field) => <DecimalField field={field} label="Margen mínimo (% del ingreso bruto)" placeholder="Pendiente" required={null} decimals={2} />}
      </form.Field>
      {save.error && (
        <p role="alert" className="text-sm text-destructive">
          {save.error.message}
        </p>
      )}
      {save.data && <p role="status">Costos guardados (versión {save.data.version}).</p>}
      <Button type="submit" className="self-start" disabled={save.isPending}>
        Guardar costos
      </Button>
    </form>
  );
}
