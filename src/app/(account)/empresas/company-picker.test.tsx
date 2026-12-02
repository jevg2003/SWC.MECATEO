// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MyCompanies } from "@/contracts/companies";
import { defaultNewsTerms } from "@/core/company/profile";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));

import { CompanyPicker } from "./company-picker";

const company = (id: string, name: string) => ({ id, name, displayName: name, role: "ADMIN" as const, city: "Cali", activity: "", newsTerms: defaultNewsTerms(), initial: false });
const data: MyCompanies = { companies: [company("a", "Uno"), company("b", "Dos")], activeCompanyId: "a", canCreate: false, coffeeTypes: [], units: [] };

const calls: [string, string | undefined][] = [];
const renderPicker = (answer: MyCompanies) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push([url, init?.body as string | undefined]);
      return Response.json(url === "/api/companies" ? answer : { companyId: "b" });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CompanyPicker />
    </QueryClientProvider>,
  );
};

describe("CompanyPicker", () => {
  beforeEach(() => {
    calls.length = 0;
    replace.mockClear();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("activates the chosen company on the server", async () => {
    renderPicker(data);
    await userEvent.click(await screen.findByRole("button", { name: "Abrir Dos" }));
    await waitFor(() => expect(calls).toContainEqual(["/api/companies/active", JSON.stringify({ companyId: "b" })]));
    expect(screen.queryByRole("button", { name: "Crear nueva empresa" })).not.toBeInTheDocument();
  });

  it("offers creation only to who may create", async () => {
    renderPicker({ ...data, canCreate: true });
    expect(await screen.findByRole("button", { name: "Crear nueva empresa" })).toBeInTheDocument();
  });

  it("goes to the onboarding when an operator has no company", async () => {
    renderPicker({ ...data, companies: [], activeCompanyId: null, canCreate: true });
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding"));
  });
});
