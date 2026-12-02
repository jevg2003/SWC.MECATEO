// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { NumericInput, type NumericRules } from "./numeric-input";

afterEach(cleanup);

function Harness({ initial = "", ...rules }: NumericRules & { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <NumericInput aria-label="n" value={value} onValueChange={setValue} {...rules} />
      <output>{value}</output>
    </>
  );
}

const input = () => screen.getByLabelText("n");
const sent = () => screen.getByRole("status").textContent;

async function typed(text: string, rules: NumericRules = {}) {
  render(<Harness {...rules} />);
  await userEvent.type(input(), text);
}

async function pasted(text: string, rules: NumericRules = {}) {
  render(<Harness {...rules} />);
  await userEvent.click(input());
  await userEvent.paste(text);
}

/** Marked as invalid: no contract can read it, so it can never be saved as another number. */
const refused = (text: string) => `!${text}`;

describe("NumericInput", () => {
  it.each([
    ["1e5", {}],
    ["abc", {}],
    ["-5", {}],
    ["19200,50", { integer: true }],
    ["1,2345", { decimals: 2 }],
    ["1.23,4", {}],
    ["1,2,3", {}],
    ["94.5", { list: true }],
  ] as [string, NumericRules][])("keeps %s as typed and as pasted, shows an error and sends no number", async (text, rules) => {
    for (const enter of [typed, pasted]) {
      await enter(text, rules);
      expect(input()).toHaveValue(text);
      expect(sent()).toBe(refused(text));
      expect(input()).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByRole("alert")).not.toBeEmptyDOMElement();
      cleanup();
    }
  });

  it.each([
    ["19200,50", { decimals: 2 }, "19200.50"],
    ["2400000,5", {}, "2400000.5"],
    ["1.234,5", {}, "1234.5"],
    ["2.400.000", { decimals: 3 }, "2400000"],
    ["2.130.000", { integer: true }, "2130000"],
    ["380.5", {}, "380.5"],
    ["0,125", {}, "0.125"],
    ["-2,5", { negative: true }, "-2.5"],
  ] as [string, NumericRules, string][])("reads %s the same typed or pasted, without rewriting it", async (text, rules, value) => {
    for (const enter of [typed, pasted]) {
      await enter(text, rules);
      expect(input()).toHaveValue(text);
      expect(sent()).toBe(value);
      expect(screen.queryByRole("alert")).toBeNull();
      cleanup();
    }
  });

  it.each(["019.200", "00.5"])("refuses %s: reading its dot as a decimal point would shrink it", async (text) => {
    await pasted(text, { decimals: 3 });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue(text);
  });

  it("sends a point-decimal string while the comma is being typed", async () => {
    await typed("1,");
    expect(sent()).toBe("1");
    await userEvent.type(input(), "50");
    expect(input()).toHaveValue("1,50");
    expect(sent()).toBe("1.50");
  });

  it("accepts digits, commas and spaces in a list of whole numbers", async () => {
    await typed("94, 95", { list: true });
    expect(sent()).toBe("94, 95");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a stored value with a comma", () => {
    render(<Harness initial="2000.50" decimals={2} />);
    expect(input()).toHaveValue("2000,50");
  });

  it("can be emptied after a refused text", async () => {
    await typed("-5");
    await userEvent.clear(input());
    expect(sent()).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
