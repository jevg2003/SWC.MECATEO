import { and, asc, desc, eq } from "drizzle-orm";
import { alertEvidenceSchema, type Alerts, type AlertView } from "@/contracts/alerts";
import type { CompanyId } from "@/contracts/shared/company";
import { AppError } from "@/contracts/shared/errors";
import { bogotaDateKey } from "@/core/time/bogota";
import type { Db } from "../db/client";
import { alert, alertSeen } from "./schema";
import { alertTexts } from "./wording";

/** shortcut: only the newest rows are listed (about three months); paginate when someone needs older ones. */
const LISTED = 120;

/** Current = the newest alert of each (horizon, use) that has not expired; everything else is history. */
export async function listAlerts(db: Db, companyId: CompanyId, userEmail: string, now: Date): Promise<Alerts> {
  const today = bogotaDateKey(now);
  const rows = await db
    .select({ alert, seenAt: alertSeen.seenAt })
    .from(alert)
    .leftJoin(alertSeen, and(eq(alertSeen.alertId, alert.id), eq(alertSeen.userEmail, userEmail)))
    .where(eq(alert.companyId, companyId))
    .orderBy(desc(alert.valueDate), asc(alert.horizonDays))
    .limit(LISTED);

  const current: AlertView[] = [];
  const history: AlertView[] = [];
  const newest = new Set<string>();
  for (const { alert: row, seenAt } of rows) {
    const evidence = alertEvidenceSchema.safeParse(row.evidence);
    // A signal is never shown without its evidence.
    if (row.outcome === "NO_SIGNAL" ? row.noSignalReason === null : !evidence.success) continue;
    const view: AlertView = {
      id: row.id,
      valueDate: row.valueDate,
      horizonDays: row.horizonDays,
      use: row.use,
      outcome: row.outcome,
      noSignalReason: row.noSignalReason,
      ...(evidence.success ? alertTexts(row.outcome, row.horizonDays, evidence.data) : { statement: null, backtestText: null, costNote: null }),
      validUntil: row.validUntil,
      seen: seenAt !== null,
    };
    const key = `${row.horizonDays}:${row.use}`;
    (!newest.has(key) && row.validUntil >= today ? current : history).push(view);
    newest.add(key);
  }
  return { current, history, newCount: current.filter((item) => !item.seen).length };
}

export async function markSeen(db: Db, companyId: CompanyId, userEmail: string, alertId: string): Promise<{ seen: true }> {
  const [found] = await db.select({ id: alert.id }).from(alert).where(and(eq(alert.companyId, companyId), eq(alert.id, alertId))).limit(1);
  if (!found) throw new AppError("NOT_FOUND", "La alerta no existe");
  await db.insert(alertSeen).values({ companyId, userEmail, alertId }).onConflictDoNothing();
  return { seen: true };
}
