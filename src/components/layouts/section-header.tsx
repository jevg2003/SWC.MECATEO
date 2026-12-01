import type { ReactNode } from "react";

interface Props {
  title: string;
  description?: string;
  /** Filters or links aligned to the right of the title. */
  actions?: ReactNode;
}

/** Heading of one section of a page; the rows that follow are separated by dividers, not boxed in cards. */
export function SectionHeader({ title, description, actions }: Props) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {description ? <p className="text-[13px] text-muted-foreground">{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}
