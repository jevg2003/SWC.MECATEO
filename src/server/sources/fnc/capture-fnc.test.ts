import { and, eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { fncSourceSchema } from "@/contracts/settings";
import { quote, rawCapture } from "../../db/schema";
import { saveQuoteVersion } from "../../db/quote-repository";
import { createTestCompany, hasTestDb, useTestDb } from "../../db/test-db";
import { saveSetting } from "../../settings/settings";
import { captureFnc } from "./capture-fnc";
import { parseFncSheet } from "./parse-fnc";

/** Synthetic sheet with the wording of the real FNC sheet (see REAL_SHEET below for the real text). */
const SHEET = [
  "Noviembre 30 / 2099",
  "Cierre contrato C Nueva York 268.20 USCent/Lb",
  "Precio total por carga de 125 Kg de pergamino seco FR 94   2,130,000   COP",
  "Nota: pasilla de 6.14Kg y merma del 19.00%",
  "Precio de la pasilla 12,000 COP/kg",
];

/** A one-page PDF with one text line per entry. */
function pdfOf(lines: string[]): Buffer {
  const content = `BT /F1 10 Tf 40 760 Td 14 TL ${lines.map((line) => `(${line}) Tj T*`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, index) => {
    const at = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}`;
  return Buffer.from(`${body}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
}

describe("FNC sheet parser", () => {
  it("reads date, FR 94 price, contract C close and pasilla", () => {
    expect(parseFncSheet(SHEET.join("\n"))).toEqual({ valueDate: "2099-11-30", fncFr94: "2130000", kcClose: "268.20", pasilla: "12000" });
  });

  it.each([0, 1, 2, 4])("refuses the whole sheet when line %i is missing", (missing) => {
    expect(() => parseFncSheet(SHEET.filter((_, i) => i !== missing).join("\n"))).toThrow("PDF de la FNC");
  });

  it("refuses an implausible figure", () => {
    expect(() => parseFncSheet(SHEET.join("\n").replace("2,130,000", "2,130"))).toThrow("PDF de la FNC");
  });
});

/** The text of the real sheet of 2026-12-01, as the reader returns it (only the lines the parser needs, in their order). */
const REAL_SHEET = `Diciembre 01 / 2026
La Federación Nacional de Cafeteros de Colombia ofrece a todos los cafeteros la   garantía de compra , mediante la
publicación de un precio base de mercado que se calcula de acuerdo con la cotización de cierre en la Bolsa de Nueva York
PRECIO EXTERNO
Cierre contrato C Nueva York 263.45 USCent/Lb
PRECIO INTERNO DE REFERENCIA
Precio total por carga de 125 Kg de pergamino seco FR 94   2,070,000   COP
Precio total de pasilla contenida en el pergamino   12,000 COP/Kg
Para café pergamino con factor de rendimiento 94 - pasilla de 6.14Kg y merma del 19.00%
94   93.09   8.16   1,972,080   97,920   2,070,000`;

describe("FNC sheet parser: the real wording", () => {
  it("reads the sheet the FNC publishes today", () => {
    expect(parseFncSheet(REAL_SHEET)).toEqual({ valueDate: "2026-12-01", fncFr94: "2070000", kcClose: "263.45", pasilla: "12000" });
  });

  it("does not take the factor of the line (94) or the 125 kg for the price", () => {
    expect(parseFncSheet(REAL_SHEET).fncFr94).not.toBe("94");
    expect(parseFncSheet(REAL_SHEET.replace("FR 94   2,070,000", "FR 92   2,092,375")).fncFr94).toBe("2092375");
  });
});

describe("FNC capture flag", () => {
  it("is manual by default and needs the written authorization to turn on", () => {
    expect(fncSourceSchema.parse({}).mode).toBe("manual");
    expect(fncSourceSchema.safeParse({ mode: "pdf_auto" }).success).toBe(false);
  });
});

describe.skipIf(!hasTestDb)("FNC capture (Postgres)", () => {
  const { rollback } = useTestDb();
  const boss = { send: vi.fn(async () => "job") };
  const authorized = { mode: "pdf_auto" as const, writtenAuthorization: { date: "2026-11-01", reference: "FNC-1" }, variationWarningPct: 100_000 };
  const stored = (db: Parameters<typeof saveQuoteVersion>[0]) =>
    db.select({ indicator: quote.indicator, value: quote.value, source: quote.source }).from(quote).where(eq(quote.valueDate, "2099-11-30"));

  it("does not even download while the mode is manual", () =>
    rollback(async (tx) => {
      const company = await createTestCompany(tx.db);
      await saveSetting(tx.db, company, { key: "market.sources", value: fncSourceSchema.parse({}) }, "op@x.co");
      const download = vi.fn();
      expect(await captureFnc(tx, boss, company, download)).toEqual({ status: "off" });
      expect(download).not.toHaveBeenCalled();
    }));

  it("when authorized, stores the PDF and the three quotes once, never over a manual one", () =>
    rollback(async (tx) => {
      const company = await createTestCompany(tx.db);
      await saveSetting(tx.db, company, { key: "market.sources", value: authorized }, "op@x.co");
      await saveQuoteVersion(tx.db, { indicator: "KC_CLOSE", valueDate: "2099-11-30", value: "270", unit: "USc/lb", source: "manual", enteredBy: "op@x.co" });
      const bytes = pdfOf(SHEET);
      const download = async () => bytes;

      expect(await captureFnc(tx, boss, company, download)).toEqual({ status: "saved", valueDate: "2099-11-30", created: 2 });
      expect(await captureFnc(tx, boss, company, download)).toEqual({ status: "saved", valueDate: "2099-11-30", created: 0 });
      expect((await stored(tx.db)).sort((a, b) => a.indicator.localeCompare(b.indicator))).toEqual([
        { indicator: "FNC_FR94", value: "2130000", source: "pdf_auto" },
        { indicator: "FNC_PASILLA", value: "12000", source: "pdf_auto" },
        { indicator: "KC_CLOSE", value: "270", source: "manual" },
      ]);
      expect(await tx.db.select().from(rawCapture).where(and(eq(rawCapture.source, "fnc_pdf"), eq(rawCapture.valueDate, "2099-11-30")))).toHaveLength(1);
      expect(boss.send).toHaveBeenCalledTimes(1);
    }));

  it("writes nothing when the sheet cannot be read or the price jumps beyond the threshold", () =>
    rollback(async (tx) => {
      const company = await createTestCompany(tx.db);
      await saveSetting(tx.db, company, { key: "market.sources", value: { ...authorized, variationWarningPct: 5 } }, "op@x.co");
      await expect(captureFnc(tx, boss, company, async () => pdfOf(["otra cosa"]))).rejects.toThrow("PDF de la FNC");
      await saveQuoteVersion(tx.db, { indicator: "FNC_FR94", valueDate: "2099-11-29", value: "1000000", unit: "COP/carga", source: "manual", enteredBy: "op@x.co" });
      await expect(captureFnc(tx, boss, company, async () => pdfOf(SHEET))).rejects.toThrow("cargue el dato a mano");
      expect(await stored(tx.db)).toEqual([]);
    }));
});
