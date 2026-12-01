"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Contracts } from "@/contracts/pricing-admin";
import { saleContractSchema, type SaleContract } from "@/core/pricing/sale-contract";
import { postContract, postPreview } from "./admin-api";
import { ResultSummary } from "./admin-labels";
import { fetchBandOptions } from "./api";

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
};
type Draft = typeof EMPTY & { active: boolean; isReference: boolean };
const NEW: Draft = { ...EMPTY, active: false, isReference: false };

const toDraft = ({ formula, ...contract }: SaleContract): Draft => ({
  ...NEW,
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

export function ContractForm({ contracts }: { contracts: Contracts["contracts"] }) {
  const queryClient = useQueryClient();
  const options = useQuery({ queryKey: ["pricing.options"], queryFn: fetchBandOptions });
  const [contractId, setContractId] = useState<string>();
  const [draft, setDraft] = useState(NEW);
  const [issues, setIssues] = useState<string[]>([]);
  const preview = useMutation({ mutationFn: postPreview });
  const save = useMutation({
    mutationFn: (contract: SaleContract) => postContract(contract, contractId),
    onSuccess: (saved) => {
      setContractId(saved.contractId);
      void queryClient.invalidateQueries({ queryKey: ["pricing.admin"] });
    },
  });

  function reset(next: Draft, id?: string) {
    setContractId(id);
    setDraft(next);
    setIssues([]);
    preview.reset();
    save.reset();
  }
  const set = (changes: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...changes }));
    preview.reset();
    save.reset();
  };
  function run(action: (contract: SaleContract) => void) {
    const parsed = saleContractSchema.safeParse(toContract(draft));
    setIssues(parsed.success ? [] : parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
    if (parsed.success) action(parsed.data);
  }

  const text = (name: keyof typeof EMPTY, label: string, type = "text") => (
    <Field>
      <FieldLabel htmlFor={`contract-${name}`}>{label}</FieldLabel>
      <Input id={`contract-${name}`} type={type} value={draft[name]} onChange={(event) => set({ [name]: event.target.value })} />
    </Field>
  );
  const radio = (name: keyof typeof EMPTY, label: string, choices: [string, string][]) => (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <RadioGroup aria-label={label} value={draft[name]} onValueChange={(value) => set({ [name]: String(value) })}>
        {choices.map(([value, choice]) => (
          <label key={value} className="flex items-center gap-2 text-sm">
            <RadioGroupItem value={value} />
            {choice}
          </label>
        ))}
      </RadioGroup>
    </fieldset>
  );
  const check = (name: "active" | "isReference", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <Checkbox checked={draft[name]} onCheckedChange={(checked) => set({ [name]: checked })} />
      {label}
    </label>
  );
  const error = save.error ?? preview.error;

  return (
    <section aria-label="Contratos de venta" className="flex max-w-xl flex-col gap-3">
      <h2 className="text-lg font-semibold">Contratos de venta</h2>
      <div className="flex flex-wrap gap-2">
        {contracts.map((c) => (
          <Button key={c.contractId} type="button" size="sm" variant={c.contractId === contractId ? "default" : "outline"} onClick={() => reset(toDraft(c.value), c.contractId)}>
            {c.value.name} (v{c.version}
            {c.value.active ? ", activo" : ""})
          </Button>
        ))}
        <Button type="button" size="sm" variant="outline" onClick={() => reset(NEW)}>
          Nuevo contrato
        </Button>
      </div>
      {text("name", "Nombre")}
      {radio("coffeeType", "Tipo de café del contrato", (options.data?.coffeeTypes ?? []).map((t) => [t.code, t.name]))}
      {radio("variant", "Fórmula de venta", [
        ["INTL_EXCHANGE_PLUS_DIFF", "Internacional: bolsa más diferencial"],
        ["NAT_FNC_DAY", "Nacional: precio FNC del día"],
        ["NAT_FIXED_PRICE", "Nacional: precio fijo"],
      ])}
      {draft.variant === "INTL_EXCHANGE_PLUS_DIFF" && (
        <>
          {text("differential", "Diferencial (USc/lb)")}
          {radio("reference", "Referencia", [["FOB", "FOB"], ["FOT", "FOT"]])}
          {radio("kcSource", "Contrato C", [["CLOSE_OF_DAY", "Cierre del día"], ["FIXED", "Valor fijado"]])}
          {draft.kcSource === "FIXED" && text("kcValue", "Valor fijado (USc/lb)")}
          {draft.kcSource === "FIXED" && text("kcFixedOn", "Fecha de fijación del contrato C", "date")}
          {radio("trmSource", "TRM", [["OF_DAY", "TRM del día"], ["FIXED", "TRM fijada"]])}
          {draft.trmSource === "FIXED" && text("trmValue", "TRM fijada")}
          {draft.trmSource === "FIXED" && text("trmFixedOn", "Fecha de fijación de la TRM", "date")}
        </>
      )}
      {draft.variant === "NAT_FNC_DAY" && (
        <>
          {radio("adjustmentMode", "Ajuste", [["COP_CARGA", "Pesos por carga"], ["PCT", "Porcentaje del precio FNC"]])}
          {text("adjustmentValue", "Valor del ajuste")}
        </>
      )}
      {draft.variant === "NAT_FIXED_PRICE" && text("fixedPrice", "Precio pactado (pesos por carga)")}
      {radio("pasilla", "Pasilla", [["FNC_PRICE", "Precio FNC"], ["OWN_PRICE", "Precio propio"], ["ZERO", "No se valora"]])}
      {draft.pasilla === "OWN_PRICE" && text("pasillaOwnPriceCopKg", "Precio propio de la pasilla (pesos por kg)")}
      {check("active", "Activo")}
      {check("isReference", "Contrato de referencia de la banda")}

      {issues.length > 0 && (
        <ul role="alert" className="text-sm text-destructive">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" disabled={preview.isPending} onClick={() => run((c) => preview.mutate(c))}>
          Calcular ejemplo
        </Button>
        {/* DEC-02: the example with the day's data comes before saving. */}
        <Button type="button" disabled={!preview.data || save.isPending} onClick={() => run((c) => save.mutate(c))}>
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
    </section>
  );
}
