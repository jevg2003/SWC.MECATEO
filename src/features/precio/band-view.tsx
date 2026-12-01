"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { bandInput, type BandInput, type BandUserOutput } from "@/contracts/pricing";
import { fetchBand, fetchBandOptions } from "./api";

const cop = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

const NO_BAND: Record<Exclude<BandUserOutput["status"], "OK">, string> = {
  NO_PRICE_TODAY: "Sin precio de referencia hoy",
  NOT_VIABLE: "No hay precio viable",
  PENDING_SETUP: "Pendiente de configuración",
};

const LIGHTS = {
  GREEN: { label: "Verde: su precio está por debajo de la banda", dot: "bg-green-600" },
  YELLOW: { label: "Amarillo: su precio está en el límite", dot: "bg-yellow-500" },
  RED: { label: "Rojo: su precio supera la referencia", dot: "bg-red-600" },
} as const;

function Choice({ legend, options, value, onChange }: { legend: string; options: { value: string; label: string }[]; value: string; onChange: (value: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <RadioGroup aria-label={legend} value={value} onValueChange={(next) => onChange(String(next))}>
        {options.map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-sm">
            <RadioGroupItem value={option.value} />
            {option.label}
          </label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

function Result({ band }: { band: BandUserOutput }) {
  if (band.status !== "OK" || !band.band) {
    return <p className="text-base font-medium">{NO_BAND[band.status === "OK" ? "NO_PRICE_TODAY" : band.status]}</p>;
  }
  const { lowCopCarga, highCopCarga, lowCopKg, highCopKg } = band.band;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-lg font-semibold">
        Hasta aprox. ${cop.format(lowCopCarga)} – ${cop.format(highCopCarga)} por carga
      </p>
      <p className="text-sm text-muted-foreground">
        ≈ ${cop.format(lowCopKg)} – ${cop.format(highCopKg)} por kg. Publicado el {band.date}.
      </p>
      {band.light && (
        <p className="flex items-center gap-2 text-sm">
          <span aria-hidden="true" className={`size-3 rounded-full ${LIGHTS[band.light].dot}`} />
          {LIGHTS[band.light].label}
        </p>
      )}
    </div>
  );
}

/** What a USER sees (DEC-05): type, published FR, optional own price. No contract, no date to pick. */
export function BandView() {
  const options = useQuery({ queryKey: ["pricing.options"], queryFn: fetchBandOptions });
  const [coffeeType, setCoffeeType] = useState<string>();
  const [fr, setFr] = useState<string>();
  const [price, setPrice] = useState("");
  const [asked, setAsked] = useState("");
  const [error, setError] = useState<string | null>(null);

  const types = options.data?.coffeeTypes ?? [];
  const selectedType = coffeeType ?? types.find((t) => t.code === "pergamino_seco")?.code ?? types[0]?.code;
  const selectedFr = fr ?? options.data?.publishedFr[0]?.toString();
  const input: BandInput | null = selectedType && selectedFr ? { coffeeType: selectedType, fr: Number(selectedFr), ...(asked && { price: asked }) } : null;
  const band = useQuery({ queryKey: ["pricing.band", input], queryFn: () => fetchBand(input!), enabled: input !== null });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const value = price.trim();
    const parsed = bandInput.shape.price.safeParse(value || undefined);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Precio no válido");
    setError(null);
    setAsked(value);
  }

  if (options.error) return <p role="alert">{options.error.message}</p>;
  if (!options.data) return <p>Cargando…</p>;

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <form noValidate aria-label="Consultar precio máximo" className="flex flex-col gap-4" onSubmit={onSubmit}>
        <Choice legend="Tipo de café" value={selectedType ?? ""} onChange={setCoffeeType} options={types.map((t) => ({ value: t.code, label: t.name }))} />
        <Choice legend="Factor de rendimiento" value={selectedFr ?? ""} onChange={setFr} options={options.data.publishedFr.map((n) => ({ value: String(n), label: `FR ${n}` }))} />
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor="band-price">Precio que piensa pagar (opcional)</FieldLabel>
          <Input id="band-price" inputMode="decimal" value={price} aria-invalid={Boolean(error)} onChange={(event) => setPrice(event.target.value)} />
          <FieldDescription>Pesos por carga de 125 kg, sin puntos de miles</FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <Button type="submit" className="self-start">
          Consultar
        </Button>
      </form>
      <section aria-label="Precio de referencia" aria-live="polite">
        {band.error ? <p role="alert">{band.error.message}</p> : band.data && <Result band={band.data} />}
      </section>
    </div>
  );
}
