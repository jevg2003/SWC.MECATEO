import { BellRingIcon, BuildingIcon, ClipboardCheckIcon, FileTextIcon, ScaleIcon, type LucideIcon } from "lucide-react";
import { SwcWordmark } from "@/components/brand/swc-logo";
import { cn } from "@/lib/utils";
import { CompanyFolders } from "./company-folders";
import { Reveal } from "./reveal";
import { FOCUS, H2, MECATEO_URL, NOTICE } from "./shared";
import { SignalFlow } from "./signal-flow";
import { EnterButton, SpecialEnterButton } from "./special-enter";
import { ThemeSwitch } from "./theme-switch";
import { ProductTour } from "./tour";

export { NOTICE, CTA_LABEL } from "./shared";
export { EnterButton } from "./special-enter";
export { Hero } from "./hero";

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* oxlint-disable-next-line next/no-html-link-for-pages -- no prefetch on the public page */}
        <a href="/" className={cn("flex items-center rounded-md text-foreground", FOCUS)}>
          <SwcWordmark title="Smart Work Core" className="h-7 w-auto" />
        </a>
        <nav aria-label="Secciones" className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <a className={cn("rounded-sm transition-colors hover:text-foreground", FOCUS)} href="#que-hace">
            Qué ves
          </a>
          <a className={cn("rounded-sm transition-colors hover:text-foreground", FOCUS)} href="#cuenta">
            Por qué una cuenta
          </a>
          <a className={cn("rounded-sm transition-colors hover:text-foreground", FOCUS)} href="#como-funciona">
            Cómo funciona
          </a>
          <a className={cn("rounded-sm transition-colors hover:text-foreground", FOCUS)} href="#fuentes">
            Fuentes
          </a>
        </nav>
        <EnterButton className="h-9 px-3 text-sm" />
      </div>
    </header>
  );
}

export function Problem() {
  return (
    <section aria-labelledby="ruido-titulo" className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <Reveal>
        <h2 id="ruido-titulo" className={H2}>
          Del ruido a un aviso con regla
        </h2>
        <p className="mt-3 mb-8 max-w-[60ch] text-base leading-relaxed text-muted-foreground">
          Muchas fuentes, un solo aviso con su regla.
        </p>
        <SignalFlow />
      </Reveal>
    </section>
  );
}

export function Tour() {
  return (
    <section id="que-hace" aria-labelledby="tour-titulo" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-16 sm:px-6 md:pb-24">
      <Reveal>
        <h2 id="tour-titulo" className={H2}>
          Así se ve por dentro
        </h2>
        <ProductTour />
        <p className="mt-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Datos de ejemplo.</span> Las cifras no son reales.
        </p>
      </Reveal>
    </section>
  );
}

interface Benefit {
  icon: LucideIcon;
  title: string;
  text: string;
}

const BENEFITS: Benefit[] = [
  { icon: BuildingIcon, title: "Tu empresa, ya configurada", text: "Tu perfil queda guardado. Puedes tener varias empresas." },
  { icon: BellRingIcon, title: "Avisos que no se pierden", text: "La app recuerda qué ya revisaste y te muestra solo lo nuevo." },
  { icon: ClipboardCheckIcon, title: "Decisiones registradas", text: "Anota qué decidiste y por qué, junto al aviso." },
  { icon: FileTextIcon, title: "Resumen cada semana", text: "Un briefing para leer o imprimir, sin armarlo a mano." },
];

