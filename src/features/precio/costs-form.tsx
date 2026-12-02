"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DecimalField } from "@/components/reui/form-fields";
import { Button } from "@/components/ui/button";
import type { Contracts } from "@/contracts/pricing-admin";
import { costStructureSchema } from "@/core/pricing/cost-structure";
import { postCosts } from "./admin-api";
import { CONCEPT_LABELS } from "./admin-labels";
import { costIssues, formConcepts, rulesOf, toStructure, unitOf } from "./cost-fields";

// shortcut: concepts, units and what they apply to are the DEC-04 list; add an editor when the client needs others.
export function CostsForm({ costs }: { costs: Contracts["costs"] }) {
  const queryClient = useQueryClient();
  const save = useMutation({ mutationFn: postCosts, onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pricing.admin"] }) });
  const concepts = formConcepts(costs.value);

  const form = useForm({
    defaultValues: { values: concepts.map((c) => c.cost?.value ?? ""), margin: costs.value.marginPct ?? "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: ({ value }) => {
        const fields = costIssues(concepts, value.values, value.margin, { value: (index) => `values[${index}]`, margin: "margin" });
        return fields.length === 0 ? undefined : { fields: Object.fromEntries(fields) };
      },
    },
    onSubmit: ({ value }) => save.mutate(costStructureSchema.parse(toStructure(concepts, value.values, value.margin))),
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
            <DecimalField field={field} label={`${CONCEPT_LABELS[item.concept]} (${unitOf(item)})`} placeholder={item.concept === "CERTIFICATION" ? "No aplica" : "Pendiente"} required={false} {...rulesOf(item)} />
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
