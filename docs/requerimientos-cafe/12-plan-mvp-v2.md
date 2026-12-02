# 12. Plan del MVP de la comercializadora de café (v2)

Estado: **propuesta para ejecutar**. Fecha: 2026-11-30. Reemplaza a `10-plan-mvp-v1.md` (que queda como historia). Autocontenido: no hace falta leer el v1.
Entradas: `01` a `09`, `11-decisiones-resueltas.md` y lectura del repo (`package.json`, `Dockerfile`, `next.config.ts`, `src/proxy.ts`, `src/lib/access-handler.ts`, `.github/workflows/ci.yml`, `docs/deploy.md`). No se modificó código, configuración ni los documentos 01–11.

**Regla de identificadores.** Los IDs `DEC-01` a `DEC-18` son los de `11` y son los únicos válidos para esas decisiones. Las decisiones nuevas de este plan van de `DEC-19` en adelante (sección 14). Requerimientos: `RF-xx` y `RNF-xx` de `01`.

**Idioma.** Nombres de código, tablas, columnas, rutas y claves en inglés. Textos de interfaz y mensajes de error que ve una persona, en español. Los esquemas de `11` (escritos en español) se traducen al implementarlos; la tabla de equivalencias está en 6.5.

---

## 1. Resumen ejecutivo

- **Qué se construye.** Un tablero privado (menos de 10 usuarios, Cloudflare Access) para una sola comercializadora: mercado del día (TRM, precio interno FNC, cierre del contrato C), historial, compras y ventas con importación, precio máximo pagable (PMP) con banda para el Usuario y alertas que, mientras no haya backtest aprobado, dicen «sin señal» con su motivo.
- **Producción.** Un contenedor de la app (Next.js, imagen del `Dockerfile` actual con un paso de migración) y un servicio PostgreSQL 17 en el Dokploy existente. Fuera del servidor: Cloudflare Access (login) y Cloudflare R2 (destino de backups), servicios gestionados que no se operan.
- **Datos FNC y contrato C en modo MANUAL por defecto** (11 DEC-06): formulario diario con aviso por variación mayor al 5 % y registro de quién cargó. La captura automática del PDF queda apagada detrás de `sources.fnc.mode` y solo se activa con autorización escrita de la FNC. La TRM es automática (datos.gov.co `32sa-8pi3`).
- **Capa de API sin oRPC** (DEC-19): route handlers de Next + zod + un helper propio de unas 80 líneas que valida entrada, rol y origen y **construye la salida desde una lista blanca por rol**.
- **Dependencias nuevas de ejecución (7)**: `drizzle-orm`, `pg`, `pg-boss`, `decimal.js`, `read-excel-file`, `papaparse` (CSV) y `unpdf` (PDF, solo para el modo automático del hito 2). De desarrollo: `drizzle-kit`, `@types/pg`, `@types/papaparse`. Se eliminan `ai`, `@ai-sdk/openai`, `@ai-sdk/react`, `matter-js` y `@types/matter-js`.
- **Hitos.** *v1 MVP* (F0–F4, F5a, F6a): RF-01, RF-02 (sin sombreado de cosechas), RF-04, RF-05, RF-08, RF-09 y RF-10 con «sin señal». *Hito 2* (F5-1 a F5-3, F6-b, F7): histórico FNC (si hay autorización), calendarios de cosecha, noticias en la gráfica, motor de alertas con backtest y competencia.
- **Esfuerzo (juicio, no medición).** v1: 67–102 puntos, **7 a 15 semanas** de una persona. Hito 2: 31–48 puntos, 3 a 7 semanas más. F1 sola toma **3 a 6 semanas**.

### 1.1 Ruta mínima al primer valor visible

F0 (spike de despliegue y API) + **F1 reducido**: poda del producto anterior, Postgres y esquema, `app_user` con bootstrap y 403, TRM automática, formulario FNC manual, página `/mercado` desplegada en Dokploy con backup restaurado. **31–48 puntos, 4 a 7 semanas.** Criterio de llegada: dos días hábiles seguidos con la TRM capturada sola y la FNC + contrato C cargados a mano, visibles en `/mercado` detrás de Access.

---

## 2. Stack final

### 2.1 Lo que ya existe y se conserva

| Pieza | Evidencia | Uso |
|---|---|---|
| Next.js 16, React 19, TypeScript 7, Tailwind 4 | `package.json` (`next ^16.4.6`, `typescript ~7.0.2`) | Sin cambios. |
| `Dockerfile` multi-etapa `standalone`, usuario `node` | `Dockerfile` | Se le añade el paso de migración (F0-2). Hoy no copia `drizzle/`. |
| Cloudflare Access: JWT con `jose`, falla cerrada, `x-access-email` | `src/proxy.ts`, `src/lib/access-handler.ts` | Identidad. El rol sale de `app_user`. |
| zod 4 (`^4.6.7`) con `jitless` | `src/lib/zod-config.ts`; 38 archivos de `src` importan zod | Todas las fronteras. |
| TanStack Query y TanStack Form, `fieldMeta` | `package.json`, `src/lib/schema-meta.ts` | Cliente y formularios. |
| Recharts 3 + `ChartPanel` | `src/components/layouts/chart-panel.tsx`, `src/features/trm/*` | Gráficas. |
| `SourceAdapter`, `Provenance`, `Result`, `createFetcher` | `src/core/ports`, `src/core/domain`, `src/infrastructure/http/fetcher.ts` | Adaptadores TRM, FNC (PDF), noticias. |
| Pipeline RSS | `src/infrastructure/sources/rss/*` | Noticias (hito 2). |
| Vitest, Testing Library, Playwright, oxlint, CI | `.github/workflows/ci.yml` | Se añade un servicio Postgres al CI (F0-5). |

### 2.2 Piezas nuevas y trade-offs

Versiones consultadas con `npm view` el **2026-11-30** (versión, licencia, última modificación en el registro).

| Necesidad | Elección | Versión / licencia / modificación | A favor | En contra | Descartadas |
|---|---|---|---|---|---|
| Base de datos | PostgreSQL 17 (servicio de Dokploy; Docker Compose en local; servicio en CI) | imagen oficial `postgres:17` | `numeric` exacto, transacciones, aloja la cola de jobs, backups de Dokploy | Un servicio que operar | D1, Neon, Supabase (`09` §2) |
| ORM y migraciones | `drizzle-orm` + `drizzle-kit generate` (SQL versionado en `drizzle/`) | 0.45.4, Apache-2.0, 2026-11-20 / 0.31.11, MIT, 2026-11-20 | SQL visible, sin binario nativo, `numeric` como texto | Pre-1.0; compatibilidad con TS 7 sin probar (F0-4) | Prisma (motor binario), Kysely (sin generador de migraciones) |
| Driver | `pg` | 8.23.1, MIT, 2026-09-30 | Lo usan Drizzle y pg-boss: un pool | — | `postgres` (pg-boss no lo usa) |
| Jobs y cron | `pg-boss` en el proceso de la app | 12.40.0, MIT, 2026-11-25; Node ≥ 22.12 | Cron con zona horaria, reintentos con backoff, dead letter, claves singleton, sin piezas nuevas | Comparte el event loop con la web (aceptable: jobs cortos) | graphile-worker (equivalente), cron de Dokploy (fuera del repo), Workers Cron (10 ms de CPU) |
| Capa de API | **Route handlers + zod + helper `defineEndpoint`** (DEC-19) | sin dependencia | Cero paquetes; proyección por rol y recorte son código propio y probado; `multipart` nativo con `request.formData()` | Sin cliente generado (los tipos salen de `z.infer` de los mismos esquemas); sin OpenAPI | oRPC (ver 2.3), tRPC, Hono, ts-rest (archivado) |
| Dinero | `decimal.js` en `src/core/pricing` + `numeric` en Postgres | 10.6.0, MIT, 2025-07-06 | Sin error binario en cadenas de divisiones | Última versión de 2025: estable; actividad del repo sin revisar | Enteros en centavos (no cubre USc/lb ni factores) |
| Excel | `read-excel-file` (solo `.xlsx`, en servidor) | 9.3.20, MIT, 2026-11-19 | Solo lectura, activo | No lee `.xls` ni CSV | exceljs (sin releases desde 2024-12), SheetJS (fuera de npm) |
| CSV (11 DEC-07) | `papaparse` (lectura con `;` y escritura del archivo de errores) | 5.7.1, MIT, 2026-11-11; `@types/papaparse` 5.5.2 | Ya evaluado y marcado ADOPTAR en `08` (fila 5); escribe el CSV de errores sin otra librería | Un paquete más | CSV a mano (comillas y saltos de línea dentro de celdas) |
| PDF FNC (modo automático, apagado) | `unpdf` | 2.2.3, MIT, 2026-11-26 | Sin binarios nativos en alpine | Solo se usa con autorización | pdf-parse, poppler |
| Gráficas | Recharts (existente) | — | Ya integrado | Rendimiento con ~6.000 puntos sin medir | Lightweight Charts |
| Estadística | Funciones propias (Brier, bootstrap por bloques, calibración) | sin dependencia | Fórmulas de pocas líneas, probadas con casos conocidos | Hay que escribirlas (hito 2) | simple-statistics (no hace falta para estas fórmulas), sidecar Python |

**Quitado frente al v1 y por qué:** oRPC (5 paquetes, ver 2.3); `drizzle-zod` (los formularios CRUD son pocos y los esquemas de API se escriben a mano para no exponer columnas); `simple-statistics` (Brier y cuantiles son pocas líneas); PGlite (una sola base de pruebas: Postgres de servicio en CI, igual a producción). Nota: el README de pg-boss sí menciona PGlite como backend; se quita igual para tener un único motor de pruebas.

