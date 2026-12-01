/**
 * Sliding window per key. True when the call is allowed.
 * shortcut: in memory, so per process and reset on restart; move to Postgres when there is more than one instance.
 */
export function rateLimiter(max: number, windowMs: number): (key: string) => boolean {
  const hits = new Map<string, number[]>();
  return (key) => {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs);
    const allowed = recent.length < max;
    if (allowed) recent.push(now);
    hits.set(key, recent);
    return allowed;
  };
}
