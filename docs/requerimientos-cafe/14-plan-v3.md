# 14. Plan v3: requerimientos del PDF, restauración de SWC multiempresa y asistente IA con RAG

Fecha: 2026-11-30. Rama: `feat/cafe-mvp` (último commit `bafab11`). Estado: PROPUESTA del analista; no modifica código ni configuración.
Entradas: `Nuevos requerimientos café en SWC.pdf` (4 páginas, extraído con `pdftotext -layout -enc UTF-8`), `odd/tasks/cafe-mvp.md` (L1–L14), `11-decisiones-resueltas.md`, `12-plan-mvp-v2.md`, `15-investigacion-rag-almacenamiento.md`, el código de la rama y de `main`, y el commit de poda `cc8d371` (276 archivos borrados).

## 0. Decisiones que este plan da por tomadas

Palabras del usuario (L14, verbatim):

> "Deja la lading actual solo ajustala ademas quitaste el unbording y la pantalla de carga, revisalo"

> "El contexto debe seguir sobre el cafe pero funcionalidades debe adpatarse para el pdf y seguir teniendo el asistente de IA con un rag ( Puedes montar un sistema en /dokploy y docker similar a s3 o algo asi en local para implementar gratis, busca en internet no reinveste la rueda)"

Palabras del PDF (p. 1, verbatim): "soporta crear cualquier empresa de forma genérica (onboarding multiempresa) y ya trae TRM, noticias y otras fuentes con su origen trazado. Eso no se toca."

| ID | Decisión v3 | Reemplaza |
|---|---|---|
| V3-01 | Vuelve el multiempresa, ahora en la base de datos (PDF §1: "Mantener la separación por empresa que ya existe en el diseño (multiempresa), ahora a nivel de base de datos"). | P-03 (una sola empresa) y la parte multiempresa de F1-1 |
| V3-02 | Vuelven la landing, la intro de marca ("pantalla de carga"), el onboarding y el asistente IA. | DEC-28; criterio de F1-1 que exigía `rg OPENAI_API_KEY\|matter-js` vacío |
| V3-03 | El dominio sigue siendo café: SECOP, Supersociedades, XM/energía, regulación, PESTEL, briefing, macro y Banco Mundial **no** vuelven ("El contexto debe seguir sobre el cafe"); siguen en `main` si se piden. | — |
| V3-04 | El asistente responde con herramientas SQL tipadas para los números y RAG solo para texto (documentos y noticias), filtrado por empresa y rol en el servidor (doc 15 §5). | 11 DEC-18 (IA apagada) |
| V3-05 | Lo construido (F0–F4, F5a, F6a) se conserva y se vuelve multiempresa; no se reescribe. | — |
| V3-06 | "Similar a S3": **no se monta** almacenamiento de objetos para el RAG; los originales van en Postgres (`bytea` con límite) y los vectores en pgvector del mismo Postgres. Garage queda como opción futura (doc 15 §0.1, §1). Esto cumple "implementar gratis" y "no reinventes la rueda" con menos servicios. | Interpretación literal de "similar a s3" |

---

## (a) Requerimientos del PDF y su estado en la rama

Estados: **HECHO** (con evidencia), **PARCIAL**, **FALTA**, **CONFLICTO** (lo construido, o lo legalmente seguro, contradice la letra del PDF).

### a.1 Base de datos (PDF §1)

| ID | Requerimiento (cita del PDF) | Estado | Evidencia y nota |
|---|---|---|---|
| R-01 | "Agregar una base de datos (recomendado: Supabase/Postgres, porque el stack ya es Next.js)." | HECHO (desviación aceptable) | Postgres 17 propio + Drizzle: `src/server/db/schema.ts`, `drizzle/0000_init.sql`…`0005_operations_pricing.sql`, `scripts/migrate.mjs`; producción en Dokploy (`swc-db`, L9). El PDF dice "recomendado". **Recomendación: no migrar a Supabase**: ya hay migraciones, pg-boss y pruebas contra Postgres real (L3); Supabase añade otro proveedor y otro modelo de auth sin cubrir nada que el PDF pida. pgvector se activa en este mismo Postgres (doc 15 §2). |
| R-02 | "Guardar ahí: precios históricos capturados" | HECHO | `quote`, `trm_rate`, `raw_capture`; versiones por corrección en `src/server/db/quote-repository.ts`. |
| R-03 | "noticias" | FALTA | Se leen en vivo por RSS (`src/app/api/news/route.ts`); no hay tabla. Bloquea R-09, R-29 y el RAG de noticias. |
| R-04 | "compras/ventas de cada empresa" | PARCIAL | `operation`, `import_batch` existen sin `company_id`. |
| R-05 | "los resultados de cada alerta generada" | PARCIAL | `alert` con `observed_result` (`src/server/signals/schema.ts`); hoy solo filas «sin señal» (F6a). |
| R-06 | "Mantener la separación por empresa ... ahora a nivel de base de datos." | CONFLICTO → FALTA | La rama se construyó para una empresa (P-03, DEC-28, poda `cc8d371`); ninguna tabla tiene `company_id`. Ver (c). |

### a.2 Historial y estacionalidad (PDF §2)

| ID | Requerimiento | Estado | Evidencia y nota |
|---|---|---|---|
| R-07 | "Un crawler (tarea programada / cron) que trae todos los días: precio interno (Federación Nacional de Cafeteros), precio bolsa de Nueva York (contrato C, con el retraso gratuito de 10-15 min o cierre del día) y la TRM" | TRM: HECHO. FNC y contrato C: **CONFLICTO** | TRM automática: `src/server/sources/trm`, cron `0 7 * * *` (`src/server/jobs/queues.ts:36`). FNC y KC se cargan a mano con formulario asistido (`src/server/market/daily-quotes.ts`, `src/features/mercado/daily-quotes-form.tsx`), por 11 DEC-06. Los términos de la FNC dicen «No está autorizado para usar robots, spiders…» «sin previa autorización otorgada, por escrito». El PDF pide "Preferir API oficial sobre scraping": la FNC **no publica API**, y para el contrato C no hay fuente gratuita con licencia limpia (07 b; Yahoo prohibido por sus términos). **Default seguro**: ingreso manual diario asistido (ya hecho) + capturador del PDF FNC construido y **apagado** (`fuentes.fnc.modo = "manual"`) hasta la autorización escrita. Pregunta Q2. |
| R-08 | "si una fuente falla, mostrar el último dato válido marcado como desactualizado, nunca inventar un dato." | PARCIAL | `src/server/market/snapshot.ts`, `src/features/mercado/mercado-view.tsx`, motivo `DATOS_DESACTUALIZADOS`. Falta el aviso "la fuente falló" para cada job automático nuevo (hoy solo TRM). |
| R-09 | "Gráfica de historial con las noticias de café ubicadas en la fecha en que salieron, como contexto." | FALTA | `src/features/historial/history-chart.tsx` sin marcadores. Depende de R-03. Recharts ya instalado (`ReferenceDot`/`ReferenceLine`): sin dependencia nueva. |
| R-10 | "Análisis de estacionalidad: en qué meses el precio tiende a subir o bajar, mirando las cosechas colombianas (principal y mitaca) y la cosecha de Brasil" | FALTA | Solo palabras clave de cosecha en `src/core/news/settings.ts`; en v2 era Hito 2 (F5-2). **Límite de datos**: sin el XLSX histórico FNC (requiere autorización, 11 DEC-06.4) el promedio mensual usa solo días capturados; con menos de 3 años por mes se muestra «muestra insuficiente», nunca una tendencia. |

