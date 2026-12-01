/** Words of the coffee trade that the screens use, in one line each, for someone who is not from the sector. */
export const GLOSSARY = {
  fnc: { label: "FNC", text: "Federación Nacional de Cafeteros. Publica cada día el precio base al que se compra el café en Colombia; casi todo el mercado se compara con él." },
  fr: { label: "FR 94", text: "Factor de rendimiento: cuántos kilos de café seco hacen falta para sacar 70 kilos de café limpio. Menos kilos es mejor café; 94 es la referencia de la FNC." },
  carga: { label: "carga de 125 kg", text: "La medida con la que se compra el café seco al caficultor: 125 kilos." },
  contratoC: { label: "contrato C", text: "El precio del café en la bolsa de Nueva York, en centavos de dólar por libra (USc/lb). Es la referencia mundial." },
  trm: { label: "TRM", text: "Cuántos pesos vale un dólar ese día. Cuando el dólar baja, el café en pesos rinde menos." },
  pasilla: { label: "pasilla", text: "Granos defectuosos o menores que salen al limpiar el café. Se venden más baratos." },
  mitaca: { label: "mitaca", text: "La cosecha pequeña del año, unos 6 meses después de la principal." },
  pergamino: { label: "pergamino seco", text: "El café ya despulpado y secado, todavía con su cascarilla. Es lo que vende el caficultor." },
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;
