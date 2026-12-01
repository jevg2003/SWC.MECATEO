import { create } from "zustand";

export interface AttachedFile {
  id: string;
  name: string;
  size: number;
  status: "reading" | "ready" | "error";
  /** Text the assistant reads, cut to the limit. */
  text?: string;
  truncated?: boolean;
  error?: string;
  /** Local address of the original, to open it. It never leaves this browser. */
  objectUrl?: string;
  /** The original, kept only to save it in Documents when an Administrator asks for it. */
  file?: File;
}

export type SheetView = { kind: "chat" } | { kind: "context" } | { kind: "file"; id: string };

interface AssistantUiState {
  attachments: AttachedFile[];
  view: SheetView;
  setView(view: SheetView): void;
  add(file: AttachedFile): void;
  patch(id: string, change: Partial<AttachedFile>): void;
  remove(id: string): void;
  clear(): void;
}

const release = (file: AttachedFile | undefined) => file?.objectUrl && URL.revokeObjectURL(file.objectUrl);

/** What the panel shows besides the chat, and the files attached to the next questions. Memory only: nothing is saved. */
export const useAssistantUi = create<AssistantUiState>()((set, get) => ({
  attachments: [],
  view: { kind: "chat" },
  setView: (view) => set({ view }),
  add: (file) => set((state) => ({ attachments: [...state.attachments, file] })),
  patch: (id, change) => set((state) => ({ attachments: state.attachments.map((file) => (file.id === id ? { ...file, ...change } : file)) })),
  remove: (id) => {
    release(get().attachments.find((file) => file.id === id));
    set((state) => ({
      attachments: state.attachments.filter((file) => file.id !== id),
      view: state.view.kind === "file" && state.view.id === id ? { kind: "chat" } : state.view,
    }));
  },
  clear: () => {
    get().attachments.forEach(release);
    set({ attachments: [], view: { kind: "chat" } });
  },
}));
