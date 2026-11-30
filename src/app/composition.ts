import type { Clock } from "@/core/ports/clock";
import type { Logger } from "@/core/ports/logger";
import { systemClock } from "@/infrastructure/clock/system-clock";
import type { Fetcher } from "@/infrastructure/http/fetcher";
import { consoleLogger } from "@/infrastructure/logging/console-logger";
import { createNewsAdapter } from "@/infrastructure/sources/rss/client-adapter";

export interface ContainerOptions {
  fetcher?: Fetcher;
  clock?: Clock;
  logger?: Logger;
}

/**
 * Composition root: the only place that picks concrete adapters for the ports.
 * Replace an adapter here without touching `src/core`.
 */
export function createContainer({ fetcher, clock = systemClock, logger = consoleLogger }: ContainerOptions = {}) {
  return {
    clock,
    logger,
    news: createNewsAdapter({ fetcher }),
  };
}

export type Container = ReturnType<typeof createContainer>;
