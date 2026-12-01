"use client";

import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { NumericRules } from "@/components/forms/numeric-input";
import { CheckboxField, DateField, DecimalField, RadioField, TextField } from "@/components/reui/form-fields";
import { Button } from "@/components/ui/button";
import type { Contracts } from "@/contracts/pricing-admin";
import type { CostConcept, CostStructure } from "@/core/pricing/cost-structure";
import { saleContractSchema, type SaleContract } from "@/core/pricing/sale-contract";
import { postContract, postPreview } from "./admin-api";
import { CONCEPT_LABELS, ResultSummary } from "./admin-labels";
import { fetchBandOptions } from "./api";
import { costIssues, formConcepts, rulesOf, toStructure, unitOf } from "./cost-fields";

const EMPTY = {
  name: "",
  coffeeType: "pergamino_seco",
  variant: "INTL_EXCHANGE_PLUS_DIFF",
  differential: "",
  reference: "FOB",
  kcSource: "CLOSE_OF_DAY",
  kcValue: "",
  kcFixedOn: "",
  trmSource: "OF_DAY",
  trmValue: "",
  trmFixedOn: "",
  adjustmentMode: "COP_CARGA",
  adjustmentValue: "0",
  fixedPrice: "",
  pasilla: "FNC_PRICE",
  pasillaOwnPriceCopKg: "",
  counterparty: "",
  costMargin: "",
};
type TextName = keyof typeof EMPTY;
type Draft = typeof EMPTY & {
  active: boolean;
  isReference: boolean;
  ownCosts: boolean;
  /** Concepts of the own structure and their values, by position. */
  costConcepts: CostConcept[];
  costValues: string[];
};
const NEW: Draft = { ...EMPTY, active: false, isReference: false, ownCosts: false, costConcepts: [], costValues: [] };

/** Draft fields of a cost structure: the contract's own one, or a copy of the company's to start from. */
function costDraft(structure: CostStructure) {
  const costConcepts = formConcepts(structure);
  return { costConcepts, costValues: costConcepts.map((c) => c.cost?.value ?? ""), costMargin: structure.marginPct ?? "" };
}

const toDraft = ({ formula, ...contract }: SaleContract, companyCosts: CostStructure): Draft => ({
  ...NEW,
  ...costDraft(contract.costs ?? companyCosts),
  ownCosts: contract.costs !== null,
  counterparty: contract.counterparty ?? "",
  name: contract.name,
  coffeeType: contract.coffeeType,
  pasilla: contract.pasilla,
  pasillaOwnPriceCopKg: contract.pasillaOwnPriceCopKg ?? "",
  active: contract.active,
  isReference: contract.isReference,
  variant: formula.variant,
  ...(formula.variant === "INTL_EXCHANGE_PLUS_DIFF" && {
    differential: formula.differential,
    reference: formula.reference,
    kcSource: formula.kc.source,
    ...(formula.kc.source === "FIXED" && { kcValue: formula.kc.value, kcFixedOn: formula.kc.fixedOn }),
    trmSource: formula.trm.source,
    ...(formula.trm.source === "FIXED" && { trmValue: formula.trm.value, trmFixedOn: formula.trm.fixedOn }),
  }),
  ...(formula.variant === "NAT_FNC_DAY" && { adjustmentMode: formula.adjustment.mode, adjustmentValue: formula.adjustment.value }),
  ...(formula.variant === "NAT_FIXED_PRICE" && { fixedPrice: formula.fixedPrice }),
});

/** The schema validates the result: this only gives the draft its shape. */
const toContract = (d: Draft) => ({
  name: d.name,
  coffeeType: d.coffeeType,
  pasilla: d.pasilla,
  pasillaOwnPriceCopKg: d.pasilla === "OWN_PRICE" ? d.pasillaOwnPriceCopKg || null : null,
  active: d.active,
  isReference: d.isReference,
  counterparty: d.counterparty.trim() || null,
  costs: d.ownCosts ? toStructure(d.costConcepts, d.costValues, d.costMargin) : null,
  formula:
    d.variant === "INTL_EXCHANGE_PLUS_DIFF"
      ? {
          variant: d.variant,
          differential: d.differential,
          reference: d.reference,
          kc: d.kcSource === "FIXED" ? { source: "FIXED", value: d.kcValue, fixedOn: d.kcFixedOn } : { source: "CLOSE_OF_DAY" },
          trm: d.trmSource === "FIXED" ? { source: "FIXED", value: d.trmValue, fixedOn: d.trmFixedOn } : { source: "OF_DAY" },
        }
      : d.variant === "NAT_FNC_DAY"
        ? { variant: d.variant, adjustment: { mode: d.adjustmentMode, value: d.adjustmentValue } }
        : { variant: d.variant, fixedPrice: d.fixedPrice },
});

