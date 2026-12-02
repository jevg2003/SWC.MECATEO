"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { useId, useRef } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { TEMPLATE_URL, importPreviewInput } from "@/contracts/operations";
import { downloadCsv } from "@/lib/download";
import { confirmImport, previewImport } from "./api";

/** Upload, preview with the reason of every rejected row, then confirm (RF-04, DEC-07). */
export function ImportPanel({ onImported }: { onImported: () => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const preview = useMutation({ mutationFn: previewImport });
  const confirm = useMutation({ mutationFn: confirmImport, onSuccess: onImported });
  const result = preview.data;
  const form = useForm({
    defaultValues: { file: null as File | null },
    validationLogic: revalidateLogic(),
    // "No file" is null, which the schema answers with its own message.
    validators: { onDynamic: importPreviewInput as z.ZodType<unknown, { file: File | null }> },
    onSubmit: ({ value }) => {
      confirm.reset();
      preview.mutate(importPreviewInput.parse(value).file);
    },
  });

  function reset() {
    preview.reset();
    confirm.reset();
    form.reset();
    if (input.current) input.current.value = "";
  }

  const error = preview.error?.message ?? confirm.error?.message;
  const notes = result?.rows.flatMap((row) =>
    [...row.issues, ...row.warnings].map((note) => ({ ...note, row: row.row, status: row.status })),
  );
  const STATUS = { error: "Error", duplicate: "Duplicada", valid: "Aviso" } as const;

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3 rounded-[10px] border bg-card p-[18px]">
      <h2 id={`${id}-title`} className="text-base font-semibold">
        Importar archivo
      </h2>
      <p className="text-sm text-muted-foreground">
        Máximo 5.000 filas y 5 MB.{" "}
        <a href={TEMPLATE_URL} download className="underline">
          Descargar la plantilla
        </a>
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <form.Field name="file">
          {(field) => (
            <Field data-invalid={!field.state.meta.isValid} className="w-auto">
              <FieldLabel htmlFor={`${id}-file`}>Archivo .xlsx o .csv</FieldLabel>
              <Input
                ref={input}
                id={`${id}-file`}
                type="file"
                accept=".xlsx,.csv"
                aria-invalid={!field.state.meta.isValid || undefined}
                onChange={(event) => {
                  preview.reset();
                  confirm.reset();
                  field.handleChange(event.target.files?.[0] ?? null);
                }}
              />
              {!field.state.meta.isValid && <FieldError errors={field.state.meta.errors} />}
            </Field>
          )}
        </form.Field>
        <Button type="button" variant="outline" onClick={() => void form.handleSubmit()} disabled={preview.isPending}>
          {preview.isPending ? "Revisando…" : "Vista previa"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {confirm.data && (
        <p role="status" className="text-sm">
          Se importaron {confirm.data.created} operaciones.
          {confirm.data.skipped > 0 && ` ${confirm.data.skipped} ya no se pudieron importar.`}
        </p>
      )}
      {result && !confirm.data && (
        <>
          <p role="status" className="text-sm">
            Válidas: {result.totals.valid} · Con error: {result.totals.errors} · Duplicadas: {result.totals.duplicates} · Con aviso:{" "}
            {result.totals.warnings}
          </p>
          {notes && notes.length > 0 && (
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th className="p-1">Fila</th>
                    <th className="p-1">Estado</th>
                    <th className="p-1">Columna</th>
                    <th className="p-1">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {notes.map((note, index) => (
                    <tr key={index} className="border-t">
                      <td className="p-1">{note.row}</td>
                      <td className="p-1">{STATUS[note.status]}</td>
                      <td className="p-1">{note.column}</td>
                      <td className="p-1">{note.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => confirm.mutate(result.batchId)} disabled={result.totals.valid === 0 || confirm.isPending}>
              Importar {result.totals.valid} filas válidas
            </Button>
            {result.errorCsv && (
              <Button type="button" variant="outline" onClick={() => downloadCsv("errores-operaciones.csv", result.errorCsv!)}>
                Descargar errores (CSV)
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={reset}>
              Cancelar
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
