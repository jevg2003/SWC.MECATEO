/** The FNC statistics page. The files it links to move every month, so the links are read from it, not typed here. */
export const STATS_PAGE = "https://federaciondecafeteros.org/wp/estadisticas-cafeteras/";
const FNC_HOST = "federaciondecafeteros.org";
const MAX_BYTES = 8 * 1024 * 1024;
const HEADERS = { "user-agent": "SmartWorkCore/1.0" };

/** The first link of the page to a file of the FNC that matches the pattern, as an absolute https address. */
export function findLink(html: string, file: RegExp): string | null {
  for (const match of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
    const href = match[1]!.replaceAll("&amp;", "&").trim();
    if (!file.test(href)) continue;
    try {
      const url = new URL(href, STATS_PAGE);
      if (url.protocol === "https:" && url.hostname === FNC_HOST) return url.toString();
    } catch {
      // A malformed link is skipped.
    }
  }
  return null;
}

/** One identified request to the FNC host only; a redirect to another host or a large body is refused. */
export async function fetchFnc(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(25_000), headers: HEADERS });
  if (!response.ok) throw new Error(`FNC answered ${response.status}`);
  if (new URL(response.url).hostname !== FNC_HOST) throw new Error("FNC redirected to another host");
  return response;
}

export async function fetchFncBytes(url: string): Promise<Buffer> {
  const response = await fetchFnc(url);
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("FNC file too large");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error("FNC file too large");
  return bytes;
}

/** The address of a file as the statistics page links it now; `fallback` when the page does not answer or no longer lists it. */
export async function currentLink(file: RegExp, fallback: string | null): Promise<string> {
  try {
    const html = await (await fetchFnc(STATS_PAGE)).text();
    const found = findLink(html, file);
    if (found) return found;
  } catch {
    // Falls back below: the last address that worked.
  }
  if (!fallback) throw new Error("FNC: no se encontró el archivo en la página de estadísticas");
  return fallback;
}
