"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Badge } from "@/components/reui/badge";
import { RegionEmpty } from "@/components/states/region-empty";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DOCUMENT_TYPES, MAX_DOCUMENT_BYTES, type Audience, type DocumentSummary } from "@/contracts/documents";
import { fetchDocuments, removeDocument, setDocumentAudience, uploadDocument } from "../api";

const QUERY_KEY = ["documents.list"];
const WARNING = "Todos los miembros de la empresa podrán leer su contenido con el asistente, también quienes no ven costos ni márgenes. Revise el archivo antes de publicarlo.";
const STATUS = {
  pending: { label: "Procesando", variant: "primary-light" },
  ready: { label: "Listo", variant: "success-light" },
  failed: { label: "Falló", variant: "destructive-light" },
} as const;

export interface DocumentActions {
  upload(file: File, audience: Audience): Promise<unknown>;
  setAudience(id: string, audience: Audience): Promise<unknown>;
  remove(id: string): Promise<unknown>;
}

export function DocumentsPanel({ documents, actions }: { documents: DocumentSummary[]; actions: DocumentActions }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [forAll, setForAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The row waiting for a second click, so nothing is published or deleted by one. */
  const [confirming, setConfirming] = useState<{ id: string; action: "publish" | "delete" } | null>(null);

  async function run(work: () => Promise<unknown>, done?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await work();
      done?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo completar la acción.");
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return setError("Elija un archivo.");
    if (file.size > MAX_DOCUMENT_BYTES) return setError(`El archivo supera ${MAX_DOCUMENT_BYTES / 1024 / 1024} MB.`);
    void run(
      () => actions.upload(file, forAll ? "ALL" : "ADMIN"),
      () => {
        setFile(null);
        setForAll(false);
        if (input.current) input.current.value = "";
      },
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <form aria-label="Subir documento" onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          El asistente responde con el texto de estos documentos. PDF, TXT o Markdown, hasta {MAX_DOCUMENT_BYTES / 1024 / 1024} MB; los PDF escaneados no se pueden leer. Lo que el asistente consulte se envía al proveedor de IA.
        </p>
        <Label htmlFor="document-file">Archivo</Label>
        <Input ref={input} id="document-file" type="file" accept={Object.keys(DOCUMENT_TYPES).map((extension) => `.${extension}`).join(",")} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        <Label className="flex items-center gap-2">
          <Checkbox checked={forAll} onCheckedChange={(checked) => setForAll(checked === true)} />
          Publicar para todos los miembros (si no, solo Administradores)
        </Label>
        {forAll && <p role="status" className="text-sm text-destructive">{WARNING}</p>}
        <Button type="submit" disabled={busy} className="self-start">
          Subir
        </Button>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </form>

      {documents.length === 0 ? (
        <RegionEmpty title="No hay documentos" description="Suba contratos, políticas o actas para que el asistente los consulte." />
      ) : (
        <ul aria-label="Documentos" className="flex flex-col divide-y">
          {documents.map((row) => {
            const asked = confirming?.id === row.id ? confirming.action : null;
            return (
              <li key={row.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 text-sm font-medium break-words">{row.title}</span>
                  <Badge variant={STATUS[row.status].variant}>{STATUS[row.status].label}</Badge>
                  <Badge variant={row.audience === "ALL" ? "warning-light" : "invert-light"}>{row.audience === "ALL" ? "Todos" : "Solo Administradores"}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Subido el {row.createdAt.slice(0, 10)}
                  {row.error ? `. ${row.error}` : ""}
                </p>
                {asked === "publish" && <p role="status" className="text-sm text-destructive">{WARNING}</p>}
                <div className="flex flex-wrap gap-2">
                  {row.audience === "ALL" ? (
                    <Button variant="outline" size="sm" disabled={busy} onClick={() => void run(() => actions.setAudience(row.id, "ADMIN"))}>
                      Restringir a Administradores
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => (asked === "publish" ? void run(() => actions.setAudience(row.id, "ALL")) : setConfirming({ id: row.id, action: "publish" }))}
                    >
                      {asked === "publish" ? "Confirmar publicación" : "Publicar para todos"}
                    </Button>
                  )}
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={busy}
                    onClick={() => (asked === "delete" ? void run(() => actions.remove(row.id)) : setConfirming({ id: row.id, action: "delete" }))}
                  >
                    {asked === "delete" ? "Confirmar eliminación" : "Eliminar"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function DocumentosTab() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchDocuments,
    retry: false,
    // Ingestion runs in the background: look again while something is still processing.
    refetchInterval: (state) => (state.state.data?.documents.some((row) => row.status === "pending") ? 5000 : false),
  });
  const refresh = <T,>(work: Promise<T>) => work.finally(() => queryClient.invalidateQueries({ queryKey: QUERY_KEY }));

  if (query.isError) return <p role="alert" className="text-sm text-destructive">No se pudieron cargar los documentos.</p>;
  if (!query.data) return <p className="text-sm text-muted-foreground">Cargando documentos…</p>;
  return (
    <DocumentsPanel
      documents={query.data.documents}
      actions={{
        upload: (file, audience) => refresh(uploadDocument(file, audience)),
        setAudience: (id, audience) => refresh(setDocumentAudience(id, audience)),
        remove: (id) => refresh(removeDocument(id)),
      }}
    />
  );
}
