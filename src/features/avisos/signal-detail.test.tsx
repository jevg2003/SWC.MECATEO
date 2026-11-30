// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAlertsStore } from "@/stores/alerts.store";
import { makeSignal } from "@/stores/test-utils";
import { SignalDetail } from "./signal-detail";

const SIGNAL = makeSignal("trm.daily-move.v1:trm:2026-10-12", {
  evidence: [
    { kind: "observation", ref: "trm:2026-10-12" },
    { kind: "news", ref: "https://example.com/nota" },
  ],
});

describe("SignalDetail evidence", () => {
  beforeEach(() => {
    useAlertsStore.setState({ alerts: [] });
  });
  afterEach(cleanup);

  it("shows a decorative icon per evidence kind next to its label", () => {
    render(<SignalDetail signal={SIGNAL} onDone={vi.fn()} />);

    const items = screen.getByRole("heading", { name: "Evidencia" }).parentElement!.querySelectorAll("li");
    expect(items).toHaveLength(2);
    expect(items[0].querySelector('svg.lucide-eye[aria-hidden="true"]')).not.toBeNull();
    expect(items[1].querySelector('svg.lucide-newspaper[aria-hidden="true"]')).not.toBeNull();
    expect(items[0]).toHaveTextContent("trm:2026-10-12");
  });
});
