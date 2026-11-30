// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeContainer, renderWithQuery, resetStores, trmRecord } from "@/features/entorno/test-utils";
import { useWatchlistStore } from "@/stores/watchlist.store";

const fetchTrm = vi.fn();

vi.mock("@/features/entorno/container", () => ({ getContainer: () => fakeContainer() }));
vi.mock("@/features/trm/api", () => ({ fetchTrm: (...args: unknown[]) => fetchTrm(...args) }));

import { TimelineView } from "./timeline-view";

describe("TimelineView", () => {
  beforeEach(() => {
    resetStores();
    fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "3900"), trmRecord("2026-10-16", "3899")]);
  });
  afterEach(cleanup);

  it("shows the empty state when there are no events", async () => {
    renderWithQuery(<TimelineView />);

    expect(await screen.findByText("No hay eventos para mostrar")).toBeInTheDocument();
  });

  it("lists events newest first", async () => {
    fetchTrm.mockResolvedValue([
      trmRecord("2026-10-19", "4000"),
      trmRecord("2026-10-16", "3900"),
      trmRecord("2026-10-15", "3800"),
    ]);
    renderWithQuery(<TimelineView />);

    const items = await screen.findAllByText(/La TRM (subió|bajó)/);
    expect(items[0]).toHaveTextContent("2026-10-19");
  });

  it("gives every event row a leading icon for its kind", async () => {
    fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "4000"), trmRecord("2026-10-16", "3900")]);
    renderWithQuery(<TimelineView />);

    const row = (await screen.findAllByText(/La TRM (subió|bajó)/))[0].closest("li") as HTMLElement;
    expect(row.querySelector('[data-slot="event-media"] svg')).not.toBeNull();
  });

  it("filters events to what the user follows (RF-15)", async () => {
    fetchTrm.mockResolvedValue([trmRecord("2026-10-19", "4000"), trmRecord("2026-10-16", "3900")]);
    useWatchlistStore.setState({ indicators: [] });
    const user = userEvent.setup();
    renderWithQuery(<TimelineView />);

    expect((await screen.findAllByText(/La TRM (subió|bajó)/)).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("checkbox", { name: "Solo lo que sigo" }));
    expect(screen.queryByText(/La TRM (subió|bajó)/)).not.toBeInTheDocument();

    useWatchlistStore.setState({ indicators: ["trm"] });
    expect((await screen.findAllByText(/La TRM (subió|bajó)/)).length).toBeGreaterThan(0);
  });
});
