import type { Db } from "../../db/client";
import { insertTrmRates } from "../../db/trm-repository";
import { fetchTrmRows, parseTrmRows } from "./datos-gov-co";

/** Job `capture.trm` (plan §9): fetch, validate, insert ranges with ON CONFLICT DO NOTHING. */
export async function captureTrm(db: Db, fetchRows: () => Promise<unknown> = fetchTrmRows): Promise<{ received: number; inserted: number }> {
  const { rates, rejected } = parseTrmRows(await fetchRows());
  if (rejected > 0) console.warn(`[capture.trm] ${rejected} rows rejected by the schema`);
  // An empty answer is a source failure: throwing lets pg-boss retry (retryLimit 6).
  if (rates.length === 0) throw new Error("capture.trm received no valid rows");
  return { received: rates.length, inserted: await insertTrmRates(db, rates) };
}