### 2.3 Decisión sobre oRPC (resuelve I2)

| Criterio | oRPC contract-first | Route handlers + zod + helper |
|---|---|---|
| Paquetes nuevos | 5 (`@orpc/contract`, `server`, `client`, `tanstack-query`, `openapi`), 1.17.2 del 2026-11-30 | 0 |
| Compatibilidad con TS 7 y Next 16 | Sin probar | Lo que ya usa el repo (`src/app/api/news/route.ts`) |
| Recorte de claves no declaradas en la salida | Sin verificar si devuelve el valor parseado | Lo hace el helper con `z.strictObject` + `parse`; prueba propia |
| Salida distinta por rol | Por procedimiento | Mapa `output: { ADMIN, USER }` por endpoint; sin esquema para el rol = 403 |
| Cliente tipado | Generado | `fetchJson(url, schema, input)` + `z.infer` (unas 30 líneas) |
| OpenAPI | Sí | No (no hay consumidores externos) |
| Coste si falla a mitad de proyecto | Reescribir ~30 procedimientos | — |

**Decisión:** sin oRPC y sin spike de oRPC. Con menos de 10 usuarios, sin consumidores externos y unos 30 endpoints, la ganancia (cliente generado, OpenAPI) no paga cinco dependencias sin probar en TS 7 ni una garantía de seguridad (recorte de salida) que habría que verificar igual. El helper concentra lo que importa: entrada, rol, origen, salida por lista blanca y error opaco. Es reversible: los esquemas zod son los mismos que usaría oRPC.

---

## 3. Arquitectura

### 3.1 Diagrama

```mermaid
flowchart LR
  subgraph Browser["Navegador (Administrador / Usuario)"]
    UI[React + TanStack Query<br/>fetchJson tipado con z.infer]
  end
  subgraph CF["Cloudflare (Free, gestionado)"]
    ACC[Access<br/>OTP por correo, JWT]
    R2[(R2<br/>solo destino de backups)]
  end
  subgraph Dokploy["Servidor Dokploy existente"]
    subgraph APP["Contenedor app: 1 réplica, stop-first"]
      MIG[scripts/migrate.mjs<br/>pg_advisory_lock, antes de server.js]
      PX[proxy.ts<br/>valida JWT, borra x-access-email entrante]
      API[app/api/**/route.ts<br/>defineEndpoint: input, rol, origen, salida por rol]
      RSC[Server Components<br/>mismos casos de uso + misma proyección]
      CORE[src/core<br/>dominio puro: pricing, units, signals]
      DB[src/infrastructure/db<br/>Drizzle]
      JOBS[instrumentation.ts<br/>pg-boss con guard globalThis]
    end
    PG[(PostgreSQL 17<br/>negocio + cotizaciones con versión<br/>+ esquema pgboss)]
    BK[Backup diario Dokploy]
  end
  subgraph Ext["Fuentes públicas"]
    TRM[datos.gov.co 32sa-8pi3]
    FNC[PDF FNC: apagado sin autorización]
    NEWS[GDELT + RSS: hito 2]
  end
  UI --> ACC --> PX --> API --> CORE
  PX --> RSC --> CORE
  CORE --> DB --> PG
  MIG --> PG
  JOBS --> TRM & FNC & NEWS
  JOBS --> CORE
  PG --> BK --> R2
```

«Dos piezas en producción» significa: contenedor de la app y servicio Postgres, ambos en Dokploy. Cloudflare Access y R2 son servicios gestionados gratuitos.

### 3.2 Estructura de carpetas (sobre la existente)

```text
drizzle/                          # SQL generado por drizzle-kit, revisado en PR
scripts/migrate.mjs               # migraciones con pg_advisory_lock (F0-2)
docker-compose.yml                # local: postgres:17 con volumen y healthcheck
drizzle.config.ts
public/plantillas/operaciones-v1.xlsx   # plantilla estática (11 DEC-07)
src/
  instrumentation.ts              # solo NEXT_RUNTIME === "nodejs": arranca pg-boss una vez
  app/
    api/<context>/<action>/route.ts   # cada route.ts exporta defineEndpoint(...)
    (app)/mercado/ historial/ operaciones/ precio-maximo/ alertas/ configuracion/
  contracts/
    shared/                       # esquemas que importan cliente y servidor para todos los roles
      market.ts operations.ts band.ts alerts.ts catalog.ts errors.ts
    admin/                        # solo los importan src/server y src/features/admin
      pricing-admin.ts cost-structure.ts sale-contract.ts settings.ts
  core/                           # puro: zod y decimal.js permitidos
    access/     role.ts actor.ts
    market/     quote.ts staleness.ts business-calendar.ts
    catalog/    units.ts yield-table.ts converter.ts
    operations/ import-row.ts dedupe-key.ts
    pricing/    sale-formula.ts cost-structure.ts max-payable-price.ts band.ts
    signals/    no-signal.ts (v1); brier.ts walk-forward.ts bootstrap.ts calibration.ts (hito 2)
    ports/ domain/                # existentes, recortados
  server/
    http/define-endpoint.ts       # helper (sección 6.4)
    http/origin.ts                # comprobación Origin / Sec-Fetch-Site
    context.ts                    # Actor desde x-access-email + app_user
    env.ts                        # lectura perezosa (no rompe next build)
    registry.ts                   # lista de endpoints para la prueba de fuga
  infrastructure/
    db/       client.ts schema/*.ts repositories/*.ts
    jobs/     boss.ts queues.ts workers/*.ts
    sources/  datos-gov-co/trm/  fnc/ (parser + fixtures)  rss/ (existe)
  features/
    admin/                        # pantallas solo del Administrador (costos, contratos, configuración)
    mercado/ historial/ operaciones/ precio-maximo/ alertas/
  lib/ fetch-json.ts access-*.ts (existentes)
```

Reglas de capas (se amplía `src/core/architecture.test.ts`):
- `src/core`: sin React, Next, `@/infrastructure`, `@/server`, `@/app` (regla actual); puede importar `zod` y `decimal.js`.
- `src/contracts/**`: solo `zod` y `@/core`.
- `src/features/**` salvo `src/features/admin/**`: no importa `@/contracts/admin`, `@/server` ni `@/infrastructure`.
- `src/server`: no importa `@/features` ni `@/app`.

### 3.3 Modelo de datos

| Tabla | Columnas clave | Unicidad / regla |
|---|---|---|
| `app_user` | `email`, `role` (`ADMIN`/`USER`), `active`, `loads_daily_price`, `last_seen_at` | `unique(lower(email))`; la función de repositorio impide dejar cero `ADMIN` activos |
| `quote` | `indicator` (`FNC_FR94`, `KC_CLOSE`, `FNC_PASILLA`), `value_date`, `version`, `value numeric`, `unit`, `source` (`manual`/`pdf_auto`/`fnc_history`), `entered_by`, `published_at`, `fetched_at`, `filled bool`, `raw_capture_id` | `unique(indicator, value_date, version)`; versión nueva solo si el valor cambia (corrección) |
| `trm_rate` | `valid_from`, `valid_to`, `value numeric`, `fetched_at` | `unique(valid_from)`; no se expande por día (DEC-26) |
| `raw_capture` | `source`, `value_date`, `bytes bytea`, `sha256`, `fetched_at` | `unique(source, sha256)` |
| `holiday` | `date`, `name`, `calendar_version` | `unique(date)`; editable por el Administrador |
| `setting` | `key`, `value jsonb`, `valid_from`, `provenance jsonb`, `edited_by` | historial: nunca se sobrescribe; se valida con el esquema de la clave |
| `coffee_type`, `unit`, `yield_table_row` | catálogo y tabla FR → kg excelso, kg pasilla (versionados) | `coffee_type.code` único; tipo con operaciones solo se desactiva |
| `operation` | unidad original y normalizada a kg, `fr`, `fr_source`, `created_by`, `voided_at`, `void_reason`, `dedupe_key` | `unique(dedupe_key) where voided_at is null` |
| `import_batch` | `id`, `created_by`, `file_sha256`, `rows jsonb` (filas válidas normalizadas), `summary jsonb`, `expires_at` (30 min), `confirmed_at` | `importConfirm` solo si no expiró y `confirmed_at is null` |
| `cost_structure`, `sale_contract` | jsonb validado + `version`, `valid_from`, `edited_by` | inmutables: editar crea versión |
| `pmp_result` | `contract_id`, `contract_version`, `cost_version`, `quote_versions jsonb`, `inputs jsonb`, `result jsonb`, `computed_at` | `unique(contract_id, value_date, inputs_hash)` |
| `user_band` | `value_date`, `coffee_type`, `fr`, `status`, `low_cop_carga`, `published_at` | `unique(value_date, coffee_type, fr)`; `ON CONFLICT DO NOTHING` (instantánea estable) |
| `alert`, `alert_seen` | ver sección 10 | — |
| `signal_rule`, `backtest_run`, `backtest_evidence` (hito 2) | ver sección 10 | — |
| `audit_log` | `actor`, `action`, `entity`, `before`, `after`, `at` | solo inserción |

---

## 4. Patrones de diseño

