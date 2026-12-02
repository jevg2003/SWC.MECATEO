"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { SettingsContent, SettingsDescription, SettingsHeader, SettingsSection, SettingsTitle } from "@/components/layouts/settings-section";
import { DecimalField, NumberField, SelectField, TextField, type Choice } from "@/components/reui/form-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldError } from "@/components/ui/field";
import { createCoffeeTypeInput, createUnitInput, saveYieldTableInput, updateCoffeeTypeInput, type Catalog, type CoffeeType } from "@/contracts/catalog";
import { fetchCatalog, postCompanyTypes, postYieldTable, writeCatalog } from "@/features/configuracion/api";

/** Administrator catalog (RF-08): coffee types, units and the versioned FR table. */
export function CatalogoSection() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["catalog.list"], queryFn: fetchCatalog });
  const mutation = useMutation({
    mutationFn: (write: () => Promise<unknown>) => write(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["catalog.list"] }),
  });

  if (query.isError) return <p role="alert" className="text-sm text-destructive">No pudimos traer el catálogo.</p>;
  if (!query.data) return <p className="text-sm text-muted-foreground">Cargando catálogo…</p>;
  const { coffeeTypes, units, yieldTable } = query.data;
  const run = (write: () => Promise<unknown>) => mutation.mutate(write);

  return (
    <>
      {mutation.error && (
        <p role="alert" className="text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}
      <CompanyTypes types={coffeeTypes} onSave={(codes) => run(() => postCompanyTypes(codes))} />
      <EntryList
        title="Tipos de café"
        description="Un tipo en uso no se elimina: se desactiva."
        entries={coffeeTypes.map((type) => ({ ...type, detail: type.cupScore ? `${type.code} · taza ${type.cupScore.replace(".", ",")}` : type.code }))}
        onToggle={({ code, name, active }) => run(() => writeCatalog("types", "PATCH", { code, name, active: !active }))}
        onDelete={({ code }) => run(() => writeCatalog("types", "DELETE", { code }))}
        fields={[
          { name: "code", label: "Código" },
          { name: "name", label: "Nombre" },
          { name: "cupScore", label: "Puntaje de taza", kind: "decimal" },
        ]}
        schema={createCoffeeTypeInput}
        onCreate={(input) => mutation.mutateAsync(() => writeCatalog("types", "POST", input))}
      />
      <CupScoreForm types={coffeeTypes} onSave={(type) => run(() => writeCatalog("types", "PATCH", type))} />
      <EntryList
        title="Unidades"
        description="El factor de una unidad no se edita: cree otra unidad."
        entries={units.map((unit) => ({
          ...unit,
          detail: `${unit.code} · ${unit.kgPerUnit} kg${unit.onlyCoffeeType ? ` · solo ${unit.onlyCoffeeType}` : ""}`,
        }))}
        onToggle={({ code, name, active }) => run(() => writeCatalog("units", "PATCH", { code, name, active: !active }))}
        onDelete={({ code }) => run(() => writeCatalog("units", "DELETE", { code }))}
        fields={[
          { name: "code", label: "Código" },
          { name: "name", label: "Nombre" },
          { name: "kgPerUnit", label: "Kilogramos por unidad", kind: "decimal" },
          {
            name: "onlyCoffeeType",
            label: "Solo para el tipo",
            kind: "select",
            items: coffeeTypes.map((type) => ({ value: type.code, label: type.name })),
          },
        ]}
        schema={createUnitInput}
        onCreate={(input) => mutation.mutateAsync(() => writeCatalog("units", "POST", input))}
      />
      <YieldTable key={yieldTable?.version ?? 0} table={yieldTable} />
    </>
  );
}

/** R-24: which of the shared types this company handles; the rest are not offered to it. */
function CompanyTypes({ types, onSave }: { types: Catalog["coffeeTypes"]; onSave: (codes: string[]) => void }) {
  const handled = types.filter((type) => type.enabled).map((type) => type.code);
  return (
    <SettingsSection>
      <SettingsHeader>
        <SettingsTitle>Tipos de café de la empresa</SettingsTitle>
        <SettingsDescription>Solo estos se ofrecen en operaciones, competencia, contratos y precio. Debe quedar al menos uno.</SettingsDescription>
      </SettingsHeader>
      <SettingsContent>
        <fieldset aria-label="Tipos de café de la empresa" className="flex flex-col gap-2">
          {types.map((type) => (
            <label key={type.code} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={type.enabled}
                disabled={type.enabled && handled.length === 1}
                onCheckedChange={(checked) => onSave(checked === true ? [...handled, type.code] : handled.filter((code) => code !== type.code))}
              />
              {type.name}
            </label>
          ))}
        </fieldset>
      </SettingsContent>
    </SettingsSection>
  );
}

const cupScoreFormSchema = z.strictObject({ code: z.string().min(1, { error: "Elija un tipo" }), cupScore: updateCoffeeTypeInput.shape.cupScore });

/** Sets or clears (empty box) the cup score of an existing type. */
function CupScoreForm({ types, onSave }: { types: Catalog["coffeeTypes"]; onSave: (type: CoffeeType) => void }) {
  const form = useForm({
    defaultValues: { code: "", cupScore: "" } as z.input<typeof cupScoreFormSchema>,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: cupScoreFormSchema },
    onSubmit: ({ value }) => {
      const type = types.find((t) => t.code === value.code);
      if (type) onSave({ code: type.code, name: type.name, active: type.active, cupScore: cupScoreFormSchema.parse(value).cupScore ?? null });
    },
  });
  return (
    <form
      noValidate
      aria-label="Puntaje de taza de un tipo"
      className="grid items-end gap-3 sm:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="code">{(field) => <SelectField field={field} label="Tipo" items={types.map((t) => ({ value: t.code, label: t.name }))} />}</form.Field>
      <form.Field name="cupScore">{(field) => <DecimalField field={field} label="Puntaje de taza" decimals={2} />}</form.Field>
      <Button type="submit" size="sm" className="justify-self-start">
        Guardar puntaje
      </Button>
    </form>
  );
}

