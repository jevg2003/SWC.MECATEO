// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { GLOSSARY } from "@/lib/glossary";
import { Term } from "./term";

afterEach(cleanup);

describe("Term", () => {
  it("opens the meaning of the word on a tap", async () => {
    render(<Term k="fr" />);
    const user = userEvent.setup();
    expect(screen.queryByText(/cuántos kilos de café seco/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "FR 94: qué es" }));
    expect(await screen.findByText(/cuántos kilos de café seco/)).toBeInTheDocument();
  });

  it("every word has a label and a definition of one short paragraph", () => {
    for (const entry of Object.values(GLOSSARY)) {
      expect(entry.label.length).toBeGreaterThan(1);
      expect(entry.text.length).toBeGreaterThan(20);
      expect(entry.text.length).toBeLessThan(260);
    }
  });
});
