"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GLOSSARY, type GlossaryKey } from "@/lib/glossary";

/** A word of the trade with its meaning one tap away. It works with the keyboard and on a phone. */
export function Term({ k, children }: { k: GlossaryKey; children?: React.ReactNode }) {
  const entry = GLOSSARY[k];
  return (
    <Popover>
      <PopoverTrigger
        className="cursor-help rounded-sm underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label={`${entry.label}: qué es`}
      >
        {children ?? entry.label}
      </PopoverTrigger>
      <PopoverContent className="w-72 text-[13px] leading-snug">
        <p className="font-semibold">{entry.label}</p>
        <p className="text-muted-foreground">{entry.text}</p>
      </PopoverContent>
    </Popover>
  );
}
