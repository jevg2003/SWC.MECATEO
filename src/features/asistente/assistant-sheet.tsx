"use client";

import { ChevronDownIcon, HistoryIcon, PencilIcon, PlusIcon, SparklesIcon, Trash2Icon, XIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useAssistantUi } from "@/stores/assistant-ui.store";
import { selectResumeList, useChatStore } from "@/stores/chat.store";
import { useChatRuntime } from "./chat-runtime";
import { ChatSession } from "./chat-session";
import { Composer } from "./composer";
import { ContextPanel } from "./context-panel";
import { DailyBriefing } from "./daily-briefing";
import { FileView } from "./file-view";
import { useCurrentPageContext } from "./page-context";
import { SUGGESTIONS } from "./suggestions";
import { relativeTime } from "@/lib/relative-time";
import { useChatHydrated } from "./use-chat-hydration";

const MAX_HISTORY = 10;

/** The conversation shown in the panel: the saved choice, else the latest one. */
function useSheetConversation() {
  const conversations = useChatStore((state) => state.conversations);
  const sheetActiveId = useChatStore((state) => state.sheetActiveId);
  const history = selectResumeList({ conversations }, "sheet");
  const wanted = sheetActiveId ?? history[0]?.id;
  const active = conversations.find((conversation) => conversation.id === wanted && conversation.mode === "sheet");
  return { history, active };
}

function HistoryMenu({ onRename }: { onRename: () => void }) {
  const runtime = useChatRuntime();
  const { history, active } = useSheetConversation();
  const newConversation = useChatStore((state) => state.newConversation);
  const selectSheetConversation = useChatStore((state) => state.selectSheetConversation);
  const deleteConversation = useChatStore((state) => state.deleteConversation);
  const clearAttachments = useAssistantUi((state) => state.clear);
  const hasMessages = (active?.messages.length ?? 0) > 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="min-w-0 max-w-56" />}>
        <HistoryIcon aria-hidden="true" data-icon="inline-start" />
        <span className="truncate">Historial</span>
        <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuItem onClick={() => {
            clearAttachments();
            if (hasMessages || !active) newConversation("sheet");
          }}>
          <PlusIcon aria-hidden="true" />
          Nueva conversación
        </DropdownMenuItem>
        {history.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Conversaciones anteriores</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={active?.id ?? ""} onValueChange={(id) => {
                clearAttachments();
                selectSheetConversation(id);
              }}>
                {history.slice(0, MAX_HISTORY).map((conversation) => (
                  <DropdownMenuRadioItem key={conversation.id} value={conversation.id}>
                    <span className="min-w-0 flex-1 truncate">{conversation.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(conversation.updatedAt)}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        )}
        {hasMessages && active && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onRename}>
              <PencilIcon aria-hidden="true" />
              Renombrar
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => {
                runtime.discard(active.id);
                clearAttachments();
                deleteConversation(active.id);
              }}
            >
              <Trash2Icon aria-hidden="true" />
              Eliminar conversación
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ContextChips() {
  const pageContext = useCurrentPageContext();
  const scope = useChatStore((state) => state.scope);
  const webSearch = useChatStore((state) => state.webSearch);
  const setView = useAssistantUi((state) => state.setView);
  const extra = scope.pages.length;
  const chip = "inline-flex h-[30px] items-center rounded-full border px-2.5 text-[13px] whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  const on = "border-primary/25 bg-primary/10 font-medium text-primary";
  const off = "bg-card text-foreground";
  const open = () => setView({ kind: "context" });

  return (
    <div role="group" aria-label="Contexto del asistente" className="flex flex-wrap gap-1.5 px-4">
      <span className={`${chip} ${pageContext ? on : off}`}>{pageContext ? `Viendo: ${pageContext.title}` : "No veo datos de esta pantalla"}</span>
      <button type="button" className={`${chip} ${extra > 0 ? on : off}`} onClick={open}>
        {extra > 0 ? `${extra} ${extra === 1 ? "pantalla" : "pantallas"} de datos` : "Sin datos de pantallas"}
      </button>
      <button type="button" className={`${chip} ${scope.documents ? on : off}`} aria-label={`Documentos, ${scope.documents ? "activados" : "desactivados"}. Abrir contexto`} onClick={open}>
        Documentos
      </button>
      <button type="button" className={`${chip} ${webSearch ? on : off}`} aria-label={`Internet, ${webSearch ? "activado" : "desactivado"}. Abrir contexto`} onClick={open}>
        Internet
      </button>
    </div>
  );
}

function SheetBody({ renaming, onRenamed, isAdmin }: { renaming: boolean; onRenamed: () => void; isAdmin: boolean }) {
  const view = useAssistantUi((state) => state.view);
  const hydrated = useChatHydrated();
  const { active } = useSheetConversation();
  const newConversation = useChatStore((state) => state.newConversation);
  const renameConversation = useChatStore((state) => state.renameConversation);
  const [pending, setPending] = useState<{ id: string; text: string } | null>(null);

  const start = (text: string) => {
    const id = active && active.messages.length === 0 ? active.id : newConversation("sheet");
    setPending({ id, text });
  };

  if (!hydrated) return <Skeleton role="status" aria-label="Cargando conversaciones" className="mx-4 h-48 rounded-xl" />;

  const showChat = active && (active.messages.length > 0 || pending?.id === active.id);

  return (
    <>
      {renaming && active && (
        <form
          className="px-4"
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("title");
            if (typeof value === "string") renameConversation(active.id, value);
            onRenamed();
          }}
        >
          <Input name="title" aria-label="Nuevo nombre" defaultValue={active.title} maxLength={60} autoFocus onKeyDown={(event) => event.key === "Escape" && onRenamed()} />
        </form>
      )}
      <ContextChips />
      {view.kind === "context" && <ContextPanel />}
      {view.kind === "file" && <FileView id={view.id} isAdmin={isAdmin} />}
      <div className={view.kind === "chat" ? "flex min-h-0 flex-1 flex-col px-4 pb-4" : "hidden"}>
        {showChat ? (
          <ChatSession
            key={active.id}
            conversationId={active.id}
            mode="sheet"
            // Only sent while the chat is still empty, so a stale prompt can never be sent twice.
            initialPrompt={pending?.id === active.id ? pending.text : undefined}
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
            <div className="flex flex-col gap-6 overflow-y-auto pt-8">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <SparklesIcon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="mt-2 text-lg font-semibold">¿En qué le ayudo?</h3>
                <p className="max-w-[36ch] text-sm text-muted-foreground">Respondo con los datos de la aplicación y cito la fuente de cada cifra.</p>
              </div>
              <DailyBriefing />
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium text-muted-foreground">Para empezar</p>
                {SUGGESTIONS.map((suggestion) => (
                  <Button key={suggestion} type="button" variant="outline" className="h-auto min-h-11 justify-start px-3 py-2.5 text-left font-normal whitespace-normal" onClick={() => start(suggestion)}>
                    {suggestion}
                  </Button>
                ))}
              </div>
            </div>
            <Composer onSubmit={start} placeholder="Pregunte sobre esta pantalla" />
          </div>
        )}
      </div>
    </>
  );
}

