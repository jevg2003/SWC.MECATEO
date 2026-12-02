"use client";

import { CheckIcon, PlusIcon } from "lucide-react";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import { SettingsContent, SettingsDescription, SettingsHeader, SettingsSection, SettingsTitle } from "@/components/layouts/settings-section";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import type { IndicatorId } from "@/core/domain/observation";
import { INDICATOR_LABELS } from "@/core/labels";
import { useHydrationStore } from "@/stores/hydration.store";
import { useWatchlistStore } from "@/stores/watchlist.store";

const INDICATORS: { id: IndicatorId; help: string }[] = [
  { id: "trm", help: "El precio del dólar en pesos, todos los días." },
];

interface FollowRowProps {
  title: string;
  description: string;
  followed: boolean;
  /** Full accessible names, for example "Dejar de seguir TRM (dólar)". */
  followLabel: string;
  unfollowLabel: string;
  onToggle: () => void;
}

function FollowRow({ title, description, followed, followLabel, unfollowLabel, onToggle }: FollowRowProps) {
  return (
    <Item variant="outline" size="sm">
      <ItemContent>
        <ItemTitle>
          {title}
          {followed && (
            <Badge variant="success-light">
              Siguiendo
            </Badge>
          )}
        </ItemTitle>
        <ItemDescription>{description}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          variant={followed ? "outline" : "default"}
          size="sm"
          aria-pressed={followed}
          aria-label={followed ? unfollowLabel : followLabel}
          onClick={onToggle}
        >
          {followed ? <CheckIcon aria-hidden="true" data-icon="inline-start" /> : <PlusIcon aria-hidden="true" data-icon="inline-start" />}
          {followed ? "Dejar de seguir" : "Seguir"}
        </Button>
      </ItemActions>
    </Item>
  );
}

/** The indicators the user follows. It feeds the «Solo lo que sigo» filter. */
export function SeguimientoSettings() {
  const hasHydrated = useHydrationStore((state) => state.hasHydrated);
  const indicators = useWatchlistStore((state) => state.indicators);
  const toggleIndicator = useWatchlistStore((state) => state.toggleIndicator);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-sm text-muted-foreground">Elija los indicadores que le importan. En Resumen active «Solo lo que sigo» para ver solo eso.</p>

      {!hasHydrated ? (
        <Skeleton role="status" aria-label="Cargando lo que sigue" className="h-72 rounded-xl" />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          <SettingsSection>
            <SettingsHeader>
              <SettingsTitle>Indicadores</SettingsTitle>
              <SettingsDescription>
                Hoy solo la TRM genera avisos de indicadores.
              </SettingsDescription>
            </SettingsHeader>
            <SettingsContent>
              <ItemGroup className="gap-2">
                {INDICATORS.map((indicator) => (
                  <FollowRow
                    key={indicator.id}
                    title={INDICATOR_LABELS[indicator.id]}
                    description={indicator.help}
                    followed={indicators.includes(indicator.id)}
                    followLabel={`Seguir ${INDICATOR_LABELS[indicator.id]}`}
                    unfollowLabel={`Dejar de seguir ${INDICATOR_LABELS[indicator.id]}`}
                    onToggle={() => toggleIndicator(indicator.id)}
                  />
                ))}
              </ItemGroup>
            </SettingsContent>
          </SettingsSection>
        </div>
      )}
    </div>
  );
}
