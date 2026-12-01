const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export interface FncSheet {
  valueDate: string;
  /** COP per carga of 125 kg, FR 94. */
  fncFr94: string;
  /** USc/lb. */
  kcClose: string;
  /** COP per kg. */
  pasilla: string;
}

const refuse = (what: string) => new Error(`El PDF de la FNC no tiene el formato esperado: ${what}`);

function figure(text: string, pattern: RegExp, what: string, min: number, max: number): string {
  // The sheet writes thousands with a comma and decimals with a point.
  const value = pattern.exec(text)?.[1]?.replaceAll(",", "");
  if (!value || !/^\d+(\.\d+)?$/.test(value) || Number(value) < min || Number(value) > max) throw refuse(what);
  return value;
}

/**
 * Reads the daily "precio_cafe" sheet. All four data or nothing: a partial or implausible read is never stored.
 * shortcut: written against the wording in docs/requerimientos-cafe/07 a.1 and a synthetic file; check it against a
 * real sheet before turning the capture on.
 */
export function parseFncSheet(raw: string): FncSheet {
  const text = raw.replace(/\s+/g, " ");
  const date = new RegExp(`(${MONTHS.join("|")}) (\\d{1,2}) ?/ ?(20\\d{2})`, "i").exec(text);
  if (!date) throw refuse("fecha");
  const month = String(MONTHS.indexOf(date[1]!.toLowerCase()) + 1).padStart(2, "0");
  const valueDate = `${date[3]}-${month}-${date[2]!.padStart(2, "0")}`;
  if (new Date(`${valueDate}T00:00:00Z`).toISOString().slice(0, 10) !== valueDate) throw refuse("fecha");
  return {
    valueDate,
    fncFr94: figure(text, /precio interno de referencia\D{0,20}?(\d[\d.,]*) ?COP/i, "precio interno", 300_000, 20_000_000),
    kcClose: figure(text, /cierre contrato C\D{0,30}?(\d[\d.,]*) ?USCent/i, "cierre del contrato C", 30, 2000),
    pasilla: figure(text, /pasilla\D{0,40}?(\d[\d.,]*) ?COP ?\/ ?kg/i, "pasilla", 500, 200_000),
  };
}
