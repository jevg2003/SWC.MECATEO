import { ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS, MAX_NAME_CHARS, extractedSchema } from "@/contracts/assistant";
import { useAssistantUi } from "@/stores/assistant-ui.store";

/** The reason a file cannot be attached, or null. Checked before anything is uploaded. */
export function checkFile(file: File, alreadyAttached: number): string | null {
  const extension = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  if (alreadyAttached >= MAX_ATTACHMENTS) return `Puede adjuntar hasta ${MAX_ATTACHMENTS} archivos.`;
  if (!Object.hasOwn(ATTACHMENT_TYPES, extension)) return "Solo se admiten archivos PDF, TXT y Markdown.";
  if (file.name.length > MAX_NAME_CHARS) return `El nombre del archivo supera ${MAX_NAME_CHARS} caracteres.`;
  if (file.size === 0) return "El archivo está vacío.";
  if (file.size > MAX_ATTACHMENT_BYTES) return "El archivo supera 5 MB.";
  return null;
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown; error?: unknown };
    if (typeof body.message === "string") return body.message;
    if (typeof body.error === "string") return body.error;
  } catch {
    // Not JSON: fall through.
  }
  return "No se pudo leer el archivo.";
}

/** Adds the file to the panel and reads its text on the server once. The file is not stored there. */
export async function attachFile(file: File): Promise<void> {
  const ui = useAssistantUi.getState();
  const id = crypto.randomUUID();
  const problem = checkFile(file, ui.attachments.length);
  ui.add({ id, name: file.name, size: file.size, status: problem ? "error" : "reading", error: problem ?? undefined, file });
  if (problem) return;
  useAssistantUi.getState().patch(id, { objectUrl: URL.createObjectURL(file) });
  try {
    const response = await fetch(`/api/assistant/attachment?${new URLSearchParams({ name: file.name })}`, { method: "POST", body: file });
    if (!response.ok) throw new Error(await readError(response));
    const data = extractedSchema.parse(await response.json());
    useAssistantUi.getState().patch(id, { status: "ready", text: data.text, truncated: data.truncated });
  } catch (error) {
    useAssistantUi.getState().patch(id, { status: "error", error: error instanceof Error ? error.message : "No se pudo leer el archivo." });
  }
}