interface Entry {
  code: string;
  name: string;
  active: boolean;
  detail: string;
}

interface EntryField {
  name: string;
  label: string;
  kind?: "decimal" | "select";
  items?: Choice[];
}

interface EntryListProps {
  title: string;
  description: string;
  entries: Entry[];
  onToggle: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
  fields: EntryField[];
  schema: z.ZodType;
  onCreate: (input: unknown) => Promise<unknown>;
}

function EntryList({ title, description, entries, onToggle, onDelete, ...entryForm }: EntryListProps) {
  return (
    <SettingsSection>
      <SettingsHeader>
        <SettingsTitle>{title}</SettingsTitle>
        <SettingsDescription>{description}</SettingsDescription>
      </SettingsHeader>
      <SettingsContent>
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => (
            <li key={entry.code} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-0 flex-1">
                {entry.name} <span className="text-muted-foreground">({entry.detail}){entry.active ? "" : " · inactivo"}</span>
              </span>
              <Button type="button" variant="outline" size="sm" aria-label={`${entry.active ? "Desactivar" : "Activar"} ${entry.name}`} onClick={() => onToggle(entry)}>
                {entry.active ? "Desactivar" : "Activar"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Eliminar ${entry.name}`}
                onClick={() => window.confirm(`¿Eliminar «${entry.name}»?`) && onDelete(entry)}
              >
                Eliminar
              </Button>
            </li>
          ))}
        </ul>
        <AddEntryForm title={title} {...entryForm} />
      </SettingsContent>
    </SettingsSection>
  );
}

type EntryValues = Record<string, string | null>;

function AddEntryForm({ title, fields, schema, onCreate }: Pick<EntryListProps, "title" | "fields" | "schema" | "onCreate">) {
  const form = useForm({
    defaultValues: Object.fromEntries(fields.map((f) => [f.name, f.kind === "select" ? null : ""])) as EntryValues,
    validationLogic: revalidateLogic(),
    // The field names are the keys of the contract schema.
    validators: { onDynamic: schema as z.ZodType<unknown, EntryValues> },
    onSubmit: async ({ value, formApi }) => {
      // A rejected save keeps what was typed; its message shows above the lists.
      await onCreate(schema.parse(value)).then(
        () => formApi.reset(),
        () => {},
      );
    },
  });

  return (
    <form
      noValidate
      aria-label={`Agregar a ${title}`}
      className="grid items-start gap-3 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {fields.map(({ name, label, kind, items }) => (
        <form.Field key={name} name={name}>
          {(field) =>
            kind === "select" ? (
              <SelectField field={field} label={label} items={items ?? []} emptyLabel="Todos los tipos" />
            ) : kind === "decimal" ? (
              <DecimalField field={field} label={label} />
            ) : (
              <TextField field={field} label={label} />
            )
          }
        </form.Field>
      ))}
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(submitting) => (
          <Button type="submit" size="sm" className="justify-self-start sm:col-span-2" disabled={submitting}>
            Agregar
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}

const COLUMNS = [
  { key: "kgExcelso", label: "kg excelso por carga" },
  { key: "kgPasilla", label: "kg pasilla por carga" },
] as const;

function YieldTable({ table }: { table: Catalog["yieldTable"] }) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: postYieldTable,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["catalog.list"] }),
  });
  const form = useForm({
    defaultValues: { rows: (table?.rows ?? []) as { fr: number | undefined; kgExcelso: string; kgPasilla: string }[] },
    validationLogic: revalidateLogic(),
    // An empty factor is undefined, which the schema answers with its own message.
    validators: { onDynamic: saveYieldTableInput as z.ZodType<unknown, { rows: { fr: number | undefined; kgExcelso: string; kgPasilla: string }[] }> },
    onSubmit: ({ value }) => mutation.mutate(saveYieldTableInput.parse(value).rows),
  });

  return (
    <SettingsSection>
      <SettingsHeader>
        <SettingsTitle>Tabla de factor de rendimiento</SettingsTitle>
        <SettingsDescription>
          {table ? `Versión ${table.version}${table.editedBy ? `, guardada por ${table.editedBy}` : ""}. ` : ""}
          Guardar crea una versión nueva; las anteriores no se modifican.
        </SettingsDescription>
      </SettingsHeader>
      <SettingsContent>
        <form
          noValidate
          aria-label="Tabla de factor de rendimiento"
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="rows" mode="array">
            {(rows) => (
              <>
                {rows.state.value.map((_, index) => (
                  // Rows have no identity of their own and are only appended or removed.
                  <div key={index} className="flex items-start gap-2">
                    <div className="grid min-w-0 flex-1 grid-cols-3 items-start gap-2">
                      <form.Field name={`rows[${index}].fr`}>
                        {(field) => <NumberField field={field} schema={saveYieldTableInput} label="FR" required={null} />}
                      </form.Field>
                      {COLUMNS.map((column) => (
                        <form.Field key={column.key} name={`rows[${index}].${column.key}`}>
                          {(field) => <DecimalField field={field} label={column.label} required={null} decimals={4} />}
                        </form.Field>
                      ))}
                    </div>
                    <Button type="button" variant="ghost" size="sm" aria-label={`Quitar fila ${index + 1}`} onClick={() => rows.removeValue(index)}>
                      Quitar
                    </Button>
                  </div>
                ))}
                {!rows.state.meta.isValid && <FieldError errors={rows.state.meta.errors} />}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => rows.pushValue({ fr: undefined, kgExcelso: "", kgPasilla: "" })}>
                    Agregar fila
                  </Button>
                  <Button type="submit" size="sm" disabled={mutation.isPending}>
                    Guardar versión nueva
                  </Button>
                </div>
              </>
            )}
          </form.Field>
        </form>
        {mutation.error && (
          <p role="alert" className="text-sm text-destructive">
            {mutation.error.message}
          </p>
        )}
      </SettingsContent>
    </SettingsSection>
  );
}
