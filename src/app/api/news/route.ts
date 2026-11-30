import { handleNewsRequest } from "@/infrastructure/sources/rss/handler";
import { requireRegistered } from "@/server/http/require-user";

/** Cache of the upstream feeds in the Next fetch cache: 30 minutes. */
const revalidateSeconds = 1800;

const cachedFetch: typeof fetch = (input, init) => fetch(input, { ...init, next: { revalidate: revalidateSeconds } });

/**
 * Closed proxy for the media RSS feeds (no CORS in the browser). The client may only name a feed id
 * from `NEWS_FEEDS` and send its news term groups; it can never pass a URL.
 */
export async function POST(request: Request) {
  const denied = await requireRegistered(request);
  if (denied) return denied;
  return handleNewsRequest(request, { fetchImpl: cachedFetch });
}
