"use client";

import { useState, type ComponentProps } from "react";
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

/** The text to show for what the input now holds, or null to refuse the edit. */
function accept(raw: string, previous: string, { integer, decimals, negative, list }: NumericRules): string | null {
  if (list) return /^[\d, ]*$/.test(raw) ? raw : null;
  let text = raw.trim();
  if (THOUSANDS.test(text)) text = text.replaceAll(".", "");
  else if (!integer) text = text.replace(".", ",");
  if (!(negative ? /^-?\d*(,\d*)?$/ : /^\d*(,\d*)?$/).test(text)) return null;
  const most = integer ? 0 : decimals;
  const [, fraction] = text.split(",");
  const surplus = fraction !== undefined && most !== undefined && (most === 0 || fraction.length > most);
  // A stored value with more decimals than the field takes can still be erased.
  return surplus && text.length >= previous.length ? null : text;
}

/** The point-decimal string of the contracts. */
const toValue = (text: string, list?: boolean) => (list ? text : text.replace(/,$/, "").replace(/^(-?),/, "$10.").replace(",", "."));

const same = (a: string, b: string) => a === b || (a !== "" && b !== "" && Number(a) === Number(b));

export type NumericInputProps = NumericRules &
  Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type" | "defaultValue" | "list"> & {
    /** Point-decimal string, "" when empty. */
    value: string;
    onValueChange(value: string): void;
  };

/**
 * The only numeric input of the app. A text input (no wheel or spinner changes) that refuses any edit, typed,
 * pasted or composed, holding anything but a number in Colombian format.
 */
export function NumericInput({ value, onValueChange, integer, decimals, negative, list, ...props }: NumericInputProps) {
  const [text, setText] = useState("");
  const shown = same(toValue(text, list), value) ? text : list ? value : value.replace(".", ",");
  return (
    <Input
      type="text"
      autoComplete="off"
      // The iOS decimal keypad has no minus sign.
      inputMode={list || negative ? "text" : integer || decimals === 0 ? "numeric" : "decimal"}
      {...props}
      value={shown}
      onChange={(event) => {
        const next = accept(event.target.value, shown, { integer, decimals, negative, list });
        if (next === null) return;
        setText(next);
        onValueChange(toValue(next, list));
      }}
    />
  );
}
