import { bandOptionsOutput, bandUserOutput, type BandInput } from "@/contracts/pricing";
import { fetchJson } from "@/features/mercado/api";

export const fetchBandOptions = () => fetchJson("/api/pricing/options", bandOptionsOutput);

export const fetchBand = ({ coffeeType, fr, price }: BandInput) => {
  const query = new URLSearchParams({ coffeeType, fr: String(fr), ...(price && { price }) });
  return fetchJson(`/api/pricing/band?${query}`, bandUserOutput);
};