| Patrón | Dónde | Por qué |
|---|---|---|
| Hexagonal (puertos y adaptadores) | `src/core/ports` ↔ `src/infrastructure` | Es la arquitectura actual del repo (`architecture.test.ts`). |
| Strategy | Una estrategia por variante de `SaleFormula` (`INTL_EXCHANGE_PLUS_DIFF`, `NAT_FNC_DAY`, `NAT_FIXED_PRICE`) | Variantes cerradas (11 DEC-02), cada una con su tabla de pruebas. |
| DTO por audiencia (lista blanca) | `output: { ADMIN, USER }` en cada endpoint | La garantía de RF-09 está en el esquema de salida, no en la UI. |
| Middleware simple | `defineEndpoint` (rol, origen, validación, error opaco) | Un solo lugar para la seguridad de la API. |
| Repositorio | `src/infrastructure/db/repositories` | Los casos de uso no ven SQL. |
| Almacén con versión («qué se sabía en cada fecha») | `quote.version`, `pmp_result.*_version`, `backtest_run` | Reproducibilidad (RNF-08) y backtest sin fuga de información futura. |
| Clave de idempotencia | `singletonKey` de pg-boss, `ON CONFLICT DO NOTHING`, `dedupe_key`, `import_batch.id` | Reintentos seguros. |
| Value Object con marca | `CopPerCarga`, `UscPerLb`, `YieldFactor` con `.brand()` | No mezclar COP con USc/lb en compilación. |
| Feature flag con `refine` | `sources.fnc.mode` | `pdf_auto` imposible sin autorización (11 DEC-06). |

---

## 5. Cálculo del PMP (resuelve B3)

### 5.1 Entradas y unidades

- Unidad base: COP por carga de 125 kg de pergamino seco a un FR dado (11 DEC-03). Presentación: COP/carga y COP/kg (carga/125); arroba (12,5 kg) solo si el Administrador la activa.
- `kgExc(FR) = 8750 / FR`, sin redondeo intermedio.
- `kgPasilla(FR)`: dato de `yield_table_row` (tabla FNC FR 88–100, `06` §2). Un FR no entero se redondea al entero (mitad hacia arriba) solo para buscar la fila, y queda registrado. Fuera de 88–100: pasilla 0 y aviso (11 DEC-03).
- `factor = 2,20462 × TRM / 100` (COP/kg de excelso por cada USc/lb).
- Precio FNC a un FR distinto de 94 (DEC-23): `excelsoCopKg = (FNC94 − kgPasillaTabla(94) × pasillaPrice) / kgExcTabla(94)`; `FNC(FR) = kgExc(FR) × excelsoCopKg + kgPasilla(FR) × pasillaPrice`. Con los datos del 30-nov-2026 da 2.196.077 a FR 88 frente a 2.196.125 de la tabla FNC: 48 COP de diferencia por los redondeos de la tabla. Tolerancia aceptada: 100 COP/carga, A VALIDAR con la tabla completa del día.

### 5.2 Variantes (11 DEC-02)

| Variante | Precio de venta (PV) por carga | KC | TRM | Pasilla por defecto |
|---|---|---|---|---|
| `INTL_EXCHANGE_PLUS_DIFF` | `kgExc(FR) × (KC + D) × factor` | `CLOSE_OF_DAY` o `FIXED {value, fixedOn}` | `OF_DAY` o `FIXED {value, fixedOn}` | `FNC_PRICE` |
| `NAT_FNC_DAY` | `FNC(FR) + ajuste` (COP/carga) o `FNC(FR) × (1 + pct)` | — | — | `ZERO` (el precio FNC ya incluye pasilla) |
| `NAT_FIXED_PRICE` | `fixedPriceCopCarga` | — | — | `ZERO` |

Regla (DEC-24): en variantes nacionales, `pasilla = FNC_PRICE` es error de validación («la pasilla ya está en el precio nacional: se contaría dos veces»). `OWN_PRICE` exige `pasillaOwnPriceCopKg`. El precio de la pasilla del día sale de `quote` (`FNC_PASILLA`, cargado en el formulario manual).

### 5.3 Orden de cálculo y redondeo (11 DEC-04, DEC-25)

1. `grossIncome = PV + kgPasilla(FR) × precioPasilla` (si la pasilla aplica). **Base de todo porcentaje.**
2. `fixedCosts = Σ` costos fijos convertidos a COP/carga: `USC_LB_EXC × factor × kgExc(FR)`; `COP_CARGA` tal cual; `COP_KG_PERG × 125`. Los conceptos con `onlyIfReference` (FOB/FOT) se filtran según el contrato.
3. `pctCosts = Σ pct × grossIncome` (comisiones).
4. `margin = marginPct × grossIncome`.
5. `pmp = grossIncome − fixedCosts − pctCosts − margin`. Si `pmp ≤ 0`: `NOT_VIABLE`.
6. Si comisión o margen están vacíos (null): resultado solo para el Administrador con la marca `INCOMPLETE_STRUCTURE`; **no se publica banda** (11 DEC-04/05).

decimal.js: `Decimal.set({ precision: 34, rounding: Decimal.ROUND_HALF_UP })`; sin redondeos intermedios; se redondea solo al final: COP/carga a entero, COP/kg a 1 decimal. Todas las entradas se guardan en `pmp_result.inputs` como texto decimal.

### 5.4 Tabla de pruebas obligatoria de F4-1

Comprobada con aritmética decimal exacta el 2026-11-30 (Python `decimal`, precisión 30):

| Caso | Entradas | Esperado |
|---|---|---|
| `06` §5 | INTL, KC 268,20, D 0, TRM 3.497, FR 94, pasilla 8,16 kg × 12.000, costos 27,3 USc/lb exc., comisión 0, margen 0 | **1.826.726** (exacto 1.826.726,45) |
| `11` internacional | igual con D 26,3, costos fijos 22,0 USc/lb, comisión 1 % y margen 5 % del ingreso bruto | ingreso bruto 2.211.384; fijos 157.882; **PMP 1.920.819** (exacto 1.920.819,18) |
| `11` nacional | `NAT_FNC_DAY`, FNC 2.130.000, ajuste 0, transporte 2 USc/lb, comisión 1 %, margen 5 % | transporte 14.353; **PMP 1.987.847** (exacto 1.987.847,10) |
| Precio fijo | `NAT_FIXED_PRICE` 2.000.000, sin costos fijos, comisión 1 %, margen 5 % | 1.880.000 |
| No viable | costos mayores que el ingreso | `NOT_VIABLE`, sin cifra para el Usuario |
| Incompleto | margen null | `INCOMPLETE_STRUCTURE`; no se crea `user_band` |
| Falta TRM | INTL con TRM `OF_DAY` sin dato | Administrador: `MISSING_INPUT {missing:["trm"]}`; Usuario: estado `NO_PRICE_TODAY` |
| Conversión | 1.000 kg pergamino a FR 94 | 744,68 kg excelso |
| Unidades | 1 carga = 125 kg; 1 arroba = 12,5 kg; 1 kg = 2,20462 lb; `SACO_70` = 70 kg solo con `excelso` | `SACO_70` con pergamino → error de validación |
| Banda | PMP 1.920.819, S 50.000 | L 1.900.000; banda 1.900.000–1.950.000 (15.200–15.600 COP/kg); p 1.840.000 verde, 1.880.000 amarillo, 1.910.000 rojo |

---

## 6. Estrategia de zod

Sigue las reglas de la skill de zod del equipo: `safeParse` en entradas, `z.infer` en lugar de tipos a mano, `.brand()` para dominio, `z.flattenError` para formularios, `superRefine` con `path`, uniones discriminadas, esquemas cacheados a nivel de módulo.

### 6.1 Dónde viven los esquemas

| Capa | Ubicación | Regla |
|---|---|---|
| Dominio | `src/core/**` | Value objects y entidades; fuente única de tipos con `z.infer`. |
| Contratos | `src/contracts/shared`, `src/contracts/admin` | Entrada y salida por rol, ambas con `z.strictObject`. |
| Persistencia | `src/infrastructure/db` | Todo `jsonb` se valida con `safeParse` al leer. |
| Fuentes externas | `src/infrastructure/sources/*/schema.ts` | `z.looseObject` para la respuesta cruda, luego mapeo a dominio. |
| Entorno | `src/server/env.ts` | Lectura perezosa: `getEnv()` parsea en el primer uso, no al importar, para que `next build` funcione sin `DATABASE_URL`. |

### 6.2 Convenciones

1. `fooSchema` y `type Foo = z.infer<typeof fooSchema>`; `z.input` solo con `transform`/`default`.
2. Entradas y salidas de API con `z.strictObject`. En la entrada rechaza campos de más; en la salida, un campo no declarado hace fallar la respuesta (500 opaco) y la prueba de contrato.
3. Dinero y factores: texto decimal en la frontera, `decimal.js` en el cálculo, `numeric` en Postgres. Nunca `z.number()` para dinero; sí para los valores de banda, que son enteros de la rejilla.
4. Fechas de negocio `z.iso.date()` (America/Bogota); instantes `z.iso.datetime()`.
5. Enums cerrados con `z.enum`; variantes con `z.discriminatedUnion`.
6. IDs y unidades con `.brand<"...">()`.
7. Mensajes en español en el esquema (`{ error: "…" }`); formularios con `z.flattenError(err).fieldErrors`.
8. `safeParse` en toda frontera con datos externos (archivo, PDF, RSS, JSON de BD, cuerpo HTTP); `parse` solo donde un fallo es un bug (salida de API).
9. Reglas entre campos con `.refine`/`.superRefine` y `path` explícito.
10. Importar `@/lib/zod-config` en `instrumentation.ts` y en `define-endpoint.ts` (mantiene `jitless`).

### 6.3 Ejemplo: dominio con `.brand()`, `superRefine` y `z.flattenError`

