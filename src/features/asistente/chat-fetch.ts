import type { UIMessage } from "ai";
import { MAX_MESSAGES } from "@/contracts/shared/chat";
import { companyHeaders } from "@/lib/company-header";

/** Under the 700 KB the server accepts, leaving room for the attachments and the screen context. */
const HISTORY_BYTES = 300 * 1024;

/** The server reads only the text of the latest turns: sending the rest ends a long chat in a 413. */
export function historyToSend(messages: UIMessage[]): UIMessage[] {
  const sent = messages
    .map(({ id, role, parts }) => ({ id, role, parts: parts.filter((part) => part.type === "text") }))
    .filter((message) => message.parts.length > 0)
    .slice(-MAX_MESSAGES);
  while (sent.length > 1 && new TextEncoder().encode(JSON.stringify(sent)).length > HISTORY_BYTES) sent.shift();
  return sent;
}

/** Thrown when `/api/chat` answers 401/403: the Cloudflare Access session expired. */
export class SessionExpiredError extends Error {
  constructor() {
    super("Access session expired");
    this.name = "SessionExpiredError";
  }
}

/**
 * Same-origin fetch for the chat transport. The `X-Requested-With` header makes Cloudflare Access
 * answer an expired session with a 401 instead of a login redirect the browser cannot follow.
 */
export function createChatFetch(base: typeof fetch = (...args) => fetch(...args)): typeof fetch {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("X-Requested-With", "XMLHttpRequest");
    // The server answers 409 when another window switched company.
    for (const [name, value] of Object.entries(companyHeaders())) headers.set(name, value);
    const response = await base(input, { ...init, headers });
    if (response.status === 401 || response.status === 403) throw new SessionExpiredError();
    return response;
  };
}
