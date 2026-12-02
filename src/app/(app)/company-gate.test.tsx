// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyCompanies } from "@/contracts/companies";
import { defaultNewsTerms } from "@/core/company/profile";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));

import { CompanyGate } from "./company-gate";

const company = (id: string) => ({ id, name: id, displayName: id, role: "ADMIN" as const, city: "", activity: "", newsTerms: defaultNewsTerms(), initial: false });
const answer = (companies: string[], activeCompanyId: string | null): MyCompanies => ({
  companies: companies.map(company),
  activeCompanyId,
  canCreate: false,
  coffeeTypes: [],
  units: [],
});

function KeyHash() {
  const client = useQueryClient();
  return <p>{client.getDefaultOptions().queries?.queryKeyHashFn?.(["market.snapshot"])}</p>;
}

const renderGate = (response: Response) => {
  vi.stubGlobal("fetch", vi.fn(async () => response));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CompanyGate>
        <p>Contenido</p>
        <KeyHash />
      </CompanyGate>
    </QueryClientProvider>,
  );
};

describe("CompanyGate", () => {
  beforeEach(() => replace.mockClear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("sends the user to the onboarding when no company exists", async () => {
    renderGate(Response.json(answer([], null)));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));
    expect(screen.queryByText("Contenido")).not.toBeInTheDocument();
  });

  it("sends the user to the picker when companies exist but none is active", async () => {
    renderGate(Response.json(answer(["a", "b"], null)));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/empresas"));
    expect(screen.queryByText("Contenido")).not.toBeInTheDocument();
  });

  it("reloads when the window gets focus and another window switched company", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    renderGate(Response.json(answer(["a", "b"], "a")));
    await screen.findByText("Contenido");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(answer(["a", "b"], "b"))));
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(reload).toHaveBeenCalled());
  });

  it("renders the screen with query keys hashed per company", async () => {
    renderGate(Response.json(answer(["a", "b"], "b")));
    expect(await screen.findByText("Contenido")).toBeInTheDocument();
    expect(screen.getByText('["b","market.snapshot"]')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("lets the screens show their own error when the companies cannot be read", async () => {
    renderGate(Response.json({ code: "INTERNAL", message: "Error interno" }, { status: 500 }));
    expect(await screen.findByText("Contenido")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
