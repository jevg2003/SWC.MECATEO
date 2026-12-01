"use client";

import { BellRingIcon, BotMessageSquareIcon, BuildingIcon, CheckIcon, ClipboardCheckIcon, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/reui/badge";
import { AlertStateBadge, DimensionBadge, SeverityBadge } from "@/features/avisos/badges";
import { cn } from "@/lib/utils";
import { FOCUS } from "./shared";
import { SAMPLE_ALERTS } from "./sample-data";

const STEP_MS = 6500;
const REDUCED = "(prefers-reduced-motion: reduce)";

/** Fixed height: swapping steps must never change the page height, or the scroll position would jump. */
const FRAME = "swc-demo-screen flex h-[27rem] flex-col gap-3 overflow-hidden p-4 sm:p-5";

function Window({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{title}</span>
        <Badge variant="warning-light" size="lg">Datos de ejemplo</Badge>
      </div>
      {children}
    </div>
  );
}

function CompanyScreen() {
  return (
    <Window title="Nueva empresa">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">¿A qué se dedica?</span>
        <div className="rounded-lg border bg-background px-3 py-2.5 text-sm">
          <span className="demo-type" style={{ "--n": 31 } as React.CSSProperties}>Fabricamos empaques de cartón</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Esto es lo que vigilará por ti</span>
        <div className="flex flex-wrap gap-2">
          {["Cartón corrugado", "Alza de la pulpa", "Exportar flores", "Competidores", "Contratos SECOP II"].map((chip, i) => (
            <span key={chip} className="demo-pop rounded-full bg-(--swc-lime) px-3 py-1 text-xs font-medium text-(--swc-ink)" style={{ "--d": `${1.6 + i * 0.35}s` } as React.CSSProperties}>
              {chip}
            </span>
          ))}
        </div>
      </div>
      <p className="demo-pop mt-auto flex items-center gap-2 text-sm text-(--swc-lime-ink)" style={{ "--d": "3.8s" } as React.CSSProperties}>
        <CheckIcon aria-hidden="true" className="size-4" /> Perfil guardado en tu cuenta
      </p>
    </Window>
  );
}

function AlertsScreen() {
  return (
    <Window title="Radar · alertas nuevas">
      <div className="flex flex-col divide-y rounded-lg border bg-background">
        {SAMPLE_ALERTS.map((alert, i) => (
          <div key={alert.id} className="demo-slide flex flex-col gap-1.5 px-4 py-3" style={{ "--d": `${0.5 + i * 0.9}s` } as React.CSSProperties}>
            <div className="flex flex-wrap items-center gap-1.5">
              <DimensionBadge dimension={alert.dimension} />
              <SeverityBadge severity={alert.severity} />
              <AlertStateBadge state="new" />
            </div>
            <span className="text-sm">{alert.title}</span>
            <span className="text-xs text-muted-foreground">Origen: {alert.origin}</span>
          </div>
        ))}
      </div>
      <p className="demo-pop mt-auto text-sm text-muted-foreground" style={{ "--d": "3.6s" } as React.CSSProperties}>
        Lo que ya revisaste no vuelve a aparecer como nuevo.
      </p>
    </Window>
  );
}

function AssistantScreen() {
  return (
    <Window title="Asistente">
      <p className="demo-pop ms-auto max-w-[85%] rounded-2xl rounded-br-sm bg-(--swc-lime) px-3.5 py-2 text-sm text-(--swc-ink)" style={{ "--d": "0.4s" } as React.CSSProperties}>
        ¿Qué cambió esta semana para mi empresa?
      </p>
      <div className="demo-dots flex w-fit gap-1 rounded-2xl rounded-bl-sm border bg-background px-3.5 py-3" aria-hidden="true">
        <i /><i /><i />
      </div>
      <div className="demo-pop max-w-[90%] rounded-2xl rounded-bl-sm border bg-background px-3.5 py-2.5 text-sm" style={{ "--d": "2.4s" } as React.CSSProperties}>
        <p>La TRM subió 0,4 % y un contrato de tu sector vence en 12 días.</p>
        <p className="mt-1.5 text-xs text-muted-foreground">Fuentes: Superfinanciera · SECOP II</p>
      </div>
      <p className="demo-pop mt-auto text-sm text-muted-foreground" style={{ "--d": "3.6s" } as React.CSSProperties}>
        Responde solo con los datos de tu empresa.
      </p>
    </Window>
  );
}

function DecisionScreen() {
  return (
    <Window title="Decisiones">
      <div className="flex flex-col gap-1.5 rounded-lg border bg-background px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <DimensionBadge dimension="procurement" />
          <SeverityBadge severity="alert" />
        </div>
        <span className="text-sm">Un contrato público está cerca de su fecha de fin</span>
      </div>
      <div className="demo-pop rounded-lg border bg-background px-4 py-3 text-sm" style={{ "--d": "0.8s" } as React.CSSProperties}>
        <span className="text-xs text-muted-foreground">Tu decisión</span>
        <p className="mt-1">
          <span className="demo-type" style={{ "--n": 27 } as React.CSSProperties}>Preparar propuesta de renovación</span>
        </p>
      </div>
      <p className="demo-pop flex items-center gap-2 text-sm text-(--swc-lime-ink)" style={{ "--d": "3s" } as React.CSSProperties}>
        <CheckIcon aria-hidden="true" className="size-4" /> Guardada junto al aviso
      </p>
      <p className="demo-pop mt-auto text-sm text-muted-foreground" style={{ "--d": "3.8s" } as React.CSSProperties}>
        Tu equipo ve qué se decidió y por qué.
      </p>
    </Window>
  );
}

interface Step {
  icon: LucideIcon;
  title: string;
  text: string;
  screen: React.ReactNode;
}

const STEPS: Step[] = [
  { icon: BuildingIcon, title: "Crea tu empresa", text: "Dices a qué se dedica y la app arma lo que vigila. Queda guardado.", screen: <CompanyScreen /> },
  { icon: BellRingIcon, title: "Recibe solo lo nuevo", text: "Avisos con su regla y su fuente. Recuerda lo que ya viste.", screen: <AlertsScreen /> },
  { icon: BotMessageSquareIcon, title: "Pregunta en tus palabras", text: "El asistente responde con tus datos, citando la fuente.", screen: <AssistantScreen /> },
  { icon: ClipboardCheckIcon, title: "Registra la decisión", text: "Anota qué decidiste junto al aviso. Todo el equipo lo ve.", screen: <DecisionScreen /> },
];

/**
 * A self-playing walkthrough: the four steps loop while the block is on screen, each screen built
 * from the app's own badges and driven by CSS keyframes (landing.css). Picking a step stops the
 * loop. Under reduced motion nothing animates and nothing advances: the picked step is shown.
 */
export function Demo() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [onScreen, setOnScreen] = useState(false);
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    setReduced(typeof window.matchMedia === "function" && window.matchMedia(REDUCED).matches);
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(Boolean(entry?.isIntersecting)), { threshold: 0.3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !onScreen || reduced) return;
    const id = window.setTimeout(() => setActive((i) => (i + 1) % STEPS.length), STEP_MS);
    return () => window.clearTimeout(id);
  }, [playing, onScreen, reduced, active]);

  const run = playing && onScreen && !reduced;

  return (
    <div ref={ref} className="swc-demo mt-10 grid gap-6 lg:grid-cols-12 lg:gap-10">
      <ol className="m-0 grid list-none grid-cols-2 gap-2 p-0 lg:col-span-5 lg:flex lg:flex-col">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title}>
            <button
              type="button"
              aria-current={i === active ? "step" : undefined}
              onClick={() => {
                setActive(i);
                setPlaying(false);
              }}
              className={cn(
                "relative flex h-full w-full items-start gap-2.5 overflow-hidden rounded-xl border p-3 text-left transition-colors lg:gap-3 lg:p-4",
                i === active ? "bg-card" : "border-transparent hover:bg-card/50",
                FOCUS,
              )}
            >
              <span aria-hidden="true" className={cn("grid size-8 shrink-0 lg:size-9 place-items-center rounded-lg border", i === active && "border-(--swc-lime-ink) text-(--swc-lime-ink)")}>
                <Icon className="size-4.5" />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold lg:text-base">
                  <span className="sr-only">Paso {i + 1}: </span>
                  {title}
                </span>
                <span className="text-sm leading-relaxed text-muted-foreground max-lg:hidden">{text}</span>
              </span>
              {i === active && run && <span key={`${active}-bar`} aria-hidden="true" className="demo-bar absolute inset-x-0 bottom-0 h-0.5 bg-(--swc-lime-ink)" style={{ "--ms": `${STEP_MS}ms` } as React.CSSProperties} />}
            </button>
          </li>
        ))}
      </ol>
      <div className="lg:col-span-7">
        <div aria-hidden="true" inert className="overflow-hidden rounded-2xl border bg-card/60">
          <div className="flex items-center gap-1.5 border-b px-4 py-2.5">
            <i className="size-2.5 rounded-full bg-muted-foreground/30" />
            <i className="size-2.5 rounded-full bg-muted-foreground/30" />
            <i className="size-2.5 rounded-full bg-muted-foreground/30" />
          </div>
          <div key={active} className={FRAME}>
            {STEPS[active]?.screen}
          </div>
        </div>
        <p className="mt-3 min-h-12 text-sm leading-relaxed text-muted-foreground lg:hidden">{STEPS[active]?.text}</p>
      </div>
    </div>
  );
}
