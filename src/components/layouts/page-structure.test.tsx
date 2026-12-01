// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { FormSection } from "@/components/forms/form-section";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AsideLayout, AsidePanel } from "./aside-layout";
import { SectionHeader } from "./section-header";

afterEach(cleanup);

describe("FormSection", () => {
  it("names the section by its step and title", () => {
    render(
      <FormSection step={2} title="Cómo se fija el precio" description="Elija la fórmula.">
        <input aria-label="Campo" />
      </FormSection>,
    );
    expect(screen.getByRole("region", { name: "Cómo se fija el precio" })).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByLabelText("Campo")).toBeInTheDocument();
  });
});

describe("AsideLayout", () => {
  it("sets the side column width and labels the panel by its title", () => {
    const { container } = render(<AsideLayout asideWidth={360} main={<p>Contenido</p>} aside={<AsidePanel title="Resultado" description="Vista previa" sticky>x</AsidePanel>} />);
    expect(container.firstElementChild).toHaveStyle({ "--aside-width": "360px" });
    const panel = screen.getByRole("complementary", { name: "Resultado" });
    expect(panel).toHaveClass("lg:sticky");
  });
});

describe("SectionHeader", () => {
  it("renders an h2 with its description and actions", () => {
    render(<SectionHeader title="Alertas" description="Qué señalan los datos." actions={<a href="#">Ver todas</a>} />);
    expect(screen.getByRole("heading", { level: 2, name: "Alertas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver todas" })).toBeInTheDocument();
  });
});

describe("Switch", () => {
  function Harness() {
    const [on, setOn] = useState(false);
    return <Switch checked={on} onCheckedChange={setOn} aria-label="Internet" />;
  }

  it("toggles aria-checked on click", async () => {
    render(<Harness />);
    const control = screen.getByRole("switch", { name: "Internet" });
    expect(control).toHaveAttribute("aria-checked", "false");
    await userEvent.click(control);
    expect(control).toHaveAttribute("aria-checked", "true");
  });
});

describe("Table", () => {
  it("keeps a wide table inside its own scrolling box", () => {
    const { container } = render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>28 nov</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(container.firstElementChild).toHaveClass("overflow-x-auto");
    expect(screen.getByRole("columnheader", { name: "Fecha" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "28 nov" })).toBeInTheDocument();
  });
});
