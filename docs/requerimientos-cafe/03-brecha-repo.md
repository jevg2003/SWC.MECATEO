# Matriz de brecha: repo actual (SWC / cartón-energía) vs. producto para comercializadora de café

Método: lectura estática del repo (guía `architecture`: contexto, fuerzas, opciones, consecuencias). Solo lectura de código; no se ejecutó la app ni las pruebas.
Evidencia `ruta:línea` cuando se leyó el archivo; `ruta (archivo)` cuando solo se confirmó existencia por el listado de `git ls-files` y el nombre.

## 0. Hallazgo clave

El repo ya NO es mono-empresa Smurfit: `odd/tasks/swc-multiempresa.md:4` documenta la migración a "Smart Work Core (SWC)", multiempresa genérica con perfil por empresa. Smurfit/Cartón solo aparece en docs `odd/tasks/*` y `.atl/skill-registry.md`; en `src/` solo hay coincidencias en datos de prueba o fixtures (p. ej. `src/features/landing/company-folders.tsx`, `src/infrastructure/sources/datos-gov-co/secop-contratos/fixtures/secop-contratos.sample.json`).

Buscado y NO encontrado en `src`, `README.md`, `docs`: café, coffee, Federación de Cafeteros, mitaca, arábica, roles/admin/permisos de usuario, xlsx/exceljs/papaparse, backtest/probabilidad, base de datos (prisma/drizzle/supabase/sql). El dominio café es 100% nuevo y no hay backend de persistencia.

Stack: Next 16 + React 19 + TS + Tailwind 4 + Recharts + TanStack Query/Form + Zustand + Vercel AI SDK (`package.json:1-60`). Arquitectura por capas: `src/core` (dominio, reglas, casos de uso) / `src/infrastructure` (fuentes, IA) / `src/features` (pantallas) (`README.md:62-64`, `src/core/architecture.test.ts`).

## 1. ELIMINAR (ya no aplica)

| Qué | Evidencia | Nota |
|---|---|---|
| Contratación pública SECOP II (vista, adaptador, reglas, CSV) | `src/features/contratacion/*`, `src/infrastructure/sources/datos-gov-co/secop-contratos/*`, `src/core/rules/secop-expiring-contract.ts`, `secop-competitor-new-contract.ts`, `contract-expiry.ts`, `src/core/domain/contract.ts:1-13`, `src/app/(app)/economia/page.tsx:22` | La "contratación" del requerimiento (contratos de compra/venta con fórmula) es otra cosa; solo se reutilizaría el nombre. |
| Competidores por NIT y Supersociedades (financieros) | `src/features/competidores/*`, `src/infrastructure/sources/datos-gov-co/supersociedades/*`, `src/core/domain/company.ts:3-15`, `economia/page.tsx:23` | Req. 7 es comparación pública parcial, no financieros por NIT. |
| Energía XM (precio de bolsa eléctrica) | `src/app/api/energia/route.ts:1-12`, `src/infrastructure/sources/xm/*`, `src/features/macro/energy-chart.tsx:11-30`, `src/core/rules/energy-spot-weekly-move.ts`, umbrales `src/core/company/defaults.ts:12-15`, `src/core/rules/thresholds.ts:8-11` | Ruta API completa a retirar. |
| Regulación (Minambiente, decretos Presidencia, normas curadas) | `src/app/api/regulacion/route.ts`, `src/infrastructure/sources/regulation/*`, `src/infrastructure/sources/curated/norms.ts`, `src/content/regulacion/normas.json`, `src/features/regulacion/regulacion-view.tsx`, `src/core/rules/regulation-keyword-mention.ts`, `src/app/(app)/noticias/page.tsx:14`, palabras clave `defaults.ts:44-58` | Residuos, carbono y economía circular son del dominio cartón. |
| PESTEL, Briefing semanal, Decisiones | `src/app/(app)/analisis/page.tsx:13-14`, `src/features/pestel/*`, `src/features/briefing/*`, `src/core/usecases/build-pestel.ts`, `src/core/domain/decision.ts:1-50`, `src/stores/decisions.store.ts` | Se va toda la pantalla "Análisis". |
| Macro: PIB, IPC, exportaciones (Banco Mundial, MinCIT) | `src/features/macro/*`, `src/infrastructure/sources/world-bank/*`, `src/infrastructure/sources/datos-gov-co/exportaciones/*`, `src/core/domain/observation.ts:3` | No está en los 10 requisitos; conservar solo si se quiere contexto macro. |
| Dimensiones y mapeo PESTEL de cartón | `src/core/domain/dimension.ts:1-3` (`procurement`, `regulation`, `competitors`, `market`, `macro`), `src/core/rules/pestel-mapping.ts`, `src/core/usecases/why-it-matters.ts` | Reemplazar por dimensiones de café. |
| Landing SWC y datos de muestra | `src/features/landing/*` (`sample-data.ts:1-25`: TRM y contratos de ejemplo), `src/app/page.tsx`, `docs/propuesta-landing.md`, `src/components/brand/swc-*` | Marca SWC y textos de contratación/energía. |

