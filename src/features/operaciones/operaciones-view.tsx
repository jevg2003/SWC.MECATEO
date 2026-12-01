"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { voidOperationInput, type Operation } from "@/contracts/operations";
import { fetchCatalog } from "@/features/configuracion/api";
import { fetchOperations, voidOperation } from "./api";
import { ImportPanel } from "./import-panel";
import { OperationForm } from "./operation-form";

const LIST_KEY = "operations.list";

/** Thousands with points and decimal comma, from the exact decimal text (no float in between). */
function formatDecimal(value: string): string {
  const [whole, decimals] = value.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decimals ? `${grouped},${decimals.slice(0, 3)}` : grouped;
}

function VoidForm({ operation, onDone, onCancel }: { operation: Operation; onDone: () => void; onCancel: () => void }) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const mutation = useMutation({ mutationFn: (text: string) => voidOperation(operation.id, text), onSuccess: onDone });
  const error = problem ?? mutation.error?.message;

  return (
    <form
      noValidate
      aria-label={`Anular operación ${operation.id}`}
      className="flex flex-wrap items-end gap-2 rounded-lg border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = voidOperationInput.safeParse({ id: operation.id, reason });
        if (!parsed.success) return setProblem(parsed.error.issues[0].message);
        setProblem(null);
        mutation.mutate(parsed.data.reason);
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Label htmlFor={id}>Motivo de la anulación</Label>
        <Input id={id} value={reason} maxLength={500} autoFocus onChange={(event) => setReason(event.target.value)} />
      </div>
      <Button type="submit" variant="destructive" disabled={mutation.isPending}>
        Confirmar anulación
      </Button>
      <Button type="button" variant="outline" onClick={onCancel}>
        Cancelar
      </Button>
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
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

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => open({ kind: "form", operation: null })}>
          Nueva operación
        </Button>
        <Button type="button" variant="outline" onClick={() => open({ kind: "import" })}>
          Importar
        </Button>
      </div>
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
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
        <VoidForm
          key={panel.operation.id}
          operation={panel.operation}
          onDone={() => finish("Operación anulada.")}
          onCancel={() => open({ kind: "none" })}
        />
      )}
      {/* Always mounted so a preview survives opening the form; hidden until asked for. */}
      <div hidden={panel.kind !== "import"}>
        <ImportPanel onImported={refresh} />
      </div>

      {query.isError && (
        <p role="alert" className="text-sm text-destructive">
          No pudimos traer las operaciones.
        </p>
      )}
      {!data && !query.isError && <p className="text-sm text-muted-foreground">Cargando operaciones…</p>}
      {data && data.items.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay operaciones.</p>}
      {data && data.items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr>
                {["#", "Fecha", "Tipo", "Café", "Cantidad", "Kilogramos", "Precio", "Contraparte", "Registró", "Acciones"].map((title) => (
                  <th key={title} className="p-2 font-medium">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id} className={item.voidedAt ? "border-t text-muted-foreground" : "border-t"}>
                  <td className="p-2">{item.id}</td>
                  <td className="p-2">{item.date}</td>
                  <td className="p-2">{item.saleType ? `${item.operationType} ${item.saleType}` : item.operationType}</td>
                  <td className="p-2">{typeName(item.coffeeType)}</td>
                  <td className="p-2">{`${formatDecimal(item.quantity)} ${item.unit}`}</td>
                  <td className="p-2">{`${formatDecimal(item.kg)} kg`}</td>
                  <td className="p-2">{`${formatDecimal(item.unitPrice)} ${item.currency} / ${item.priceUnit}`}</td>
                  <td className="p-2">{item.counterparty}</td>
                  <td className="p-2">{item.createdBy}</td>
                  <td className="p-2">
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