```ts
// src/core/pricing/sale-formula.ts
import { z } from "zod";

export const decimalString = z.string().regex(/^-?\d+(\.\d+)?$/, { error: "Debe ser un número decimal" });
export const uscPerLb = decimalString.brand<"UscPerLb">();
export const copPerCarga = decimalString.brand<"CopPerCarga">();

const kcSource = z.discriminatedUnion("source", [
  z.strictObject({ source: z.literal("CLOSE_OF_DAY") }),
  z.strictObject({ source: z.literal("FIXED"), value: uscPerLb, fixedOn: z.iso.date() }),
]);
const trmSource = z.discriminatedUnion("source", [
  z.strictObject({ source: z.literal("OF_DAY") }),
  z.strictObject({ source: z.literal("FIXED"), value: decimalString, fixedOn: z.iso.date() }),
]);

export const saleFormulaSchema = z.discriminatedUnion("variant", [
  z.strictObject({ variant: z.literal("INTL_EXCHANGE_PLUS_DIFF"), differential: uscPerLb,
    reference: z.enum(["FOT", "FOB"]), kc: kcSource, trm: trmSource }),
  z.strictObject({ variant: z.literal("NAT_FNC_DAY"),
    adjustment: z.strictObject({ mode: z.enum(["COP_CARGA", "PCT"]), value: decimalString }) }),
  z.strictObject({ variant: z.literal("NAT_FIXED_PRICE"), fixedPrice: copPerCarga }),
]);

export const saleContractSchema = z.strictObject({
  name: z.string().min(1, { error: "El nombre es obligatorio" }),
  saleType: z.enum(["INTERNATIONAL", "NATIONAL"]),
  formula: saleFormulaSchema,
  coffeeType: z.string().min(1),
  pasilla: z.enum(["FNC_PRICE", "OWN_PRICE", "ZERO"]),
  pasillaOwnPriceCopKg: decimalString.nullable(),
}).superRefine((c, ctx) => {
  const national = c.formula.variant !== "INTL_EXCHANGE_PLUS_DIFF";
  if (national && c.pasilla === "FNC_PRICE")
    ctx.addIssue({ code: "custom", path: ["pasilla"], message: "La pasilla ya está en el precio nacional: se contaría dos veces" });
  if (c.pasilla === "OWN_PRICE" && c.pasillaOwnPriceCopKg === null)
    ctx.addIssue({ code: "custom", path: ["pasillaOwnPriceCopKg"], message: "Indique el precio propio de la pasilla" });
});
export type SaleContract = z.infer<typeof saleContractSchema>;

// En el formulario del Administrador:
const parsed = saleContractSchema.safeParse(formValues);
if (!parsed.success) setFieldErrors(z.flattenError(parsed.error).fieldErrors);
```

Bandera de la fuente FNC (11 DEC-06):

```ts
export const fncSourceSchema = z.strictObject({
  mode: z.enum(["manual", "pdf_auto"]).default("manual"),
  writtenAuthorization: z.strictObject({ date: z.iso.date(), reference: z.string().min(1) }).nullable(),
  variationWarningPct: z.number().positive().default(5),
}).refine((s) => s.mode === "manual" || s.writtenAuthorization !== null, {
  path: ["mode"], error: "La captura automática exige la autorización escrita de la FNC",
});
```

### 6.4 Ejemplo: endpoint del Usuario con salida en lista blanca (resuelve B4)

```ts
// src/contracts/shared/band.ts  (lo importan cliente y servidor)
import { z } from "zod";
import { decimalString } from "@/core/pricing/sale-formula";

export const bandInput = z.strictObject({
  coffeeType: z.string().min(1),
  fr: z.coerce.number().int().min(80).max(130),     // el servidor exige además que esté en frPublicados
  price: decimalString.optional(),                  // precio p que el Usuario piensa pagar
});
const gridCop = z.number().int().nonnegative();     // la prueba F4-5 exige múltiplo de S
export const bandUserOutput = z.strictObject({
  date: z.iso.date(),
  status: z.enum(["OK", "NO_PRICE_TODAY", "NOT_VIABLE"]),
  band: z.strictObject({ lowCopCarga: gridCop, highCopCarga: gridCop,
    lowCopKg: z.number(), highCopKg: z.number() }).nullable(),
  light: z.enum(["GREEN", "YELLOW", "RED"]).nullable(),
});
export type BandUserOutput = z.infer<typeof bandUserOutput>;
```

```ts
// src/app/api/pricing/band/route.ts
export const GET = defineEndpoint({
  name: "pricing.band",
  roles: ["ADMIN", "USER"],
  input: bandInput,
  output: { ADMIN: bandUserOutput, USER: bandUserOutput },
  async handler({ input, ctx }) {
    const published = await ctx.repos.userBand.latest(input.coffeeType, input.fr); // fila de user_band
    return toUserBand(published, input.price, ctx.settings.band);                   // arma el objeto campo a campo
  },
});
```

`defineEndpoint` (`src/server/http/define-endpoint.ts`, unas 80 líneas):
1. Si el método no es GET/HEAD, exige `Sec-Fetch-Site: same-origin` o, si falta ese encabezado, `Origin` igual a `APP_ORIGIN`. Si no, 403. Aplica también a `multipart/form-data`: la subida de Excel es una petición «simple» que un navegador enviaría desde otro sitio con la cookie de Access.
2. Actor desde `x-access-email` + `app_user`; sin actor → 401; usuario no registrado o inactivo → 403 «Pendiente de alta»; rol fuera de `roles` → 403.
3. Entrada: `safeParse` de query, JSON o `formData`; fallo → 400 con `z.flattenError` (solo nombres de campos de entrada, que el cliente ya conoce).
4. Salida: `output[actor.role].parse(result)`. Sin esquema para el rol → 403. Fallo de parseo → 500 opaco y log.
5. Errores: un `AppError` con `code` de una lista cerrada (`src/contracts/shared/errors.ts`) devuelve `{ code, message }` en español; el `detail` (por ejemplo `missing: ["trm"]`) solo viaja si el rol es `ADMIN`. Cualquier otra excepción → 500 `{ code: "INTERNAL", message: "Error interno" }`.
6. Registra el endpoint en `registry.ts` para la prueba de fuga (F4-5).

Al Usuario nunca le llega `MISSING_INPUT`: la falta de datos es un **estado de salida** (`NO_PRICE_TODAY`, texto «Sin precio de referencia hoy»). El Administrador usa `pricing.detail` (esquema en `src/contracts/admin/pricing-admin.ts`), que sí devuelve `MISSING_INPUT` con el detalle.

Cliente:

```ts
const band = useQuery({
  queryKey: ["pricing.band", input],
  queryFn: () => fetchJson("/api/pricing/band", bandUserOutput, input), // valida la respuesta con el mismo esquema
});
```

### 6.5 Equivalencias con `11`

`FormulaDeVenta` → `saleFormulaSchema`; `INTL_BOLSA_MAS_DIF` → `INTL_EXCHANGE_PLUS_DIFF`; `NAC_FNC_DIA` → `NAT_FNC_DAY`; `NAC_PRECIO_FIJO` → `NAT_FIXED_PRICE`; `EstructuraCostos` → `costStructureSchema`; `BandaUsuario` → `bandSettingsSchema`; `FuentesMercado.fnc` → `fncSourceSchema`; `ConfigAlertas` → `alertSettingsSchema`; motivos de «sin señal» `SIN_BACKTEST_APROBADO`, `NO_SUPERA_REFERENCIA`, `DATOS_INSUFICIENTES`, `DATOS_DESACTUALIZADOS`, `PROBABILIDAD_EN_ZONA_NEUTRA` → `NO_BACKTEST_APPROVED`, `DOES_NOT_BEAT_BASELINE`, `INSUFFICIENT_DATA`, `STALE_DATA`, `NEUTRAL_ZONE`.

---

## 7. Fases, tareas y criterios de aceptación

Puntos: 1 punto ≈ media jornada de una persona que conoce el repo. **Son juicio del planificador, no medición.** Conversión a semanas: el mínimo a 10 puntos por semana, el máximo a 7 puntos por semana (interrupciones y revisión). Cada fase cierra con `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build` verdes.

### F0. Spike de despliegue y plataforma (4–7 pts, 0,5–1 semana)

Orden de ejecución: F0-1 → F0-2 → F0-3 → F0-4 → F0-5 → F0-6.

| ID | Tarea | Pts | Criterio de aceptación verificable |
|---|---|---|---|
| F0-1 | `docker-compose.yml` (postgres:17), `drizzle.config.ts`, una tabla de prueba y su migración | 0,5–1 | `docker compose up -d` + `node scripts/migrate.mjs` crea la tabla; una segunda corrida no hace nada. |
| F0-2 | `scripts/migrate.mjs` con `pg_advisory_lock(<constante>)` alrededor de `migrate()`; el `Dockerfile` copia `drizzle/` y el script; `CMD` = migrar y luego `node server.js`. Opción A: `outputFileTracingIncludes` para `drizzle/**` y el migrador de Drizzle. Opción B si A falla: etapa `migrate` del `Dockerfile` desde `deps`, ejecutada como servicio de una sola corrida | 1–2 | En la imagen construida: base vacía → migra y arranca; dos contenedores lanzados a la vez → uno espera el lock y ninguno falla; queda escrito qué opción funcionó. |
| F0-3 | `next.config.ts`: `serverExternalPackages: ["pg", "pg-boss"]`; `instrumentation.ts` con `if (process.env.NEXT_RUNTIME === "nodejs")` y `globalThis.__boss ??= startBoss()` | 1 | En `pnpm dev`, 5 recargas en caliente dejan **un** arranque de pg-boss en el log; en la imagen, un job con cron de 1 minuto corre una vez por minuto; se confirman los nombres de las opciones de la sección 9. |
| F0-4 | `env.ts` perezoso; `pnpm typecheck` con TS 7 sobre Drizzle (esquema de 3 tablas, consulta con `numeric`) | 0,5–1 | `next build` sin `DATABASE_URL` termina; `typecheck` verde; si TS 7 falla con Drizzle, se documenta el error y la versión que lo resuelve. |
| F0-5 | CI: servicio `postgres:17` en `.github/workflows/ci.yml`, `DATABASE_URL` de prueba, migración antes de `pnpm test` | 0,5–1 | Una prueba de repositorio inserta `"268.20"` en `numeric` y lee `"268.20"` en CI. |
| F0-6 | `defineEndpoint` + `context.ts` + una ruta de prueba con salida por rol y comprobación de origen | 0,5–1 | Pruebas: POST sin `Sec-Fetch-Site` ni `Origin` válido → 403; `multipart` desde otro origen → 403; salida con una clave de más → 500 opaco; Usuario en un endpoint solo `ADMIN` → 403; `DEV_ACCESS_EMAIL` ignorado con `NODE_ENV=production`. |

