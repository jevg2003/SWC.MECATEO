"use client";

import type { LucideIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "./page-header";

export interface PageTab {
  value: string;
  label: string;
  /** Kept for callers that still pass one; the design shows tabs as text only. */
  icon?: LucideIcon;
  /** Only the active tab renders its content, so a page never loads every view at once. */
  content: ReactNode;
  /** A hidden tab is not listed and cannot be opened from the URL. */
  hidden?: boolean;
}

interface Props {
  /** The h1 of the page; the tabs are its sections. */
  title: string;
  /** One line under the title that says what the page is for. */
  description?: string;
  /** Main action of the page, aligned to the right of the title. */
  actions?: ReactNode;
  tabs: PageTab[];
  /** Prefix of the `data-tour` anchors of this page (`pestanas` for the bar, `contenido` for the open tab). */
  tour?: string;
}

function PageTabsContent({ title, description, actions, tabs, tour }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const requested = useSearchParams()?.get("tab");
  const visible = tabs.filter((tab) => !tab.hidden);
  const active = visible.find((tab) => tab.value === requested) ?? visible[0];
  const list = useRef<HTMLDivElement>(null);
  const activeValue = active?.value;

  // On a phone the bar scrolls sideways without a scrollbar: keep the open tab in view.
  useEffect(() => {
    const selected = list.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    selected?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [activeValue]);

  if (!active) return null;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-5">
      <PageHeader title={title} description={description} actions={actions} />
      <Tabs
        value={active.value}
        onValueChange={(value) => router.push(`${pathname}?tab=${String(value)}`, { scroll: false })}
        className="min-h-0 min-w-0 flex-1 gap-5"
      >
        {/* One tab is not a choice: the bar only appears when there are sections to move between. */}
        {visible.length > 1 ? (
          <TabsList
            ref={list}
            variant="line"
            aria-label={`Secciones de ${title}`}
            data-tour={tour ? `${tour}.pestanas` : undefined}
            className="scrollbar-none h-auto max-w-full shrink-0 justify-start gap-1 overflow-x-auto overflow-y-hidden rounded-none border-b p-0"
          >
            {visible.map(({ value, label: text }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="h-auto flex-none rounded-none px-3 py-[9px] text-[13.5px] group-data-horizontal/tabs:after:bottom-[-1px] group-data-[variant=line]/tabs-list:data-active:font-semibold group-data-[variant=line]/tabs-list:data-active:text-foreground after:bg-primary"
              >
                {text}
              </TabsTrigger>
            ))}
          </TabsList>
        ) : null}
        <TabsContent value={active.value} data-tour={tour ? `${tour}.contenido` : undefined} className="flex min-h-0 min-w-0 flex-1 flex-col">
          {active.content}
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Tabs of a page, with the active one kept in the URL (`?tab=`) so it can be shared and the back button works. */
export function PageTabs(props: Props) {
  return (
    <Suspense fallback={null}>
      <PageTabsContent {...props} />
    </Suspense>
  );
}
