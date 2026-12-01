import { describe, expect, it } from "vitest";
import { bandInput } from "./pricing";

describe("bandInput price", () => {
  const price = (value: string) => bandInput.shape.price.safeParse(value).success;

  it("refuses zero and accepts decimals", () => {
    expect([price("0"), price("0.00"), price("!1e5")]).toEqual([false, false, false]);
    expect([price("2400000"), price("2400000.5")]).toEqual([true, true]);
  });
});