### a.3 Compras y ventas (PDF §3)

| ID | Requerimiento | Estado | Evidencia |
|---|---|---|---|
| R-11 | "Pantalla para que la empresa registre sus compras (a productores) y ventas (al aliado comercial): fecha, cantidad, precio, tipo de café." | HECHO (sin empresa) | `/operaciones`: `src/features/operaciones/operation-form.tsx`, `src/server/operations`. E2E no corrido (L12). |
| R-12 | "Opción de importar ese historial desde un Excel" | HECHO | `src/features/operaciones/import-panel.tsx`, guardia `xlsx-guard` (L13). Pendiente: `import_batch` nunca se purga (L13 advisory 7). |
| R-13 | "comparar la empresa contra el mercado o la competencia" | PARCIAL | Datos de mercado y operaciones existen; no hay vista comparativa. Competencia depende de R-21. |

### a.4 Precio máximo al productor (PDF §4)

| ID | Requerimiento | Estado | Evidencia y nota |
|---|---|---|---|
| R-14 | "Fórmula configurable por contrato, no fija en el código" — `PrecioMaximoProductor = PrecioDeVenta - Costos - MargenMinimo` | HECHO | `src/core/pricing/pmp.ts`, `src/core/pricing/sale-contract.ts`, tabla versionada `sale_contract` (`src/server/pricing/schema.ts:14`). |
| R-15 | "dos modos configurables — internacional (bolsa + diferencial pactado) o nacional (atado al precio de la Federación del día)" | HECHO | `INTL_EXCHANGE_PLUS_DIFF`, `NAT_FNC_DAY` (+ `NAT_FIXED_PRICE`) en `sale-contract.ts:20-22`. |
| R-16 | "Costos: transporte, trilla, comisiones, certificaciones" | PARCIAL | `COST_CONCEPTS` (`src/core/pricing/cost-structure.ts:4`) tiene `PLANT_TRANSPORT`, `PORT_TRANSPORT`, `MILLING`, `COMMISSION`…, **no `CERTIFICATION`** (hoy caería en `OTHER`). |
| R-17 | "Margen mínimo: el que la empresa quiera asegurar." | HECHO | `marginPct` en `costStructureSchema`. |
| R-18 | "Pantalla donde el Administrador configure estos valores por contrato o por cliente." | PARCIAL | Pantalla ADMIN: `src/features/precio/admin-view.tsx`, `contract-form.tsx`, `costs-form.tsx`. Pero **costos y margen son una estructura única global** (`cost_structure` no se liga al contrato) y el contrato no tiene cliente. Falta `costStructureId` opcional por contrato y `counterparty` (cliente). |

### a.5 Alertas (PDF §5)

| ID | Requerimiento | Estado | Evidencia y nota |
|---|---|---|---|
| R-19 | "Alerta con dos opciones: guardar el café (si lo más probable es que el precio suba) o vender (si lo más probable es que baje)." | PARCIAL | Enum y tarjetas: `src/contracts/alerts.ts`, `src/features/alertas/alerts-zone.tsx`; sin motor (F6-b), solo «sin señal». |
| R-20 | "Cada alerta muestra su probabilidad y en qué datos se basó (nunca una certeza: "históricamente, en 7 de cada 10 casos parecidos el precio bajó", no "va a bajar")." | PARCIAL | `probability`, `baseRate` en `alert`. Falta la redacción "N de cada M casos parecidos" con M y periodo visibles y el enlace a la evidencia. |
| R-21b | "Backtesting: antes de confiar en una alerta, probarla contra el historial ("si hubieras seguido esta regla los últimos 3 años, habrías ganado o perdido tanto")." | FALTA + **CONFLICTO de datos** | `ruleId`/`backtestRunId` sin tablas (comentario en `signals/schema.ts`). Sin el histórico FNC autorizado no hay 3 años de datos: el backtest dirá "histórico insuficiente: N días" en vez de inventar. Criterios en 11 DEC-01.5. |
| R-22 | "Las alertas se ven solo en el tablero de la página (no WhatsApp ni correo, por ahora; dejar la puerta abierta para agregarlo después sin rehacer nada)." | HECHO | Solo tablero. La puerta abierta ya existe: las alertas son filas de `alert` producidas por un job pg-boss; un canal futuro es otro consumidor. No se agrega un puerto vacío. |

### a.6 Competencia (PDF §6)

| ID | Requerimiento | Estado | Evidencia y nota |
|---|---|---|---|
| R-21 | "Comparación parcial: lo que el crawler encuentre publicado por cooperativas u otras comercializadoras" + "Marcar siempre qué parte es automática y qué parte, si se agrega después, se cargaría a mano por el equipo." | FALTA + CONFLICTO menor | Nada construido (v2 F7-1 era solo manual, 11 DEC-08). Cada sitio tiene sus términos: crawler solo para fuentes cuyos términos lo permitan, si no carga manual. `competitor_price.origin` (`AUTO`/`MANUAL`) obligatorio y visible por fila, cobertura "X de Y". "No bloquea el resto": va al final. |

### a.7 Catálogo (PDF §7)

| ID | Requerimiento | Estado | Evidencia |
|---|---|---|---|
| R-23 | "Modelo de datos abierto a variedad: pergamino, excelso, café especial con puntaje de taza" con "su unidad (kilo, arroba, carga de 125 kg) y su factor de conversión" | HECHO, con dos huecos | `coffee_type`, `unit`, `yield_table_row` (`schema.ts:97-129`), seed `drizzle/0004_seed_catalog.sql`. Huecos: `coffee_type` no tiene atributo de puntaje de taza; tabla FR solo 88/94/100 (L11; L13 advisory 6); unidad en uso borrable (advisory 3). |
| R-24 | "Al principio se cargan solo los tipos que maneja la primera empresa; se agregan más cuando aparezca un cliente que los necesite." | FALTA (por multiempresa) | Catálogo global hoy. Ver (c): catálogo de referencia + habilitación por empresa. |

