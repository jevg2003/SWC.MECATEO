import type { ReactNode } from "react";

interface Props {
  /** Position of the section in the form (1, 2, 3...). */
  step: number;
  title: string;
  description?: string;
  children: ReactNode;
}

/** One numbered block of a long form: what it asks, then its fields in a two-column grid. */
export function FormSection({ step, title, description, children }: Props) {
  return (
    <section aria-labelledby={`form-section-${step}`} className="grid grid-cols-[26px_minmax(0,1fr)] gap-x-3.5 border-t py-[18px] first:border-t-0 first:pt-0">
      <span aria-hidden="true" className="flex size-[26px] items-center justify-center rounded-full bg-primary/10 text-[13px] font-semibold text-primary">
        {step}
      </span>
      <div className="min-w-0">
        <h3 id={`form-section-${step}`} className="text-[15px] font-semibold">
          {title}
        </h3>
        {description ? <p className="text-[13px] text-muted-foreground">{description}</p> : null}
        <div className="mt-3.5 grid gap-x-4 gap-y-3.5 sm:grid-cols-2">{children}</div>
      </div>
    </section>
  );
}
