import { z } from "zod";

const URL_COFFEE = "https://api.api-ninjas.com/v1/commodityprice?name=coffee";

/** USc/lb of the contract C; a value outside it is a misread (or another unit), not a price. */
const MIN_USC_LB = 30;
const MAX_USC_LB = 2000;

const responseSchema = z.object({ price: z.number().finite(), updated: z.number().int().optional() });

export interface NyCoffee {
  /** USc/lb, as text. */
  price: string;
  /** Bogotá day of the quote. */
  valueDate: string;
}

const bogotaDay = (unixSeconds: number) => new Date(unixSeconds * 1000 - 5 * 3600_000).toISOString().slice(0, 10);

/** One request to API Ninjas with the key of the server. Any answer that is not a plausible price is an error: nothing is stored. */
export async function fetchNyCoffee(key: string, now: Date = new Date(), fetcher: typeof fetch = fetch): Promise<NyCoffee> {
  const response = await fetcher(URL_COFFEE, { headers: { "X-Api-Key": key }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`API Ninjas answered ${response.status}`);
  const parsed = responseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error("API Ninjas: respuesta inesperada");
  const { price, updated } = parsed.data;
  if (price < MIN_USC_LB || price > MAX_USC_LB) throw new Error("API Ninjas: precio fuera de rango (¿otra unidad?)");
  return { price: String(Math.round(price * 100) / 100), valueDate: bogotaDay(updated ?? Math.floor(now.getTime() / 1000)) };
}