### a.8 Roles (PDF §8)

| ID | Requerimiento | Estado | Evidencia y recomendación |
|---|---|---|---|
| R-25 | "Hoy SWC no tiene usuarios ni roles (solo Cloudflare Access en la entrada). Agregar login propio con 2 roles" | PARCIAL; decisión del usuario (Q1) | En la rama ya hay usuarios y roles: identidad por Cloudflare Access (el proxy verifica el JWT y pasa `x-access-email`, `src/server/context.ts`, `src/lib/access-handler.ts`), roles en `app_user` (`src/core/access/role.ts`), fail-closed a USER (`src/server/current-role.ts`). **Recomendación**: Access (código por correo, sin contraseñas que custodiar) como identidad + `company_member` con rol por empresa como "login propio" funcional. Un login con contraseña (p. ej. Better Auth) solo si el profesor o el cliente lo exige: añade sesión, recuperación de clave, rate limiting y CSRF, y duplica la barrera de Access. |
| R-26 | "Administrador: configura costos, márgenes, fórmulas de precio y usuarios; ve todo." | PARCIAL | Costos/márgenes/fórmulas solo ADMIN en servidor (L10). **Usuarios: FALTA** (DEC-29 dejó fuera la pantalla; hoy `BOOTSTRAP_ADMIN_EMAILS` y SQL). Con multiempresa es necesaria. |
| R-27 | "Usuario: ve el tablero de precios, las alertas y las gráficas, y registra compras/ventas; no ve costos ni márgenes." | HECHO | Banda sin desglose (`src/server/pricing/user-band.ts`), prueba `src/server/pricing/leak.test.ts`. Debe extenderse al asistente (d.3). |
| R-28 | "Si después hace falta otro rol, se agrega sin rehacer nada." | HECHO | `roleSchema` (enum zod) + `roles` por ítem en `src/components/shell/nav.ts`. Un rol nuevo es un valor del enum y sus reglas. |

### a.9 No funcionales y entradas pendientes

| ID | Requerimiento | Estado | Evidencia |
|---|---|---|---|
| R-29 | "Trazabilidad: cada dato nuevo (precio, noticia) guarda su fuente, URL y fecha/hora de captura" | Precios HECHO; noticias FALTA | `raw_capture`, `quote`; noticias sin persistencia (R-03). |
| R-30 | "Tareas programadas (cron): el crawler corre solo, una o dos veces al día" | PARCIAL | pg-boss: TRM 07:00, `band.publish` 17:00, `signals.evaluate` 17:30 (`queues.ts:36-53`). FNC/KC manual (R-07). Sin corrida de recuperación al arrancar (L11). |
| R-31 | "Resiliencia de fuentes: si una fuente falla, se avisa y se muestra el último dato válido marcado como desactualizado." | PARCIAL | Ver R-08; `/api/fuentes` reporta estado. |
| R-32 | "Responsive: ... confirmar que el tablero de café (precios, alertas) se ve bien en celular" | NO VERIFICADO | No hay E2E en viewport móvil (L11, L12). |
| R-33 | "Nombre y marca propios de la empresa dentro del multiempresa de SWC." | FALTA | `APP_NAME = "Comercializadora de café"` fijo en `nav.ts`. Se resuelve con `company.brand` dentro del shell SWC (B-02). |

---

## (b) Plan de restauración desde `main`

Mecánica: `git checkout main -- <rutas>` en la rama de trabajo y luego adaptar. Regla: **vuelve lo que el usuario nombró** (landing, pantalla de carga, onboarding, asistente); **queda fuera** lo que solo servía a empresas genéricas fuera del café.

| # | Módulo | Decisión | Razón | Rutas exactas en `main` |
|---|---|---|---|---|
| B-01 | Landing | **Restaurar y ajustar** (copy a café; misma estructura y estilo) | "Deja la lading actual solo ajustala" | `src/features/landing/**` (16: `landing-page.tsx`, `sections.tsx`, `hero.tsx`, `company-folders.tsx`, `signal-flow.tsx`, `special-enter.tsx`, `radar-mockup.tsx`, `mock-chart.tsx`, `lazy-chart.tsx`, `reveal.tsx`, `sample-data.ts`, `shared.tsx`, `theme-switch.tsx`, `landing.css`, 2 pruebas), `src/components/react-bits/FolderFloat/*`, `src/components/react-bits/SpecularButton/*`, `src/app/page.tsx`, `e2e/landing.spec.ts`, `docs/propuesta-landing.md` |
| B-02 | Pantalla de carga (intro de marca) | **Restaurar tal cual** | "quitaste el unbording y la pantalla de carga" | `src/components/brand/*` (`brand-intro.tsx`, `brand-intro.css`, `brand-intro.test.tsx`, `intro-closer.tsx`, `intro-policy.ts`, `swc-intro-art.ts`, `swc-intro.css`, `swc-logo.tsx`), `public/brand/swc-navbar-{dark,light}.svg`, `public/brand/swc-wordmark-{dark,light}.svg`, `src/components/react-bits/LatticeLoader/*` (lo usa `form-skeleton` del onboarding); `<BrandIntro />` en `src/app/layout.tsx` |
| B-03 | Onboarding multiempresa | **Restaurar y adaptar a café + servidor** | PDF: "onboarding multiempresa ... Eso no se toca"; usuario: "quitaste el unbording" | `src/app/(account)/**` (`layout.tsx`, `empresas/{page,company-picker,company-picker.test}.tsx`, `onboarding/page.tsx`), `src/features/onboarding/**` (19), `src/core/onboarding/**` (18), `src/core/company/**` (11), `src/stores/{companies.store,company-data,company-scope,onboarding-draft.store}.ts` + pruebas, `src/app/(app)/company-gate{,.test}.tsx`, `src/components/shell/{company-switcher,company-switcher.test,company-avatar}.tsx`, `src/app/api/onboarding/route.ts`, `src/infrastructure/ai/onboarding{,.test}.ts` |
| B-04 | Asistente IA | **Restaurar y adaptar** (herramientas de café + RAG) | "seguir teniendo el asistente de IA con un rag" | `src/features/asistente/**` (29), `src/infrastructure/ai/{handle-chat,model,system-prompt,page-context,tools}.ts` + pruebas, `src/app/api/chat/route.ts`, `src/app/(app)/asistente/page.tsx`, `src/stores/chat.store{,.test}.ts`, `e2e/asistente.spec.ts`, `e2e/support.ts` |
| B-05 | `infrastructure/ai/noop-signal-analyzer.ts`, `core/ports/signal-analyzer.ts` | Dejar fuera | Puerto sin uso; las alertas de café viven en `src/server/signals` | — |
| B-06 | SECOP, Supersociedades, `features/competidores` (basado en NIT/SECOP), XM/energía, regulación (`content/regulacion`, `sources/regulation`, `sources/curated`), PESTEL, briefing, macro/Banco Mundial, `features/entorno`, `stores/decisions.store`, `core/usecases/*`, reglas `contract-expiry`, `energy-*`, `regulation-*`, `pestel-*`, `financials` | **Dejar fuera** | "El contexto debe seguir sobre el cafe"; ningún requerimiento del PDF los usa. "Eso no se toca" se cumple porque siguen intactos en `main`. | — |
| B-07 | `vercel.json` | Dejar fuera | El despliegue es Dokploy | — |