export function WhyAccount() {
  return (
    <section id="cuenta" aria-labelledby="cuenta-titulo" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-16 sm:px-6 md:pb-24">
      <Reveal>
        <h2 id="cuenta-titulo" className={H2}>
          Por qué tener una cuenta
        </h2>
        <ul className="m-0 mt-8 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="group flex flex-col gap-3 rounded-2xl border bg-card/60 p-5">
              <span
                aria-hidden="true"
                className="grid size-10 place-items-center rounded-lg border transition-colors group-hover:border-(--swc-lime-ink) group-hover:text-(--swc-lime-ink)"
              >
                <Icon className="size-5" />
              </span>
              <h3 className="text-base font-semibold">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

export function Companies() {
  return (
    <section aria-labelledby="empresas-titulo" className="overflow-hidden border-y bg-card/40">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <Reveal>
          <h2 id="empresas-titulo" className={H2}>
            Se configura para tu empresa
          </h2>
          <p className="mt-3 max-w-[60ch] text-base leading-relaxed text-muted-foreground">Una guía corta arma una carpeta por empresa con lo que vigila.</p>
        </Reveal>
        <CompanyFolders />
        <p className="mt-6 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Datos de ejemplo.</span> Abre una carpeta para ver qué contiene.
        </p>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Fuentes públicas", text: "Datos abiertos, cada uno con su origen." },
  { title: "Reglas escritas", text: "Umbrales que puedes ver y ajustar." },
  { title: "Aviso con enlace", text: "Comprueba el dato en su fuente." },
];

export function HowItWorks() {
  return (
    <section id="como-funciona" aria-labelledby="como-titulo" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 md:py-24">
      <Reveal>
        <h2 id="como-titulo" className={H2}>
          Cómo funciona
        </h2>
        <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative flex flex-col gap-3 md:border-l md:px-6 md:first:border-l-0 md:first:pl-0">
              <span aria-hidden="true" className="font-mono text-5xl font-semibold tracking-tighter text-(--swc-lime-ink) tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-lg font-semibold">
                <span className="sr-only">Paso {index + 1}: </span>
                {step.title}
              </h3>
              <p className="max-w-[44ch] text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  );
}

const SOURCES = [
  { name: "datos.gov.co", href: "https://www.datos.gov.co", text: "TRM, contratos, reportes de empresas y exportaciones." },
  { name: "Banco Mundial", href: "https://data.worldbank.org", text: "PIB e inflación." },
  { name: "XM", href: "https://www.xm.com.co", text: "Precio de la energía." },
  { name: "Medios colombianos", href: null, text: "Titulares del sector." },
];

export function Sources() {
  return (
    <section id="fuentes" aria-labelledby="fuentes-titulo" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-16 sm:px-6 md:pb-24">
      <Reveal>
        <h2 id="fuentes-titulo" className={H2}>
          Fuentes y licencias
        </h2>
        <p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
          Cada fuente tiene sus propias condiciones de uso.
        </p>
        <ul className="mt-8 grid divide-y border-y md:grid-cols-2 md:divide-y-0">
          {SOURCES.map((source) => (
            <li key={source.name} className="flex flex-col gap-1 py-5 md:border-b md:odd:pr-8 md:even:border-l md:even:pl-8 md:nth-last-[-n+2]:border-b-0">
              <h3 className="text-base font-semibold">
                {source.href ? (
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn("rounded-sm underline decoration-muted-foreground/50 underline-offset-4 transition-colors hover:decoration-(--swc-lime-ink)", FOCUS)}
                  >
                    {source.name}
                    <span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                ) : (
                  source.name
                )}
              </h3>
              <p className="max-w-[60ch] text-sm leading-relaxed text-muted-foreground">{source.text}</p>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

export function Independence() {
  return (
    <section aria-labelledby="independiente-titulo" className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <Reveal className="flex flex-col gap-5 rounded-2xl border bg-card/60 p-6 md:p-8">
        <div className="flex items-start gap-3">
          <ScaleIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-muted-foreground" />
          <div className="flex flex-col gap-2">
            <h2 id="independiente-titulo" className="text-2xl font-semibold tracking-tight">
              Independiente de las fuentes
            </h2>
            <p className="max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
              No es una fuente oficial ni cuenta con el aval de las entidades que publican los datos.
            </p>
            <p className="text-base font-semibold">{NOTICE}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <SpecialEnterButton />
          <span className="text-sm text-muted-foreground">El acceso es solo para correos autorizados.</span>
        </div>
      </Reveal>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-foreground">
            <SwcWordmark title="Smart Work Core" className="h-6 w-auto" />
            <a
              href={MECATEO_URL}
              target="_blank"
              rel="noopener"
              className={cn("rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground", FOCUS)}
            >
              by mecateo<span className="text-(--swc-lime-ink)">.co</span>
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
          </div>
          <ThemeSwitch />
        </div>
        <p>{NOTICE}</p>
        <p>Los datos pueden tardar o fallar; revisa siempre la fuente original.</p>
      </div>
    </footer>
  );
}

