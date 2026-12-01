import { Fragment, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface Indicator {
  id: string;
  label: string;
  /** `null` shows "Sin dato" (or the loading shape when `loading`). */
  value: ReactNode | null;
  /** Variation, period or unit under the value. */
  note?: ReactNode;
  loading?: boolean;
}

interface Props {
  items: Indicator[];
  /** Makes the indicators selectable: the chart below follows the selected one. */
  selected?: string;
  onSelect?: (id: string) => void;
}

function Body({ item }: { item: Indicator }) {
  if (item.loading) return <Skeleton role="status" aria-label={`Consultando ${item.label}`} className="h-12 w-28" />;
  return (
    <span className="flex flex-col items-start gap-0.5 text-start">
      <span className="text-2xl leading-8 font-semibold tracking-tight tabular-nums">{item.value ?? <span className="text-base font-normal text-muted-foreground">Sin dato</span>}</span>
      <span className="text-sm text-muted-foreground">{item.label}</span>
      {item.note && <span className="text-xs text-muted-foreground">{item.note}</span>}
    </span>
  );
}

/**
 * Indicators as text with their variation, side by side and separated by thin lines, never in boxes.
 * On a phone they stack; wider, the row scrolls and snaps to each indicator.
 */
export function IndicatorStrip({ items, selected, onSelect }: Props) {
  // A phone stacks them: a sideways row left the FNC price out of sight.
  return (
    <div className="flex flex-col overflow-hidden rounded-[10px] border bg-card sm:snap-x sm:flex-row sm:overflow-x-auto">
      {items.map((item, index) => (
        <Fragment key={item.id}>
          {onSelect ? (
            <button
              type="button"
              aria-pressed={selected === item.id}
              onClick={() => onSelect(item.id)}
              className={cn(
                "min-w-0 flex-1 snap-start border-b-[3px] border-b-transparent px-[18px] py-3.5 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                index > 0 && "border-t sm:border-t-0 sm:border-l",
                selected === item.id && "border-b-primary bg-primary/5",
              )}
            >
              <Body item={item} />
            </button>
          ) : (
            <div className={cn("min-w-0 flex-1 snap-start px-[18px] py-3.5", index > 0 && "border-t sm:border-t-0 sm:border-l")}>
              <Body item={item} />
            </div>
          )}
        </Fragment>
      ))}
    </div>
  );
}
