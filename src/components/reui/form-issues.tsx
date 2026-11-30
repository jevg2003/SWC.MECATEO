"use client";

import { useStore, type AnyFormApi } from "@tanstack/react-form";
import type { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface FormIssuesProps {
  form: AnyFormApi;
  schema: z.ZodType;
  /** Names the part of the form an issue points at, so a bare message ("Use 120 caracteres...") has a place. */
  labelOf?(path: readonly PropertyKey[]): string | undefined;
}

const pathName = (path: readonly PropertyKey[]) =>
  path.reduce<string>((name, segment) => (typeof segment === "number" ? `${name}[${segment}]` : name ? `${name}.${String(segment)}` : String(segment)), "");

/**
 * After a failed save, lists the schema issues that no field shows (an item of a list has no field of its own),
 * so a blocked save never looks like a button that does nothing.
 */
export function FormIssues({ form, schema, labelOf }: FormIssuesProps) {
  const attempts = useStore(form.store, (state) => state.submissionAttempts);
  const values = useStore(form.store, (state) => state.values);
  // Subscribing to the metas re-renders this when a field's errors change.
  useStore(form.store, (state) => state.fieldMeta);
  if (attempts === 0) return null;
  const parsed = schema.safeParse(values);
  if (parsed.success) return null;
  const hidden = parsed.error.issues.filter((issue) => {
    // A field that is mounted shows its own error; an item of a list or a part of a row has no field.
    return !form.fieldInfo[pathName(issue.path)]?.instance;
  });
  if (hidden.length === 0) return null;
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>No se pudo guardar</AlertTitle>
      <AlertDescription>
        <ul className="list-disc pl-4">
          {hidden.map((issue, index) => {
            const label = labelOf?.(issue.path);
            return (
              <li key={`${pathName(issue.path)}-${index}`}>
                {label ? `${label}: ` : ""}
                {issue.message}
              </li>
            );
          })}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
