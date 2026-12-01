/** Static sample data for the landing mockup. Nothing here comes from a real source. */

export interface SamplePoint {
  fecha: string;
  valor: number;
}

/** 30 deterministic daily points around a round value, so the chart always looks the same. */
export const SAMPLE_TRM: SamplePoint[] = Array.from({ length: 30 }, (_, i) => {
  const day = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
  const wave = Math.sin(i / 3.2) * 38 + Math.cos(i / 1.7) * 14;
  return { fecha: day, valor: Math.round(4000 + wave + i * 2.5) };
});

export const SAMPLE_STATS = [
  { id: "trm", label: "TRM hoy", meta: "Ejemplo", value: "$ 4.000", delta: 0.42, hint: "Día anterior: $ 3.983" },
  { id: "fnc", label: "Precio interno FNC", meta: "Ejemplo", value: "$ 2.000.000", hint: "Por carga de 125 kg" },
  { id: "alertas", label: "Alertas nuevas", meta: "Ejemplo", value: "3", hint: "Mercado: 2 · Noticias: 1" },
  { id: "maximo", label: "Precio máximo", meta: "Ejemplo", value: "$ 1.800.000", hint: "Al productor, por carga" },
] as const;

export const SAMPLE_ALERTS = [
  { id: "a1", dimension: "market", severity: "watch", title: "La TRM se movió más que el umbral definido", origin: "Superfinanciera" },
  { id: "a2", dimension: "market", severity: "alert", title: "El precio interno cambió: revisa si guardar o vender", origin: "FNC (ingreso manual)" },
  { id: "a3", dimension: "news", severity: "info", title: "Una noticia menciona la cosecha cafetera", origin: "Medios colombianos" },
] as const;