## 2. MODIFICAR (reutilizable con cambio)

| Área | Evidencia | Cambio |
|---|---|---|
| Shell / layout / gate | `src/app/(app)/layout.tsx:1-17`, `src/components/shell/app-shell.tsx`, `src/app/(app)/company-gate.tsx:31-44` | Shell reusable tal cual. El gate redirige a `/onboarding` o `/empresas` sin empresa activa (`company-gate.tsx:37`); en mono-empresa debe cargar la empresa única. |
| Navegación | `src/components/shell/nav.ts:8-17` (Resumen, Economía, Noticias, Análisis, Asistente + Configuración), `page-tabs.tsx` | Nuevo NAV: Mercado, Historial y estacionalidad, Operaciones (compras/ventas), Precio máximo, Alertas, Competencia, Configuración (catálogo, contratos). Fallback `navTitle` "Smart Work Core" (`nav.ts:21`). Filtrar ítems por rol. |
| TRM (req. 1) | `src/features/trm/api.ts:3-16` (datos.gov.co `mcec-87by`, `$limit=dias`), `trm-chart.tsx:14-60`, `trm-view.tsx:35-49`, `periodo.tsx:6-23` (30/90/180/365 días), `src/core/rules/trm-daily-move.ts:5-30`; no hay ruta `/api` de TRM (se llama desde el navegador) | Base sólida para TRM y su alerta de variación. Ampliar rango (>1 año) para estacionalidad. |
| Gráficas (req. 2) | `src/components/layouts/chart-panel.tsx:1-25`, `src/components/ui/chart.tsx`, `trm-chart.tsx` (toggle Nivel/Variación), Recharts 3 | Reusar `ChartPanel` y `ChartContainer`. Falta serie multi-eje (Federación COP/carga, bolsa USD/lb, TRM), marcadores de eventos y vista estacional. |
| Noticias (req. 3) | `src/app/api/news/route.ts:1-14`, `src/infrastructure/sources/rss/feeds.ts:12-18` (5 medios económicos), `google-news.ts`, `src/features/entorno/use-news.ts:25-50`, `src/core/domain/news.ts:24-35`, `src/core/usecases/match-news.ts`, `src/core/text/term-groups.ts` | Pipeline reusable (proxy cerrado por id, RSS y Google News, matching por grupos de términos). Cambiar términos y feeds a café; añadir cruce por fecha con la serie (hoy solo lista). Google News: "uso personal y no comercial" (`features/fuentes/catalog.ts:94`). |
| Fuentes | `src/features/fuentes/catalog.ts:28-120` (catálogo con licencia, frecuencia, flag), `src/app/api/fuentes/route.ts:1-8`, `src/infrastructure/flags.ts:6-30`, `src/core/domain/provenance.ts:1-25` (`SourceId` cerrado) | Patrón reusable para Federación, bolsa NY y TRM: ampliar `SourceId`, catálogo y flags. |
| Eventos / feed | `src/components/events/event-item.tsx:10-40`, `src/components/events/group-by-day.ts:1-20`, `src/core/usecases/build-timeline.ts:9-22` (`kind`: signal/contract/news/regulation), `src/features/timeline/timeline-view.tsx` | Reusar componentes; cambiar `kind` y `dimension` a precio, operación, noticia, alerta. Base para noticias en fecha (req. 3). |
| Alertas / avisos (req. 6, 10) | `src/core/domain/signal.ts:17-33`, `src/core/domain/alert.ts:5-13`, `src/features/avisos/*`, `src/stores/alerts.store.ts`, `src/core/usecases/detect-signals.ts`, `src/core/rules/default-rules.ts:10-53` | Estructura regla -> señal -> alerta en tablero sirve. Falta tipo guardar/vender, probabilidad y datos base. |
| Preferencias / umbrales | `src/core/company/defaults.ts:1-16`, `src/core/rules/thresholds.ts:1-12`, `src/stores/preferences.store.ts:31-45`, `src/features/preferencias/preferencias-view.tsx:28-50`, `save-bar.tsx`, `rule-texts.ts:15-30`, `src/core/company/profile.ts:49-57` (`thresholdsSchema`) | Patrón de umbrales editables con barra única de guardado reusable; cambiar claves de energía/SECOP por margen mínimo, % de variación de bolsa, etc. `rule-texts.ts` usa un contrato SECOP de prueba (`PROBE`, líneas 15-23). |
| Perfil de empresa | `src/core/company/profile.ts:13-90`, `src/core/domain/company.ts`, `src/core/company/fields.ts` | Quitar competidores por NIT, regiones y `newsGroups` de cartón (`profile.ts:14-22`); añadir catálogo de cafés, costos y fórmulas. |
| Onboarding con IA | `src/app/api/onboarding/route.ts` (10 líneas), `src/infrastructure/ai/onboarding.ts:20-30` (timeout 25 s), `src/core/onboarding/schemas.ts:7-13` (bloques `empresa`/`objetivos`), `src/core/onboarding/fallback.ts:4-29`, `src/features/onboarding/*` | Motor reusable; cambiar preguntas (tipos de café, unidades, costos de trilla y transporte, margen). Los sectores y preocupaciones fijos (`fallback.ts:4-14`: energía, contratación pública) se reemplazan. Opcional en mono-empresa. |
| Asistente IA | `src/app/api/chat/route.ts:18-40`, `src/infrastructure/ai/system-prompt.ts:25-40` (reglas SECOP/TRM), `src/infrastructure/ai/tools.ts` (TRM, SECOP, Supersociedades, noticias, regulación, energía) | Reescribir prompt y herramientas. Debe respetar el rol Usuario (no exponer costos ni márgenes). |
| Copy / textos | `src/app/layout.tsx:11-12`, `README.md:1-30`, `src/core/labels.ts:8-36`, `src/features/entorno/sources.ts:12-31`, `src/features/acerca/*`, `src/app/manifest.ts` | Reescribir marca y glosario. `labels.ts:30-36` ya tiene la etiqueta de TRM. |
| Pruebas | 180 archivos `*.test.*`, `e2e/*.spec.ts`, `src/core/company/test-fixtures.ts`, `e2e/support.ts:1-20` | Muchas acopladas a SECOP, energía y PESTEL: se borran con lo eliminado. Shell, eventos, fuentes, stores y onboarding se adaptan. |
| Exportación CSV | `src/core/format/csv.ts`, `src/lib/csv.ts`, `src/features/contratacion/contracts-csv.ts`, `src/features/avisos/alerts-csv.ts` | Solo exporta; no sirve para importar. |