/** Where each issue path of the contract shows in the flat form. */
const FIELD_OF_PATH: Record<string, TextName> = {
  name: "name",
  coffeeType: "coffeeType",
  pasilla: "pasilla",
  pasillaOwnPriceCopKg: "pasillaOwnPriceCopKg",
  "formula.differential": "differential",
  "formula.kc.value": "kcValue",
  "formula.kc.fixedOn": "kcFixedOn",
  "formula.trm.value": "trmValue",
  "formula.trm.fixedOn": "trmFixedOn",
  "formula.adjustment.value": "adjustmentValue",
  "formula.fixedPrice": "fixedPrice",
  counterparty: "counterparty",
};

function validate({ value }: { value: Draft }) {
  const issues = saleContractSchema.safeParse(toContract(value)).error?.issues;
  if (!issues) return undefined;
  const fields = issues
    .filter((i) => i.path[0] !== "costs")
    .map((i) => [FIELD_OF_PATH[i.path.join(".")] ?? i.path.join("."), { message: i.message }] as const);
  const own = value.ownCosts ? costIssues(value.costConcepts, value.costValues, value.costMargin, { value: (i) => `costValues[${i}]`, margin: "costMargin" }) : [];
  return { fields: Object.fromEntries([...fields, ...own]) };
}