Configuración de Dokploy (se documenta en F1-9): **1 réplica**, actualización stop-first (`start-first=false`), healthcheck HTTP. Con una réplica y stop-first no hay dos versiones migrando a la vez; el advisory lock cubre el caso residual. Unos segundos de corte por despliegue son aceptables con menos de 10 usuarios.

### F1. Poda + plataforma + `/mercado` (27–41 pts, 3–6 semanas)

Objetivo visible: Administrador y Usuario abren `/mercado` y ven TRM, precio interno FNC FR 94 y cierre del contrato C, con fecha, fuente, quién lo cargó y marca «desactualizado».

| ID | Tarea | Pts | Criterio de aceptación verificable |
|---|---|---|---|
| F1-1 | **Poda**: SECOP, Supersociedades, XM/energía, regulación, PESTEL, briefing, macro, landing, `brand/swc-*`, multiempresa (`company-gate`, `/empresas`, `CompanySwitcher`, `companies.store`, `core/company`), asistente IA y onboarding con IA (DEC-28). Se borran sus pruebas. Hoy son unos 190 archivos en esas carpetas, y 166 archivos de `src` mencionan `company` | 8–13 | `rg -i "secop|supersociedades|pestel|CompanySwitcher|OPENAI_API_KEY|OPENROUTER_API_KEY|matter-js" src docs .env.example` sin resultados; `ai`, `@ai-sdk/*`, `matter-js` y `@types/matter-js` fuera de `package.json`; `/` redirige a `/mercado`; suite verde en cada commit por módulo. |
| F1-2 | Tipos cerrados: `SourceId`, `source-health`, `flags.ts`, catálogo de fuentes, navegación filtrada por rol | 1–2 | `typecheck` verde; el menú del Usuario no muestra Configuración ni Costos. |
| F1-3 | Esquema: `app_user`, `quote`, `trm_rate`, `raw_capture`, `holiday`, `setting`, `audit_log`; semilla de festivos colombianos 2026–2027 | 2–3 | Migración aplicada en CI; prueba: insertar la misma `quote` dos veces deja una fila; un valor distinto para la misma fecha crea `version = 2`. |
| F1-4 | `app_user` + `BOOTSTRAP_ADMIN_EMAILS` (solo actúa si no hay ningún `ADMIN`) + alta por SQL documentada (`docs/usuarios.md`) + invariante «al menos un `ADMIN` activo» en la función de repositorio | 2–3 | Correo con JWT válido no registrado → 403 «Pendiente de alta» sin datos; desactivar al último `ADMIN` → error `LAST_ADMIN`; el bootstrap no hace nada si ya hay un `ADMIN`. |
| F1-5 | Job `capture.trm` (sección 9) contra `32sa-8pi3`, guardado por rango de vigencia; cambia el dataset usado hoy (`mcec-87by` en `src/features/trm/api.ts`) | 2–3 | Con el fixture `2026-11-28 → 2026-11-30: 3498,46`, la TRM del 2026-11-29 (domingo) es 3.498,46; repetir el job no duplica. |
| F1-6 | **Formulario FNC manual** (11 DEC-06): FNC FR 94 (COP/carga), cierre KC (USc/lb), precio de la pasilla (COP/kg) y fecha valor; enlace a la fuente pública; `entered_by`; aviso si la variación frente al último dato supera 5 % o si la fecha es fin de semana o festivo; solo `ADMIN` o `USER` con `loads_daily_price`. La inserción encola `pricing.snapshot` en la misma transacción | 3–4 | Guardar 2.130.000 tras 2.000.000 muestra el aviso de 6,5 % y exige confirmar; un Usuario sin la marca → 403; la fila guarda quién y cuándo; corregir el valor del mismo día crea versión 2. |
| F1-7 | `staleness.ts` + `business-calendar.ts` (11 DEC-14/15) | 1–2 | FNC y KC «desactualizado» si no hay dato del último día hábil a las 18:00 Bogotá; un festivo no cuenta como hábil; TRM desactualizada si ninguna vigencia cubre hoy. Pruebas con reloj fijo. |
| F1-8 | Página `/mercado`: tres indicadores con valor, unidad, fecha, fuente, «cargado por», «sin dato» y «desactualizado»; gráfica de las tres series desde la base | 3–4 | RF-01: E2E Playwright con base sembrada cubre dato del día, fuente caída (último valor + marca) y «sin dato» (nunca 0). |
| F1-9 | Despliegue en Dokploy (servicio Postgres, app desde el `Dockerfile`, 1 réplica stop-first, variables, dominio tras Access, origen solo accesible desde Cloudflare) + **reescritura de `docs/deploy.md`** (sin Vercel, sin IA; se borra `vercel.json`) + **backup diario a R2 y restauración ensayada** | 3–5 | Dos días hábiles con TRM automática y FNC manual visibles; backup restaurado en una base vacía con la misma cuenta de filas de `quote`; `docs/deploy.md` describe Dokploy, migraciones, backup y restauración con la fecha del ensayo. |

### F2. Catálogo, unidades y configuración (6–9 pts, 1 semana)

| ID | Tarea | Pts | Criterio |
|---|---|---|---|
| F2-1 | **CRUD de catálogo** (RF-08): tipos de café, unidades y tabla FR → kg excelso y kg pasilla (versionada), con la semilla de 11 DEC-03 | 3–4 | Crear un tipo válido lo deja disponible; factor 0, negativo o vacío se rechaza con mensaje; un tipo con operaciones solo se desactiva; cambiar la tabla crea versión y no altera operaciones previas. |
| F2-2 | `CoffeeUnitConverter` en `src/core/catalog` | 1–2 | 1.000 kg pergamino a FR 94 = 744,68 kg excelso; carga ↔ kg; arroba ↔ kg; `SACO_70` solo con excelso. |
| F2-3 | Configuración en `setting` (umbrales, banda, fuentes) con historial; reusa `save-bar.tsx` | 2–3 | Guardar persiste en BD con `edited_by` y lo ve otro navegador; activar `pdf_auto` sin autorización devuelve el mensaje del `refine`. |

### F3. Operaciones e importación (10–15 pts, 1–2 semanas)

| ID | Tarea | Pts | Criterio |
|---|---|---|---|
| F3-1 | Compras y ventas: formulario (TanStack Form + `fieldMeta`), listado, edición y anulación lógica con motivo; el Usuario ve todas y edita o anula solo las propias (11 DEC-07/17) | 4–5 | RF-04: guardar lo muestra en el listado con unidad original y kg normalizados; un Usuario que anula una operación ajena → 403; todo cambio queda en `audit_log`. |
| F3-2 | Lectura de `.xlsx` (`read-excel-file`) y `.csv` (`papaparse`, separador `;`, coma decimal); esquema de fila de 11 DEC-07; `maxRows` 5.000 y `maxMB` 5 en `importSettingsSchema` | 2–3 | Un archivo de 6 MB o de 5.001 filas se rechaza con mensaje; `1.234,5` en CSV se lee como 1234.5; el mismo contenido en `.xlsx` y `.csv` produce las mismas filas. |
| F3-3 | `importPreview` crea `import_batch` (expira en 30 min) con resumen y errores por fila; `importConfirm(batchId)` en una transacción; CSV de errores descargable (mismas columnas + `motivo`) | 3–5 | Archivo de 10 filas (7 válidas, 2 inválidas, 1 duplicada): la vista previa informa fila, columna y motivo de las 3; confirmar crea 7; confirmar otra vez crea 0; lote vencido → «La vista previa venció; suba el archivo de nuevo». |
| F3-4 | Plantilla `public/plantillas/operaciones-v1.xlsx` (hojas `operaciones`, `instrucciones`, `catalogos`) | 1–2 | La plantilla vacía importa 0 filas sin error. |

### F4. Precio máximo pagable (12–18 pts, 1,5–2,5 semanas)

| ID | Tarea | Pts | Criterio |
|---|---|---|---|
| F4-1 | `SaleFormula` (3 estrategias), `CostStructure` y `computeMaxPayablePrice` con el orden y el redondeo de 5.3 | 4–6 | Pasa la **tabla 5.4 completa**. |
| F4-2 | Contratos de venta y estructura de costos (solo `ADMIN`), versionados, con cálculo de ejemplo del día antes de guardar y bloqueo si falta una entrada (11 DEC-02); marca «fórmula no validada con caso real» | 3–4 | Cambiar la fórmula conserva los `pmp_result` anteriores con su versión; un contrato con una entrada faltante no se activa. |
| F4-3 | Jobs `pricing.snapshot` (al insertar cotización) y `band.publish` (17:00), sección 9 | 2–3 | Insertar la FNC del día crea un `pmp_result` por contrato activo; a las 17:00 queda una fila por tipo y FR en `user_band`; una corrección a las 17:30 cambia el `pmp_result` pero no la banda publicada del día. |
| F4-4 | Vista del Usuario (11 DEC-05): elige tipo de café y FR publicado, escribe opcionalmente su precio `p`; ve banda y semáforo; nunca ve contrato ni elige fecha. Vista del Administrador: valor, desglose, contrato de referencia y versiones | 2–3 | E2E con Usuario: la respuesta de red y el HTML no contienen cifras fuera de la rejilla ni nombres de costos. |
| F4-5 | **Prueba de contrato de fuga** sobre `registry.ts` | 1–2 | Para cada endpoint accesible por `USER`, con respuestas de éxito, de entrada inválida y con dependencias vacías: (a) todo número del bloque `band` en COP/carga es múltiplo de S y los de COP/kg son esos valores / 125; (b) ningún **valor canario** sembrado (PMP 1.920.819, ingreso bruto 2.211.384, D 26,3, costos fijos 157.882, comisión y margen) aparece en el cuerpo serializado; (c) ninguna clave de la lista de sensibles aparece; (d) un endpoint que declara `USER` sin esquema `USER` hace fallar la prueba. |

