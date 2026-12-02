"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fullTour, singleTour, TOURS, tourOfPath, type Segment, type TourId } from "./tours";
import { markSeen } from "./tour-state";

export type TourRequest = TourId | "completo";

interface TutorialApi {
  /** Starts a tutorial. `completo` chains every screen. Safe to call again: it replaces a running one. */
  startTour(request: TourRequest): void;
  /** The tutorial of the screen the person is on, if it has one. */
  currentTourId: TourId | null;
  running: boolean;
}

const TutorialContext = createContext<TutorialApi | null>(null);

export function useTutorial(): TutorialApi {
  const api = useContext(TutorialContext);
  if (!api) throw new Error("useTutorial needs a TutorialProvider");
  return api;
}

/** Waits for the first element of a screen after a navigation: its data may still be loading. */
const WAIT_MS = 2500;

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

interface DriverLike {
  drive(index?: number): void;
  destroy(): void;
  isActive(): boolean;
}

/**
 * Loads Driver.js only when a tutorial starts, so it never reaches the server render nor the first page load.
 * One screen is one Driver.js tour; the full tour starts the next one after navigating.
 */
export function TutorialProvider({ children, isAdmin, companyId }: { children: ReactNode; isAdmin: boolean; companyId: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [running, setRunning] = useState(false);
  const active = useRef<DriverLike | null>(null);
  const token = useRef(0);

  const stop = useCallback(() => {
    token.current += 1;
    active.current?.destroy();
    active.current = null;
    setRunning(false);
  }, []);

  // A tutorial must not outlive the screen it was drawn on, unless it is the one navigating to the next screen.
  useEffect(() => () => active.current?.destroy(), []);

  const runSegments = useCallback(
    async function run(segments: Segment[], index: number, mine: number, ids: string[]): Promise<void> {
      const segment = segments[index];
      if (!segment || mine !== token.current) return;
      if (segment.route && window.location.pathname !== segment.route) {
        router.push(segment.route);
        // The route changes asynchronously; the elements are waited for below.
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (mine !== token.current) return;
      }
      const [{ driver }] = await Promise.all([import("driver.js"), import("driver.js/dist/driver.css")]);
      if (mine !== token.current) return;

      const last = index === segments.length - 1;
      const reduce = prefersReducedMotion();
      const instance = driver({
        steps: segment.steps.map((step) => ({
          ...(step.anchor ? { element: `[data-tour="${step.anchor}"]`, waitForElement: WAIT_MS, skipMissingElement: true } : {}),
          popover: { title: step.title, description: step.text, side: step.side ?? "bottom", align: step.align ?? "start" },
        })),
        showProgress: true,
        progressText: "{{current}} de {{total}}",
        nextBtnText: "Siguiente",
        prevBtnText: "Atrás",
        doneBtnText: last ? "Listo" : "Siguiente pantalla",
        closeBtnLabel: "Cerrar",
        popoverClass: "swc-tour",
        overlayColor: "#231a14",
        overlayOpacity: 0.55,
        stageRadius: 8,
        stagePadding: 6,
        animate: !reduce,
        smoothScroll: !reduce,
        duration: 250,
        allowClose: true,
        onDoneClick: (_element, _step, { driver: current }) => {
          ids.push(String(index));
          current.destroy();
          if (!last) void run(segments, index + 1, mine, ids);
          else {
            active.current = null;
            setRunning(false);
          }
        },
        onDestroyed: () => {
          // Closing midway ends the tutorial; finishing a screen goes on in onDoneClick.
          if (active.current === (instance as DriverLike) && mine === token.current && !ids.includes(String(index))) {
            active.current = null;
            setRunning(false);
          }
        },
      });
      active.current = instance as DriverLike;
      instance.drive();
    },
    [router],
  );

  const startTour = useCallback(
    (request: TourRequest) => {
      stop();
      const mine = token.current;
      const segments = request === "completo" ? fullTour(isAdmin) : singleTour(request, isAdmin);
      if (segments.length === 0) return;
      setRunning(true);
      if (companyId) markSeen(companyId, request);
      void runSegments(segments, 0, mine, []).catch(() => {
        // The library could not load (offline, blocked): nothing is left half drawn.
        stop();
      });
    },
    [companyId, isAdmin, runSegments, stop],
  );

  // `?tutorial=mercado` or `?tutorial=completo` opens a tutorial from a link, once, and leaves the address clean.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("tutorial");
    if (!wanted) return;
    const known: TourRequest | null = wanted === "completo" ? "completo" : TOURS.some((tour) => tour.id === wanted) ? (wanted as TourId) : null;
    const url = new URL(window.location.href);
    url.searchParams.delete("tutorial");
    window.history.replaceState(null, "", url.toString());
    if (!known || (known === "configuracion" && !isAdmin)) return;
    // After painting, so the screen the tutorial points at exists.
    const timer = window.setTimeout(() => startTour(known), 0);
    return () => window.clearTimeout(timer);
  }, [isAdmin, startTour]);

  const api = useMemo<TutorialApi>(() => ({ startTour, currentTourId: tourOfPath(pathname)?.id ?? null, running }), [startTour, pathname, running]);
  return <TutorialContext.Provider value={api}>{children}</TutorialContext.Provider>;
}