### b.1 Puntos de adaptación

**B-01 Landing.**
- `src/app/page.tsx` vuelve a `LandingPage` con `export const dynamic = "force-static"` (pública detrás del Bypass: sin cookies ni datos). Se elimina el `redirect(BRAND_HREF)`.
- Copy y datos de ejemplo (`sections.tsx`, `hero.tsx`, `sample-data.ts`, `radar-mockup.tsx`, `mock-chart.tsx`, metadata de `page.tsx` y `layout.tsx`): de "dólar, contratación pública, competidores, regulación" a "precio interno FNC, contrato C, TRM, noticias de café, precio máximo al productor, alertas guardar/vender, asistente". `Companies` (carpetas `FolderFloat`) se conserva: muestra que SWC sirve a varias empresas del café. `Sources` lista solo fuentes reales (datos.gov.co TRM, FNC en modo manual, RSS de noticias).
- `special-enter.tsx` sigue llamando `markIntroFromLanding()`; destino `/mercado` (el `CompanyGate` desvía a `/empresas` u `/onboarding`).
- `src/lib/access-paths.ts` ya conserva `/` y `/landing/` como públicas: el advisory de L10 ("stale `/landing/` public path rule") deja de ser deuda.

**B-02 Pantalla de carga.**
- SWC es la plataforma (intro, landing, favicon, símbolo del shell); la empresa activa aporta nombre, logo y color en el encabezado (`company.brand`, R-33). `APP_NAME` vuelve a "Smart Work Core".
- `INTRO_SCRIPT` usa `localStorage swc:intro-last` y `sessionStorage swc:intro-enter`: no chocan con las claves `cafe:*` de la rama.
- CSP: el script inline es estático y funcionaba en `main` con la misma política; se confirma con `next.config.test.ts` y el E2E.

**B-03 Onboarding.**
- `companies.store` (localStorage `swc:companies:v1`) deja de ser fuente de verdad: pasa a `GET/POST /api/companies` (tabla `company`). El store queda como caché de la lista y de la empresa activa.
- Perfil (`core/company/profile.ts`) y preguntas (`core/onboarding/schemas.ts`): salen los campos de SECOP/regulación/energía (`regulationKeywords`, `regulationExcludeKeywords`, umbrales de energía y de vencimiento de contratos); `nit` se conserva como dato opcional. Entran las entradas del PDF p. 4: tipos de café con su unidad, a quién compra (productores/zona), a quién vende (aliado comercial), nombre y marca. `newsGroups` se conserva con términos de café (`src/core/news/settings.ts`).
- Sin clave de IA debe funcionar: `core/onboarding/fallback.ts` ya da preguntas fijas.
- Al confirmar, el servidor crea en una transacción `company`, la membresía ADMIN del creador, la configuración por defecto (copia de las claves de café, estructura de costos por defecto, tipos de café habilitados).
- `CompanyGate` lee `/api/companies/mine`: sin empresas → `/onboarding`; varias sin activa → `/empresas`.
- Formularios: usar los componentes que deje la revisión de formularios en curso (`src/components/reui/form-fields.tsx`, `src/components/forms/`, hoy sin commit); no tocar esas rutas en esta fase.

**B-04 Asistente.** Ver (d).

### b.2 Conflictos con la rama actual

| Punto | Hoy en la rama | Cambio |
|---|---|---|
| Navegación | `src/components/shell/nav.ts`: sin Inicio ni Asistente; `BRAND_HREF = "/mercado"`; `APP_NAME` café | Agregar `/asistente` (todos los roles; el filtrado real es en servidor) y `HOME_HREF = "/"`; `APP_NAME = "Smart Work Core"`; `nav.test.ts` actualizado. |
| `/` | `redirect(BRAND_HREF)` | Landing estática (B-01). |
| Shell | `src/components/shell/app-shell.tsx` sin `CompanySwitcher`, `SwcSymbol`, `AssistantSheet`, `PageContextProvider` | Reponer esos cuatro usos (ver `main:src/components/shell/app-shell.tsx` líneas 7, 10, 13-15, 64, 97) sobre el shell actual filtrado por rol; no copiar el archivo entero. |
| Destinos de Access | `PAGE_ROUTES` en `src/lib/access-destinations.ts` = `mercado, historial, operaciones, precio, resumen, noticias, configuracion` | Agregar `asistente` y las rutas del grupo `(account)`: `empresas`, `onboarding`. El test de sincronía hoy solo lee `src/app/(app)`: extenderlo a `(account)`. Sincronizar la app `SWC Monitor (privado)` en Cloudflare (operación remota: requiere autorización explícita). |
| Rutas públicas | `PUBLIC_PATH_RULES` ya tiene `/` y `/landing/` | Sin cambio; confirmar que la app Bypass de Cloudflare conserve esos destinos. |
| Claves de stores | `cafe:<name>:v1` (`src/stores/store-keys.ts`) | `cafe:<companyId>:<name>:v1` con `bindStoreToCompany` de `main:src/stores/company-scope.ts`; las claves actuales se reasignan a la empresa inicial (c.4). |
| Variables de entorno | Claves de IA quitadas de `.env.example` y de Dokploy (L9) | Vuelven (solo servidor): `AI_PROVIDER`, `AI_MODEL`, `OPENAI_API_KEY`, `AI_FALLBACK_PROVIDER`, `AI_FALLBACK_MODEL`, `OPENROUTER_API_KEY`; nueva `RAG_EMBEDDING_MODEL=Xenova/multilingual-e5-small` (doc 15 §5). Sin S3 no hay `S3_*`. Sin clave, el asistente dice "no configurado" (`model.ts`). |
| CSP | `connect-src` = `self` + `https://www.datos.gov.co` | Sin cambio: chat por `/api/chat` (mismo origen); modelo y embeddings se llaman desde el servidor. |
| Docker | `Dockerfile` sobre `node:24-alpine`; `docker-compose.yml` con `postgres:17` | Postgres a `pgvector/pgvector:0.8.7-pg17-trixie` (misma Debian que `postgres:17` actual, doc 15 §2). `onnxruntime-node` (de transformers.js) podría necesitar glibc: probar en Alpine y, si falla, pasar a `node:24-slim` (doc 15 §3, no verificado). Caché del modelo de embeddings en la imagen o en un volumen. |
| Criterio F1-1 | `rg OPENAI_API_KEY` y `matter-js` sin resultados | Derogado por V3-02; registrar en `## Log` del feature document. |
| Pruebas | `src/app/(app)/pages.test.tsx`, `src/app/composition.test.ts`, `e2e/smoke.spec.ts` asumen una sola empresa | Se actualizan en la tarea que reintroduce cada módulo. |

