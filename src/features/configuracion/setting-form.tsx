"use client";

import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useState } from "react";
import { SettingsContent, SettingsDescription, SettingsHeader, SettingsSection, SettingsTitle } from "@/components/layouts/settings-section";
import type { NumericRules } from "@/components/forms/numeric-input";
import { DateField, DecimalField, RadioField, TextField, type Choice } from "@/components/reui/form-fields";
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
  /** Set for a numeric field: what it may hold. */
  numeric?: NumericRules;
  options?: Choice[];
  optional?: boolean;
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
  const [failure, setFailure] = useState<string | null>(null);
  const parse = (values: FormValues) => saveSettingInput.safeParse({ key: settingKey, value: toValue(values) });

  const form = useForm({
    defaultValues: baseline,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: ({ value }) => {
        const issues = parse(value).error?.issues;
        if (!issues) return undefined;
        const found = fields.flatMap((field) => {
          const issue = issues.find((i) => i.path.slice(1).join(".").startsWith(field.path));
          return issue ? [[field.name, { message: issue.message }] as const] : [];
        });
        return { fields: Object.fromEntries(found) };
      },
    },
    onSubmit: () => {},
  });
  const values = useStore(form.store, (state) => state.values);

  const save = useSaveSection(settingKey, {
    dirty: fields.some((field) => values[field.name] !== baseline[field.name]),
    validate: () => parse(form.state.values).success,
    showIssues: () => void form.handleSubmit(),
    apply: async () => {
      setFailure(null);
      try {
        await persist(saveSettingInput.parse({ key: settingKey, value: toValue(form.state.values) }));
      } catch (error) {
        setFailure(error instanceof Error ? error.message : "Error interno");
        throw error;
      }
    },
    settle: () => {
      setBaseline(form.state.values);
      form.reset(form.state.values);
    },
    discard: () => {
      form.reset();
      setFailure(null);
    },
  });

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
          {fields.map(({ name, label, hint, type, numeric, options, optional }) => (
            <form.Field key={name} name={name}>
              {(field) => {
                const common = { field, label, hint, required: !optional };
                if (options) return <RadioField field={field} label={label} items={options} />;
                if (numeric) return <DecimalField {...common} {...numeric} />;
                if (type === "date") return <DateField {...common} clearable />;
                return <TextField {...common} type={type ?? "text"} />;
              }}
            </form.Field>
          ))}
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
