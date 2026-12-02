"use client";

import { FileTextIcon, PaperclipIcon, XIcon } from "lucide-react";
import { useRef } from "react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { InputGroupButton } from "@/components/ui/input-group";
import { MAX_ATTACHMENTS } from "@/contracts/assistant";
import { useAssistantUi, type AttachedFile } from "@/stores/assistant-ui.store";
import { attachFile } from "./attachments-api";

const STATUS: Record<AttachedFile["status"], { label: string; variant: "success-light" | "warning-light" | "destructive-light" }> = {
  ready: { label: "Listo", variant: "success-light" },
  reading: { label: "Procesando", variant: "warning-light" },
  error: { label: "No se puede leer", variant: "destructive-light" },
};

const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** The files attached to the next questions: open one to preview it, or remove it. */
export function AttachmentChips() {
  const attachments = useAssistantUi((state) => state.attachments);
  const setView = useAssistantUi((state) => state.setView);
  const remove = useAssistantUi((state) => state.remove);
  if (attachments.length === 0) return null;

  return (
    <ul aria-label="Archivos adjuntos" className="flex flex-col gap-1.5">
      {attachments.map((file) => (
        <li key={file.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-[10px] border bg-card py-1 pr-1 pl-2.5">
          <button
            type="button"
            className="flex min-w-0 items-center gap-2 py-1.5 text-left text-sm outline-none focus-visible:underline disabled:cursor-default"
            disabled={file.status !== "ready"}
            aria-label={`Ver ${file.name}`}
            onClick={() => setView({ kind: "file", id: file.id })}
          >
            <FileTextIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 truncate font-medium">{file.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{kb(file.size)}</span>
          </button>
          <Badge variant={STATUS[file.status].variant} title={file.error}>
            {STATUS[file.status].label}
          </Badge>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Quitar ${file.name}`} onClick={() => remove(file.id)}>
            <XIcon aria-hidden="true" />
          </Button>
          {file.status === "error" && file.error && (
            <p role="alert" className="col-span-3 pb-1 text-xs text-destructive">
              {file.error}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Paperclip of the composer: PDF, TXT or Markdown up to 5 MB, a few per conversation. */
export function AttachButton() {
  const input = useRef<HTMLInputElement>(null);
  const count = useAssistantUi((state) => state.attachments.length);

  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept=".pdf,.txt,.md"
        aria-label="Elegir archivos"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          files.forEach((file) => void attachFile(file));
        }}
      />
      <InputGroupButton
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label="Adjuntar archivo"
        title={count >= MAX_ATTACHMENTS ? `Hasta ${MAX_ATTACHMENTS} archivos` : "PDF, TXT o Markdown, hasta 5 MB"}
        onClick={() => input.current?.click()}
      >
        <PaperclipIcon aria-hidden="true" />
      </InputGroupButton>
    </>
  );
}
