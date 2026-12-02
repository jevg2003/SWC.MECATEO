// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Health } from "@/contracts/health";
import { firstProblem, HealthStrip } from "./health-strip";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const item = (source: Health["items"][number]["source"], state: Health["items"][number]["state"], message: string) => ({ source, state, message, checkedAt: "2026-12-01T15:00:00.000Z" });

function show(items: Health["items"]) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ items })));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <HealthStrip />
    </QueryClientProvider>,
  );
}

describe("HealthStrip", () => {
  it("says everything is up to date", async () => {
    show([item("fnc", "ok", "Precio de la FNC al día."), item("trm", "ok", "TRM al día.")]);
    expect(await screen.findByText("Todo al día")).toBeInTheDocument();
  });

  it("shows the first problem, a missing source before a late one", async () => {
    show([item("fnc", "late", "Falta el precio de la FNC de hoy. Se reintenta a las 12:00."), item("trm", "missing", "Falta la TRM de hoy. Se reintenta cada 30 minutos.")]);
    expect(await screen.findByText("Falta la TRM de hoy. Se reintenta cada 30 minutos.")).toBeInTheDocument();
    expect(screen.queryByText("Todo al día")).toBeNull();
  });

  it("shows nothing when the check cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <HealthStrip />
      </QueryClientProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it("firstProblem is null when all is ok", () => {
    expect(firstProblem({ items: [item("fnc", "ok", "x")] })).toBeNull();
  });
});
