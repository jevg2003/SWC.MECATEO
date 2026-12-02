// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UsuariosTab } from "./usuarios-tab";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Usuarios", () => {
  it("shows only the success message after inviting, with the email marked required", async () => {
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) =>
      Response.json(init?.method === "POST" ? { email: "nuevo@x.co" } : { members: [] }),
    );
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <UsuariosTab />
      </QueryClientProvider>,
    );
    const user = userEvent.setup();
    expect(screen.queryByText("(opcional)")).toBeNull();
    await user.type(screen.getByLabelText("Correo"), "nuevo@x.co");
    await user.click(screen.getByRole("button", { name: "Invitar" }));
    expect(await screen.findByText("Usuario nuevo@x.co registrado.")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText("Escriba un correo válido")).toBeNull();
  });
});
