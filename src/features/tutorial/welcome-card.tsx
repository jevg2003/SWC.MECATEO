"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { dismissWelcome, readTourState } from "./tour-state";
import { useTutorial } from "./tutorial-provider";

/** Offered once per person and company, on a screen that has a tutorial. "Ahora no" is final; Ayuda keeps every tutorial. */
export function WelcomeCard({ companyId }: { companyId: string }) {
  const { startTour, currentTourId, running } = useTutorial();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Read in the browser after painting, so the server and the first render agree and the card never flashes.
    const timer = window.setTimeout(() => setOpen(!readTourState(companyId).welcomeDone), 1200);
    return () => window.clearTimeout(timer);
  }, [companyId]);

  if (!open || running || !currentTourId) return null;
  return (
    <section aria-label="Tutorial" className="fixed right-4 bottom-4 z-40 flex w-[min(320px,calc(100vw-2rem))] flex-col gap-3 rounded-[10px] border bg-card p-4 text-card-foreground shadow-[0_8px_24px_rgba(35,26,20,0.14)]">
      <p className="text-sm">Le mostramos cómo leer esta pantalla.</p>
      <div className="flex gap-2">
        <Button type="button" size="sm" onClick={() => {
            setOpen(false);
            startTour(currentTourId);
          }}>
          Ver tutorial
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            dismissWelcome(companyId);
            setOpen(false);
          }}
        >
          Ahora no
        </Button>
      </div>
    </section>
  );
}