## 3. AGREGAR (por requerimiento)

| Req. | Estado en repo | Qué falta |
|---|---|---|
| 1 Monitoreo (Federación, bolsa NY contrato C, TRM) | PARCIAL: solo TRM (`src/features/trm/api.ts:3`). No hay fuente Federación ni ICE "C". No verificado si existen APIs o feeds públicos estables para el precio de la Federación (puede requerir scraping o carga manual) ni la licencia de datos de bolsa NY (suele ser de pago o diferida). | Adaptadores `SourceAdapter` (`src/core/ports/source-adapter.ts:1-8`) para Federación y contrato C, tarjetas de precio, `SourceId` nuevos, flags. |
| 2 Historial + estacionalidad (cosecha, mitaca, Brasil) | PARCIAL: gráficas TRM reusables; sin historial largo ni estacionalidad. | Almacenamiento de series históricas (no hay BD), calendario de cosechas y de Brasil, vista estacional por mes y año. Nuevo. |
| 3 Noticias en fecha junto a la gráfica | PARCIAL: pipeline de noticias (sección 2). | Noticias históricas (los RSS solo traen lo reciente), marcadores en gráfica, panel por fecha. |
| 4 Registro/importación Excel de compras y ventas | NUEVO: sin lector xlsx en `package.json`; solo exporta CSV. | Modelo Compra/Venta, formulario, importador xlsx/csv con validación (zod ya está), plantilla, deduplicación, persistencia. |
| 5 Precio máximo pagable (fórmula por contrato; internacional = bolsa + diferencial; nacional = Federación del día) | NUEVO. Base: patrón de reglas puras con pruebas en `src/core/rules` y `src/core/usecases`. | Dominio de contratos de venta, fórmula configurable (parser seguro, nunca `eval`), costos (transporte, trilla, comisiones), margen mínimo, conversión de unidades (req. 8). `src/lib/money.ts` es de formato; no verificado que haya aritmética monetaria exacta. |
| 6 Alertas guardar/vender con probabilidad y backtesting | NUEVO el motor; base de alertas (sección 2). | Modelo estadístico, probabilidad, "datos base", motor de backtesting sobre histórico, presentación de resultados. |
| 7 Comparación parcial con competencia (fuentes públicas) | NUEVO. `competidores-view` es SECOP/Supersociedades y no sirve. | Fuentes públicas de precios u ofertas de competidores (no identificadas ni verificadas), modelo de competidor. |
| 8 Catálogo de tipos de café por empresa (unidad, factor) | NUEVO. Patrón por empresa existe (`src/stores/company-scope.ts:40-46`). | Entidad TipoCafé (nombre, unidad, factor a kg/carga/lb), CRUD en Configuración, uso en Excel y fórmulas. |
| 9 Roles Administrador / Usuario (Usuario sin costos ni márgenes) | NUEVO. Sin roles en código. Hay identidad por Cloudflare Access: `src/lib/access-jwt.ts:16,60` (email/sub) y cabecera `x-access-email` (`src/lib/access-handler.ts:6,68`); la búsqueda en `src` no encontró ningún consumidor de esa cabecera fuera del propio handler. | Mapeo email -> rol en servidor, filtrado de datos sensibles en servidor (hoy todo vive en el navegador), ocultar costos y márgenes también al asistente IA y a exportaciones. |
| 10 Alertas solo en tablero | CUMPLIDO por diseño: no hay envío de correo, WhatsApp ni SMS en `src` ni en `package.json`. | Mantener; no añadir canales. |

