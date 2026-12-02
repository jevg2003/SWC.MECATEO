/**
 * CSRF guard for writes, multipart included. Sec-Fetch-Site wins when present; otherwise the Origin
 * must equal APP_ORIGIN. Reads (GET/HEAD) are not checked.
 */
export function isAllowedOrigin(request: Request, appOrigin: string): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  return request.headers.get("origin") === new URL(appOrigin).origin;
}