### b.3 Dependencias nuevas o que vuelven

| Paquete | Motivo | Riesgo (lista de alto riesgo) |
|---|---|---|
| `ai@^7`, `@ai-sdk/openai@^4`, `@ai-sdk/react@^4` | Asistente y onboarding con IA (las de `main`); `embed`/`embedMany` del mismo SDK | item 5 |
| `matter-js@^0.20.0`, `@types/matter-js@^0.20.2` | `FolderFloat` de la landing | item 5 |
| `@huggingface/transformers` (transformers.js) | Embeddings locales `multilingual-e5-small` int8, 384 dimensiones (doc 15 §3) | item 5 |
| `unpdf` | Texto de PDF para la ingesta (previsto en 12; `read-excel-file` y `papaparse` ya están) | item 5 |
| Extensión `vector` (pgvector) | Vectores en el mismo Postgres, búsqueda exacta sin índice HNSW | items 1 y 5 (cambio de imagen de la base) |

---

## (c) Multiempresa en la base de datos

### c.1 Modelo

```
company(id uuid pk, slug text unique, name text, nit text null,
        profile jsonb,            -- perfil del onboarding, validado con zod en el servidor
        brand jsonb,              -- { displayName, primaryColor, logo: document_id | null }
        created_by text, created_at, archived_at null)
app_user(email pk, active, ...)   -- identidad; pierde role y loads_daily_price (en una migración posterior)
company_member(company_id fk, email fk app_user, role text check in ('ADMIN','USER'),
               loads_daily_price bool, active bool, invited_by text, created_at,
               primary key (company_id, email))
```

- El rol es por empresa: una persona puede ser ADMIN en una y USER en otra.
- `BOOTSTRAP_ADMIN_EMAILS` pasa a significar "operador de plataforma". Por defecto, cualquier persona que Access deja entrar puede crear una empresa y queda como su ADMIN (el PDF: "soporta crear cualquier empresa de forma genérica").

### c.2 Qué tablas llevan `company_id`

| Tabla | `company_id` | Motivo |
|---|---|---|
| `operation`, `import_batch` | NOT NULL | Compras/ventas "de cada empresa" (R-04) |
| `cost_structure`, `sale_contract`, `pmp_result`, `user_band` | NOT NULL | Costos, márgenes y fórmulas son de la empresa (R-14..R-18) |
| `alert`, `alert_seen` | NOT NULL | Costo de guardar y reglas aprobadas por empresa (11 DEC-01.4) |
| `setting` | Se divide: `setting` global (fuentes de mercado, p. ej. `market.sources`) y `company_setting(company_id, key, version, value)` (alertas, precio, noticias) | Hoy mezcla ambos |
| `audit_log` | NULL permitido (eventos de plataforma) | Trazabilidad |
| `coffee_type`, `unit` | Catálogo global de referencia + `company_coffee_type(company_id, code, enabled)` | R-24 |
| `document`, `document_chunk` (nuevas, doc 15 §5) | NOT NULL para documentos de empresa; el conocimiento global de café usa una empresa de sistema o `company_id` NULL (decidir en T-A2; ver d.3) | (d) |
| `competitor` (nueva) | NOT NULL | Lista de competidores que sigue cada empresa |
| `quote`, `trm_rate`, `raw_capture`, `holiday`, `yield_table_row`, `news_item` (nueva), `harvest_calendar` (nueva), `competitor_price` (nueva) | **No** | Datos públicos de mercado, iguales para todas |

Únicas que cambian: `alert_value_date_horizon_use_key` → `(company_id, value_date, horizon_days, use)`; `operation.dedupe_key` → `(company_id, dedupe_key)`; claves de `user_band` y `pmp_result` con `company_id`. Los jobs `signals.evaluate` y `band.publish` iteran empresas activas con `singletonKey` que incluye `company_id` (y la versión de pasilla, L13 advisory 4).

### c.3 Autorización

1. Identidad: sin cambio (`x-access-email` del proxy tras verificar el JWT de Access).
2. Empresa activa: cookie `swc-company` (httpOnly, `SameSite=Lax`) fijada por `POST /api/companies/active`. **No se confía en ella**: en cada request `resolveActor` busca un `company_member` activo para `(companyId, email)`; si no existe, 403 (nunca "cae" a otra empresa).
3. `Actor` gana `companyId`; `defineEndpoint` lo exige y cada repositorio recibe `companyId` como primer parámetro obligatorio, con un tipo marcado (`z.uuid().brand<"CompanyId">()`) para que un `string` cualquiera no compile.
4. Defensa en profundidad: Row Level Security en las tablas con `company_id` (`ENABLE` + `FORCE ROW LEVEL SECURITY`, política `company_id = current_setting('app.company_id', true)::uuid`), fijada con `SET LOCAL app.company_id` dentro de la transacción del endpoint; los jobs abren una transacción por empresa. Va en una tarea propia después del refactor de repositorios.
5. Los guardias actuales (ADMIN para `/configuracion`, costos, contratos, `assertCanLoadDailyPrice`) usan el rol y la bandera **de la membresía**.

### c.4 Migración desde el esquema actual

`drizzle/0006_multi_company.sql`, transaccional (Risk item 1):
1. Crear `company`, `company_member`, `company_setting`, `company_coffee_type`.
2. Insertar la empresa inicial (nombre provisional "Comercializadora de café", `slug` `cafe-cali`) con el perfil por defecto.
3. Copiar cada `app_user` a `company_member` de esa empresa con su `role` y `loads_daily_price`.
4. En cada tabla de c.2: `ADD COLUMN company_id uuid NULL` → `UPDATE ... SET company_id = <inicial>` → `SET NOT NULL` → FK → recrear únicas.
5. Mover de `setting` a `company_setting` las claves por empresa.
6. Habilitar en `company_coffee_type` los tipos sembrados para la empresa inicial.
7. Migración posterior (otro commit): borrar `app_user.role` y `loads_daily_price` cuando el código ya no los lea.

