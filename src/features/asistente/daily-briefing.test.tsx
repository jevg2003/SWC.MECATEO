// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DailyBriefing } from "./daily-briefing";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DailyBriefing", () => {
  it("shows the summary of today, one paragraph per line", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ briefing: { day: "2026-12-01", text: "Línea uno.\nLínea dos.", createdAt: "2026-12-01T22:05:00.000Z" } })));
    render(<DailyBriefing />);
    expect(await screen.findByText("Resumen de hoy")).toBeInTheDocument();
    expect(screen.getByText("Línea uno.")).toBeInTheDocument();
    expect(screen.getByText("Línea dos.")).toBeInTheDocument();
  });

  it("shows nothing before today's summary exists or when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ briefing: null })));
    const { container } = render(<DailyBriefing />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(container).toBeEmptyDOMElement();
    cleanup();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    const failed = render(<DailyBriefing />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(failed.container).toBeEmptyDOMElement();
  });
});
