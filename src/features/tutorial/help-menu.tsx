"use client";

import { CircleHelpIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { TOURS, tourById } from "./tours";
import { useTutorial } from "./tutorial-provider";

/** The way back to every tutorial, always in the top bar: a tutorial can be repeated whenever the person wants. */
export function HelpMenu({ isAdmin }: { isAdmin: boolean }) {
  const { startTour, currentTourId } = useTutorial();
  const here = currentTourId ? tourById(currentTourId) : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" data-tour="shell.ayuda" />}>
        <CircleHelpIcon aria-hidden="true" data-icon="inline-start" />
        <span className="max-sm:sr-only">Ayuda</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem disabled={!here} onClick={() => here && startTour(here.id)}>
          {here ? `Tutorial de ${here.label}` : "Tutorial"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => startTour("completo")}>Recorrido completo</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Por pantalla</DropdownMenuLabel>
          {TOURS.filter((tour) => isAdmin || !tour.admin).map((tour) => (
            <DropdownMenuItem key={tour.id} onClick={() => startTour(tour.id)}>
              {tour.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
