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

describe("NumericInput", () => {
  it.each([
    ["1e5", "15"],
    ["1E+5", "15"],
    ["abc", ""],
    ["-3", "3"],
  ])("never holds letters or signs when typing %s", async (text, shown) => {
    await typed(text);
    expect(input()).toHaveValue(shown);
    expect(sent()).toBe(shown);
  });

  it.each(["1e5", "abc", "-3", "+3", "1.23,4", "1,2,3"])("refuses the whole paste of %s", async (text) => {
    await pasted(text);
    expect(input()).toHaveValue("");
    expect(sent()).toBe("");
  });

  it.each([
    ["1.234,5", "1234,5", "1234.5"],
    ["2.130.000", "2130000", "2130000"],
    ["380.5", "380,5", "380.5"],
    ["0,125", "0,125", "0.125"],
  ])("reads a pasted %s with the Colombian format", async (text, shown, value) => {
    await pasted(text);
    expect(input()).toHaveValue(shown);
    expect(sent()).toBe(value);
  });

  it("keeps the comma on screen and sends a point-decimal string", async () => {
    await typed("1,");
    expect(input()).toHaveValue("1,");
    expect(sent()).toBe("1");
    await userEvent.type(input(), "50");
    expect(input()).toHaveValue("1,50");
    expect(sent()).toBe("1.50");
  });

  it("takes a typed point as the decimal comma where decimals are allowed", async () => {
    await typed("380.5");
    expect(input()).toHaveValue("380,5");
  });

  it("ignores typed thousands points in a whole-number field", async () => {
    await typed("2.130.000", { integer: true });
    expect(sent()).toBe("2130000");
    expect(input()).toHaveAttribute("inputmode", "numeric");
  });

  it("stops at the decimals of the field", async () => {
    await typed("1,2345", { decimals: 2 });
    expect(sent()).toBe("1.23");
  });

  it("allows a leading minus only where negatives are valid", async () => {
    await typed("-2,5", { negative: true });
    expect(sent()).toBe("-2.5");
  });

  it("accepts only digits, commas and spaces in a list of whole numbers", async () => {
    await typed("94, 9e5-", { list: true });
    expect(input()).toHaveValue("94, 95");
  });

  it("shows a stored value with a comma and lets surplus decimals be erased", async () => {
    render(<Harness initial="2000.50" integer />);
    expect(input()).toHaveValue("2000,50");
    await userEvent.type(input(), "{Backspace}");
    expect(input()).toHaveValue("2000,5");
  });
});
