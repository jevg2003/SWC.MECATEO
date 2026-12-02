"use client";

import { useMutation } from "@tanstack/react-query";
import { ArrowLeftIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MAX_ATTACHMENT_CHARS } from "@/contracts/assistant";
import { uploadDocument } from "@/features/configuracion/api";
import { useAssistantUi } from "@/stores/assistant-ui.store";

/** A file attached to the conversation: the text the assistant reads, the original, and the choice to keep it in Documents. */
export function FileView({ id, isAdmin }: { id: string; isAdmin: boolean }) {
  const file = useAssistantUi((state) => state.attachments.find((item) => item.id === id));
  const setView = useAssistantUi((state) => state.setView);
  const remove = useAssistantUi((state) => state.remove);
  const [keep, setKeep] = useState<"chat" | "documents">("chat");
  const save = useMutation({ mutationFn: (original: File) => uploadDocument(original, "ADMIN") });

  if (!file || file.status !== "ready") return null;
  const back = () => setView({ kind: "chat" });

  return (
    <section aria-label={`Archivo ${file.name}`} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4">
      <div className="flex items-start gap-2">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Volver al chat" onClick={back}>
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold">{file.name}</h3>
          <p className="text-[13px] text-muted-foreground">
            {file.text?.length.toLocaleString("es-CO")} caracteres leídos
            {file.truncated ? ` (el asistente lee los primeros ${MAX_ATTACHMENT_CHARS.toLocaleString("es-CO")})` : ""}
            {file.objectUrl && (
              <>
                {" · "}
                <a href={file.objectUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                  Abrir el original
                </a>
              </>
            )}
          </p>
        </div>
      </div>

      <Tabs defaultValue="texto" className="min-h-0 flex-1 gap-2">
        <TabsList variant="line" className="h-auto w-full justify-start gap-1 rounded-none border-b p-0">
          <TabsTrigger value="texto" className="h-auto flex-none rounded-none px-3 py-[9px] text-[13.5px] group-data-horizontal/tabs:after:bottom-[-1px] after:bg-primary">
            Texto que lee el asistente
          </TabsTrigger>
        </TabsList>
        <TabsContent value="texto" className="min-h-0 overflow-y-auto rounded-md border bg-card p-4">
          <pre className="font-sans text-[13px] leading-relaxed whitespace-pre-wrap">{file.text}</pre>
        </TabsContent>
      </Tabs>

      <fieldset className="flex flex-col gap-2 border-t pt-3">
        <legend className="mb-1 text-sm font-semibold">¿Cómo usar este archivo?</legend>
        <label className="flex items-start gap-2 text-sm">
          <input type="radio" name="keep" className="mt-1" checked={keep === "chat"} onChange={() => setKeep("chat")} />
          <span>
            Solo en esta conversación
            <span className="block text-[13px] text-muted-foreground">Se borra al cambiar o eliminar la conversación, y al recargar la página.</span>
          </span>
        </label>
        {isAdmin && (
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="keep" className="mt-1" checked={keep === "documents"} onChange={() => setKeep("documents")} />
            <span>
              Guardar en Documentos
              <span className="block text-[13px] text-muted-foreground">El asistente lo consulta siempre. Queda visible solo para administradores.</span>
            </span>
          </label>
        )}
        {save.error && (
          <p role="alert" className="text-sm text-destructive">
            {save.error.message}
          </p>
        )}
        {save.isSuccess && (
          <p role="status" className="text-sm text-muted-foreground">
            Guardado en Documentos. Se procesa en unos minutos.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => remove(file.id)}>
            Quitar
          </Button>
          {keep === "documents" && file.file ? (
            <Button type="button" disabled={save.isPending || save.isSuccess} onClick={() => save.mutate(file.file!)}>
              Guardar en Documentos
            </Button>
          ) : (
            <Button type="button" onClick={back}>
              Usar en el chat
            </Button>
          )}
        </div>
      </fieldset>
    </section>
  );
}
