// Writes public/plantillas/operaciones-v1.xlsx (11 DEC-07). Run: node scripts/build-import-template.mjs
// Keep the columns and the lists in step with src/core/operations/import-row.ts (a test compares the columns).
import writeExcelFile from "write-excel-file/node";

const COLUMNS = [
  ["id_externo", "texto, máx. 64", "no", "Si viene, es la clave de duplicado"],
  ["fecha", "celda fecha o AAAA-MM-DD", "sí", "No futura; no anterior a 2000-01-01"],
  ["tipo_operacion", "COMPRA o VENTA", "sí", ""],
  ["tipo_cafe", "código del catálogo", "sí", "Debe existir y estar activo"],
  ["cantidad", "número mayor que 0, máx. 3 decimales", "sí", ""],
  ["unidad", "KG, CARGA, ARROBA, SACO_70 o LB", "sí", "SACO_70 solo con excelso"],
  ["factor_rendimiento", "número de 80 a 130", "no", "Si falta, se usa el FR base vigente en la fecha"],
  ["precio_unitario", "número mayor que 0", "sí", ""],
  ["moneda", "COP o USD", "sí", ""],
  ["unidad_precio", "CARGA, KG, ARROBA, LB o USC_LB", "sí", "USC_LB exige moneda USD"],
  ["contraparte", "texto, máx. 120", "sí", "Sin distinguir mayúsculas ni tildes al buscar duplicados"],
  ["tipo_venta", "INTERNACIONAL o NACIONAL", "solo VENTA", "Vacío en COMPRA"],
  ["bolsa_usc_lb", "número mayor que 0", "venta internacional", ""],
  ["diferencial_usc_lb", "número, puede ser negativo", "venta internacional", ""],
  ["trm", "número mayor que 0", "no", "Si falta en una venta internacional, se usa la TRM vigente en la fecha"],
  ["documento_soporte", "texto, máx. 64", "no", "Factura o remisión"],
  ["observaciones", "texto, máx. 500", "no", ""],
  ["puntaje_taza", "número de 0 a 100, máx. 2 decimales", "no", "Puntaje de taza del lote"],
];

const LISTS = {
  tipo_operacion: ["COMPRA", "VENTA"],
  // The seeded catalog; the Administrator can add types, and the app accepts any active code.
  tipo_cafe: ["pergamino_seco", "excelso", "pasilla", "especial"],
  unidad: ["KG", "CARGA", "ARROBA", "SACO_70", "LB"],
  moneda: ["COP", "USD"],
  unidad_precio: ["CARGA", "KG", "ARROBA", "LB", "USC_LB"],
  tipo_venta: ["INTERNACIONAL", "NACIONAL"],
};

const bold = (value) => ({ value, fontWeight: "bold" });
const listRows = Array.from({ length: Math.max(...Object.values(LISTS).map((l) => l.length)) }, (_, i) => Object.values(LISTS).map((l) => l[i] ?? null));

await writeExcelFile([
  { sheet: "operaciones", data: [COLUMNS.map(([name]) => bold(name))], columns: COLUMNS.map(() => ({ width: 20 })), stickyRowsCount: 1 },
  {
    sheet: "instrucciones",
    data: [
      ["columna", "tipo", "obligatoria", "regla"].map(bold),
      ...COLUMNS,
      [],
      ["Máximo 5.000 filas y 5 MB. Escriba los datos en la hoja «operaciones», desde la fila 2."],
      ["En CSV: UTF-8, separador punto y coma (;) y coma decimal."],
    ],
    columns: [{ width: 22 }, { width: 38 }, { width: 20 }, { width: 70 }],
  },
  { sheet: "catalogos", data: [Object.keys(LISTS).map(bold), ...listRows], columns: Object.keys(LISTS).map(() => ({ width: 20 })) },
]).toFile("public/plantillas/operaciones-v1.xlsx");
