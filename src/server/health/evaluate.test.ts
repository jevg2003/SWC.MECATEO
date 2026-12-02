import { describe, expect, it } from "vitest";
import { evaluateHealth, type HealthFacts } from "./evaluate";

// Tuesday 2026-12-01 (Bogotá = UTC-5). The previous business day is Monday 2026-11-30.
const at = (time: string, day = "2026-12-01") => new Date(`${day}T${time}:00-05:00`);
const NO_HOLIDAYS = new Set<string>();

const fresh: HealthFacts = {
  fncDate: "2026-12-01",
  kcDate: "2026-12-01",
  trm: { validFrom: "2026-12-01", validTo: null },
  newsLastOkAt: at("06:00"),
  bandDate: "2026-11-30",
  autoCapture: true,
};
const by = (facts: Partial<HealthFacts>, now: Date, holidays = NO_HOLIDAYS) => Object.fromEntries(evaluateHealth({ ...fresh, ...facts }, now, holidays).map((c) => [c.source, c]));

describe("data health", () => {
  it("everything stored for today is ok, one check per source in a fixed order", () => {
    const checks = evaluateHealth(fresh, at("10:00"), NO_HOLIDAYS);
    expect(checks.map((c) => [c.source, c.state])).toEqual([["fnc", "ok"], ["trm", "ok"], ["news", "ok"], ["band", "ok"]]);
  });

  it("today's FNC price missing, with yesterday's in place, is late and says when it retries", () => {
    const { fnc } = by({ fncDate: "2026-11-30" }, at("10:00"));
    expect(fnc).toMatchObject({ state: "late", expectedOn: "2026-12-01", lastOkOn: "2026-11-30" });
    expect(fnc!.message).toBe("Falta el precio de la FNC de hoy. Se reintenta a las 12:00.");
  });

  it("names the contract C close when it is the one missing, and tells a manual setup to load it by hand", () => {
    const { fnc } = by({ kcDate: "2026-11-30", autoCapture: false }, at("10:00"));
    expect(fnc!.message).toBe("Falta el cierre del contrato C de hoy. Cárguelo a mano en Mercado.");
  });

  it("after the last capture of the day it waits for the next business day", () => {
    expect(by({ fncDate: "2026-11-30" }, at("16:30")).fnc!.message).toContain("el próximo día hábil");
  });

  it("an FNC price older than the last closed business day is missing, never loaded is missing", () => {
    expect(by({ fncDate: "2026-11-25" }, at("10:00")).fnc!.state).toBe("missing");
    expect(by({ fncDate: null, kcDate: null }, at("10:00")).fnc).toMatchObject({ state: "missing", lastOkOn: null });
  });

  it("on a weekend the last business day is what is expected", () => {
    const saturday = at("10:00", "2026-11-28");
    expect(by({ fncDate: "2026-11-27", kcDate: "2026-11-27", trm: { validFrom: "2026-11-27", validTo: "2026-11-30" }, bandDate: "2026-11-27" }, saturday).fnc).toMatchObject({ state: "ok", expectedOn: "2026-11-27" });
  });

  it("a holiday counts like a weekend", () => {
    expect(by({ fncDate: "2026-11-30", kcDate: "2026-11-30" }, at("10:00"), new Set(["2026-12-01"])).fnc).toMatchObject({ state: "ok", expectedOn: "2026-11-30" });
  });

  it("the TRM is late early in the morning and missing later", () => {
    const old = { validFrom: "2026-11-30", validTo: "2026-11-30" };
    expect(by({ trm: old }, at("08:00")).trm!.state).toBe("late");
    expect(by({ trm: old }, at("10:00")).trm).toMatchObject({ state: "missing", message: "Falta la TRM de hoy. Se reintenta cada 30 minutos." });
    expect(by({ trm: null }, at("08:00")).trm!.state).toBe("missing");
  });

  it("news: fresh within 18 hours, late within 48, missing after that or before the first capture", () => {
    const hoursAgo = (n: number) => new Date(at("10:00").getTime() - n * 3_600_000);
    expect(by({ newsLastOkAt: hoursAgo(17) }, at("10:00")).news!.state).toBe("ok");
    expect(by({ newsLastOkAt: hoursAgo(30) }, at("10:00")).news!.state).toBe("late");
    expect(by({ newsLastOkAt: hoursAgo(60) }, at("10:00")).news!.state).toBe("missing");
    expect(by({ newsLastOkAt: null }, at("10:00")).news).toMatchObject({ state: "missing", message: "Todavía no se han leído noticias." });
  });

  it("the band: yesterday's stands before 17:00, today's is due after it", () => {
    expect(by({ bandDate: "2026-11-30" }, at("16:59")).band!.state).toBe("ok");
    expect(by({ bandDate: "2026-11-30" }, at("17:05")).band).toMatchObject({ state: "late", expectedOn: "2026-12-01" });
    expect(by({ bandDate: "2026-12-01" }, at("17:05")).band!.state).toBe("ok");
    expect(by({ bandDate: null }, at("17:05")).band!.state).toBe("missing");
    expect(by({ bandDate: "2026-11-20" }, at("10:00")).band!.message).toContain("contratos y costos");
  });
});
