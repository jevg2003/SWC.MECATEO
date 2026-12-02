// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PageHeader } from "./page-header";

afterEach(cleanup);

describe("PageHeader", () => {
  it("renders the title as the only h1, with its description and actions", () => {
    render(<PageHeader title="Mercado" description="Los precios de hoy." actions={<button type="button">Cargar</button>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Mercado" })).toBeInTheDocument();
    expect(screen.getByText("Los precios de hoy.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cargar" })).toBeInTheDocument();
  });

  it("omits the description and the actions when not given", () => {
    const { container } = render(<PageHeader title="Mercado" />);
    expect(container.querySelector("p")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