### F5a. Historial (v1) (4–6 pts, 0,5–1 semana)

| ID | Tarea | Pts | Criterio |
|---|---|---|---|
| F5-1a | `/historial`: rango de fechas, **comparación por año** (mismo periodo calendario superpuesto), **promedio mensual**, huecos sin interpolar (RF-02) | 4–6 | Con un tramo sin datos la línea se corta (`connectNulls={false}`) y aparece «sin dato»; la vista por año muestra una serie por año; el promedio mensual excluye filas `filled = true`. |

### F6a. Alertas en el tablero, «sin señal» (v1) (4–6 pts, 0,5–1 semana)

| ID | Tarea | Pts | Criterio |
|---|---|---|---|
| F6-1a | Tablas `alert` y `alert_seen`; job `signals.evaluate` que, sin regla activa, escribe para 30 y 60 días un registro `NO_SIGNAL` con motivo del enum cerrado | 2–3 | Sin regla aprobada el motivo es `NO_BACKTEST_APPROVED`; con FNC desactualizada, `STALE_DATA`; repetir el job el mismo día no duplica. |
| F6-2a | Zona de alertas en `/mercado` (RF-10): vigentes destacadas, historial de vencidas, «sin alertas vigentes», contador de nuevas por usuario, texto «estimación, no certeza»; ningún envío externo | 2–3 | E2E: la tarjeta muestra «Sin señal» sin flecha ni color de recomendación y con el motivo en español; marcar como vista baja el contador solo para ese usuario. |

**Total v1 (F0–F4, F5a, F6a): 67–102 pts ≈ 7 a 15 semanas.**

### Hito 2 (condicionado; 31–48 pts ≈ 3 a 7 semanas)

| ID | Tarea | Pts | Condición y criterio |
|---|---|---|---|
| F5-1 | `pnpm import:fnc-history <xlsx>` (hoja «1. Precio Interno Diario») con `source = fnc_history`; filas de fin de semana rellenadas por la FNC marcadas `filled = true` | 2–3 | **Solo con autorización escrita** (11 DEC-06). Correrlo dos veces no duplica; las filas `filled = true` se excluyen del backtest y de los promedios. |
| F5-2 | Calendarios de cosecha versionados (11 DEC-10) y sombreado con `ReferenceArea` | 2–3 | RF-02: editar un calendario cambia el sombreado y crea versión. |
| F5-3 | Noticias: job `capture.news` con GDELT DOC 2.0 (español e inglés) + RSS de 11 DEC-09; Google News registrado e inactivo (alineado con `05` P-11 y 11 DEC-09); marcadores agrupados por día y filtro por categoría (RF-03) | 5–8 | Una noticia del día X aparece en X; varias del mismo día forman un marcador con la lista; el filtro «clima» deja solo esa categoría; se guarda solo titular, enlace, fuente, idioma y fecha. |
| F6-b | Motor completo (sección 10): reglas, walk-forward con purga y embargo, Brier skill con bootstrap por bloques al 80 %, ≥ 24 eventos no solapados, calibración ≤ 15 puntos, resultado económico no peor que vender hoy; aprobación del Administrador | 12–20 | **Solo con histórico suficiente** (F5-1 o unos 2 años de captura propia). Serie sintética: ningún punto usa datos con `fetched_at` posterior a su corte; misma entrada → mismo `data_hash` y mismas métricas; una regla que falla una condición no puede pasar a `ACTIVE`. |
| F7-1 | Competencia por ingreso manual (11 DEC-08), cobertura «X de Y», desactualizado a 7 días | 4–6 | RF-07: un competidor sin dato muestra «sin dato disponible». |
| F7-2 | CSP en modo bloqueo (hoy `Content-Security-Policy-Report-Only` en `next.config.ts`) | 1–2 | Sin violaciones en consola en las pantallas del MVP antes del cambio. |
| F7-3 | Captura automática del PDF FNC (`unpdf` + parser sobre 5 fixtures), job `capture.fnc-pdf` | 3–5 | **Solo con autorización**. Con el PDF del 2026-11-30 extrae 2.130.000 y 268,20; el formulario manual queda como respaldo. |

---

## 8. Hitos

| Hito | Contenido | RF cubiertos | Duración (juicio) |
|---|---|---|---|
| Ruta mínima | F0 + F1 | RF-01; RF-09 (identidad y 403) | 4–7 semanas |
| **v1 MVP** | F0–F4, F5a, F6a | RF-01, RF-02 (sin cosechas), RF-04, RF-05, RF-08, RF-09, RF-10 | 7–15 semanas |
| **Hito 2** | F5-1 a F5-3, F6-b, F7 | RF-02 completo, RF-03, RF-06, RF-07 | +3–7 semanas; F5-1, F6-b y F7-3 dependen de la autorización FNC |

---

## 9. Jobs y tareas en segundo plano

Zona horaria de todos los cron: `America/Bogota`. Opciones de pg-boss usadas: `singletonKey`, `retryLimit`, `retryDelay`, `retryBackoff`, `deadLetter` y `schedule(name, cron, data, { tz })` (nombres según la documentación de pg-boss; se confirman en F0-3). Cada cola tiene su cola de muertos `<cola>.dead`, visible en la pantalla «Fuentes».

| Cola | Disparo | Clave de idempotencia | Reintentos | Persiste | Notas |
|---|---|---|---|---|---|
| `capture.trm` | cron `0 7 * * *` | `singletonKey = trm:<fecha>`; `INSERT … ON CONFLICT (valid_from) DO NOTHING` | `retryLimit 6`, `retryDelay 1800 s`, backoff | `trm_rate` por rango y `fetched_at` | No se expande por día (DEC-26). |
| `pricing.snapshot` | lo encola la inserción de una `quote` FNC o KC (formulario o PDF), en la misma transacción | `singletonKey = snapshot:<value_date>:<hash de versiones de quote>` | `retryLimit 3`, `retryDelay 60 s` | `pmp_result` con versiones de contrato, costos y cotizaciones | Si ya pasaron las 17:00, encola `band.publish`. |
| `band.publish` | cron `0 17 * * 1-5` y desde un `pricing.snapshot` tardío | `singletonKey = band:<value_date>`; `user_band` con `ON CONFLICT DO NOTHING` | `retryLimit 6`, `retryDelay 1800 s` mientras no haya snapshot del día | `user_band` estable para el día | Estructura incompleta → `status = NO_PRICE_TODAY`. Festivo → no publica y queda la del último día hábil. |
| `signals.evaluate` | cron `30 17 * * 1-5` | `alert` único por `(value_date, horizon_days, use)` | `retryLimit 3` | `alert` con motivo | v1: solo `NO_SIGNAL`. |
| `capture.fnc-pdf` | cron `30 18 * * 1-5`, **solo si `mode = pdf_auto`** | `singletonKey = fnc:<value_date>`; `quote` por `(indicator, value_date, version)` | `retryLimit 4`, `retryDelay 1800 s` (el «reintento de las 20:30» es este retry, no otro cron) | crudo en `raw_capture`; `quote` con `published_at` | 404 en festivo o fin de semana (tabla `holiday`) = **omitido**, no error. Hito 2. |
| `signals.backtest` | a demanda del Administrador | `singletonKey = backtest:<rule_id>:<rule_version>:<data_hash>` | `retryLimit 1` | `backtest_run` con fecha de corte, `data_hash`, versión de modelo y parámetros | Hito 2. |
| `capture.news` | cron `0 */6 * * *`; GDELT a 1 petición cada 5 s | `unique(dedupe_key)` = sha256 de la URL canónica (host en minúsculas, sin `utm_*`, sin fragmento ni barra final); sin URL: sha256 de título normalizado + fuente + fecha | `retryLimit 3` por fuente | `news_item` (titular, enlace, fuente, idioma, fecha) | Hito 2. |

**«Qué se sabía en cada fecha».** `quote.version` cuenta las correcciones de la fuente para el mismo `value_date` (la versión 1 no se modifica nunca); `fetched_at` dice cuándo se supo. El backtest, para una fecha de corte `t`, solo usa versiones con `fetched_at ≤ t`. Calendarios, festivos, catálogo, tabla FR, costos y contratos se versionan con `valid_from` (RNF-08).

La importación de Excel no usa la cola: es síncrona (≤ 5.000 filas, una transacción).

---

## 10. Alertas (resuelve I4)

**v1 (F6a).** Toda alerta es `NO_SIGNAL` con motivo de un enum cerrado: `NO_BACKTEST_APPROVED`, `DOES_NOT_BEAT_BASELINE`, `INSUFFICIENT_DATA`, `STALE_DATA`, `NEUTRAL_ZONE`. Horizontes 30 (por defecto) y 60 días. La frecuencia histórica del evento se muestra como contexto solo si hay datos suficientes, nunca como recomendación. Sin histórico autorizado, lo esperado en el arranque es «sin señal» (11 DEC-01).