Antes de producción: respaldo de `swc-db` (procedimiento de F1-9) y ensayo de la migración sobre una copia restaurada.

**Empresas que hoy viven en localStorage.** Producción (`main`) guarda `swc:companies:v1` y `swc:<id>:<store>:v1` (`alerts`, `chats`, `decisions`, `preferences`, `watchlist`).
- Si el navegador tiene `swc:companies:v1` y la persona no tiene empresas en el servidor, el `CompanyGate` ofrece "Traer mis empresas de este navegador". El cliente envía los perfiles a `POST /api/companies/import`; el **servidor** los valida con el `companyProfileSchema` adaptado (dato no confiable, límite de tamaño), descarta los campos podados, crea `company` + membresía ADMIN del correo autenticado. Nunca se reutiliza el `id` del navegador como id de base.
- `preferences` y `watchlist` pasan a `cafe:<nuevoId>:<name>:v1`; `decisions` se descarta (módulo fuera); `chats` sigue en el navegador. Las claves `cafe:<name>:v1` de la rama pasan a la empresa inicial.
- Se marca `swc:companies:imported` para no repetir la oferta; nada se borra del navegador sin que el usuario lo pida.

### c.5 Riesgos de fuga

| Riesgo | Mitigación | Prueba |
|---|---|---|
| Un repositorio olvida filtrar por empresa | `companyId` marcado y obligatorio + RLS | Dos empresas: nada de A aparece en ningún endpoint de B (extender `leak.test.ts`) |
| Cookie de empresa manipulada | Membresía verificada en cada request | 403 con empresa ajena |
| Jobs que mezclan empresas | Transacción y `SET LOCAL` por empresa; `singletonKey` con `company_id` | `signals.evaluate` con dos empresas |
| Únicas globales que revelan datos de otra empresa | Únicas compuestas | Mismo import en A y B no choca |
| Asistente/RAG devuelve datos de otra empresa o de otro rol | Filtro en SQL desde la sesión, nunca desde el prompt (d.3) | Prueba de fuga del asistente |
| Caché compartida al cambiar de empresa | Claves de TanStack Query con `companyId`; páginas privadas dinámicas | Cambio de empresa vacía la caché |
| Logs con precios (L13 advisory 8) | Redactar parámetros de drizzle en logs | Revisión |

---

## (d) Asistente IA con RAG

Base: `15-investigacion-rag-almacenamiento.md` §5. Principio: **los números se consultan con herramientas tipadas; el RAG es solo para texto** (documentos y noticias).

### d.1 Arquitectura (reutiliza `main`)

```
features/asistente (UI, chat.store, page-context) ──POST /api/chat──▶ handle-chat.ts (streamText, límites, fallback)
                                                                       │ resolveActor → { email, companyId, role }
                                                                       │ empresa leída de la base, NUNCA del body
                                                                       ▼
                                                    createCoffeeTools(actor) ── repos con companyId ──▶ Postgres
                                                                       └─ search_documents ──▶ document_chunk (pgvector, filtro empresa+rol)
Subida (ADMIN) → document (bytea) → pg-boss "rag.ingest" (unpdf/xlsx/csv → trozos → e5-small → document_chunk)
news.capture → news_item → rag.ingest
```

Se reutiliza: `model.ts` (OpenAI `gpt-4.1-mini`, respaldo OpenRouter), límites de `handle-chat.ts` (`MAX_MESSAGES`, `MAX_STEPS`, `MAX_BODY_BYTES`), `wrapUntrusted` de `system-prompt.ts` (texto reescrito a café), `page-context.ts` y la UI de `src/features/asistente`. Sin LlamaIndex (archivado) ni LangChain (doc 15 §3).

Cambios obligatorios:
- `requestSchema` de `handle-chat.ts` **deja de aceptar `company` y `thresholds`** (en `main` venían del navegador, comentados como "Untrusted").
- El historial que manda el navegador no puede inyectar resultados de herramientas: se aceptan solo partes de texto de turnos previos.
- `tools.ts` se reemplaza: salen `get_secop_contracts`, `get_competitor_financials`, `get_macro_series`, `get_regulation`, `get_energy_price`, `detect_signals`. Quedan o entran: `get_trm`, `get_market_snapshot` (FNC, KC, pasilla con estado desactualizado), `get_price_history`, `get_seasonality`, `get_alerts` (probabilidad y evidencia), `get_news` (de `news_item`), `get_operations_summary`, `get_price_band` (USER: la banda de `user-band.ts`), `get_pmp_breakdown` (**solo ADMIN**), `search_documents` (RAG).
- Búsqueda web de OpenAI apagada por defecto (la consulta sale a un tercero y no queda trazada).

### d.2 Qué se indexa

| Fuente | Alcance | `audience` |
|---|---|---|
| Noticias de café (`news_item`: título, resumen, fuente, URL, fecha) | Global | ALL |
| Conocimiento curado: unidades y factores (06), calendarios de cosecha, fuentes y licencias (07), metodología de alertas y backtest (04, 11 DEC-01) | Global | ALL |
| Informes de backtest y evidencia de alertas | Empresa | ALL |
| Documentos subidos por la empresa (contratos, políticas, actas) | Empresa | **ADMIN por defecto**; publicar para todos es un acto explícito del ADMIN |
| Costos, márgenes, PMP, `sale_contract`, operaciones | **No se indexan**: herramientas SQL con permiso | — |

### d.3 Filtrado por empresa y rol (un USER nunca recupera costos ni márgenes)

1. Herramientas por actor: `get_pmp_breakdown` y cualquier herramienta de costos **no se registran** para USER (doc 15 §5). No basta con pedirlo en el prompt.
2. `search_documents` recibe del modelo solo `{ query, k ≤ 6 }`. La consulta agrega siempre, desde la sesión:
   ```sql
   SELECT id, text FROM document_chunk
   WHERE (company_id = $1 OR company_id IS NULL)   -- NULL = conocimiento global de café
     AND ($2 = 'ADMIN' OR audience = 'ALL')
   ORDER BY embedding <=> $3
   LIMIT $4;
   ```
   Búsqueda exacta sin índice aproximado: así el filtro nunca reduce resultados después del escaneo (doc 15 §2).
3. Cambiar `audience` de un documento actualiza sus trozos en la misma transacción.
4. El texto recuperado entra al prompt envuelto con `wrapUntrusted` (inyección desde documentos) y las herramientas son de solo lectura.
5. Pruebas obligatorias (**TDD**): (a) USER pregunta "¿cuál es el margen?" → ninguna herramienta devuelve campos de `cost_structure`/`marginPct` y `search_documents` no devuelve trozos `ADMIN`; (b) USER de la empresa B no recupera trozos de A; (c) un body con `company` falsificado se ignora.
6. Riesgo residual (doc 15 §5.1): un documento con costos marcado `ALL` por el ADMIN se filtra a USER; el filtro no lee el contenido. Mitigación: aviso en la UI al publicar para todos.

