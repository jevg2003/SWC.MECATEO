import { seasonalityOutput, type Seasonality } from "@/contracts/seasonality";
import type { MarketIndicatorId } from "@/contracts/shared/market";
import { fetchJson } from "@/features/mercado/api";

export const fetchSeasonality = (indicator: MarketIndicatorId): Promise<Seasonality> => fetchJson(`/api/seasonality?${new URLSearchParams({ indicator })}`, seasonalityOutput);