export function ContractForm({ contracts, companyCosts }: { contracts: Contracts["contracts"]; companyCosts: CostStructure }) {
  const queryClient = useQueryClient();
  const options = useQuery({ queryKey: ["pricing.options"], queryFn: fetchBandOptions });
  const [contractId, setContractId] = useState<string>();
  const preview = useMutation({ mutationFn: postPreview });
  const save = useMutation({
    mutationFn: (contract: SaleContract) => postContract(contract, contractId),
    onSuccess: (saved) => {
      setContractId(saved.contractId);
      void queryClient.invalidateQueries({ queryKey: ["pricing.admin"] });
    },
  });
  const clearResults = () => {
    preview.reset();
    save.reset();
  };

  const form = useForm({
    defaultValues: NEW,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: validate },
    listeners: { onChange: clearResults },
    onSubmitMeta: { action: "preview" as "preview" | "save" },
    onSubmit: ({ value, meta }) => {
      const contract = saleContractSchema.parse(toContract(value));
      if (meta.action === "save") save.mutate(contract);
      else preview.mutate(contract);
    },
  });
  const draft = useStore(form.store, (state) => state.values);

  function load(next: Draft, id?: string) {
    setContractId(id);
    form.reset(next, { keepDefaultValues: true });
    clearResults();
  }

  const text = (name: TextName, label: string, required = true) => (
    <form.Field name={name}>{(field) => <TextField field={field} label={label} required={required} />}</form.Field>
  );
  const number = (name: TextName, label: string, rules: NumericRules) => (
    <form.Field name={name}>{(field) => <DecimalField field={field} label={label} required {...rules} />}</form.Field>
  );
  const date = (name: TextName, label: string) => (
    <form.Field name={name}>{(field) => <DateField field={field} label={label} required />}</form.Field>
  );
  const radio = (name: TextName, label: string, choices: [string, string][]) => (
    <form.Field name={name}>
      {(field) => <RadioField field={field} label={label} items={choices.map(([value, choice]) => ({ value, label: choice }))} />}
    </form.Field>
  );
  const check = (name: "active" | "isReference", label: string) => (
    <form.Field name={name}>{(field) => <CheckboxField field={field} label={label} />}</form.Field>
  );

  /** The own structure starts as a copy of the company one. */
  function startOwnCosts(on: boolean) {
    if (!on || draft.costConcepts.length > 0) return;
    const start = costDraft(companyCosts);
    form.setFieldValue("costConcepts", start.costConcepts);
    form.setFieldValue("costValues", start.costValues);
    form.setFieldValue("costMargin", start.costMargin);
  }
  const error = save.error ?? preview.error;

  return (
    <form
      noValidate
      aria-label="Contratos de venta"
      className="flex max-w-xl flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit({ action: "preview" });
      }}
    >
      <h2 className="text-lg font-semibold">Contratos de venta</h2>
      <div className="flex flex-wrap gap-2">
        {contracts.map((c) => (
          <Button key={c.contractId} type="button" size="sm" variant={c.contractId === contractId ? "default" : "outline"} onClick={() => load(toDraft(c.value, companyCosts), c.contractId)}>
            {c.value.name} (v{c.version}
            {c.value.active ? ", activo" : ""})
          </Button>
        ))}
        <Button type="button" size="sm" variant="outline" onClick={() => load(NEW)}>
          Nuevo contrato
        </Button>
      </div>
      {text("name", "Nombre")}
      {text("counterparty", "Cliente o contraparte", false)}
      {radio("coffeeType", "Tipo de café del contrato", (options.data?.coffeeTypes ?? []).map((t) => [t.code, t.name]))}
      {radio("variant", "Fórmula de venta", [
        ["INTL_EXCHANGE_PLUS_DIFF", "Internacional: bolsa más diferencial"],
        ["NAT_FNC_DAY", "Nacional: precio FNC del día"],
        ["NAT_FIXED_PRICE", "Nacional: precio fijo"],
      ])}
      {draft.variant === "INTL_EXCHANGE_PLUS_DIFF" && (
        <>
          {number("differential", "Diferencial (USc/lb)", { decimals: 4, negative: true })}
          {radio("reference", "Referencia", [["FOB", "FOB"], ["FOT", "FOT"]])}
          {radio("kcSource", "Contrato C", [["CLOSE_OF_DAY", "Cierre del día"], ["FIXED", "Valor fijado"]])}
          {draft.kcSource === "FIXED" && number("kcValue", "Valor fijado (USc/lb)", { decimals: 4 })}
          {draft.kcSource === "FIXED" && date("kcFixedOn", "Fecha de fijación del contrato C")}
          {radio("trmSource", "TRM", [["OF_DAY", "TRM del día"], ["FIXED", "TRM fijada"]])}
          {draft.trmSource === "FIXED" && number("trmValue", "TRM fijada", { decimals: 2 })}
          {draft.trmSource === "FIXED" && date("trmFixedOn", "Fecha de fijación de la TRM")}
        </>
      )}
      {draft.variant === "NAT_FNC_DAY" && (
        <>
          {radio("adjustmentMode", "Ajuste", [["COP_CARGA", "Pesos por carga"], ["PCT", "Porcentaje del precio FNC"]])}
          {number("adjustmentValue", "Valor del ajuste", draft.adjustmentMode === "PCT" ? { decimals: 4, negative: true } : { integer: true, negative: true })}
        </>
      )}
      {draft.variant === "NAT_FIXED_PRICE" && number("fixedPrice", "Precio pactado (pesos por carga)", { integer: true })}
      {radio("pasilla", "Pasilla", [["FNC_PRICE", "Precio FNC"], ["OWN_PRICE", "Precio propio"], ["ZERO", "No se valora"]])}
      {draft.pasilla === "OWN_PRICE" && number("pasillaOwnPriceCopKg", "Precio propio de la pasilla (pesos por kg)", { integer: true })}
      <form.Field name="ownCosts" listeners={{ onChange: ({ value }) => startOwnCosts(value) }}>
        {(field) => <CheckboxField field={field} label="Costos y margen propios de este contrato" />}
      </form.Field>
      {draft.ownCosts &&
        draft.costConcepts.map((item, index) => (
          <form.Field key={`${item.concept}-${index}`} name={`costValues[${index}]`}>
            {(field) => (
              <DecimalField
                field={field}
                label={`${CONCEPT_LABELS[item.concept]} del contrato (${unitOf(item)})`}
                placeholder={item.concept === "CERTIFICATION" ? "No aplica" : "Pendiente"}
                required={false}
                {...rulesOf(item)}
              />
            )}
          </form.Field>
        ))}
      {draft.ownCosts && (
        <form.Field name="costMargin">
          {(field) => <DecimalField field={field} label="Margen mínimo del contrato (% del ingreso bruto)" placeholder="Pendiente" required={null} decimals={2} />}
        </form.Field>
      )}
      {check("active", "Activo")}
      {check("isReference", "Contrato de referencia de la banda")}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" variant="outline" disabled={preview.isPending}>
          Calcular ejemplo
        </Button>
        {/* DEC-02: the example with the day's data comes before saving. */}
        <Button type="button" disabled={!preview.data || save.isPending} onClick={() => void form.handleSubmit({ action: "save" })}>
          Guardar contrato
        </Button>
      </div>
      {save.data && <p role="status">Contrato guardado (versión {save.data.version}).</p>}
      {preview.data && (
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">Ejemplo con los datos del {preview.data.valueDate}</h3>
          {preview.data.rows.map((row) => (
            <div key={row.fr}>
              <p className="text-sm font-medium">FR {row.fr}</p>
              <ResultSummary result={row.result} />
            </div>
          ))}
        </div>
      )}
    </form>
  );
}
