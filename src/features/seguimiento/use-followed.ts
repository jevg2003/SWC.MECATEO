"use client";

import { useCallback } from "react";
import type { Signal } from "@/core/domain/signal";
import { isFollowed, signalSubject } from "@/core/rules/watch-subject";
import { useWatchlistStore } from "@/stores/watchlist.store";

/** Whether an aviso belongs to what the user follows; true for everything while "Solo lo que sigo" is off. */
export function useFollowed() {
  const onlyFollowed = useWatchlistStore((state) => state.onlyFollowed);
  const indicators = useWatchlistStore((state) => state.indicators);
  const followed = useCallback((signal: Signal) => !onlyFollowed || isFollowed(signalSubject(signal), { indicators }), [onlyFollowed, indicators]);
  return { onlyFollowed, followed };
}
