"use client";

import { useState } from "react";
import { SettingsContent, SettingsDescription, SettingsHeader, SettingsSection, SettingsTitle } from "@/components/layouts/settings-section";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { saveSettingInput, type SaveSettingInput, type SettingKey } from "@/contracts/settings";
import { useSaveSection } from "@/features/preferencias/save-bar";

export type FormValues = Record<string, string>;

export interface SettingFieldSpec {
  name: string;
  label: string;
  hint?: string;
  /** Path of this field inside the setting value, to place the schema issues. */
  path: string;
  type?: "date" | "time";
  options?: { value: string; label: string }[];
}

interface Props {
  settingKey: SettingKey;
  title: string;
  description: string;
  fields: SettingFieldSpec[];
  saved: FormValues;
  /** Builds the setting value; the schema validates it. */
  toValue: (values: FormValues) => unknown;
  persist: (input: SaveSettingInput) => Promise<unknown>;
}

export function SettingForm({ settingKey, title, description, fields, saved, toValue, persist }: Props) {
  const [baseline, setBaseline] = useState(saved);
  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);

  const parse = () => saveSettingInput.safeParse({ key: settingKey, value: toValue(values) });
  const save = useSaveSection(settingKey, {
    dirty: fields.some((field) => values[field.name] !== baseline[field.name]),
    validate: () => parse().success,
    showIssues: () => {
      const issues = parse().error?.issues ?? [];
      setErrors(
        Object.fromEntries(
          fields.flatMap((field) => {
            const issue = issues.find((i) => i.path.slice(1).join(".").startsWith(field.path));
            return issue ? [[field.name, issue.message]] : [];
          }),
        ),
      );
    },
    apply: async () => {
      setErrors({});
      setFailure(null);
      try {
        await persist(saveSettingInput.parse({ key: settingKey, value: toValue(values) }));
      } catch (error) {
        setFailure(error instanceof Error ? error.message : "Error interno");
        throw error;
      }
    },
    settle: () => setBaseline(values),
    discard: () => {
      setValues(baseline);
      setErrors({});
      setFailure(null);
    },
  });

  const set = (name: string, value: string) => setValues((current) => ({ ...current, [name]: value }));

  return (
    <SettingsSection>
      <form
        noValidate
        aria-label={title}
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <SettingsHeader>
          <SettingsTitle>{title}</SettingsTitle>
          <SettingsDescription>{description}</SettingsDescription>
        </SettingsHeader>
        <SettingsContent>
          {fields.map((field) => {
            const id = `${settingKey}-${field.name}`;
            return (
              <Field key={field.name} data-invalid={Boolean(errors[field.name])}>
                {field.options ? (
                  <>
                    <span id={id} className="text-sm font-medium">
                      {field.label}
                    </span>
                    <RadioGroup aria-labelledby={id} value={values[field.name]} onValueChange={(value) => set(field.name, String(value))}>
                      {field.options.map((option) => (
                        <label key={option.value} className="flex items-center gap-2 text-sm">
                          <RadioGroupItem value={option.value} />
                          {option.label}
                        </label>
                      ))}
                    </RadioGroup>
                  </>
                ) : (
                  <>
                    <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
                    <Input
                      id={id}
                      type={field.type ?? "text"}
                      value={values[field.name]}
                      aria-invalid={Boolean(errors[field.name])}
                      onChange={(event) => set(field.name, event.target.value)}
                    />
                  </>
                )}
                {field.hint && <FieldDescription>{field.hint}</FieldDescription>}
                {errors[field.name] && <FieldError>{errors[field.name]}</FieldError>}
              </Field>
            );
          })}
        </SettingsContent>
        {failure && (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        )}
        {/* Enter submits; the visible button is the one of the save bar. */}
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden="true">
          Guardar
        </button>
      </form>
    </SettingsSection>
  );
}
