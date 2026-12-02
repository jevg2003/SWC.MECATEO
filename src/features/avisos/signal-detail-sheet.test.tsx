// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Signal } from "@/core/domain/signal";
import { useAlertsStore } from "@/stores/alerts.store";
import { makeSignal } from "@/stores/test-utils";
import { SignalDetailSheet } from "./signal-detail-sheet";

const SIGNAL: Signal = makeSignal("trm.daily-move.v1:trm:2026-10-12", {
  ruleId: "trm.daily-move.v1",
  ruleText: "Variación diaria de la TRM de 1% o más frente al día anterior",
  dimension: "market",
  title: "La TRM subió 2,5 % el 2026-10-12",
  detail: "COP 4.100 frente a COP 4.000 del día anterior.",
  evidence: [{ kind: "observation", ref: "trm:2026-10-12" }],
  provenance: [
    {
      sourceId: "trm",
      url: "https://www.datos.gov.co/resource/32sa-8pi3.json",
      fetchedAt: "2026-10-20T12:00:00.000Z",
      license: "CC BY-SA 4.0",
      attribution: "Superintendencia Financiera de Colombia vía datos.gov.co",
    },
  ],
});

function open(signal: Signal = SIGNAL, onOpenChange = vi.fn()) {
  render(<SignalDetailSheet signal={signal} onOpenChange={onOpenChange} />);
  return onOpenChange;
}

const alertOf = (id: string) => useAlertsStore.getState().alerts.find((alert) => alert.signalId === id);

describe("SignalDetailSheet", () => {
  beforeEach(() => {
    useAlertsStore.setState({ alerts: [] });
  });
  afterEach(cleanup);

  it("shows the rule with its threshold, the evidence and the provenance", () => {
    open();

    expect(screen.getByText(SIGNAL.ruleText)).toBeInTheDocument();
    expect(screen.getByText(/trm:2026-10-12/)).toBeInTheDocument();
    expect(screen.getByText("CC BY-SA 4.0")).toBeInTheDocument();
    expect(screen.getByText(/Superintendencia Financiera de Colombia/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver registro original/ })).toHaveAttribute(
      "href",
      SIGNAL.provenance[0].url,
    );
  });

  it("refuses to dismiss without a note and says why", async () => {
    const user = userEvent.setup();
    const onOpenChange = open();

    await user.click(screen.getByRole("button", { name: "Descartar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Escriba una nota para descartar el aviso.");
    expect(alertOf(SIGNAL.id)?.state).not.toBe("dismissed");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("dismisses with a note and keeps the note", async () => {
    const user = userEvent.setup();
    const onOpenChange = open();

    await user.type(screen.getByLabelText(/Nota/), "Movimiento ya revisado");
    await user.click(screen.getByRole("button", { name: "Descartar" }));

    expect(alertOf(SIGNAL.id)).toMatchObject({ state: "dismissed", note: "Movimiento ya revisado" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("marks as reviewed without a note", async () => {
    const user = userEvent.setup();
    open();

    await user.click(screen.getByRole("button", { name: "Marcar revisada" }));

    expect(alertOf(SIGNAL.id)?.state).toBe("reviewed");
  });
});
