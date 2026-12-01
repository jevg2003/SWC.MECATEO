import { createHash } from "node:crypto";
import type { PgBoss } from "pg-boss";
import type { TxContext } from "../db/client";
import { PRICING_SNAPSHOT_QUEUE } from "../jobs/queues";

/** One snapshot job per set of FR 94 and contract C versions, sent in the caller's transaction. */
export async function enqueueSnapshot(
  tx: TxContext,
  boss: Pick<PgBoss, "send">,
  valueDate: string,
  versions: readonly { indicator: string; version: number }[],
): Promise<void> {
  const priced = versions.filter((v) => v.indicator !== "FNC_PASILLA").map((v) => `${v.indicator}:${v.version}`).join("|");
  const hash = createHash("sha256").update(priced).digest("hex").slice(0, 16);
  await boss.send(PRICING_SNAPSHOT_QUEUE, { valueDate }, { singletonKey: `snapshot:${valueDate}:${hash}`, db: tx });
}
