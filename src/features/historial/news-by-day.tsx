"use client";

import type { HistoryNews } from "@/contracts/history";
import { formatDay } from "@/features/mercado/format";
import { safeHttpUrl } from "@/lib/safe-url";

export interface NewsDay {
  date: string;
  items: HistoryNews[];
}

export const newsByDay = (news: readonly HistoryNews[]): NewsDay[] =>
  [...Map.groupBy(news, (item) => item.date)].map(([date, items]) => ({ date, items }));

/** The headlines behind the chart marks: touching a mark opens its day. */
export function NewsByDay({ days, selected, onSelect }: { days: NewsDay[]; selected: string | undefined; onSelect: (date: string | undefined) => void }) {
  if (days.length === 0) return null;
  return (
    <section aria-label="Noticias de café del periodo" className="flex max-w-2xl flex-col gap-1 text-sm">
      <h3 className="font-semibold">Noticias de café del periodo</h3>
      <p className="text-xs text-muted-foreground">Contexto, no causa del precio. Toque un punto de la gráfica o un día.</p>
      <ul className="max-h-80 overflow-y-auto">
        {days.map(({ date, items }) => {
          const open = date === selected;
          return (
            <li key={date} className="border-b" ref={open ? (node) => node?.scrollIntoView?.({ block: "nearest" }) : undefined}>
              <button type="button" aria-expanded={open} className="flex w-full justify-between gap-2 py-2 text-left" onClick={() => onSelect(open ? undefined : date)}>
                <span>{formatDay(date)}</span>
                <span className="text-muted-foreground">{items.length === 1 ? "1 noticia" : `${items.length} noticias`}</span>
              </button>
              {open && (
                <ul className="flex flex-col gap-2 pb-2">
                  {items.map((item) => (
                    <li key={item.url}>
                      <a href={safeHttpUrl(item.url)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                        {item.title}
                      </a>
                      <span className="text-xs text-muted-foreground"> · {item.outlet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
