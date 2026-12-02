"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { TextField } from "@/components/reui/form-fields";
import { AsideLayout } from "@/components/layouts/aside-layout";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { voidOperationInput, type Operation } from "@/contracts/operations";
import { fetchCatalog } from "@/features/configuracion/api";
import { fetchOperations, voidOperation } from "./api";
import { ComparisonPanel } from "./comparison-panel";
import { ImportPanel } from "./import-panel";
import { OperationForm } from "./operation-form";

const LIST_KEY = "operations.list";
const COLUMNS = ["#", "Fecha", "Tipo", "Café", "Cantidad", "Kilogramos", "Precio", "Contraparte", "Registró", "Acciones"];
// A phone shows each operation as a block of "label: value" lines: the ten columns do not fit.
const CELL = "px-2.5 py-2.5 align-top max-sm:flex max-sm:justify-between max-sm:gap-3 max-sm:py-0.5 max-sm:text-right max-sm:before:text-muted-foreground max-sm:before:content-[attr(data-label)]";

/** Thousands with points and decimal comma, from the exact decimal text (no float in between). */
function formatDecimal(value: string): string {
  const [whole, decimals] = value.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decimals ? `${grouped},${decimals.slice(0, 3)}` : grouped;
}

function VoidForm({ operation, onDone, onCancel }: { operation: Operation; onDone: () => void; onCancel: () => void }) {
  const mutation = useMutation({ mutationFn: (text: string) => voidOperation(operation.id, text), onSuccess: onDone });
  const form = useForm({
    defaultValues: { id: operation.id, reason: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: voidOperationInput },
    onSubmit: ({ value }) => mutation.mutate(voidOperationInput.parse(value).reason),
  });

  return (
    <form
      noValidate
      aria-label={`Anular operación ${operation.id}`}
      className="flex flex-wrap items-end gap-2 rounded-[10px] border bg-card p-[18px]"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="min-w-0 flex-1">
        <form.Field name="reason">{(field) => <TextField field={field} label="Motivo de la anulación" autoFocus />}</form.Field>
      </div>
      <Button type="submit" variant="destructive" disabled={mutation.isPending}>
        Confirmar anulación
      </Button>
      <Button type="button" variant="outline" onClick={onCancel}>
        Cancelar
      </Button>
      {mutation.error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {mutation.error.message}
        </p>
      )}
    </form>
  );
}

type Panel = { kind: "none" } | { kind: "import" } | { kind: "form"; operation: Operation | null } | { kind: "void"; operation: Operation };

