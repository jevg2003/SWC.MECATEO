import type { ReactNode } from "react";

interface Props {
  /** The only h1 of the page. */
  title: string;
  /** One line that says what the page is for. */
  description?: string;
  /** Main action(s) of the page, aligned to the right. */
  actions?: ReactNode;
}

/** Opens every page: title, one line of context and the main action. */
export function PageHeader({ title, description, actions }: Props) {
  return (
    <header className="flex shrink-0 flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[20px] leading-tight font-semibold tracking-[-0.01em] md:text-[22px]">{title}</h1>
        {description ? <p className="mt-1 max-w-[62ch] text-[13.5px] text-muted-foreground md:text-sm">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
