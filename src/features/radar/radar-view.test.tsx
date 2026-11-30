// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeAdapter, fakeContainer, renderWithQuery, resetStores, trmRecord } from "@/features/entorno/test-utils";
import { useAlertsStore } from "@/stores/alerts.store";
import { useWatchlistStore } from "@/stores/watchlist.store";

const newsFetch = vi.fn();
const fetchTrm = vi.fn();

vi.mock("@/features/entorno/container", () => ({ getContainer: () => fakeContainer({ news: fakeAdapter("news-rss", newsFetch) }) }));
vi.mock("@/features/trm/api", () => ({ fetchTrm: (...args: unknown[]) => fetchTrm(...args) }));

import { RadarView } from "./radar-view";

describe("RadarView", () => {
  beforeEach(() => {
    resetStores();
    newsFetch.mockResolvedValue({ ok: false, error: { sourceId: "news-rss", kind: "disabled", message: "Fuente desactivada." } });
    fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "3900"), trmRecord("2026-10-16", "3890")]);
  });
  afterEach(cleanup);

  it("shows the empty state when there are no new avisos", async () => {
    renderWithQuery(<RadarView />);

    expect(await screen.findByText("No hay avisos nuevos")).toBeInTheDocument();
    expect(screen.getByText("Aún no ha revisado ningún aviso.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "TRM hoy" })).toHaveAttribute("href", "/mercado");
  });

  it("keeps working when the news fail and names the failing source", async () => {
    newsFetch.mockResolvedValue({ ok: false, error: { sourceId: "news-rss", kind: "network", message: "Las noticias no respondieron a tiempo." } });
    renderWithQuery(<RadarView />);

    expect(await screen.findByText("No pudimos consultar las noticias")).toBeInTheDocument();
    expect(screen.getByText("Las noticias no respondieron a tiempo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(await screen.findByText("TRM hoy")).toBeInTheDocument();
  });

  it("shows the loading skeleton before the sources answer", () => {
    fetchTrm.mockReturnValue(new Promise(() => {}));
    renderWithQuery(<RadarView />);

    expect(screen.getByRole("status", { name: "Consultando las fuentes" })).toBeInTheDocument();
  });

  it("gives each aviso row a leading icon for its dimension", async () => {
    fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "4000"), trmRecord("2026-10-16", "3900")]);
    renderWithQuery(<RadarView />);

    const row = (await screen.findByText(/La TRM subió/)).closest("li") as HTMLElement;
    expect(row.querySelector('[data-slot="event-media"] svg')).not.toBeNull();
  });

  it("reviews an aviso from its row: it leaves the inbox and stays reviewed in the store", async () => {
    fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "4000"), trmRecord("2026-10-16", "3900")]);
    renderWithQuery(<RadarView />);

    await userEvent.click(await screen.findByRole("button", { name: /^Revisar: La TRM subió/ }));

    expect(screen.queryByText(/La TRM subió/)).not.toBeInTheDocument();
    expect(useAlertsStore.getState().alerts.map((alert) => alert.state)).toEqual(["reviewed"]);
  });

  it("filters by tema from the summary and releases the filter with Limpiar", async () => {
    fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "4000"), trmRecord("2026-10-16", "3900")]);
    renderWithQuery(<RadarView />);

    expect(await screen.findByText(/La TRM subió/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Mercado/ }));
    expect(screen.getByRole("combobox", { name: "Tema" })).toHaveValue("market");

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Tema" }), "news");
    expect(screen.queryByText(/La TRM subió/)).not.toBeInTheDocument();
    expect(screen.getByText("Ningún aviso cumple estos filtros")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpiar" }));
    expect(await screen.findByText(/La TRM subió/)).toBeInTheDocument();
  });

  describe("watchlist filter (RF-15)", () => {
    it("shows every new aviso until the toggle is on, then only the followed ones", async () => {
      fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "4000"), trmRecord("2026-10-16", "3900")]);
      useWatchlistStore.setState({ indicators: [] });
      const user = userEvent.setup();
      renderWithQuery(<RadarView />);

      expect(await screen.findByText(/La TRM subió/)).toBeInTheDocument();

      await user.click(screen.getByRole("checkbox", { name: "Solo lo que sigo" }));

      expect(screen.queryByText(/La TRM subió/)).not.toBeInTheDocument();
      expect(useWatchlistStore.getState().onlyFollowed).toBe(true);
    });

    it("explains an empty result caused by the filter", async () => {
      fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "4000"), trmRecord("2026-10-16", "3900")]);
      useWatchlistStore.setState({ indicators: [], onlyFollowed: true });
      renderWithQuery(<RadarView />);

      expect(await screen.findByText("Ningún aviso nuevo es de lo que sigue")).toBeInTheDocument();
    });
  });
});
