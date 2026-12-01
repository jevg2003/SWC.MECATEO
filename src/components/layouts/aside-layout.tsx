import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface LayoutProps {
  /** Width of the side column in px on large screens (340 to 380 in the design). */
  asideWidth?: number;
  main: ReactNode;
  aside: ReactNode;
}

/** Content on the left, a side panel on the right; the panel drops below the content on small screens. */
export function AsideLayout({ asideWidth = 340, main, aside }: LayoutProps) {
  return (
    <div
      className="grid min-w-0 items-start gap-7 lg:grid-cols-[minmax(0,1fr)_var(--aside-width)]"
      style={{ "--aside-width": `${asideWidth}px` } as CSSProperties}
    >
      <div className="min-w-0">{main}</div>
      {aside}
    </div>
  );
}

interface PanelProps {
  title: string;
  description?: string;
  /** Sticks to the top while the content scrolls (the live result of a form). */
  sticky?: boolean;
  className?: string;
  children: ReactNode;
}

/** Boxed side panel: the one place the design keeps a border, for a form, a detail or a live result. */
export function AsidePanel({ title, description, sticky, className, children }: PanelProps) {
  return (
    <aside aria-label={title} className={cn("flex flex-col gap-3.5 rounded-[10px] border bg-card p-[18px]", sticky && "lg:sticky lg:top-4", className)}>
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {description ? <p className="text-[13px] text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </aside>
  );
}
