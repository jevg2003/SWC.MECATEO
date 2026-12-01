// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Seasonality } from "@/contracts/seasonality";
import { SeasonalityTable } from "./seasonality-panel";

afterEach(cleanup);

const month = (i: number, years: number, average: number | null) => ({ month: i + 1, years, days: years, average, changeYears: 0, changePct: null });
const data = (months: Seasonality["months"]): Seasonality => ({ indicator: "FNC_FR94", unit: "COP/carga", minYears: 3, months, seasons: [] });

describe("SeasonalityTable", () => {
  it("says what is missing instead of twelve rows of 'muestra insuficiente'", () => {
    render(<SeasonalityTable data={data(Array.from({ length: 12 }, (_, i) => month(i, i === 10 ? 1 : 0, null)))} />);
    expect(screen.getByText("Todavía no hay suficiente historia")).toBeInTheDocument();
    expect(screen.getByText(/Necesita al menos 3 años de precios y hoy hay 1 año/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows the table as soon as one month has an average", () => {
    render(<SeasonalityTable data={data(Array.from({ length: 12 }, (_, i) => month(i, i === 0 ? 3 : 1, i === 0 ? 500 : null)))} />);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByText("Todavía no hay suficiente historia")).toBeNull();
  });
});
