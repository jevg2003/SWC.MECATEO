import { EyeIcon, InfoIcon, type LucideIcon, NewspaperIcon, RadarIcon, TrendingUpIcon, TriangleAlertIcon } from "lucide-react";
import type { Dimension, Severity } from "@/core/domain/dimension";
import type { SignalEvidence } from "@/core/domain/signal";
import type { TimelineEvent } from "@/core/usecases/build-timeline";

/** One icon per closed-union value. The same concept uses the same icon in every map (news is always the newspaper). */
export const DIMENSION_ICONS: Record<Dimension, LucideIcon> = {
  market: TrendingUpIcon,
  news: NewspaperIcon,
};

export const SEVERITY_ICONS: Record<Severity, LucideIcon> = {
  info: InfoIcon,
  watch: EyeIcon,
  alert: TriangleAlertIcon,
};

export const TIMELINE_KIND_ICONS: Record<TimelineEvent["kind"], LucideIcon> = {
  signal: RadarIcon,
  news: NewspaperIcon,
};

export const EVIDENCE_KIND_ICONS: Record<SignalEvidence["kind"], LucideIcon> = {
  observation: EyeIcon,
  news: NewspaperIcon,
};
