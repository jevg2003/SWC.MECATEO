import * as React from "react"
import { cn } from "@/lib/utils"

/** The wrapper scrolls sideways inside its own box so a wide table never scrolls the page. */
function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div data-slot="table-container" className="w-full overflow-x-auto">
      <table data-slot="table" className={cn("w-full min-w-[640px] border-collapse text-[13.5px] tabular-nums", className)} {...props} />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn(className)} {...props} />
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={className} {...props} />
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return <tr data-slot="table-row" className={cn("data-[selected=true]:bg-primary/8", className)} {...props} />
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn("border-b border-input px-2.5 py-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground", className)}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("border-b border-divider px-2.5 py-2.5 align-top", className)} {...props} />
}

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell }
