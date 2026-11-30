# 10. Plan de migración al MVP de la comercializadora de café (v1)

Estado: **propuesta para ejecutar**. Fecha: 2026-11-30. Autor: arquitectura (planificación; no se modificó código).
Base: `01` a `09` de esta carpeta y lectura del repo (`package.json`, `src/proxy.ts`, `src/lib/access-*.ts`, `src/core/**`, `src/app/**`, `src/infrastructure/**`, `Dockerfile`, `.github/workflows/ci.yml`, `vitest.config.ts`, `docs/deploy.md`).
Metadatos de librerías: `gh api repos/<repo>` y `npm view <paquete>` del 2026-11-30 (licencia SPDX, última versión, último push). Lo no verificado está en la sección 10.

Principios que gobiernan cada decisión:

1. **Menos piezas móviles**: dos contenedores en producción (app Next.js y PostgreSQL). Nada más.
2. **No reinventar**: cada pieza es una librería madura o una capacidad que el repo ya tiene. Lo propio se justifica en la sección 1.3.
3. **Un contrato zod por endpoint**, compartido cliente/servidor, validado en cada frontera.
4. **Costos y margen nunca salen del servidor** hacia un Usuario: se garantiza con esquemas de salida por rol y una prueba de contrato, no con la UI.
5. **Valor visible en la fase 1**: TRM + precio interno FNC + cierre del contrato C en una gráfica que lee de la base propia.

---

## 1. Stack final

### 1.1 Lo que ya existe y se conserva

| Pieza | Evidencia | Uso en el MVP |
|---|---|---|
| Next.js 16 + React 19 + TS + Tailwind 4 | `package.json` | Sin cambios. |
| Salida `standalone` + `Dockerfile` multi-etapa, usuario `node` | `Dockerfile:1-38`, `next.config.ts` | Imagen única de producción en Dokploy. |
| Validación del JWT de Cloudflare Access (`jose`), falla cerrada, `x-access-email` | `src/proxy.ts`, `src/lib/access-handler.ts`, `src/lib/access-jwt.ts` | Identidad. Se agrega el rol en el contexto del servidor (sección 3). |
| zod 4 con `jitless` | `src/lib/zod-config.ts`, 38 archivos usan zod | Contratos de API, filas de Excel, configuración. |
| `fieldMeta` (lee límites del esquema zod para los formularios) | `src/lib/schema-meta.ts` | Formularios de catálogo, costos, compras. |
| TanStack Query + TanStack Form | `package.json` | Cliente de oRPC y formularios. |
| Recharts 3 + `ChartPanel` + `ChartContainer` | `src/components/layouts/chart-panel.tsx`, `src/components/ui/chart.tsx`, `src/features/trm/trm-chart.tsx` | Gráficas de mercado (sección 1.2, fila «Gráficas»). |
| `SourceAdapter<Q,T>` + `Provenance` + `Result` | `src/core/ports/source-adapter.ts`, `src/core/domain/provenance.ts`, `src/core/domain/result.ts` | Adaptadores FNC, TRM, noticias. |
| `createFetcher` (timeout y reintento) | `src/infrastructure/http/fetcher.ts` | Descargas de fuentes. |
| Pipeline de noticias (RSS, Google News, matching por grupos de términos) | `src/infrastructure/sources/rss/*`, `src/core/usecases/match-news.ts`, `src/core/text/*` | Captura diaria de noticias de café. |
| Fuentes y salud (`source-health`, catálogo, flags) | `src/core/domain/source-health.ts`, `src/features/fuentes/*`, `src/infrastructure/flags.ts` | Tablero «Fuentes» leyendo la última corrida de cada job. |
| Prueba de arquitectura de `src/core` | `src/core/architecture.test.ts` | Se mantiene; se amplía a `src/contracts` (sección 2.3). |
| Vitest 5 + Testing Library + Playwright + oxlint + CI | `vitest.config.ts`, `.github/workflows/ci.yml` | Sin cambios de herramienta. |

### 1.2 Piezas nuevas (una por necesidad)

