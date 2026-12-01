"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { Badge } from "@/components/reui/badge";
import { AutoTextareaField, ChipListField, SelectField, TextField } from "@/components/reui/form-fields";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { NEWS_GROUP_IDS, NEWS_GROUP_LABELS } from "@/core/news/settings";
import { confirmFormSchema, type ConfirmValues } from "@/core/onboarding/confirm";
import { ConfirmSection } from "./confirm-section";
import { StepActions } from "./step-actions";
import { FormIssues, StepForm } from "./step-form";

export interface CatalogOption {
  code: string;
  name: string;
}

interface ConfirmFormProps {
  defaultValues: ConfirmValues;
  coffeeTypes: CatalogOption[];
  units: CatalogOption[];
  busy?: boolean;
  onBack?(): void;
  onSubmit(values: ConfirmValues): void;
}

const LABELS: Record<string, string> = { suppliers: "A quién compra", buyers: "A quién vende", priorities: "Prioridades", coffeeTypes: "Tipos de café" };

/** Where an issue without a field of its own points at, in the words of the form. */
function issueLabel(path: readonly PropertyKey[]): string | undefined {
  const [head, group] = path;
  if (head === "newsTerms" && typeof group === "string") return NEWS_GROUP_LABELS[group as keyof typeof NEWS_GROUP_LABELS];
  return typeof head === "string" ? LABELS[head] : undefined;
}

/** The whole company profile as one editable form: the last onboarding step. */
export function ConfirmForm({ defaultValues, coffeeTypes, units, busy = false, onBack, onSubmit }: ConfirmFormProps) {
  const form = useForm({
    // A code the catalog does not offer (proposed by the AI, or deactivated) is dropped.
    defaultValues: {
      ...defaultValues,
      coffeeTypes: defaultValues.coffeeTypes.filter((code) => coffeeTypes.some((type) => type.code === code)),
      unit: units.some((unit) => unit.code === defaultValues.unit) ? defaultValues.unit : "",
    },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: confirmFormSchema },
    onSubmit: ({ value }) => onSubmit(value),
  });

  const content = (
    <fieldset className="flex flex-col gap-6">
      <legend className="sr-only">Confirme su empresa</legend>

      <ConfirmSection title="Empresa" description="Los datos con los que se identifica su empresa." schema={confirmFormSchema} paths={["name", "brand", "nit", "city"]}>
        <FieldGroup className="gap-4 md:grid md:grid-cols-2">
          <form.Field name="name">{(field) => <TextField field={field} label="Nombre de la empresa" />}</form.Field>
          <form.Field name="brand">{(field) => <TextField field={field} label="Marca" hint="El nombre que se muestra en el encabezado." />}</form.Field>
          <form.Field name="nit">{(field) => <TextField field={field} label="NIT" inputMode="numeric" />}</form.Field>
          <form.Field name="city">{(field) => <TextField field={field} label="Ciudad principal" />}</form.Field>
        </FieldGroup>
      </ConfirmSection>

      <Separator />

      <ConfirmSection title="Actividad" description="Qué hace la empresa con el café." schema={confirmFormSchema} paths={["activity"]}>
        <form.Field name="activity">{(field) => <AutoTextareaField field={field} label="Actividad" rows={2} />}</form.Field>
      </ConfirmSection>

      <Separator />

      <ConfirmSection title="Café" description="Qué compra y vende, en qué unidad y con quién." schema={confirmFormSchema} paths={["coffeeTypes", "unit", "suppliers", "buyers"]}>
        <FieldGroup className="gap-4">
          <form.Field name="coffeeTypes">
            {(field) => {
              const chosen: string[] = field.state.value;
              return (
                <Field data-invalid={!field.state.meta.isValid}>
                  <div role="group" aria-label="Tipos de café" className="grid gap-2 md:grid-cols-2">
                    {coffeeTypes.map((type) => (
                      <FieldLabel key={type.code}>
                        <Field orientation="horizontal">
                          <Checkbox
                            checked={chosen.includes(type.code)}
                            onCheckedChange={(checked) => field.handleChange(checked ? [...chosen, type.code] : chosen.filter((code) => code !== type.code))}
                          />
                          <FieldContent>
                            <FieldTitle>{type.name}</FieldTitle>
                          </FieldContent>
                        </Field>
                      </FieldLabel>
                    ))}
                  </div>
                  {!field.state.meta.isValid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>
          <form.Field name="unit">
            {(field) => <SelectField field={field} label="Unidad principal" items={units.map((unit) => ({ value: unit.code, label: unit.name }))} />}
          </form.Field>
          <form.Field name="suppliers">{(field) => <ChipListField field={field} label="A quién compra" placeholder="Productor, asociación o zona" />}</form.Field>
          <form.Field name="buyers">{(field) => <ChipListField field={field} label="A quién vende" placeholder="Aliado comercial" />}</form.Field>
        </FieldGroup>
      </ConfirmSection>

      <Separator />

      <ConfirmSection title="Búsqueda" description="Los términos con los que se rastrean noticias." schema={confirmFormSchema} paths={NEWS_GROUP_IDS.map((id) => `newsTerms.${id}`)}>
        <FieldGroup className="gap-4">
          {NEWS_GROUP_IDS.map((groupId) => (
            <form.Field key={groupId} name={`newsTerms.${groupId}`}>
              {(field) => <ChipListField field={field} label={NEWS_GROUP_LABELS[groupId]} placeholder="Escriba un término" />}
            </form.Field>
          ))}
        </FieldGroup>
      </ConfirmSection>

      <Separator />

      <ConfirmSection title="Objetivos" description="Dónde está hoy la empresa y qué quiere lograr." schema={confirmFormSchema} paths={["currentSituation", "target", "priorities"]}>
        <FieldGroup className="gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <form.Field name="currentSituation">{(field) => <AutoTextareaField field={field} label="Situación actual" />}</form.Field>
            <form.Field name="target">{(field) => <AutoTextareaField field={field} label="Meta" />}</form.Field>
          </div>
          <form.Field name="priorities">{(field) => <ChipListField field={field} label="Prioridades" placeholder="Escriba una prioridad" />}</form.Field>
        </FieldGroup>
      </ConfirmSection>
    </fieldset>
  );

  return (
    <StepForm
      contentClassName="gap-6"
      actions={
        <div className="flex flex-col gap-3">
          <FormIssues form={form} schema={confirmFormSchema} labelOf={issueLabel} />
          <StepActions busy={busy} submitLabel={busy ? "Creando…" : "Crear empresa"} onBack={onBack} />
        </div>
      }
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit();
      }}
    >
      <Card>
        <CardHeader className="border-b">
          <CardTitle role="heading" aria-level={2}>
            Confirme su empresa
          </CardTitle>
          <CardDescription>Revise lo que preparamos antes de crearla.</CardDescription>
          <CardAction>
            <Badge variant="warning-light" size="sm">
              Borrador
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent>{content}</CardContent>
      </Card>
    </StepForm>
  );
}