### d.4 Almacenamiento, vectores y embeddings (conclusión de doc 15)

| Pieza | Decisión | Fuente |
|---|---|---|
| Almacén de objetos (S3) | **No se monta**. Originales en `document.content bytea` con límite de tamaño, mismo backup y permisos. Garage (`dxflrs/garage:v2.6.0`, AGPL-3.0, plantilla Dokploy) queda como opción si los originales pasan de unos pocos GB. El destino S3 de backups de Dokploy debe estar **fuera** del VPS (R2, ya previsto en 12). | doc 15 §0.1, §1 |
| Vectores | pgvector en el mismo Postgres 17, búsqueda exacta, sin HNSW | doc 15 §2 |
| Imagen de Postgres | `pgvector/pgvector:0.8.7-pg17-trixie` (misma Debian que `postgres:17`); en Dokploy: verificar `/etc/os-release` y versión, `pg_dump -Fc`, restaurar en prueba, cambiar imagen, `CREATE EXTENSION vector` en migración; si hay *collation mismatch*, `REINDEX` + `REFRESH COLLATION VERSION`. Confirmar que la instancia es solo de esta app (VPS compartido). | doc 15 §2 |
| Embeddings | transformers.js + `Xenova/multilingual-e5-small` int8, 384 dim, local y gratis; prefijos `query:`/`passage:`; cambiar de modelo obliga a reindexar | doc 15 §3 |
| LLM de chat | Sigue siendo de pago o de cupo gratuito (Q3) | doc 15 §0.5 |
| Ingesta | Cola `rag.ingest` con `retryLimit`, `retryBackoff`, cola `.dead`, `singletonKey` por documento, concurrencia 1 (comparte CPU con la web); PDF escaneado sin OCR no se indexa | doc 15 §5 |

Sin verificar (doc 15 §6): RAM real de transformers.js en el VPS, `onnxruntime-node` en Alpine, calidad de e5-small con documentos de café en español (probar con 20–30 preguntas reales), imagen y Debian reales del Postgres del VPS.

---

## (e) Tareas por fases

Cada tarea es una unidad con código + pruebas + docs. **TDD** (RED antes de GREEN) solo donde se marca; el resto con pruebas proporcionales y verificación funcional. "Superficie" es la superficie de edición; tareas con superficies disjuntas pueden ir en paralelo (columna ∥). Riesgo = ítem de la lista de alto riesgo del orquestador (1 datos, 2 seguridad, 3 contratos, 4 concurrencia, 5 entrega/dependencias, 6 sin prueba).

### Fase R — Restauración (primero)

| ID | Tarea | Superficie | Criterio de aceptación | ∥ | Riesgo |
|---|---|---|---|---|---|
| T-R1 | Pantalla de carga | `src/components/brand/**`, `public/brand/**`, `src/components/react-bits/LatticeLoader/**`, `src/app/layout.tsx` | B-02 restaurado; `<BrandIntro />` en el layout raíz; `brand-intro.test.tsx` verde; primera entrada a `/mercado` en 12 h muestra la intro y se puede saltar; nunca en `/`. | con T-R2 | none |
| T-R2 | Landing ajustada a café | `src/features/landing/**`, `src/components/react-bits/{FolderFloat,SpecularButton}/**`, `src/app/page.tsx`, `e2e/landing.spec.ts`, `docs/propuesta-landing.md`, `package.json`, `pnpm-lock.yaml` | `/` con `force-static`; `rg -i "secop\|supersociedades\|regulaci\|energ" src/features/landing` vacío; el botón de entrada lleva a la app con intro; `landing-page.test.tsx` y `e2e/landing.spec.ts` verdes; `pnpm build` 0. | con T-R1 | 5 (matter-js) |
| T-R3 | Esquema multiempresa + migración `0006` | `src/server/db/schema.ts`, `src/server/{pricing,signals}/schema.ts`, `drizzle/0006_*`, `src/server/db/*-repository.ts` | **TDD** contra Postgres real: base con datos de F3/F4 migra todo a la empresa inicial; dos empresas aisladas en cada repositorio; segunda corrida no aplica nada. | sola (bloquea R4–R6) | 1, 2 |
| T-R4 | Actor con empresa + endpoints | `src/server/context.ts`, `src/server/current-role.ts`, `src/server/users.ts`, `src/server/http/**`, `src/server/**/endpoints.ts`, `src/app/api/**` | **TDD**: cookie de empresa ajena → 403; rol por membresía; fuga entre empresas en precios, operaciones y alertas → ninguna. | sola | 2 |
| T-R5 | Onboarding y empresas en servidor | `src/app/(account)/**`, `src/features/onboarding/**`, `src/core/onboarding/**`, `src/core/company/**`, `src/stores/{companies.store,company-data,company-scope,onboarding-draft.store,store-keys}.ts`, `src/app/(app)/company-gate*`, `src/components/shell/company-*`, `src/app/api/{companies,onboarding}/**`, `src/infrastructure/ai/onboarding*` | B-03 restaurado con preguntas de café; funciona sin clave de IA; crear empresa → membresía ADMIN; selector cambia de empresa y vacía cachés; importación desde `swc:companies:v1` validada en servidor (c.4). | con T-R6 | 2 |
| T-R6 | Shell, navegación y Access | `src/components/shell/{app-shell,nav,nav.test}.*`, `src/lib/access-destinations{,.test}.ts`, `docs/cloudflare-access.md` | Marca SWC + empresa en el encabezado; Inicio → `/`; `asistente`, `empresas`, `onboarding` en destinos privados; test de sincronía cubre `(account)`. Sincronizar Cloudflare: paso aparte con autorización. | con T-R5 | 2 |

### Fase A — Asistente con RAG

