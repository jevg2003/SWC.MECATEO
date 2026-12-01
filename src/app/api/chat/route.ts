import { chatRoute } from "@/server/assistant/route";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Streams the assistant answer. Keys are read from the server environment only. */
export const POST = chatRoute();
