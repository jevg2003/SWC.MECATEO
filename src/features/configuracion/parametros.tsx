"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SettingsContent, SettingsHeader, SettingsSection, SettingsTitle } from "@/components/layouts/settings-section";
import type { SaveSettingInput, SettingsSnapshot } from "@/contracts/settings";
import { CatalogoSection } from "@/features/catalogo/catalogo-section";
import { ApiError } from "@/features/mercado/api";
import { SaveBarProvider } from "@/features/preferencias/save-bar";
import { fetchSettings, postSetting } from "./api";
import { SettingForm } from "./setting-form";

/** Empty is not zero: NaN makes the schema answer with its own message. */
const number = (value: string) => (value.trim() ? Number(value.trim().replace(",", ".")) : NaN);

const TITLES: Record<string, string> = {
  "market.sources": "Fuentes de mercado",
  "pricing.band": "Banda de precio",
  "alerts.thresholds": "Umbrales de alertas",
  "yield.base": "Factor base",
};

const when = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });

/** Server configuration and catalog. The API is Administrator-only, so a User sees nothing here. */
export function Parametros() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["settings.get"], queryFn: fetchSettings, retry: false, refetchOnWindowFocus: false });

  if (query.error instanceof ApiError && (query.error.status === 401 || query.error.status === 403)) return null;
  if (query.isError) return <p role="alert" className="text-sm text-destructive">No pudimos traer la configuración.</p>;
  if (!query.data) return <p className="text-sm text-muted-foreground">Cargando configuración…</p>;

  const persist = async (input: SaveSettingInput) => {
    await postSetting(input);
    void queryClient.invalidateQueries({ queryKey: ["settings.get"] });
  };

  return (
    <>
      <SettingsForms snapshot={query.data} persist={persist} />
      <CatalogoSection />
    </>
  );
}

export function SettingsForms({ snapshot, persist }: { snapshot: SettingsSnapshot; persist: (input: SaveSettingInput) => Promise<unknown> }) {
  const { values, history } = snapshot;
  const sources = values["market.sources"];
  const band = values["pricing.band"];
  const alerts = values["alerts.thresholds"];

  return (
    <SaveBarProvider>
      <SettingForm
        settingKey="market.sources"
        title={TITLES["market.sources"]!}
        description="La captura automática del PDF de la FNC exige su autorización escrita."
        persist={persist}
        saved={{
          mode: sources.mode,
          date: sources.writtenAuthorization?.date ?? "",
          reference: sources.writtenAuthorization?.reference ?? "",
          variationWarningPct: String(sources.variationWarningPct),
        }}
        fields={[
          {
            name: "mode",
            path: "mode",
            label: "Captura del precio FNC",
            options: [
              { value: "manual", label: "Manual" },
              { value: "pdf_auto", label: "Automática desde el PDF" },
            ],
          },
          { name: "date", path: "writtenAuthorization.date", label: "Fecha de la autorización escrita", type: "date", optional: true },
          { name: "reference", path: "writtenAuthorization.reference", label: "Referencia de la autorización", optional: true },
          { name: "variationWarningPct", path: "variationWarningPct", label: "Aviso de variación diaria (%)", numeric: { decimals: 2 } },
        ]}
        toValue={(v) => ({
          mode: v.mode,
          writtenAuthorization: v.date || v.reference ? { date: v.date, reference: v.reference } : null,
          variationWarningPct: number(v.variationWarningPct!),
        })}
      />
      <SettingForm
        settingKey="pricing.band"
        title={TITLES["pricing.band"]!}
        description="Rejilla de precio que ve el Usuario."
        persist={persist}
        saved={{ step: String(band.stepCopCarga), fr: band.publishedFr.join(", "), time: band.snapshotTime }}
        fields={[
          { name: "step", path: "stepCopCarga", label: "Paso de la banda (COP por carga)", numeric: { integer: true } },
          { name: "fr", path: "publishedFr", label: "Factores publicados", hint: "Separados por coma", numeric: { list: true } },
          { name: "time", path: "snapshotTime", label: "Hora de la instantánea (Bogotá)", type: "time" },
        ]}
        toValue={(v) => ({ stepCopCarga: number(v.step!), publishedFr: v.fr!.split(",").filter((part) => part.trim()).map(number), snapshotTime: v.time })}
      />
      <SettingForm
        settingKey="alerts.thresholds"
        title={TITLES["alerts.thresholds"]!}
        description="Horizonte por defecto y zona neutra de las probabilidades."
        persist={persist}
        saved={{ horizon: String(alerts.defaultHorizonDays), low: String(alerts.neutralZoneLow), high: String(alerts.neutralZoneHigh) }}
        fields={[
          {
            name: "horizon",
            path: "defaultHorizonDays",
            label: "Horizonte por defecto",
            options: [
              { value: "30", label: "30 días" },
              { value: "60", label: "60 días" },
            ],
          },
          { name: "low", path: "neutralZoneLow", label: "Zona neutra desde (0 a 1)", numeric: { decimals: 2 } },
          { name: "high", path: "neutralZoneHigh", label: "Zona neutra hasta (0 a 1)", numeric: { decimals: 2 } },
        ]}
        toValue={(v) => ({ defaultHorizonDays: number(v.horizon!), neutralZoneLow: number(v.low!), neutralZoneHigh: number(v.high!) })}
      />
      <SettingForm
        settingKey="yield.base"
        title={TITLES["yield.base"]!}
        description="Factor de rendimiento usado cuando una operación no lo indica."
        persist={persist}
        saved={{ baseFr: values["yield.base"].baseFr }}
        fields={[{ name: "baseFr", path: "baseFr", label: "FR base", numeric: { decimals: 2 } }]}
        toValue={(v) => ({ baseFr: v.baseFr!.replace(",", ".") })}
      />
      <SettingsSection>
        <SettingsHeader>
          <SettingsTitle>Historial de cambios</SettingsTitle>
        </SettingsHeader>
        <SettingsContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin cambios: rigen los valores por defecto.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {history.map((entry) => (
                <li key={`${entry.key}-${entry.validFrom}`}>
                  {TITLES[entry.key] ?? entry.key} · {when.format(new Date(entry.validFrom))} · {entry.editedBy ?? "sistema"}
                </li>
              ))}
            </ul>
          )}
        </SettingsContent>
      </SettingsSection>
    </SaveBarProvider>
  );
}