**Hito 2 (F6-b).** Variable objetivo `FNC_CARGA_FR94`; evento `P(FNC(t+h) > FNC(t) × (1 + holdingCost(h)))`, con el costo de guardar de 11 DEC-01 (0 y aviso mientras esté vacío). Una regla pasa a `ACTIVE` solo si cumple las cuatro condiciones de 11 DEC-01, en walk-forward con purga y embargo de `h` días:
1. Brier skill frente a la frecuencia histórica > 0, y límite inferior del intervalo bootstrap por bloques al 80 % > 0.
2. Al menos 24 eventos no solapados en el periodo de prueba.
3. Calibración: en tramos de 10 puntos con ≥ 5 casos, |predicho − observado| ≤ 15 puntos.
4. Resultado económico en COP/carga, neto del costo de guardar, no peor que vender hoy.

Probabilidad entre 40 % y 60 % → `NEUTRAL_ZONE`. En el uso «cobertura» el texto es «riesgo de baja: considerar cubrir» y nunca recomienda abrir posición. Cambiar umbrales devuelve las reglas a `VALIDATED` (auditado).

Tablas:
- `signal_rule(id, version, name, horizon_days, use, params jsonb, status: DRAFT|VALIDATED|ACTIVE|RETIRED, approved_by, approved_at)`.
- `backtest_run(id, rule_id, rule_version, cutoff_date, data_hash, model_version, params jsonb, brier_skill, ci_low, events, max_calibration_gap, economic_result, passed, created_at)`.
- `backtest_evidence(run_id, fold, as_of, predicted, observed, value_at_t, value_at_t_plus_h)`.
- `alert(id, value_date, horizon_days, use, outcome: KEEP|SELL|DOWNSIDE_RISK|NO_SIGNAL, probability, no_signal_reason, base_rate, rule_id, backtest_run_id, valid_until, observed_result)`.
- `alert_seen(user_email, alert_id, seen_at)`.

---

## 11. Seguridad y roles

| Tema | Regla |
|---|---|
| Identidad | Cloudflare Access (OTP por correo). `proxy.ts` sin `matcher`: corre en toda petición. |
| Autorización | `app_user` (`ADMIN`, `USER` + marca `loads_daily_price`). No registrado o inactivo → 403 sin datos. Bootstrap con `BOOTSTRAP_ADMIN_EMAILS` solo si no hay `ADMIN`; se recomiendan 2 `ADMIN` (11 DEC-11). Alta por SQL documentado en v1 (DEC-29). |
| Datos sensibles | Salida por **lista blanca** de esquemas por rol (6.4); errores opacos para el Usuario; prueba F4-5 con valores canario. |
| Server Components | Llaman a los mismos casos de uso y a la misma función de proyección por rol; nunca pasan objetos de dominio completos como props a componentes cliente. |
| CSRF | `Sec-Fetch-Site`/`Origin` en toda escritura, incluida `multipart`. |
| Auditoría | `audit_log` para costos, contratos, configuración, usuarios, operaciones y cotizaciones manuales. |
| Origen | El servidor acepta tráfico solo desde Cloudflare (Tunnel o firewall con los rangos de Cloudflare). |

**Hallazgo sobre `CF_ACCESS_ENFORCE=off`** (leído en `src/lib/access-handler.ts`): `handleAccess` borra siempre el `x-access-email` entrante (`headers.delete(ACCESS_EMAIL_HEADER)`) **antes** de mirar el interruptor. Con `off`, la petición pasa sin correo, así que un `x-access-email` falsificado no llega al servidor. Si `context.ts` falla cerrado, la app responde 401 en todo, que es lo seguro. Riesgos que quedan:
1. Si `context.ts` usa `DEV_ACCESS_EMAIL` con una condición laxa (por ejemplo «no es producción»), `off` + esa variable da un Administrador anónimo. Regla: el respaldo solo aplica con `NODE_ENV === "development"` exacto, y F0-6 lo prueba con `NODE_ENV=production`.
2. En `development` y `test` sin configuración también pasa sin correo (`access-handler.ts`): mismo tratamiento.
3. Si el origen es alcanzable sin pasar por Cloudflare, `off` deja la app expuesta a cualquiera que llegue al puerto, aunque sin identidad (401). Mitigación: origen cerrado a Cloudflare.
4. Un JWT de token de servicio sin `email` pasa el proxy sin `x-access-email` y recibe 401 en la app (correcto).

---

## 12. Trazabilidad RF → tareas

| RF | Qué cubre | Tareas v1 | Tareas hito 2 |
|---|---|---|---|
| RF-01 | Tres indicadores, fecha, fuente, desactualizado, festivos | F1-5, F1-6, F1-7, F1-8 | F7-3 (PDF automático) |
| RF-02 | Historial, rango, comparación por año, promedio mensual, huecos | F1-8, F5-1a | F5-1 (histórico), F5-2 (cosechas) |
| RF-03 | Noticias en la gráfica, filtro por categoría, agrupación por día, español e inglés | — | F5-3 |
| RF-04 | Registro, importación `.xlsx`/`.csv`, errores, duplicados, permisos | F3-1 a F3-4 | — |
| RF-05 | PMP con 3 variantes (incluida `NAT_FIXED_PRICE`), versiones, banda | F4-1 a F4-4 | — |
| RF-06 | Alertas con probabilidad y backtest | F6-1a («sin señal») | F6-b |
| RF-07 | Competencia | — | F7-1 |
| RF-08 | CRUD de catálogo, conversiones, historial del factor | F2-1, F2-2 | — |
| RF-09 | Roles, 403, último `ADMIN`, sin fuga | F0-6, F1-4, F4-4, F4-5 | Pantalla de usuarios (opcional) |
| RF-10 | Alertas solo en el tablero, vistas, historial | F6-2a | — |

---

## 13. Riesgos

| # | Riesgo | Mitigación |
|---|---|---|
| R1 | La FNC no autoriza o no responde | Modo manual por defecto; hito 2 condicionado; las alertas dicen «sin señal». La revisión jurídica del ingreso manual la decide el cliente (11 DEC-06). |
| R2 | Errores de digitación en el formulario diario | Aviso > 5 %, versión por corrección, `entered_by`, marca de desactualizado. |
| R3 | Fuga de costos o margen al Usuario | Lista blanca por rol, errores opacos, prueba con valores canario (F4-5), E2E. Fuga residual aceptada por la rejilla S (±2,4 %, 11 DEC-05). |
| R4 | Las migraciones fallan en la imagen `standalone` | F0-2 lo prueba, con opción B de respaldo. |
| R5 | Drizzle con TypeScript 7 | F0-4; si falla, se fija la versión que funcione. |
| R6 | La poda (F1-1) rompe más de lo estimado | Rango 8–13 pts; commits por módulo con la suite verde en cada uno. |
| R7 | Costos Fairtrade de 2023 usados como reales | Marca «A VALIDAR» visible; sin comisión y margen no hay banda. |
| R8 | Servidor único | Backup diario a R2 y restauración ensayada en F1-9. |
| R9 | Un job pesado bloquea la web | Backtest a demanda y acotado; salida de escape: el mismo código en un contenedor `worker` con la misma imagen. |
| R10 | `CF_ACCESS_ENFORCE=off` combinado con `DEV_ACCESS_EMAIL` | Sección 11; prueba con `NODE_ENV=production` en F0-6. |
| R11 | `FNC(FR)` derivado difiere de la tabla FNC | Tolerancia 100 COP; se reemplaza por la tabla del día si se carga. |

---

## 14. Decisiones propias de este plan (DEC-19 en adelante)

| ID | Decisión | Alternativa descartada |
|---|---|---|
| DEC-19 | API con route handlers + zod + `defineEndpoint`; sin oRPC ni OpenAPI | oRPC (2.3) |
| DEC-20 | Migraciones fuera del arranque de Next: `scripts/migrate.mjs` con `pg_advisory_lock`; 1 réplica, stop-first | `migrate()` en `instrumentation.ts` (los SQL no están en la imagen y dos procesos migrarían a la vez) |
| DEC-21 | Importación `.xlsx` (`read-excel-file`) y `.csv` (`papaparse`); archivo de errores en CSV con `;` | Solo `.xlsx` (no cumple 11 DEC-07) |
| DEC-22 | `import_batch` con expiración de 30 minutos entre vista previa y confirmación | Reenviar el archivo al confirmar |
| DEC-23 | `FNC(FR)` derivado del precio FR 94 y la tabla FR (5.1) | Proporción lineal (11 DEC-03 la descarta) |
| DEC-24 | En variantes nacionales la pasilla es `ZERO` por defecto y `FNC_PRICE` es inválido | Permitirlo (doble conteo) |
| DEC-25 | decimal.js con precisión 34, `ROUND_HALF_UP`, redondeo solo al final | Redondear en cada paso |
| DEC-26 | TRM guardada por rango de vigencia; la serie diaria se arma en la consulta | Expandir por día (duplica y oculta la vigencia real) |
| DEC-27 | Instantánea del Usuario = `user_band` publicada a las 17:00 (o al llegar el dato, si es más tarde), inmutable el resto del día | Recalcular en cada consulta |
| DEC-28 | Asistente IA y onboarding con IA se borran del código (11 DEC-18 los desactiva; mantener código apagado cuesta más que recuperarlo de git) | Dejarlos detrás de `ia.habilitada = false` |
| DEC-29 | Alta de usuarios por SQL documentado en v1; pantalla en hito 2 si hace falta | Pantalla de usuarios en v1 |
| DEC-30 | El Usuario solo consulta FR de `frPublicados` (por defecto [94]) | FR libre (más consultas, más fuga) |
| DEC-31 | Pruebas de repositorio contra Postgres de servicio en CI; sin PGlite | PGlite (un segundo motor) |

---

## 15. Qué NO se hace

