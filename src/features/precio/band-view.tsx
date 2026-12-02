"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { DecimalField } from "@/components/reui/form-fields";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { bandInput, type BandInput, type BandUserOutput } from "@/contracts/pricing";
import { fetchBand, fetchBandOptions } from "./api";

const cop = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

const NO_BAND: Record<Exclude<BandUserOutput["status"], "OK">, { title: string; hint: string }> = {
  NO_PRICE_TODAY: { title: "Sin precio de referencia hoy", hint: "El precio se publica cada día hábil después de las 5:00 p. m. Si ya pasó esa hora y no aparece, avise al administrador." },
  NOT_VIABLE: { title: "No hay precio viable", hint: "Con los precios de hoy, comprar este café no es viable." },
  PENDING_SETUP: { title: "Pendiente de configuración", hint: "" },
};

const LIGHTS = {
  GREEN: { label: "Verde: su precio está por debajo de la banda", dot: "bg-success" },
  YELLOW: { label: "Amarillo: su precio está en el límite", dot: "bg-warning" },
  RED: { label: "Rojo: su precio supera la referencia", dot: "bg-destructive" },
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

/** What is missing and who fixes it. A User gets no names of costs or contracts: only the Administrator can fix it, with links to do it. */
function PendingSetup({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-base font-medium">{NO_BAND.PENDING_SETUP.title}</p>
      {isAdmin ? (
        <>
          <p className="text-sm text-muted-foreground">
            Todavía no se puede calcular el precio de este café. Falta un contrato de venta activo de este tipo de café, o completar los costos y el margen mínimo.
          </p>
          <p className="flex flex-wrap gap-x-4 text-sm">
            <Link href="/precio?tab=contratos" className="text-primary underline">
              Ir a Contratos
            </Link>
            <Link href="/precio?tab=costos" className="text-primary underline">
              Ir a Costos
            </Link>
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Todavía no está lista. El administrador de su empresa debe terminar de configurarla: avísele para que la complete.</p>
      )}
    </div>
  );
}

function Result({ band, isAdmin }: { band: BandUserOutput; isAdmin: boolean }) {
  if (band.status === "PENDING_SETUP") return <PendingSetup isAdmin={isAdmin} />;
  if (band.status !== "OK" || !band.band) {
    const { title, hint } = NO_BAND[band.status === "OK" ? "NO_PRICE_TODAY" : band.status];
    return (
      <div className="flex flex-col gap-1">
        <p className="text-base font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
    );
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
export function BandView({ isAdmin = false }: { isAdmin?: boolean }) {
  const options = useQuery({ queryKey: ["pricing.options"], queryFn: fetchBandOptions });
  const [coffeeType, setCoffeeType] = useState<string>();
  const [fr, setFr] = useState<string>();
  const [asked, setAsked] = useState("");
  const form = useForm({
    defaultValues: { price: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: ({ value }) => {
        const issue = bandInput.shape.price.safeParse(value.price || undefined).error?.issues[0];
        return issue ? { fields: { price: { message: issue.message } } } : undefined;
      },
    },
    onSubmit: ({ value }) => setAsked(value.price),
  });

  const types = options.data?.coffeeTypes ?? [];
  const selectedType = coffeeType ?? types.find((t) => t.code === "pergamino_seco")?.code ?? types[0]?.code;
  const selectedFr = fr ?? options.data?.publishedFr[0]?.toString();
  const input: BandInput | null = selectedType && selectedFr ? { coffeeType: selectedType, fr: Number(selectedFr), ...(asked && { price: asked }) } : null;
  const band = useQuery({ queryKey: ["pricing.band", input], queryFn: () => fetchBand(input!), enabled: input !== null });

  if (options.error) return <p role="alert">{options.error.message}</p>;
  if (!options.data) return <p>Cargando…</p>;

  return (
    <div className="flex max-w-xl flex-col gap-5">
      <form
        noValidate
        aria-label="Consultar precio máximo"
        data-tour="precio.consulta"
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <Choice legend="Tipo de café" value={selectedType ?? ""} onChange={setCoffeeType} options={types.map((t) => ({ value: t.code, label: t.name }))} />
        <Choice legend="Factor de rendimiento" value={selectedFr ?? ""} onChange={setFr} options={options.data.publishedFr.map((n) => ({ value: String(n), label: `FR ${n}` }))} />
        <form.Field name="price">
          {(field) => (
            <DecimalField field={field} label="Precio que piensa pagar (opcional)" hint="Pesos por carga de 125 kg" decimals={2} required={null} />
          )}
        </form.Field>
        <Button type="submit" className="self-start">
          Consultar
        </Button>
      </form>
      <section aria-label="Precio de referencia" aria-live="polite" data-tour="precio.banda">
        {band.error ? <p role="alert">{band.error.message}</p> : band.data && <Result band={band.data} isAdmin={isAdmin} />}
      </section>
    </div>
  );
}