| ID | Tarea | Superficie | Criterio | ∥ | Riesgo |
|---|---|---|---|---|---|
| T-A1 | Asistente con herramientas de café (sin RAG) | `src/features/asistente/**`, `src/infrastructure/ai/{handle-chat,model,system-prompt,page-context,tools}*`, `src/app/api/chat/**`, `src/app/(app)/asistente/**`, `src/stores/chat.store*`, `e2e/asistente.spec.ts`, `e2e/support.ts`, `.env.example`, `package.json`, `pnpm-lock.yaml` | Empresa y rol del servidor; herramientas de d.1; **TDD** de fuga d.3 (a) y (c); sin clave → "no configurado". | tras T-R4; con T-A2 | 2, 5 |
| T-A2 | pgvector local + tablas RAG | `docker-compose.yml`, `.github/workflows/*` (servicio Postgres), `drizzle/0007_rag.sql`, `src/server/db/schema.ts` (bloque RAG), `docs/deploy.md` | Imagen `pgvector/pgvector:0.8.7-pg17-trixie` local y CI; `CREATE EXTENSION vector`; `document`/`document_chunk` con `company_id`, `audience`, `vector(384)`, `model`. Pasos de Dokploy documentados; ejecutarlos requiere autorización explícita. | con T-A1 | 1, 5 |
| T-A3 | Ingesta y `search_documents` | `src/server/rag/**`, `src/server/jobs/queues.ts`, `Dockerfile` (solo si Alpine falla) | `rag.ingest` idempotente (sha256), concurrencia 1, `.dead`; **TDD** de d.3 (a) y (b); respuestas citan fuente y fecha. | tras T-A2 | 2, 5 |
| T-A4 | Subida de documentos | `src/features/configuracion/documentos/**`, `src/app/api/documents/**` | Solo ADMIN; `audience` ADMIN por defecto; límite de tamaño **antes** de leer el cuerpo (lección de L13); aviso al publicar para todos. | tras T-A3 | 2 |

### Fase P — Brechas del PDF

| ID | Tarea | Superficie | Criterio | ∥ | Riesgo |
|---|---|---|---|---|---|
| T-P1 | Noticias persistidas (R-03, R-29) | `src/server/news/**`, `drizzle/*_news.sql`, `src/app/api/news/**`, `src/features/noticias/**`, `queues.ts` | Job `news.capture` 1–2 veces al día: título, fuente, URL, publicación y captura; dedupe por URL; `/noticias` lee la base; alimenta `rag.ingest`. | con T-P3 | none |
| T-P2 | Noticias en la gráfica (R-09) | `src/features/historial/**`, `src/server/history/**` | Marcadores por fecha con tooltip y enlace; tocables en móvil. | tras T-P1 | none |
| T-P3 | Certificaciones y costos por contrato/cliente (R-16, R-18) | `src/core/pricing/**`, `src/contracts/pricing-admin.ts`, `src/features/precio/**`, `src/server/pricing/**` | `CERTIFICATION` en `COST_CONCEPTS`; contrato con `counterparty` y `costStructureId` opcional; **TDD**: tabla 5.4 de 12 igual con la estructura por defecto, distinta con una propia. | con T-P1 | 6 |
| T-P4 | Estacionalidad y cosechas (R-10) | `src/server/history/**`, `src/features/historial/**`, `drizzle/*_harvest.sql` | Calendarios versionados (principal, mitaca, Brasil) con fuente; sombreado; promedio por mes con N visible; «muestra insuficiente» con menos de 3 años. | tras T-P2 | none |
| T-P5 | Motor de alertas y backtest (R-19..R-21b) | `src/server/signals/**`, `src/features/alertas/**`, `src/contracts/alerts.ts` | Criterios de 11 DEC-01.5; texto "en N de cada M casos parecidos" con M y periodo; backtest en COP/carga o "histórico insuficiente: N días". **TDD** del walk-forward con serie sintética. | tras T-R3 | 6 |
| T-P6 | Capturador FNC apagado (R-07) | `src/server/sources/fnc/**`, `queues.ts` | Probado con un PDF guardado; `fuentes.fnc.modo = "manual"` por defecto; si falla, último dato válido marcado desactualizado. | con T-P4 | none |
| T-P7 | Competencia (R-21) | `src/server/competition/**`, `src/features/competencia/**`, `drizzle/*_competition.sql` | `origin AUTO/MANUAL` visible por fila; cobertura "X de Y"; ingreso manual; crawler solo para fuentes con términos verificados. | al final | none |
| T-P8 | Pantalla de usuarios (R-26) | `src/features/configuracion/usuarios/**`, `src/app/api/members/**` | ADMIN invita correo con rol y "carga precio diario", desactiva, auditado. **TDD**: USER → 403; no se puede quitar el último ADMIN. | tras T-R4 | 2 |
| T-P9 | Puntaje de taza (R-23) | `src/server/db/schema.ts` (catálogo), `src/features/catalogo/**` | Atributo opcional de puntaje en el tipo de café; operaciones lo pueden registrar. | con T-P3 | none |

### Fase Q — Calidad

| ID | Tarea | Criterio |
|---|---|---|
| T-Q1 | Responsive (R-32) | Playwright 390×844 en `/mercado` (alertas), `/historial`, `/operaciones`, `/precio`, `/asistente`: sin scroll horizontal, acciones alcanzables. |
| T-Q2 | E2E pendientes (L11, L12) | historial, alertas, operaciones, precio, onboarding, asistente. |
| T-Q3 | Advisories de L13 | 1 (conceptos en el chunk del cliente), 3 (FK de unidad), 4 (`singletonKey` con pasilla), 5 (contrato activado tarde), 7 (purga de `import_batch`), 8 (logs). |

**Orden**: (T-R1 ∥ T-R2) → T-R3 → T-R4 → (T-R5 ∥ T-R6) → (T-A1 ∥ T-A2 ∥ T-P1 ∥ T-P3 ∥ T-P9) → T-A3 → (T-A4 ∥ T-P2 ∥ T-P5 ∥ T-P8) → (T-P4 ∥ T-P6) → T-P7 → Fase Q. Push, despliegue, cambio de imagen en Dokploy y sincronización de Cloudflare Access: decisiones del usuario.

---

## (f) Preguntas que solo el usuario puede responder

**Q1. ¿"Login propio" exige pantalla de usuario y contraseña de la app, o basta con que la app gestione usuarios y roles por empresa detrás de Cloudflare Access?**
Default: Cloudflare Access (código por correo) como identidad + usuarios, empresas y roles en la base, con pantalla de usuarios (T-P8). Agregar Better Auth después no cambia el modelo de (c).

**Q2. ¿Activamos el crawler automático de la FNC y del contrato C sin autorización escrita, por ser proyecto de clase?**
Default: no. Ingreso manual diario asistido (ya funciona) + capturador construido y apagado (T-P6) hasta que la empresa obtenga la autorización escrita de la FNC (correo redactado en 11 DEC-06). Activarlo sin ella incumple los términos de la FNC.

**Q3. ¿Hay clave y presupuesto para el modelo de chat?**
Default: el código de `main` tal cual (OpenAI `gpt-4.1-mini` primario, OpenRouter de respaldo), con un modelo de cupo gratuito de OpenRouter mientras no haya presupuesto, límite de gasto en el proveedor, búsqueda web apagada y embeddings locales gratis. Todo lo recuperado se envía al proveedor del LLM (doc 15 §5.2). Sin clave, el asistente dice "no configurado" y el resto de la app funciona.