/**
 * Button in the header that opens the assistant on any screen. The assistant sees the current screen.
 * Whether it is open lives in the chat store, so it stays open when the user changes screen.
 */
export function AssistantSheet({ isAdmin = false }: { isAdmin?: boolean }) {
  const open = useChatStore((state) => state.sheetOpen);
  const setOpen = useChatStore((state) => state.setSheetOpen);
  const [renaming, setRenaming] = useState(false);

  return (
    <>
      <Button variant="outline" size="sm" data-tour="shell.asistente" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SparklesIcon aria-hidden="true" data-icon="inline-start" />
        <span className="max-sm:sr-only">Asistente</span>
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent showCloseButton={false} className="gap-3 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
          <SheetHeader>
            <div className="flex items-center justify-between gap-2">
              <SheetTitle>Asistente</SheetTitle>
              <div className="flex min-w-0 items-center gap-1">
                {open && <HistoryMenu onRename={() => setRenaming(true)} />}
                <SheetClose render={<Button variant="ghost" size="icon-sm" aria-label="Cerrar el asistente" />}>
                  <XIcon aria-hidden="true" />
                </SheetClose>
              </div>
            </div>
            <SheetDescription>Sabe en qué pantalla está y consulta los datos de la aplicación.</SheetDescription>
          </SheetHeader>
          {open && <SheetBody renaming={renaming} onRenamed={() => setRenaming(false)} isAdmin={isAdmin} />}
        </SheetContent>
      </Sheet>
    </>
  );
}
