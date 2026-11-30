"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { SettingsContent, SettingsDescription, SettingsHeader, SettingsSection, SettingsTitle } from "@/components/layouts/settings-section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createCoffeeTypeInput, createUnitInput, saveYieldTableInput, type Catalog } from "@/contracts/catalog";
import { fetchCatalog, postYieldTable, writeCatalog } from "@/features/configuracion/api";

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
      <EntryList
        title="Tipos de café"
        description="Un tipo en uso no se elimina: se desactiva."
        entries={coffeeTypes.map((type) => ({ ...type, detail: type.code }))}
        onToggle={({ code, name, active }) => run(() => writeCatalog("types", "PATCH", { code, name, active: !active }))}
        onDelete={({ code }) => run(() => writeCatalog("types", "DELETE", { code }))}
        fields={[
          { name: "code", label: "Código" },
          { name: "name", label: "Nombre" },
        ]}
        schema={createCoffeeTypeInput}
        onCreate={(input) => mutation.mutateAsync(() => writeCatalog("types", "POST", input))}
      />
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
          { name: "kgPerUnit", label: "Kilogramos por unidad" },
          { name: "onlyCoffeeType", label: "Solo para el tipo (opcional)" },
        ]}
        schema={createUnitInput}
        prepare={(form) => ({ ...form, onlyCoffeeType: form.onlyCoffeeType || null })}
        onCreate={(input) => mutation.mutateAsync(() => writeCatalog("units", "POST", input))}
      />
      <YieldTable key={yieldTable?.version ?? 0} table={yieldTable} />
    </>
  );
}

interface Entry {
  code: string;
  name: string;
  active: boolean;
  detail: string;
}

interface EntryListProps {
  title: string;
  description: string;
  entries: Entry[];
  onToggle: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
  fields: { name: string; label: string }[];
  schema: z.ZodType;
  prepare?: (form: Record<string, string>) => unknown;
  onCreate: (input: unknown) => Promise<unknown>;
}

function EntryList({ title, description, entries, onToggle, onDelete, fields, schema, prepare, onCreate }: EntryListProps) {
  const [errors, setErrors] = useState<string[]>([]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = Object.fromEntries(new FormData(element)) as Record<string, string>;
    const parsed = schema.safeParse(prepare ? prepare(form) : form);
    if (!parsed.success) return setErrors(parsed.error.issues.map((i) => `${fields.find((f) => f.name === i.path[0])?.label ?? ""}: ${i.message}`));
    setErrors([]);
    // A rejected save keeps what was typed; its message shows above the lists.
    void onCreate(parsed.data).then(
      () => element.reset(),
      () => {},
    );
  }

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
        <form onSubmit={submit} noValidate aria-label={`Agregar a ${title}`} className="flex flex-wrap items-end gap-2">
          {fields.map((field) => (
            <label key={field.name} className="flex min-w-0 flex-col gap-1 text-sm">
              {field.label}
              <Input name={field.name} />
            </label>
          ))}
          <Button type="submit" size="sm">
            Agregar
          </Button>
        </form>
        {errors.length > 0 && (
          <ul role="alert" className="text-sm text-destructive">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}
      </SettingsContent>
    </SettingsSection>
  );
}

const decimalComma = (value: string) => value.trim().replace(",", ".");

function YieldTable({ table }: { table: Catalog["yieldTable"] }) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState(() => (table?.rows ?? []).map((r) => ({ fr: String(r.fr), kgExcelso: r.kgExcelso, kgPasilla: r.kgPasilla })));
  const [errors, setErrors] = useState<string[]>([]);
  const mutation = useMutation({
    mutationFn: postYieldTable,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["catalog.list"] }),
  });
  const columns = [
    { key: "fr", label: "FR" },
    { key: "kgExcelso", label: "kg excelso por carga" },
    { key: "kgPasilla", label: "kg pasilla por carga" },
  ] as const;

  function save(event: FormEvent) {
    event.preventDefault();
    const candidate = rows.map((r) => ({ fr: r.fr.trim() ? Number(r.fr) : NaN, kgExcelso: decimalComma(r.kgExcelso), kgPasilla: decimalComma(r.kgPasilla) }));
    const parsed = saveYieldTableInput.safeParse({ rows: candidate });
    if (!parsed.success) {
      return setErrors(parsed.error.issues.map((i) => (typeof i.path[1] === "number" ? `Fila ${i.path[1] + 1}: ${i.message}` : i.message)));
    }
    setErrors([]);
    mutation.mutate(parsed.data.rows);
  }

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
        <form onSubmit={save} noValidate aria-label="Tabla de factor de rendimiento" className="flex flex-col gap-2">
          {rows.map((row, index) => (
            // Rows have no identity of their own and are only appended or removed.
            <div key={index} className="flex items-end gap-2">
              {columns.map((column) => (
                <label key={column.key} className="flex min-w-0 flex-1 flex-col gap-1 text-xs">
                  {column.label}
                  <Input
                    inputMode="decimal"
                    value={row[column.key]}
                    onChange={(event) => setRows(rows.map((r, i) => (i === index ? { ...r, [column.key]: event.target.value } : r)))}
                  />
                </label>
              ))}
              <Button type="button" variant="ghost" size="sm" aria-label={`Quitar fila ${index + 1}`} onClick={() => setRows(rows.filter((_, i) => i !== index))}>
                Quitar
              </Button>
            </div>
          ))}
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setRows([...rows, { fr: "", kgExcelso: "", kgPasilla: "" }])}>
              Agregar fila
            </Button>
            <Button type="submit" size="sm" disabled={mutation.isPending}>
              Guardar versión nueva
            </Button>
          </div>
        </form>
        {(errors.length > 0 || mutation.error) && (
          <ul role="alert" className="text-sm text-destructive">
            {mutation.error && <li>{mutation.error.message}</li>}
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}
      </SettingsContent>
    </SettingsSection>
  );
}