- Multiempresa, más de dos roles, contraseñas propias.
- oRPC, OpenAPI, `drizzle-zod`, `simple-statistics`, PGlite, dashboard de pg-boss.
- Asistente IA y onboarding con IA (código borrado).
- Captura automática de la FNC y carga de su histórico sin autorización escrita.
- Yahoo Finance, Stooq, Investing, TradingEconomics, FRED o Pink Sheet (11 DEC-06).
- Avisos por correo, WhatsApp, SMS o push (RF-10).
- Modelos de ML, sidecar Python, noticias como variable de la probabilidad.
- ERP, contabilidad, inventario, bodega o lotes.
- Fórmulas como expresiones libres (json-logic, CEL).
- Extracción automática de precios de competidores.
- Google News activo (queda registrado e inactivo, 11 DEC-09).
- Más de una réplica de la app.

---

## 16. Respuesta a la revisión

| Hallazgo | Cambio hecho o motivo del rechazo |
|---|---|
| B1 Numeración DEC | Hecho. DEC-01..18 son los de `11`; las propias empiezan en DEC-19 (sección 14); lo que solo el cliente puede dar está en la sección 17. |
| B2 FNC manual por defecto | Hecho. Formulario en F1-6 con aviso > 5 % y `entered_by`; `fncSourceSchema` con `refine` sobre `writtenAuthorization`; PDF automático en F7-3, condicionado; F5-1 condicionado; `pricing.snapshot` se encola al insertar la cotización; filas `filled = true` excluidas del backtest y de los promedios. |
| B3 PMP no construible | Hecho. Tres variantes, fijación de KC y TRM, pasilla, tabla FR, base = ingreso bruto, orden y redondeo (sección 5); tabla de pruebas 5.4 con 1.826.726, 1.920.819, 1.987.847 y 744,68 (comprobados con decimales exactos), unidades, arroba y saco de 70 kg solo para excelso. |
| B4 Vista del Usuario | Hecho. Entrada `{coffeeType, fr, price?}` sin contrato ni fecha; rejilla S = 50.000; semáforo contra `p`; contrato oculto; `user_band` estable desde las 17:00; sin banda si la estructura está incompleta; salida por lista blanca con `z.strictObject` por rol; prueba de múltiplos de S, claves sensibles y valores canario, errores incluidos; el Usuario recibe el estado `NO_PRICE_TODAY`, nunca `MISSING_INPUT`. |
| I1 Despliegue | Hecho como tareas F0-2 a F0-4: script de migración con advisory lock, copia de `drizzle/`, opción B de respaldo, 1 réplica stop-first, `serverExternalPackages`, guard `globalThis`, `env.ts` perezoso. |
| I2 oRPC | Hecho: se decide no usarlo (2.3), sin spike; se quitan `drizzle-zod`, `simple-statistics` y PGlite; Postgres de servicio en CI (F0-5); comprobación `Origin`/`Sec-Fetch-Site`, incluida `multipart` (F0-6). Matiz: el README de pg-boss sí anuncia PGlite como backend, así que «pg-boss no corre en PGlite» no se sostiene; PGlite se quita igual para tener un solo motor. |
| I3 Excel | Hecho: `.xlsx` + `.csv` con `papaparse` (DEC-21), `maxRows`/`maxMB` en el esquema, `import_batch` con expiración (DEC-22), CSV de errores descargable. |
| I4 Backtest | Hecho: criterio de cuatro condiciones de 11 DEC-01, horizontes 30/60, zona neutra, enum de motivos, purga y embargo; F6 partida en F6a (v1, «sin señal» en el tablero) y F6-b (hito 2, condicionado); tablas en la sección 10. |
| I5 Jobs | Hecho: sección 9 con clave, reintentos, dead letter y persistencia por job; el reintento de la tarde es un retry de pg-boss; festivos y frescura (F1-7); 404 en festivo = omitido; TRM por rango (DEC-26); clave de noticias; versionado de calendarios y catálogo. |
| I6 Trazabilidad | Hecho: sección 12; RF-10 en F6-2a; RF-02 por año, promedio mensual y huecos en F5-1a; RF-03 filtros y agrupación en F5-3; CRUD de catálogo en F2-1; `NAT_FIXED_PRICE` en F4-1; noticias GDELT + RSS en español e inglés, Google News inactivo. |
| I7 Simplicidad | Hecho: sin pantalla de usuarios en v1 (DEC-29); `app_user` y bootstrap en F1-4; `docs/deploy.md` y backup/restauración en F1-9; competencia, cosechas y noticias en el hito 2; poda de `ai`, `@ai-sdk/*`, `matter-js`, `@types/matter-js` y las claves de IA (DEC-28). |
| I8 Estimaciones | Hecho: rangos en puntos y semanas, F1 = 3–6 semanas, F1-1 = 8–13 pts, declaración de juicio, ruta mínima (1.1). |
| Menor: idioma | Hecho: código en inglés, UI en español (encabezado y 6.5). |
| Menor: `.brand()` y `z.flattenError` | Hecho (6.3). |
| Menor: contratos de admin separados | Hecho: `src/contracts/shared` y `src/contracts/admin`, con regla de capas. |
| Menor: «dos contenedores» | Hecho: aclarado en 3.1 (app + Postgres; Access y R2 son servicios gestionados). |
| Menor: orden de F0 | Hecho: F0-1 a F0-6 con orden explícito. |
| Revisar `CF_ACCESS_ENFORCE=off` | Hecho: sección 11 (el encabezado entrante se borra siempre; riesgos residuales listados). |

---

## 17. Lo que solo el cliente puede dar — esperados a futuro

**Estado (2026-11-30):** el cliente no entregará esta información hasta que el MVP esté terminado. Ninguno de estos insumos bloquea el desarrollo: el MVP se construye con los valores por defecto de `11` (configurables, marcados «a validar») y con estos puntos como **esperados a futuro**:

- La autorización escrita de la Federación.
- La comisión y el margen mínimo.
- La lista de usuarios con su rol.
- Las regiones de compra y los competidores.
- Un contrato real.
- Quién carga el precio cada día.

Mientras no lleguen: la banda del Usuario se muestra como «Pendiente de configuración» si faltan comisión o margen; los usuarios se dan de alta con `BOOTSTRAP_ADMIN_EMAILS`; el precio diario lo carga el Administrador; la fórmula del PMP lleva la marca «fórmula no validada con caso real».


| Insumo | Afecta | Referencia en `11` |
|---|---|---|
| Enviar desde su dominio el correo a la FNC y obtener la autorización escrita | F5-1, F6-b, F7-3 | DEC-06 |
| Revisión jurídica del ingreso manual frente a los términos de la FNC | Operación diaria | DEC-06 |
| % de comisiones y % de margen mínimo | Publicación de la banda del Usuario | DEC-04 |
| Lista de usuarios con rol y quién carga el precio diario (y a qué hora) | F1-4, F1-6 | DEC-11, DEC-06 |
| Regiones de compra y competidores directos | F5-2, F7-1 | DEC-08, DEC-10 |
| Un contrato real (aunque sea anonimizado) | Validar el PMP de punta a punta | DEC-02 |
| Opcionales: costo de financiación y almacenamiento; unidad de pago y precio propio de la pasilla; utilidad de S = 50.000 | Alertas, PMP | DEC-01, DEC-03, DEC-05 |

---

## 18. Verificado y no verificado

**Verificado el 2026-11-30:** versión, licencia y fecha de modificación en npm (`npm view`) de `drizzle-orm`, `drizzle-kit`, `pg`, `pg-boss` (Node ≥ 22.12), `unpdf`, `read-excel-file`, `papaparse`, `@types/papaparse`, `decimal.js` y `@orpc/*` 1.17.2; que el README de pg-boss anuncia dead letter, reintentos con backoff, adaptador de transacción para Drizzle y backend PGlite; contenido de `package.json`, `Dockerfile` (no copia `drizzle/`), `next.config.ts` (CSP en Report-Only, sin `serverExternalPackages`), `src/proxy.ts` y `src/lib/access-handler.ts`; el dataset TRM usado hoy (`mcec-87by`); la aritmética de la tabla 5.4.

**No verificado:**
- Los nombres exactos de las opciones de pg-boss 12 (`retryDelay`, `retryBackoff`, `deadLetter`, `tz`) y su migración interna con varios procesos (F0-3).
- Que el migrador de Drizzle quede disponible en la salida `standalone` con `outputFileTracingIncludes` (F0-2, con opción B).
- Drizzle 0.45 con TypeScript 7 (F0-4).
- La actividad en GitHub de `read-excel-file`, `papaparse` y `decimal.js`; solo se consultó npm.
- R2 Free como destino S3 de los backups de Dokploy.
- Que Dokploy permita fijar stop-first en aplicaciones (`update_config.order` de Swarm).
- Que unpdf extraiga el texto del PDF FNC en un orden útil (F7-3).
- El rendimiento de Recharts con ~6.000 puntos.
- La tolerancia de 100 COP de `FNC(FR)` frente a la tabla FNC completa.
- Las estimaciones en puntos y semanas (juicio).
- No se ejecutaron `pnpm test`, `lint`, `typecheck`, `build` ni la imagen Docker.

---

## Actualización 2026-12-01

Este plan es anterior a varias decisiones; ante conflicto manda el código y `odd/tasks/rediseno-ux-cafe.md`.

- La aplicación es multiempresa (no «una sola empresa») y tiene un asistente en un panel lateral (DEC-28 ya no aplica).
- Navegación: Precio máximo (entrada), Mercado (con Histórico y Estacionalidad), Operaciones, Competencia, Avisos y noticias y Configuración. `/historial`, `/resumen`, `/noticias` y `/asistente` redirigen.
- La captura de la FNC se enciende con `FEATURE_FNC_PDF` y trae también el historial desde 2003 (ver 11, actualización del 2026-12-01).