## 4. Reutilizable vs. totalmente nuevo

Con base reutilizable: 1 (TRM, esquema de fuentes), 2 (gráficas y selector de período), 3 (noticias y eventos), 6 (estructura de reglas y alertas, no el motor), 10 (ya cumple), y de forma transversal shell, fuentes, preferencias, onboarding e IA.

Totalmente nuevos: 4 (importación Excel), 5 (fórmula de precio máximo), 7 (competencia), 8 (catálogo y factores), 9 (roles), más el motor probabilístico y el backtesting del 6, la estacionalidad del 2 y las fuentes Federación y bolsa NY del 1.

## 5. RIESGOS

1. Persistencia: todo es `localStorage` por navegador, sin servidor ni BD (`README.md:18-22`, `src/stores/browser-storage.ts:36-38`, `src/stores/companies.store.ts:9`, claves `swc:<id>:<nombre>:v1`). Compras, ventas, histórico, backtesting y roles compartidos entre usuarios no caben ahí: se necesita backend y BD (decisión de arquitectura nueva; conviene un ADR). Los datos no se sincronizan y se pierden al limpiar el navegador.
2. Autenticación y roles: solo Cloudflare Access valida un JWT (`src/proxy.ts:9-17`; públicas solo `/` y estáticos, `src/lib/access-paths.ts:10-17`). Existe identidad (email) pero no autorización por rol. En desarrollo y pruebas no se exige (`.env.example:34-35`). "Usuario sin ver costos" exige filtrar en servidor; hoy no hay API de datos propios que filtrar.
3. Multi-empresa vs. mono-empresa: gate, `/empresas`, `CompanySwitcher` (`src/components/shell/company-switcher.tsx:19-25`), `company-picker` y stores por empresa son complejidad que el cliente no pide. Opciones: dejar un perfil único fijo (menos cambio, código muerto) o retirar el selector (más limpio, toca decenas de archivos). Decidir antes de agregar entidades por empresa.
4. Acoplamiento: el dominio está en tipos cerrados (`SourceId` en `src/core/domain/provenance.ts:1-12`, `Dimension` y `Pestel` en `dimension.ts`, `IndicatorId` en `observation.ts:3`, `kind` del timeline). Cambiar dominio toca `core`, `features`, `stores`, labels y pruebas a la vez; `src/core/architecture.test.ts` impone fronteras que hay que respetar. `rule-texts.ts:15-30` depende de reglas SECOP.
5. Datos mock: `src/features/landing/sample-data.ts:1` (declara "Nothing here comes from a real source"), fixtures en `src/infrastructure/sources/*/fixtures`, `src/core/company/test-fixtures.ts`. Asegurar que ningún mock de cartón o SECOP llegue al producto de café.
6. Fuentes de café sin verificar: no se confirmó acceso público ni licencia para precios de la Federación ni de la bolsa NY. Las fuentes actuales tienen licencia restrictiva o ambigua (Google News `catalog.ts:94`, XM `sources.ts:25`). Riesgo legal y de continuidad.
7. Backtesting y probabilidad (req. 6): requieren histórico de años; el repo consulta ventanas cortas (`periodo.tsx:6-11`, máximo 365 días). Riesgo de producto: alertas con "probabilidad" sin validación estadística sólida.
8. IA y datos sensibles: asistente y onboarding envían contexto al modelo externo (`system-prompt.ts:25-40`, `.env.example:1-15`). Costos y márgenes no deben ir a terceros ni al rol Usuario sin decisión explícita.
9. Despliegue y marca: Vercel y Docker (`vercel.json`, `Dockerfile`, `docs/deploy.md`) y Cloudflare Access en `swc.mecateo.co` (`docs/cloudflare-access.md:1`); revisar dominio y branding.

## 6. No encontrado / no verificado

- No se ejecutó `pnpm test`, `lint` ni `build`; no se midió cobertura.
- No se leyó cada archivo: las filas con carpeta o sin línea se basan en nombre y estructura de `git ls-files`.
- No existe en el repo: código de café, roles, importación Excel, backtesting, BD, servidor de datos propios.
- No se verificó la disponibilidad de APIs públicas para la Federación, la bolsa NY ni fuentes de competencia.
- No se revisó en detalle `docs/propuesta-diseno/sistema-de-diseno.md` ni `e2e/*.spec.ts`.