/** Purchases and sales: everyone sees all of them; the server says which ones each person may change. */
export function OperacionesView() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [panel, setPanel] = useState<Panel>({ kind: "none" });
  const [notice, setNotice] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const query = useQuery({ queryKey: [LIST_KEY, page], queryFn: () => fetchOperations(page) });
  const catalog = useQuery({ queryKey: ["catalog.list"], queryFn: fetchCatalog });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: [LIST_KEY] });
  const open = (next: Panel) => {
    setNotice(null);
    setPanel(next);
  };
  const finish = (message: string) => {
    setNotice(message);
    setPanel({ kind: "none" });
    refresh();
  };
  const typeName = (code: string) => catalog.data?.coffeeTypes.find((t) => t.code === code)?.name ?? code;
  const data = query.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const [tab, setTab] = useState<"registro" | "comparar">("registro");
  const openRegistro = (next: Panel) => {
    setTab("registro");
    open(next);
  };
  const editing = panel.kind === "form" || panel.kind === "void" ? panel.operation?.id : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Operaciones"
        description="Compras y ventas de café registradas por el equipo. Compare lo que pagó y vendió con lo que hizo el mercado."
        actions={
          <>
            <Button type="button" variant="outline" data-tour="operaciones.importar" onClick={() => openRegistro({ kind: "import" })}>
              Importar
            </Button>
            <Button type="button" data-tour="operaciones.nueva" onClick={() => openRegistro({ kind: "form", operation: null })}>
              Nueva operación
            </Button>
          </>
        }
      />
      <Tabs value={tab} onValueChange={(value) => setTab(value as "registro" | "comparar")} className="gap-5">
        <TabsList variant="line" aria-label="Secciones de Operaciones" data-tour="operaciones.pestanas" className="h-auto w-full justify-start gap-1 rounded-none border-b p-0">
          {(
            [
              ["registro", "Registro"],
              ["comparar", "Comparar con el mercado"],
            ] as const
          ).map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="h-auto flex-none rounded-none px-3 py-[9px] text-[13.5px] group-data-horizontal/tabs:after:bottom-[-1px] after:bg-primary">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="comparar">
          <ComparisonPanel coffeeTypes={(catalog.data?.coffeeTypes ?? []).filter((t) => t.enabled)} />
        </TabsContent>
        <TabsContent value="registro" keepMounted className="flex flex-col gap-4">
          {notice && (
            <p role="status" className="text-sm">
              {notice}
            </p>
          )}
          <AsideLayout
            asideWidth={380}
            showAside={panel.kind !== "none"}
            main={renderRegistro()}
            aside={
              <div className="flex flex-col gap-4">
                {panel.kind === "form" && (
                  <OperationForm
                    key={panel.operation?.id ?? "new"}
                    operation={panel.operation}
                    coffeeTypes={catalog.data?.coffeeTypes ?? []}
                    onSaved={finish}
                    onCancel={() => open({ kind: "none" })}
                  />
                )}
                {panel.kind === "void" && (
                  <VoidForm key={panel.operation.id} operation={panel.operation} onDone={() => finish("Operación anulada.")} onCancel={() => open({ kind: "none" })} />
                )}
                {/* Always mounted so a preview survives opening the form; hidden until asked for. */}
                <div hidden={panel.kind !== "import"}>
                  <ImportPanel onImported={refresh} />
                </div>
              </div>
            }
          />
        </TabsContent>
      </Tabs>
    </div>
  );

  function renderRegistro() {
    return (
      <div data-tour="operaciones.tabla" className="flex min-w-0 flex-col gap-4">
      {query.isError && (
        <p role="alert" className="text-sm text-destructive">
          No pudimos traer las operaciones.
        </p>
      )}
      {!data && !query.isError && <p className="text-sm text-muted-foreground">Cargando operaciones…</p>}
      {data && data.items.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay operaciones.</p>}
      {data && data.items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm max-sm:block sm:whitespace-nowrap">
            <thead className="max-sm:sr-only">
              <tr>
                {COLUMNS.map((title) => (
                  <th key={title} className="border-b border-input px-2.5 py-2 text-xs font-medium text-muted-foreground">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {data.items.map((item) => (
                <tr key={item.id} className={cn("border-t border-divider max-sm:block max-sm:py-2", item.voidedAt && "text-muted-foreground", editing === item.id && "bg-primary/5")}>
                  <td data-label="#" className={CELL}>{item.id}</td>
                  <td data-label="Fecha" className={CELL}>{item.date}</td>
                  <td data-label="Tipo" className={CELL}>{item.saleType ? `${item.operationType} ${item.saleType}` : item.operationType}</td>
                  <td data-label="Café" className={CELL}>
                    <span>
                      {typeName(item.coffeeType)}
                      {item.cupScore && <span className="block text-xs text-muted-foreground">Taza {item.cupScore.replace(".", ",")}</span>}
                    </span>
                  </td>
                  <td data-label="Cantidad" className={CELL}>{`${formatDecimal(item.quantity)} ${item.unit}`}</td>
                  <td data-label="Kilogramos" className={CELL}>{`${formatDecimal(item.kg)} kg`}</td>
                  <td data-label="Precio" className={CELL}>{`${formatDecimal(item.unitPrice)} ${item.currency} / ${item.priceUnit}`}</td>
                  <td data-label="Contraparte" className={CELL}>{item.counterparty}</td>
                  <td data-label="Registró" className={CELL}>{item.createdBy}</td>
                  <td data-label="Acciones" className={CELL}>
                    {item.voidedAt ? (
                      `Anulada: ${item.voidReason}`
                    ) : item.canEdit ? (
                      <span className="flex gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Editar operación ${item.id}`}
                          onClick={() => open({ kind: "form", operation: item })}
                        >
                          Editar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Anular operación ${item.id}`}
                          onClick={() => open({ kind: "void", operation: item })}
                        >
                          Anular
                        </Button>
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Páginas" className="flex items-center gap-2 text-sm">
          <Button type="button" variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Anterior
          </Button>
          <span>
            Página {page} de {pages}
          </span>
          <Button type="button" variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Siguiente
          </Button>
        </nav>
      )}
      </div>
    );
  }
}
