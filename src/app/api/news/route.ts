import { readFlags } from "@/infrastructure/flags";
import { handleNewsRequest } from "@/infrastructure/sources/rss/handler";
import { requireRegistered } from "@/server/http/require-user";

/**
 * Stored coffee-country media headlines (the `news.capture` job fills them). The client may only name a feed id
 * from `NEWS_FEEDS`; it can never pass a URL and this route fetches nothing.
 */
export async function POST(request: Request) {
  const denied = await requireRegistered(request);
  if (denied) return denied;
  return handleNewsRequest(request, {
    load: async (query) => {
      const [{ getDb }, { readNews }] = await Promise.all([import("@/server/db/client"), import("@/server/news/news")]);
      return readNews(getDb(), { ...query, flags: readFlags(), now: new Date() });
    },
  });
}
