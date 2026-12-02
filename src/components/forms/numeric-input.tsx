"use client";

import { useId, useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";

export interface NumericRules {
  /** Whole numbers only. */
  integer?: boolean;
  /** Most decimals the user can type. */
  decimals?: number;
  negative?: boolean;
  /** A comma separated list of whole numbers ("94, 95"). */
  list?: boolean;
}

const THOUSANDS = /^-?[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/;
/** Prefix of a refused text: no schema and no `Number()` reads it, so it can never be saved as another number. */
const REFUSED = "!";

/** Whether a field value (the text, or NaN for a number field) comes from a refused text. */
export const isRefused = (value: unknown) => (typeof value === "string" ? value.startsWith(REFUSED) || value === "NaN" : Number.isNaN(value));

/** The point-decimal string of the contracts for what was typed, or why it cannot be read. The text is never altered. */
function read(raw: string, { integer, decimals, negative, list }: NumericRules): { value: string; error?: string } {
  const refuse = (error: string) => ({ value: REFUSED + raw, error });
  if (list) return /^[\d, ]*$/.test(raw) ? { value: raw } : refuse("Use números enteros separados por coma");
  let text = raw.trim();
  // "019.200" is neither thousands nor a clear decimal: reading the dot would shrink it a thousand times.
  if (/^-?0\d+\./.test(text)) return refuse("No es un número válido. Ejemplo: 1.234,5");
  if (THOUSANDS.test(text)) text = text.replaceAll(".", "");
  else if (!integer && /^-?\d*\.\d*$/.test(text)) text = text.replace(".", ",");
  if (!/^-?\d*(,\d*)?$/.test(text)) return refuse("No es un número válido. Ejemplo: 1.234,5");
  if (!negative && text.startsWith("-")) return refuse("No se admiten números negativos");
  const fraction = text.split(",")[1];
  const most = integer ? 0 : decimals;
  if (fraction !== undefined && most === 0) return refuse("Solo números enteros, sin decimales");
  if (fraction !== undefined && most !== undefined && fraction.length > most) return refuse(`Máximo ${most} decimales`);
  return { value: text.replace(/,$/, "").replace(/^(-?),/, "$10.").replace(",", ".") };
}

const same = (a: string, b: string) => a === b || (a !== "" && b !== "" && Number(a) === Number(b));

export type NumericInputProps = NumericRules &
  Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type" | "defaultValue" | "list"> & {
    /** Point-decimal string, "" when empty. */
    value: string;
    onValueChange(value: string): void;
  };

/**
 * The only numeric input of the app. A text input (no wheel or spinner changes) that keeps exactly what was typed or
 * pasted in Colombian format; a text that is not a number for the field shows why and is never turned into one.
 */
export function NumericInput({ value, onValueChange, integer, decimals, negative, list, ...props }: NumericInputProps) {
  const rules = { integer, decimals, negative, list };
  const errorId = useId();
  const [text, setText] = useState("");
  const typed = read(text, rules);
  const mine = same(typed.value, value) || (value === "NaN" && typed.error !== undefined);
  const shown = mine ? text : value.startsWith(REFUSED) ? value.slice(1) : list ? value : value.replace(".", ",");
  const { error } = read(shown, rules);
  return (
    <div className="flex w-full min-w-0 flex-col gap-1">
      <Input
        type="text"
        autoComplete="off"
        // The iOS decimal keypad has no minus sign.
        inputMode={list || negative ? "text" : integer || decimals === 0 ? "numeric" : "decimal"}
        {...props}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={[props["aria-describedby"], error && errorId].filter(Boolean).join(" ") || undefined}
        value={shown}
        onChange={(event) => {
          setText(event.target.value);
          onValueChange(read(event.target.value, rules).value);
        }}
      />
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