| Necesidad | Elección | Versión / licencia (npm, 2026-11-30) | Por qué esta | Alternativa descartada |
|---|---|---|---|---|
| Base de datos | **PostgreSQL 17** como servicio de base de datos de Dokploy; local en Docker Compose | Imagen oficial `postgres` | `numeric` exacto para dinero, transacciones, backups programados de Dokploy a S3 (https://docs.dokploy.com/docs/core/databases/backups). Además aloja la cola de jobs (pg-boss) y el crudo de fuentes: una sola pieza de estado. | D1/Neon/Supabase (doc `09`, sección 2). |
| ORM | **Drizzle ORM** | `drizzle-orm` 0.45.4, Apache-2.0; repo 36 468 estrellas, push 2026-11-30 (https://github.com/drizzle-team/drizzle-orm) | Esquema en TypeScript, SQL visible, sin motor binario (el `Dockerfile` standalone no cambia), driver `pg`. pg-boss trae adaptador de transacción para Drizzle (README de pg-boss, «Summary»). | Prisma (motor y generación de cliente en el build); Kysely (MIT, 14 389 ★) es igual de bueno pero sin generador de migraciones propio. |
| Migraciones | **drizzle-kit** `generate` (SQL versionado en `drizzle/`) + `migrate()` de drizzle-orm al arrancar | `drizzle-kit` 0.31.11, MIT | SQL legible y revisado en PR; se aplica en `instrumentation.ts` antes de abrir la cola. | `push` (sin historial: prohibido fuera de local). |
| Driver | **`pg`** (node-postgres) | 8.23.1, MIT | Lo soportan Drizzle y pg-boss; un solo pool. | `postgres` (Unlicense): no lo usa pg-boss. |
| Contrato de API | **oRPC contract-first** con zod 4 | `@orpc/contract`, `@orpc/server`, `@orpc/client`, `@orpc/tanstack-query`, `@orpc/openapi` 1.17.2, MIT; repo 5 798 ★, push 2026-11-30 (https://github.com/middleapi/orpc) | Ver tabla 1.4. | tRPC, ts-rest, Hono, route handlers. |
| Validación | **zod 4** (ya instalado, 4.6.7) | MIT | Un esquema por frontera; `z.infer` para tipos; Standard Schema que oRPC acepta directo. | — |
| Esquemas de BD a zod | **drizzle-zod** solo para filas de inserción de tablas simples (catálogo, competidores) | 0.8.3, Apache-2.0, acepta zod 3.25 o 4 | Evita duplicar columnas en esquemas de formularios CRUD. Los contratos de API se escriben a mano (no se exponen columnas por accidente). | Generar todo desde la BD: acopla API a tablas. |
| Autenticación | **Cloudflare Access** (existente) | Plan Free: «$0», «50 users» (https://www.cloudflare.com/plans/sase-zero-trust.md, citado en `09`) | Ya valida JWT; sin contraseñas propias (RNF-01 se ajusta). | Better Auth / Auth.js: duplica lo que Access hace. |
| Autorización (2 roles) | Tabla `app_user(email, role, active)` + **middleware de oRPC** `requireRole` + **esquemas de salida por rol** | — (código propio, ~40 líneas) | Dos roles y una regla de datos sensibles; la proyección por esquema zod es la garantía. | CASL (MIT, 7 123 ★): útil con permisos por campo y muchos roles; aquí sería una capa más sin ganancia. Revaluar si aparecen más roles. |
| Jobs y cron | **pg-boss** dentro del mismo proceso Node (arrancado en `instrumentation.ts`) | 12.40.0, MIT; requiere «Node 22.12 or higher» y «PostgreSQL 13 or higher»; cron, reintentos con backoff, colas de muertos, «Multi-master compatible» (https://github.com/timgit/pg-boss) | Cero piezas nuevas: usa el mismo Postgres. Cron con reintentos y registro por corrida en tablas consultables (alimenta «Fuentes»). | Ver tabla 1.5. |
| Parseo del PDF FNC | **unpdf** (`extractText`, envuelve pdf.js) | 2.2.3, MIT; push 2026-11-26 (https://github.com/unjs/unpdf) | Sin binarios nativos (cabe en `node:24-alpine`). | `pdf-parse` (sin mantenimiento activo verificado), poppler (binario en la imagen). |
| Importación Excel | **read-excel-file** (lectura en servidor) + plantilla `.xlsx` estática hecha a mano en `public/plantillas/` | 9.3.20, MIT, publicado 2026-11-19 | Solo hace falta leer; mantenimiento activo. La plantilla estática evita código de generación. Cada fila pasa por un esquema zod. | exceljs (MIT, última versión 4.4.0 de 2024-12; push 2025-01-21: riesgo de mantenimiento); SheetJS (distribución fuera de npm, `08` sección 7). |
| Histórico FNC (XLSX oficial 2003-2026) | El mismo **read-excel-file**, en un comando de carga única | — | Misma librería, sin otra dependencia. | — |
| Aritmética de dinero | **decimal.js** en `src/core/pricing` + `numeric` en Postgres (Drizzle `mode: "string"`) | 10.6.0, MIT; 7 277 ★ | El PMP encadena divisiones (70/FR, 2,20462, %): `number` binario acumula error. | Enteros en centavos: no cubre USc/lb con decimales ni factores. |
| Fórmulas de precio | **Unión discriminada de zod + Strategy** en `src/core/pricing` (ADR-003) | — | Las dos fórmulas pedidas (internacional, nacional) son cerradas y con unidades; un motor de expresiones no aporta y abre errores silenciosos. | json-logic-engine / cel-js (`08`, fila 3): se revalúan solo si el cliente trae fórmulas que no caben en las variantes (DEC-05). |
| Gráficas | **Recharts** (existente) con `ReferenceArea` (cosechas) y `ReferenceDot`/`ReferenceLine` (noticias) | 3.11.3, MIT | Ya integrado con `ChartPanel`, tema y pruebas; series diarias de pocos miles de puntos. | TradingView Lightweight Charts (Apache-2.0, 18 040 ★): mejor para velas y miles de marcadores, pero es otra librería de gráficas y otra integración de tema. Se reconsidera solo si el rendimiento falla. |
| Estadística y backtesting | **simple-statistics** (cuantiles, media, desviación, regresión lineal) + Brier y walk-forward propios (fórmulas de una línea) en TypeScript | 8.0.0, ISC; publicado 2026-10-28 | El MVP de señales es «frecuencia histórica condicionada + umbral» (doc `04`, sección 6); no necesita un modelo complejo. Sin sidecar. | Sidecar Python (tabla 1.6). `ml-logistic-regression` (última versión 2022). |
| Pruebas de repositorios | **PGlite** (Postgres en proceso, WASM) con el driver `drizzle-orm/pglite` | `@electric-sql/pglite` 0.6.1, Apache-2.0 | Pruebas de integración rápidas sin Docker en CI; las migraciones reales se aplican sobre PGlite. | Testcontainers (MIT): más fiel, pero arranca Docker por suite. Queda para un smoke de despliegue. |
| E2E | **Playwright** (existente) contra `docker compose up` | — | Ya configurado (`playwright.config.ts`). | — |

### 1.3 Código propio que sí hay que escribir (y por qué)

| Pieza | Tamaño estimado | Justificación |
|---|---|---|
| Esquemas zod del dominio y contratos oRPC | Mediano | Son la especificación del producto; ninguna librería los conoce. |
| `CoffeeUnitConverter` (kg, lb, carga 125, saco 70 excelso, FR) | Pequeño | Reglas del dominio cafetero (doc `06`, sección 6). No existe librería del sector; las conversiones de masa son tablas de constantes. |
| `SaleFormula` (Strategy por variante) y `MaxPayablePriceCalculator` | Mediano | Es el corazón del negocio (RF-05, ADR-003). |
| Parser de la página 1 del PDF FNC (regex sobre el texto de unpdf) | Pequeño | Formato propio de la FNC; nadie lo publica. |
| `requireRole` + proyección por rol | Pequeño | Dos roles; ver 1.2. |
| Walk-forward y Brier | Pequeño | Fórmulas de pocas líneas sobre simple-statistics; una librería de backtesting de trading (vectorbt, backtrader) trae licencias problemáticas (`08`, sección 6) y otro lenguaje. |

### 1.4 Contrato de API con zod: evaluación y elección

| Opción | Contrato único zod | OpenAPI | Cliente tipado + TanStack Query | Subida de archivos | Estado | Veredicto |
|---|---|---|---|---|---|---|
| **oRPC** (contract-first) | Sí: `oc.input().output().errors()` en un paquete importable por cliente y servidor | Sí, `@orpc/openapi` | Sí, `@orpc/tanstack-query` | Sí: `File`/`Blob` en el input (el parser estándar los arma en memoria; plugin de disco aparte, https://github.com/middleapi/orpc/blob/main/apps/content/docs/plugins/tmp-file-upload.mdx) | MIT, push 2026-11-30, adaptador Next (`apps/content/docs/adapters/next.mdx`) y llamada en servidor sin HTTP (`apps/content/docs/client/server-side.mdx`) | **Elegido** |
| tRPC v11 | Sí, pero el contrato vive en la implementación (router), no separado | No nativo (paquetes de terceros) | Sí | Con `FormData`, menos directo | MIT, 40 928 ★, muy maduro | Segunda opción. Pierde por OpenAPI y contrato separado. |
| ts-rest | Sí | Sí | Sí | Parcial | **Repo archivado** según `gh api repos/ts-rest/ts-rest` (`archived: true`) | Descartado. |
| Hono + `@hono/zod-openapi` montado en `app/api/[[...route]]` | Sí | Sí | Cliente `hc`, sin integración propia con TanStack Query | Sí | MIT | Mete un segundo framework HTTP dentro de Next. Más boilerplate por ruta. |
| Route handlers de Next + zod a mano | Sí, si se disciplina | No | No: tipos del cliente a mano | Sí | — | Reinventa cliente, errores y tipado. Es lo que hay hoy en `src/app/api/news/route.ts`; no escala a ~30 procedimientos. |

**Decisión:** oRPC contract-first. Un archivo de contrato por contexto en `src/contracts/`, implementado en `src/server/router/`, expuesto en una sola ruta `src/app/rpc/[[...rest]]/route.ts`. Los Server Components llaman al router en proceso (sin HTTP) con el mismo contexto de rol. OpenAPI se publica en `/rpc/openapi.json` solo para Administrador (documentación y pruebas con `curl`).

### 1.5 Workers y tareas en segundo plano: evaluación y elección

| Opción | Piezas nuevas | Reintentos / historial | CPU | Veredicto |
|---|---|---|---|---|
| **pg-boss en el proceso Next (`instrumentation.ts`)** | Ninguna | Sí (backoff, dead letter, tabla de jobs) | Sin límite | **Elegido** para el MVP. |
| pg-boss en un contenedor `worker` aparte (misma imagen, otro comando) | Un servicio más en Dokploy y un bundle del worker | Sí | Aislada | Salida de escape documentada: si un job bloquea el event loop (backtest pesado), se mueve el mismo código a este servicio sin cambiar la cola. |
| graphile-worker | Ninguna (Postgres) | Sí | Sin límite | MIT, 2 459 ★. Equivalente; pg-boss gana por cron/RRULE integrado, adaptador Drizzle y dashboard opcional (`@pg-boss/dashboard` 1.15.0, MIT). |
| Dokploy Schedule Jobs (cron que llama un comando) | Configuración fuera del repo | Solo log por ejecución (https://docs.dokploy.com/docs/core/schedule-jobs) | Sin límite | Respaldo manual, no principal: la programación queda fuera del control de versiones. |
| Cloudflare Workers Cron | Otro runtime y despliegue | Propio | «10 ms» de CPU en Free (doc `09`, 2.1) | Descartado: el parseo del PDF no cabe. |
| Proceso worker propio (setInterval) | Ninguna | Hay que escribirlos | — | Reinventa pg-boss. |

Jobs del MVP (todos idempotentes por `(fuente, fechaValor)` o por id de lote):

| Cola | Programación (America/Bogota) | Qué hace |
|---|---|---|
| `capture.fnc` | Lun-vie 18:30 y 20:30 (reintento) | Descarga el PDF, guarda el crudo (`bytea`) y la cotización FNC FR 94 + cierre del contrato C. |
| `capture.trm` | Diario 07:00 | TRM vigente de datos.gov.co. |
| `capture.news` | Cada 6 h | Noticias de café (RSS existentes con términos de café) a `news_item`. |
| `pricing.daily-snapshot` | Tras `capture.fnc` (encadenado) | Recalcula el PMP de los contratos vigentes. |
| `signals.evaluate` | Tras `pricing.daily-snapshot` | Evalúa reglas activas y emite o vence alertas. |
| `signals.backtest` | A demanda del Administrador | Corre un backtest walk-forward y guarda métricas. |

La importación de Excel **no** usa la cola: la vista previa y la confirmación son síncronas (cientos de filas, una transacción). Se pasa a job solo si un archivo supera el umbral medido (DEC-08).

### 1.6 Pronóstico y backtesting: ¿sidecar Python?

| Opción | A favor | En contra |
|---|---|---|
| **TypeScript en el MVP** (simple-statistics + walk-forward propio) | Cero piezas; el modelo del MVP es frecuencia condicionada contra línea base (doc `04`, sección 6: «si no supera al benchmark fuera de muestra, la salida por defecto es "sin señal"»). El histórico del contrato C diario empieza el día 1 (doc `07`, hallazgo 4): no hay datos para un modelo rico. | Sin intervalos conformales ni modelos de series. |
| Sidecar Python (statsforecast Apache-2.0, MAPIE BSD-3-Clause) | Librerías maduras de pronóstico e intervalos (`08`, tabla fila 4) | Otro lenguaje, imagen, despliegue y contrato. Beneficio nulo con meses de historia. |

**Decisión:** TypeScript en el MVP detrás del puerto `SignalModel`. El sidecar queda como fase posterior (DEC-15), ejecutado como job batch que escribe en las mismas tablas, sin API nueva.

---

## 2. Arquitectura

### 2.1 Diagrama

```mermaid
flowchart LR
  subgraph Browser["Navegador (Administrador / Usuario)"]
    UI[React + TanStack Query<br/>cliente oRPC tipado]
  end
  subgraph CF["Cloudflare (Free)"]
    ACC[Access<br/>login por correo, JWT]
    R2[(R2<br/>destino de backups)]
  end
  subgraph Dokploy["Servidor Dokploy existente"]
    subgraph APP["Contenedor app (imagen Dockerfile standalone)"]
      PX[proxy.ts<br/>valida JWT, x-access-email]
      RPC[/rpc/* oRPC<br/>contexto: Actor + rol/]
      RSC[Server Components<br/>llamada al router en proceso]
      UC[src/core<br/>casos de uso puros]
      REPO[src/infrastructure/db<br/>repositorios Drizzle]
      JOBS[instrumentation.ts<br/>migraciones + pg-boss workers + cron]
      SRC[src/infrastructure/sources<br/>adaptadores FNC, TRM, RSS]
    end
    PG[(PostgreSQL 17<br/>negocio + cotizaciones point-in-time<br/>+ crudos + esquema pgboss)]
    BK[Backup programado Dokploy]
  end
  subgraph Ext["Fuentes públicas"]
    FNC[PDF diario FNC]
    TRM[datos.gov.co TRM]
    RSS[RSS de café]
  end
  UI --> ACC --> PX --> RPC --> UC
  PX --> RSC --> UC
  UC --> REPO --> PG
  JOBS --> SRC --> FNC & TRM & RSS
  JOBS --> UC
  JOBS --> PG
  PG --> BK --> R2
```

### 2.2 Estructura de carpetas (sobre la existente)

```text
drizzle/                         # SQL de migraciones generado por drizzle-kit (versionado)
docker-compose.yml               # local: postgres:17 (+ app opcional con perfil "full")
drizzle.config.ts
public/plantillas/operaciones-v1.xlsx   # plantilla estática de importación
src/
  instrumentation.ts             # register(): migrate() + boss.start() + schedules (solo runtime nodejs)
  app/
    rpc/[[...rest]]/route.ts     # único handler HTTP de oRPC (RPCHandler + OpenAPIHandler)
    (app)/mercado/page.tsx       # vertical slice (fase 1)
    (app)/historial/ operaciones/ precio-maximo/ alertas/ competencia/ configuracion/
  contracts/                     # contratos oRPC (zod), importables por cliente y servidor
    index.ts                     # export const contract = { market, catalog, operations, pricing, signals, competitors, users, sources }
    market.contract.ts ...
  core/                          # puro (regla de architecture.test.ts); zod permitido
    access/      actor.ts, role.ts
    market/      quote.schema.ts, indicator.ts, staleness.ts
    catalog/     coffee-type.schema.ts, units.ts, converter.ts
    operations/  purchase.schema.ts, sale.schema.ts, import-row.schema.ts, dedupe-key.ts
    pricing/     sale-formula.ts (Strategy), cost-policy.schema.ts, max-payable-price.ts, band.ts
    signals/     signal-model.ts (puerto), base-rate-model.ts, walk-forward.ts, brier.ts
    news/        (se mueve aquí lo de domain/news.ts y usecases/match-news.ts)
    ports/       source-adapter.ts (existe), repositories.ts, clock.ts, logger.ts
    domain/      provenance.ts, result.ts, source-health.ts (existen, se recortan)
  server/
    orpc.ts                      # implement(contract).$context<Ctx>(), middlewares authed/requireRole
    context.ts                   # Actor desde x-access-email + app_user (DEV_ACCESS_EMAIL solo en development)
    router/                      # una implementación por contrato
  infrastructure/
    db/          client.ts (pool pg), schema/*.ts (Drizzle), repositories/*.ts
    jobs/        boss.ts, schedules.ts, workers/{capture-fnc,capture-trm,capture-news,pricing-snapshot,signals}.ts
    sources/     fnc/ (adapter + parser + fixtures PDF), datos-gov-co/trm/, rss/ (existe)
    http/        fetcher.ts (existe)
  lib/
    orpc-client.ts               # createORPCClient + createTanstackQueryUtils
    access-*.ts                  # existen, sin cambios de contrato
  features/                      # pantallas por contexto (mercado, operaciones, precio-maximo, ...)
  components/                    # shell, layouts (ChartPanel), events, states, ui (existen)
```

### 2.3 Reglas de capas (amplían `architecture.test.ts`)

- `src/core`: sin React, Next, Zustand, TanStack ni `@/infrastructure|@/server|@/app` (regla actual). Puede importar `zod` y `decimal.js`.
- `src/contracts`: solo `zod`, `@orpc/contract` y `@/core`. Nada de servidor (se agrega un test igual al de core).
- `src/server`: puede importar todo menos `@/features` y `@/app`.
- `src/features`: nunca importa `@/infrastructure/db` ni `@/server` (se agrega al test); solo `@/lib/orpc-client` y `@/contracts` para tipos.

---

## 3. Qué se elimina, conserva y modifica (orden de dependencia)

El orden evita romper la suite: primero se cortan consumidores, luego proveedores.

| Paso | Acción | Qué | Evidencia / nota |
|---|---|---|---|
| 1 | Eliminar | SECOP (vista, adaptador, reglas, CSV), Supersociedades, XM/energía (`/api/energia`), regulación (`/api/regulacion`, curados, `content/regulacion`), PESTEL, Briefing, Decisiones, macro (Banco Mundial, exportaciones), landing SWC y `src/components/brand/swc-*` | Lista completa en `03`, sección 1. Se borran sus pruebas con ellos. |
| 2 | Eliminar | Asistente IA (`/api/chat`, `src/infrastructure/ai/*`, `features/asistente`, `chat.store`) y onboarding con IA (`/api/onboarding`, `core/onboarding`, `features/onboarding`) | Costo cero (los proveedores cobran, `09` 2.6) y riesgo de fuga de margen al contexto del modelo. Queda en el historial de git (DEC-11). |
| 3 | Eliminar | Multiempresa: `company-gate`, `/empresas`, `CompanySwitcher`, `company-picker`, `companies.store`, `company-scope`, claves `swc:<id>:…`, `core/company/nit.ts` | P-03. El layout `(app)` deja de redirigir. |
| 4 | Modificar | `access-paths.ts`: `/` deja de ser pública (sin landing) y redirige a `/mercado`; se quitan `/landing/` | Mantener `docs/cloudflare-access.md` sincronizado. |
| 5 | Modificar | `provenance.ts` (`SourceId` = `fnc`, `trm`, `news-rss`, `google-news`, `manual`), `source-health.ts`, `flags.ts`, `features/fuentes/catalog.ts` | Tipos cerrados del dominio (`03`, riesgo 4). |
| 6 | Agregar | Plataforma: Postgres, Drizzle, migraciones, pg-boss, oRPC, `docker-compose.yml`, `instrumentation.ts` | Fase 1. |
| 7 | Modificar | TRM: de `fetch` en el navegador (`src/features/trm/api.ts`) a adaptador de servidor + job; la vista lee de oRPC | `07` (c) recomienda el dataset `32sa-8pi3`; hoy se usa `mcec-87by`. Confirmar en el spike (DEC-17). |
| 8 | Modificar | Noticias: `handleNewsRequest` deja de recibir términos del navegador; el job usa grupos de términos de café guardados en `setting` | Reusa `loadNews`, feeds y matching. |
| 9 | Modificar | Preferencias/umbrales: de `preferences.store` (localStorage) a tabla `setting` (jsonb validado por zod), editable solo por Administrador; se reusa `save-bar.tsx` | Los umbrales son de la empresa, no del navegador. |
| 10 | Modificar | Navegación (`nav.ts`): Mercado, Historial, Operaciones, Precio máximo, Alertas, Competencia, Fuentes, Configuración; ítems filtrados por rol | `03`, sección 2. |
| 11 | Modificar | Alertas/avisos: `signal.ts`/`alert.ts` ganan recomendación, probabilidad, horizonte, `backtestId`; `alerts.store` deja de ser la fuente de verdad (estado «vista» por usuario en BD) | RF-06, RF-10. |
| 12 | Eliminar | `vercel.json` y la sección «Vercel» de `docs/deploy.md` | Hobby no admite uso comercial (`09`, 1.2). |
| — | Conservar | Shell, `ChartPanel`, `components/events`, `components/states` (stale, error, vacío), `date-range-picker`, `fieldMeta`, `Dockerfile`, CI, CSP de `next.config.ts` | — |

---

## 4. Fases

Estimación relativa en puntos (1 punto ≈ media jornada de una persona con el repo conocido). Cada fase cierra con `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` verdes y despliegue en Dokploy.

### Fase 0. Spike y decisiones bloqueantes (3 pts)

| ID | Tarea | Pts | Criterio de aceptación verificable |
|---|---|---|---|
| F0-1 | Parser del PDF FNC con unpdf sobre 5 PDF reales guardados como fixtures | 2 | Prueba que extrae `valueDate`, precio interno FR 94 (COP/carga) y cierre del contrato C (USc/lb) de los 5 archivos; con el PDF del 2026-11-30 da 2 130 000 y 268,20 (`07`, a.1). |
| F0-2 | Confirmar DEC-01, DEC-02, DEC-03 y DEC-16 | 1 | Respuestas escritas en este documento (sección 8). |

### Fase 1. Poda + plataforma + vertical slice «Mercado» (16 pts)

Objetivo visible: el Administrador y el Usuario abren `/mercado` y ven TRM, precio interno FNC y cierre del contrato C con fecha, fuente y marca «desactualizado», y una gráfica que crece cada día desde la base propia.

| ID | Tarea | Pts | Criterio de aceptación |
|---|---|---|---|
| F1-1 | Pasos 1 a 5 de la sección 3 (borrado y mono-empresa) | 3 | búsqueda de `secop`, `supersociedades`, `pestel` y `CompanySwitcher` en `src` sin resultados; la app abre `/mercado` sin pasar por `/empresas`; suite verde. |
| F1-2 | `docker-compose.yml` (postgres:17 con volumen y healthcheck), `drizzle.config.ts`, `src/infrastructure/db/client.ts`, `.env.example` con `DATABASE_URL` | 1 | `docker compose up -d && pnpm db:migrate && pnpm dev` arranca contra la base local. |
| F1-3 | Esquema inicial: `app_user`, `quote`, `raw_capture`, `job_run_view` (vista sobre `pgboss.job`) | 2 | Migración generada y aplicada; prueba de repositorio con PGlite inserta y lee una cotización con `numeric` sin pérdida (`"268.20"` vuelve `"268.20"`). |
| F1-4 | oRPC: `src/contracts/market.contract.ts`, `src/server/orpc.ts`, `context.ts` (Actor), `app/rpc/[[...rest]]/route.ts`, `lib/orpc-client.ts` | 2 | Llamar `market.latest` sin `x-access-email` en producción devuelve 401; con correo no registrado, 403; con Usuario, 200 y el cuerpo valida contra el esquema de salida. |
| F1-5 | `instrumentation.ts`: `migrate()` + `boss.start()` + schedules de `capture.trm` y `capture.fnc` | 2 | Al arrancar el contenedor se ven las colas creadas; un job forzado (`boss.send`) escribe una fila en `quote`. Reintentar el mismo día no duplica (`unique(indicator, value_date, version)`). |
| F1-6 | Adaptadores `fnc` (descarga + parser F0-1 + crudo en `raw_capture`) y `trm` (datos.gov.co) | 2 | Pruebas con fixtures; 404 del PDF deja la fuente en error en «Fuentes» y el tablero muestra el último dato con «desactualizado». |
| F1-7 | Página `/mercado`: tres indicadores (reusa `IndicatorStrip`, `stale-notice`) + gráfica multi-serie en `ChartPanel` con selector de periodo existente | 2 | RF-01: con datos de hoy se ven valor, unidad, fecha y fuente; sin datos «sin dato» (no 0); con fuente caída, último valor + «desactualizado». E2E Playwright cubre los tres casos con la base sembrada. |
| F1-8 | Despliegue Dokploy: servicio Postgres, aplicación desde `Dockerfile`, variables (`DATABASE_URL`, `CF_ACCESS_*`), dominio detrás de Access, backup diario a R2 | 2 | Dos días seguidos de captura automática visibles en `/mercado`; backup restaurado en una base vacía y la cuenta de filas de `quote` coincide. |

### Fase 2. Roles, usuarios y catálogo (8 pts)

| ID | Tarea | Pts | Criterio de aceptación |
|---|---|---|---|
| F2-1 | `users` contrato: listar, invitar (correo + rol), cambiar rol, desactivar; invariante «al menos un Administrador activo» | 2 | RF-09: desactivar al último Administrador devuelve error tipado `LAST_ADMIN`; un Usuario recibe 403 en todos los procedimientos de `users`. |
| F2-2 | Prueba de contrato de fuga: recorre cada procedimiento del router con contexto Usuario y falla si la salida serializada contiene alguna clave de `SENSITIVE_KEYS` (`costs`, `margin`, `breakdown`, `policy`, `formula`, `differential`…) | 1 | La prueba existe, corre en CI y falla si se añade un procedimiento de Usuario que devuelva `breakdown`. |
| F2-3 | Catálogo de tipos de café y unidades (`CoffeeUnitConverter`) | 3 | RF-08: 1 000 kg pergamino con FR 94 → 744,68 kg excelso (1 000 × 70 / 94); factor 0, negativo o vacío rechazado con mensaje; tipo con operaciones solo se desactiva. |
| F2-4 | Umbrales y términos de noticias a `setting` (paso 9 de la sección 3) | 2 | Guardar con la barra única persiste en BD y lo ve otro navegador. |

### Fase 3. Operaciones e importación Excel (8 pts)

| ID | Tarea | Pts | Criterio de aceptación |
|---|---|---|---|
| F3-1 | Compras y ventas: formulario (TanStack Form + `fieldMeta`), listado, auditoría `created_by` | 3 | RF-04: guardar con campos obligatorios lo muestra en el listado; cantidad guardada en unidad original y normalizada. |
| F3-2 | Importación: `operations.importPreview` (archivo → filas → `importRowSchema` → errores por fila y duplicados) y `operations.importConfirm(batchId)` idempotente | 4 | Con un archivo de prueba de 10 filas (7 válidas, 2 inválidas, 1 duplicada): la vista previa reporta fila y motivo de las 3; confirmar crea 7; confirmar dos veces no crea más. Tipo de café inexistente es error de fila. |
| F3-3 | Plantilla `public/plantillas/operaciones-v1.xlsx` y enlace de descarga | 1 | La plantilla vacía importa 0 filas sin error. |

### Fase 4. Precio máximo pagable (9 pts)

| ID | Tarea | Pts | Criterio de aceptación |
|---|---|---|---|
| F4-1 | `SaleFormula` (Strategy: `international`, `national`) y `CostPolicy` versionada (fijos y porcentuales con base explícita) | 3 | Caso del doc `06`, sección 5 (B 268,20, TRM 3 497, FR 94, D = 0, costos 27,3 USc/lb, M = 0) da 1 826 726 COP/carga ± 1 en prueba; falta TRM → error tipado `MISSING_INPUT` con `missing: ["trm"]`, nunca un número. |
| F4-2 | Contratos de venta (Administrador) con fórmula versionada; cada cálculo guarda entradas y versiones (`pmp_result`) | 2 | Cambiar la fórmula conserva los cálculos previos con su versión (RF-05). |
| F4-3 | Proyección por rol: `MaxPriceAdmin` (valor + desglose) y `MaxPriceUser` (banda/semáforo) | 2 | E2E con Usuario: la respuesta de red y el HTML no contienen cifra exacta, costos ni margen; la prueba F2-2 pasa. PMP ≤ 0 → «no hay precio viable». |
| F4-4 | Job `pricing.daily-snapshot` | 2 | Tras la captura FNC aparece una fila por contrato vigente con la fecha del día. |

### Fase 5. Historial, estacionalidad y noticias en la gráfica (7 pts)

| ID | Tarea | Pts | Criterio de aceptación |
|---|---|---|---|
| F5-1 | Comando `pnpm import:fnc-history <archivo.xlsx>` (hoja «1. Precio Interno Diario») | 2 | Carga 2003-01-02 a la última fecha del archivo; correrlo dos veces no duplica; las filas quedan con `provenance.sourceId = "fnc"` y `publishedAt = null` (dato histórico sin hora de publicación). |
| F5-2 | Calendario de cosechas editable (CO principal, mitaca, BR) y `ReferenceArea` en la gráfica | 2 | RF-02: rangos de varios años con bandas de temporada visibles. |
| F5-3 | Job `capture.news` + `news_item` + marcadores por `publishedAt` y panel del día al hacer clic | 3 | RF-03: noticia del día X aparece como marcador en X; sin `publishedAt` confiable se lista aparte. |

### Fase 6. Alertas con probabilidad y backtesting (9 pts)

| ID | Tarea | Pts | Criterio de aceptación |
|---|---|---|---|
| F6-1 | `walkForward` y `brierScore` puros en `src/core/signals` | 2 | Prueba con serie sintética: ningún punto de evaluación usa datos con `fechaValor` posterior a su fecha de corte; Brier de una predicción perfecta = 0. |
| F6-2 | `BaseRateModel` (frecuencia histórica condicionada por mes y tendencia, con umbral de costo de guardar) detrás de `SignalModel` | 3 | Backtest reproducible (misma semilla y datos → mismas métricas). Si no bate a la frecuencia incondicional fuera de muestra, la salida es «sin señal». |
| F6-3 | Reglas (borrador → validada → activa solo con backtest aprobado por Administrador), job `signals.evaluate`, vencimiento con resultado observado | 2 | RF-06: no hay alerta activa sin backtest aprobado; al vencer pasa al archivo con resultado. |
| F6-4 | Vista de alertas (reusa `components/events`) y reporte de backtest | 2 | Cada alerta muestra recomendación, probabilidad, horizonte, fecha, evidencias y advertencia «estimación, no certeza»; el Usuario no ve evidencias de costo. |

### Fase 7. Competencia y endurecimiento (5 pts)

| ID | Tarea | Pts | Criterio de aceptación |
|---|---|---|---|
| F7-1 | Precios de competidores por ingreso manual (fuente, fecha, unidad, confianza) y cobertura «X de Y» | 2 | RF-07: competidor sin dato muestra «sin dato disponible»; dato con más de N días marcado. |
| F7-2 | Endurecimiento: CSP en modo bloqueo, restauración de backup ensayada, `docs/deploy.md` reescrito para Dokploy, runbook de carga manual de cotización (respaldo de ADR-004) | 3 | Lista de revisión de `docs/deploy.md` completa; restauración probada documentada con fecha. |

**Total MVP ≈ 65 pts.** El valor llega en la fase 1 (≈ 19 pts con el spike). Las fases 2-4 son el núcleo comercial; 5-7 pueden reordenarse según DEC.

---

## 5. Patrones de diseño

| Patrón | Dónde | Por qué |
|---|---|---|
| Arquitectura hexagonal (puertos y adaptadores) | `src/core/ports/*` ↔ `src/infrastructure/*`; raíz de composición en `src/server/context.ts` (sustituye a `src/app/composition.ts`) | Ya es la arquitectura del repo (`architecture.test.ts`). |
| Repositorio | `src/core/ports/repositories.ts` (interfaces) + `src/infrastructure/db/repositories/*` (Drizzle) | Los casos de uso no ven SQL; las pruebas usan PGlite o dobles. |
| Adaptador / capa anticorrupción con `Provenance` | `SourceAdapter<Q,T>` para FNC, TRM, RSS | Cada dato externo llega con fuente, URL, `fetchedAt`, licencia (RNF-04). |
| Strategy | `SaleFormula` (una estrategia por variante de la unión discriminada) y `SignalModel` (`BaseRateModel` hoy, sidecar Python mañana) | Variantes cerradas, cada una probada aparte (ADR-003, ADR-005). |
| Proyección por rol (Read Model / DTO por audiencia) | Esquemas de salida `*AdminSchema` / `*UserSchema` en `src/contracts` | La garantía de RF-09 está en el tipo y en la validación de salida. |
| Middleware / cadena de responsabilidad | `authed` → `requireRole("admin")` en `src/server/orpc.ts` | Autorización declarativa por procedimiento. |
| Contract-first | `src/contracts/*` | Un solo contrato para cliente, servidor y OpenAPI. |
| Almacén bitemporal / point-in-time + Memento del crudo | `quote(value_date, published_at, fetched_at, version)` + `raw_capture` | Backtesting sin fuga de información; reparseo si el formato cambia (ADR-004). |
| Versionado inmutable (Event-sourcing ligero, no completo) | `cost_policy`, `sale_contract.formula`, `pmp_result` guardan versión y entradas | RNF-08 reproducibilidad. |
| Outbox implícito / jobs encadenados | pg-boss `send` dentro de la misma transacción Drizzle | Si la captura se guarda, el recálculo queda encolado en la misma transacción. |
| Idempotency key | `(indicator, value_date)` en capturas, `batchId` en importación | Reintentos seguros. |
| Value Object | `Money`, `Quantity`, `YieldFactor`, `Probability` como esquemas zod con `.brand()` | Evita mezclar COP con USc/lb en tiempo de compilación. |

---

## 6. Estrategia de zod

### 6.1 Dónde viven los esquemas

| Capa | Archivo | Contenido |
|---|---|---|
| Dominio | `src/core/<contexto>/*.schema.ts` | Value objects y entidades: `moneySchema`, `quoteSchema`, `saleFormulaSchema`, `importRowSchema`. Fuente única de tipos (`z.infer`). |
| Contrato de API | `src/contracts/<contexto>.contract.ts` | Entrada, salida (por rol) y errores tipados de cada procedimiento, componiendo los de dominio con `pick`/`omit`/`extend`. |
| Persistencia | `src/infrastructure/db/schema/*.ts` | Tablas Drizzle. `drizzle-zod` solo para inserciones CRUD simples. Las lecturas de `jsonb` (fórmula, política, settings) se validan con el esquema de dominio al salir de la BD. |
| Fuentes externas | `src/infrastructure/sources/*/schema.ts` | Respuesta cruda de la fuente (`z.looseObject` para tolerar campos nuevos) → mapeo a `quoteSchema`. |
| Configuración | `src/infrastructure/env.ts` | `envSchema.parse(process.env)` al arrancar: falla rápido si falta `DATABASE_URL`. |

### 6.2 Convenciones

1. Nombres: `fooSchema` y `type Foo = z.infer<typeof fooSchema>`; `z.input` solo donde hay `transform`/`default`.
2. Entradas de API: `z.strictObject` (rechaza campos de más, como hoy `newsRequestSchema`). Salidas: `z.object` (elimina claves no declaradas: segunda barrera contra fugas).
3. Dinero y factores: `decimalStringSchema` (texto decimal) en la frontera; `decimal.js` en el cálculo; `numeric` en Postgres. Nunca `z.number()` para dinero.
4. Fechas de negocio: `z.iso.date()` (zona America/Bogota implícita, existe `src/core/time/bogota.ts`); instantes: `z.iso.datetime()`.
5. Enumeraciones cerradas con `z.enum`; variantes con `z.discriminatedUnion("kind", …)`.
6. IDs con `.brand<"CoffeeTypeId">()`.
7. Mensajes en español en el propio esquema (`{ error: "…" }` de zod 4); en formularios, `z.flattenError(error).fieldErrors` (API de zod 4; `error.flatten()` está obsoleto en v4).
8. `safeParse` en toda frontera con datos externos (Excel, PDF, RSS, JSON de BD); `parse` solo en `env.ts`.
9. Importar `@/lib/zod-config` en `instrumentation.ts` y en la ruta `/rpc` para mantener `jitless`.
10. Errores de negocio como errores tipados de oRPC (`.errors({...})`), no como `throw new Error` con texto.

### 6.3 Ejemplo: esquema de dominio

```ts
// src/core/market/quote.schema.ts
import { z } from "zod";

export const decimalStringSchema = z.string().regex(/^-?\d+(\.\d+)?$/, { error: "Debe ser un número decimal" });

export const indicatorIdSchema = z.enum(["fnc_internal_price", "ice_c_close", "trm"]);
export type IndicatorId = z.infer<typeof indicatorIdSchema>;

export const quoteSchema = z.object({
  indicator: indicatorIdSchema,
  valueDate: z.iso.date(),
  value: decimalStringSchema,
  unit: z.enum(["COP_per_carga", "USc_per_lb", "COP_per_USD"]),
  publishedAt: z.iso.datetime().nullable(),
  fetchedAt: z.iso.datetime(),
  sourceId: z.enum(["fnc", "trm", "manual"]),
  stale: z.boolean(),
});
export type Quote = z.infer<typeof quoteSchema>;
```

### 6.4 Ejemplo: endpoint de referencia (contrato + implementación + cliente)

```ts
// src/contracts/pricing.contract.ts
import { oc } from "@orpc/contract";
import { z } from "zod";
import { decimalStringSchema } from "@/core/market/quote.schema";

const maxPriceInput = z.strictObject({ contractId: z.uuid(), date: z.iso.date() });

export const maxPriceUserSchema = z.object({
  date: z.iso.date(),
  band: z.enum(["green", "yellow", "red", "not_viable"]),
});
export const maxPriceAdminSchema = maxPriceUserSchema.extend({
  value: decimalStringSchema,
  unit: z.literal("COP_per_carga"),
  breakdown: z.array(z.object({ term: z.string(), value: decimalStringSchema })),
  formulaVersion: z.number().int(),
  policyVersion: z.number().int(),
});

const errors = { MISSING_INPUT: { data: z.object({ missing: z.array(z.enum(["trm", "ice_c_close", "fnc_internal_price", "differential"])) }) } };

export const pricingContract = {
  maxPrice: oc.route({ method: "GET", path: "/pricing/max-price" }).input(maxPriceInput).output(maxPriceUserSchema).errors(errors),
  maxPriceDetail: oc.route({ method: "GET", path: "/pricing/max-price/detail" }).input(maxPriceInput).output(maxPriceAdminSchema).errors(errors),
};
```

```ts
// src/server/router/pricing.ts
import { os, requireRole } from "../orpc";
import { toUserBand } from "@/core/pricing/band";

export const pricing = {
  maxPrice: os.pricing.maxPrice.handler(async ({ input, context, errors }) => {
    const result = await context.useCases.computeMaxPrice(input);
    if (!result.ok) throw errors.MISSING_INPUT({ data: { missing: result.missing } });
    return toUserBand(result.value, context.settings.band); // nunca devuelve el desglose
  }),
  maxPriceDetail: os.pricing.maxPriceDetail.use(requireRole("admin")).handler(async ({ input, context, errors }) => {
    const result = await context.useCases.computeMaxPrice(input);
    if (!result.ok) throw errors.MISSING_INPUT({ data: { missing: result.missing } });
    return result.value;
  }),
};
```

```tsx
// src/features/precio-maximo/use-max-price.ts (cliente)
const query = useQuery(orpc.pricing.maxPrice.queryOptions({ input: { contractId, date } }));
```

Errores que ve el cliente: entrada inválida → `BAD_REQUEST` con las `issues` de zod; sin sesión → 401 del `proxy.ts`; rol insuficiente → `FORBIDDEN`; negocio → `MISSING_INPUT` con `data` tipada.

---

## 7. Riesgos y fuera de alcance

### 7.1 Riesgos

| # | Riesgo | Mitigación en el plan |
|---|---|---|
| R1 | Términos de la FNC prohíben robots y uso comercial sin autorización escrita (`07`, a.3) | DEC-01 antes de producción; carga manual del dato del día como respaldo (F7-2). |
| R2 | El PDF FNC cambia de URL o formato (`07`, a.1: carpeta `2026/03`, variante `2026/04/precio_cafe-1.pdf`) | Redescubrir el enlace desde la página de estadísticas; crudo guardado para reparsear; prueba con fixtures; «Fuentes» marca el fallo el mismo día. |
| R3 | Sin histórico diario gratuito del contrato C: el backtest solo tiene meses | El modelo del MVP devuelve «sin señal» mientras no bata la línea base; el histórico FNC desde 2003 (precio interno) sí permite backtest sobre ese indicador (DEC-14 sobre Yahoo para investigación interna). |
| R4 | Fuga de costos/margen al Usuario (props de RSC, exportaciones, errores) | Esquemas de salida por rol + `z.object` que recorta + prueba F2-2 + E2E F4-3. |
| R5 | `CF_ACCESS_ENFORCE=off` (interruptor de emergencia) deja pasar sin correo | `context.ts` falla cerrado: sin correo verificado no hay `Actor` y todo procedimiento devuelve 401, salvo `NODE_ENV=development` con `DEV_ACCESS_EMAIL`. |
| R6 | Servidor único: se pierde el histórico propio | Backup diario de Dokploy a R2 + restauración probada en F1-8 y F7-2. |
| R7 | Un job pesado bloquea el event loop de la app | Backtest bajo demanda y acotado; salida de escape: mismo código en un servicio `worker` (tabla 1.5). |
| R8 | Compatibilidad de tipos de Drizzle/oRPC con TypeScript 7 (`typescript ~7.0.2` en `package.json`) | Verificar en F1-2/F1-4 con `pnpm typecheck`; si falla, fijar la versión menor compatible. |
| R9 | PGlite no reproduce todo Postgres (extensiones, pg-boss) | PGlite solo para repositorios; jobs probados con el Postgres de Compose en E2E. |
| R10 | Fórmulas reales del cliente fuera de las variantes (P-04 sin contratos reales) | Variante nueva = cambio de código revisado; DEC-05. |

### 7.2 Qué NO se hace en el MVP

- Multiempresa, más de dos roles, gestión de contraseñas propias.
- Asistente IA y onboarding con IA (DEC-11).
- Envío de alertas por correo, WhatsApp, SMS o push (RF-10).
- Datos licenciados de ICE, tiempo real o intradía; Yahoo Finance en producción.
- Extracción automática de precios de competidores (solo ingreso manual).
- Modelos ML complejos, sidecar Python, noticias dentro de la probabilidad.
- Integración con ERP, contabilidad, inventario físico o trazabilidad de lotes.
- Clima (IDEAM, ONI) y posiciones CFTC.
- Cloudflare R2 para crudos (van en Postgres); R2 solo como destino de backup.
- Editor de fórmulas libre (json-logic, CEL).
- Dashboard de pg-boss expuesto (se usa la vista «Fuentes»).

---

## 8. Decisiones pendientes del cliente (DEC-xx)

| ID | Decisión | Bloquea | Propuesta por defecto |
|---|---|---|---|
| DEC-01 | Autorización escrita de la FNC para descarga automatizada y uso comercial del PDF diario y del XLSX histórico | Producción de F1, F5-1 | Pedirla ya; mientras tanto, carga manual diaria. |
| DEC-02 | Confirmar el servidor Dokploy existente (costo marginal cero, RAM/disco libres) y el dominio/aplicación de Cloudflare Access para el producto | F1-8 | Reusar el servidor actual. |
| DEC-03 | Destino y retención de backups (cuenta Cloudflare R2 u otro S3) | F1-8 | R2 Free, 30 copias diarias. |
| DEC-04 | Unidad de pago al productor y FR por defecto (P-05) | F2-3, F4 | COP/carga 125 kg pergamino, FR 94. |
| DEC-05 | Bases de los costos porcentuales y del margen; otros conceptos (contribución, financiación, merma); formas de contrato reales (P-04, P-06) | F4-1 | Porcentajes sobre PV; variantes `international` y `national`. |
| DEC-06 | Qué ve el Usuario del PMP: ancho de la banda o umbrales del semáforo (P-07) | F4-3 | Semáforo de 3 niveles más «no viable», sin cifra. |
| DEC-07 | Horizonte de la alerta, costo de guardar y umbral de aprobación del backtest (P-01, P-02) | F6 | 30 días; aprobar solo si el Brier fuera de muestra bate la frecuencia histórica. |
| DEC-08 | Columnas de la plantilla, criterio de duplicado y si se importan parciales (P-09) | F3-2 | Duplicado = fecha + tipo + café + cantidad + precio + contraparte; se importan las válidas. |
| DEC-09 | Lista de competidores y fuentes públicas (P-10) | F7-1 | Lista vacía editable por el Administrador. |
| DEC-10 | Aceptar Google News (uso personal y no comercial) o solo RSS directos de medios de café | F5-3 | Solo RSS directos; Google News apagado por flag. |
| DEC-11 | Confirmar que asistente IA y onboarding con IA salen del MVP | F1-1 | Sí, salen. |
| DEC-12 | ¿El Usuario ve y edita operaciones de otros? ¿Ve el precio de venta de los contratos? | F3-1, F4-3 | Ve todas, edita solo las propias; no ve precio de venta de contratos. |
| DEC-13 | Calendarios de cosecha por región (Colombia y Brasil) | F5-2 | Tabla editable vacía con ejemplo marcado «A VALIDAR». |
| DEC-14 | ¿Se permite Yahoo `KC=F` solo para investigación interna del backtest? | F6-2 | No; backtest sobre precio interno FNC. |
| DEC-15 | Sidecar Python (statsforecast, MAPIE) después del MVP | Posterior | Revaluar con 6 meses de captura propia. |
| DEC-16 | Lista inicial de correos y roles (mínimo un Administrador) | F1-4 | Semilla por variable `BOOTSTRAP_ADMIN_EMAILS`. |
| DEC-17 | Dataset de TRM: `32sa-8pi3` (recomendado en `07`) o `mcec-87by` (usado hoy) | F1-6 | El que responda con rango de vigencia en el spike. |

---

## 9. Fuentes y repositorios citados (consultados el 2026-11-30)

- oRPC: https://github.com/middleapi/orpc (MIT; docs `apps/content/docs/adapters/next.mdx`, `client/server-side.mdx`, `integrations/tanstack-query.mdx`, `plugins/tmp-file-upload.mdx`).
- tRPC: https://github.com/trpc/trpc (MIT). ts-rest: https://github.com/ts-rest/ts-rest (MIT, archivado). Hono middleware: https://github.com/honojs/middleware (MIT).
- pg-boss: https://github.com/timgit/pg-boss (MIT; requisitos y funciones en su README). graphile-worker: https://github.com/graphile/worker (MIT).
- Drizzle: https://github.com/drizzle-team/drizzle-orm (Apache-2.0). Kysely: https://github.com/kysely-org/kysely (MIT).
- unpdf: https://github.com/unjs/unpdf (MIT). read-excel-file: https://www.npmjs.com/package/read-excel-file (MIT). exceljs: https://github.com/exceljs/exceljs (MIT).
- decimal.js: https://github.com/MikeMcl/decimal.js (MIT). simple-statistics: https://www.npmjs.com/package/simple-statistics (ISC).
- Lightweight Charts: https://github.com/tradingview/lightweight-charts (Apache-2.0). statsforecast: https://github.com/Nixtla/statsforecast (Apache-2.0).
- PGlite: https://www.npmjs.com/package/@electric-sql/pglite (Apache-2.0). Testcontainers: https://www.npmjs.com/package/testcontainers (MIT).
- Dokploy backups: https://docs.dokploy.com/docs/core/databases/backups. Dokploy Schedule Jobs: https://docs.dokploy.com/docs/core/schedule-jobs.
- Límites de Cloudflare y planes: citados en `09`, sección 2.1. Fuentes de datos: `07`.

## 10. No verificado

- Que la salida de oRPC con `.output(z.object(...))` devuelva el valor **parseado** (claves no declaradas eliminadas) y no el original: se asume por diseño; F2-2 lo comprueba con una prueba y, si no recorta, la proyección se hace explícita en el handler.
- Que `instrumentation.ts` `register()` corra una sola vez por proceso en la salida `standalone` de Next 16 y que pg-boss arranque ahí sin problemas de bundling (pg-boss y `pg` como `serverExternalPackages` si hace falta).
- Compatibilidad de Drizzle 0.45, oRPC 1.17 y drizzle-zod 0.8 con TypeScript 7 (R8).
- Que pg-boss funcione sobre PGlite para pruebas (su README menciona PGlite como backend; no se probó).
- Que unpdf extraiga el texto del PDF FNC con el orden de columnas necesario (lo resuelve F0-1).
- Mantenimiento real de read-excel-file más allá de la fecha de publicación en npm (no se revisó su repositorio).
- Que R2 Free funcione como destino S3 de los backups de Dokploy sin ajustes (también en `09`, sección 7).
- Rendimiento de Recharts con ~6 000 puntos diarios (2003-2026) más marcadores; si es lento, se agrega muestreo semanal en la consulta antes de cambiar de librería.
- Estimaciones en puntos: juicio del planificador, no medidas.
- No se ejecutaron `pnpm test`, `lint`, `typecheck`, `build` ni la imagen Docker.
