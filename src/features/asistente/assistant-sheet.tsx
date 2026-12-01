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
import { Marker, MarkerContent } from "@/components/ui/marker";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { selectResumeList, useChatStore } from "@/stores/chat.store";
import { useChatRuntime } from "./chat-runtime";
import { ChatSession } from "./chat-session";
import { Composer } from "./composer";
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
  const hasMessages = (active?.messages.length ?? 0) > 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="min-w-0 max-w-56" />}>
        <HistoryIcon aria-hidden="true" data-icon="inline-start" />
        <span className="truncate">Historial</span>
        <ChevronDownIcon aria-hidden="true" data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuItem onClick={() => (hasMessages || !active ? newConversation("sheet") : undefined)}>
          <PlusIcon aria-hidden="true" />
          Nueva conversación
        </DropdownMenuItem>
        {history.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Conversaciones anteriores</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={active?.id ?? ""} onValueChange={(id) => selectSheetConversation(id)}>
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

function SheetBody({ renaming, onRenamed }: { renaming: boolean; onRenamed: () => void }) {
  const hydrated = useChatHydrated();
  const pageContext = useCurrentPageContext();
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
      <div className="px-4">
        <Marker variant="border" className="min-w-0">
          <MarkerContent className="truncate">{pageContext ? `Viendo: ${pageContext.title}` : "No veo datos de esta pantalla."}</MarkerContent>
        </Marker>
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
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
export function AssistantSheet() {
  const open = useChatStore((state) => state.sheetOpen);
  const setOpen = useChatStore((state) => state.setSheetOpen);
  const [renaming, setRenaming] = useState(false);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} aria-haspopup="dialog">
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
          {open && <SheetBody renaming={renaming} onRenamed={() => setRenaming(false)} />}
        </SheetContent>
      </Sheet>
    </>
  );
}
