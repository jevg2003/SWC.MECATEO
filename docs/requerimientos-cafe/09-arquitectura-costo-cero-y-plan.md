# Arquitectura de costo cero y plan de migración al producto café

Estado: **propuesta para discusión**. Fecha: 2026-11-30. Método: lectura del repo sin cambiar código y consulta web.
Base: `01` a `05` de esta carpeta. Restricción: MVP de costo cero (P-08), una empresa (P-03), menos de 10 usuarios (P-12), Cloudflare Access para iniciar sesión, roles Administrador y Usuario.

Convención: toda cifra de un plan gratuito lleva su URL. **Todas las URL se consultaron el 2026-11-30.** Lo que no se pudo confirmar está en la sección 7.

---

## 1. Cómo despliega hoy el repo y qué impide agregar backend

### 1.1 Despliegue actual

| Pieza | Evidencia | Qué hace |
|---|---|---|
| Vercel | `vercel.json:1-9` (`framework: nextjs`, deploy automático de `main`), `docs/deploy.md` (sección «Vercel») | Despliegue activo. `/api/chat` declara `maxDuration = 60`. |
| Contenedor | `Dockerfile:1-38` (Node 24 alpine, multi-etapa, `NEXT_OUTPUT=standalone`, usuario `node`), `next.config.ts` (`output: "standalone"` solo si `NEXT_OUTPUT=standalone`) | Camino alterno «para producción de la empresa». No lo usa Vercel. |
| Cloudflare Access | `src/proxy.ts:1-19` (sin `matcher`, corre en todas las peticiones, runtime Node), `src/lib/access-handler.ts`, `src/lib/access-jwt.ts` (valida RS256 con `jose`), `docs/cloudflare-access.md` | La app valida el JWT porque `*.vercel.app` se salta Cloudflare. Falla cerrada (503) si faltan `CF_ACCESS_TEAM_DOMAIN`/`CF_ACCESS_AUD`. Inyecta `x-access-email`. |
| CI | `.github/workflows/ci.yml` | lint, typecheck, test, build. No despliega. |
| Wrangler / OpenNext | No existen `wrangler.*` ni `open-next.config.*` ni dependencia `@opennextjs/cloudflare` en `package.json`. | La app **no** corre hoy en Cloudflare Workers; Cloudflare solo está delante como Access. |

### 1.2 Qué impide agregar backend hoy

1. **No hay persistencia en servidor.** `docs/deploy.md` (primer párrafo): «No necesita base de datos: todo lo que guarda el usuario vive en su navegador». `package.json` no tiene driver de BD ni ORM. Los stores Zustand persisten en `localStorage` (`03-brecha-repo.md`, riesgo 1).
2. **El servidor es solo un proxy sin estado** (`docs/deploy.md`): noticias, regulación, energía y la clave de IA. La TRM se consulta desde el navegador (`next.config.ts`, `BROWSER_CONNECT_ORIGINS` incluye `www.datos.gov.co`).
3. **No hay tareas programadas**: ningún `crons` en `vercel.json`, ningún job en CI.
4. **Identidad sin autorización**: el email llega en `x-access-email`, pero ningún caso de uso lo consume ni existe tabla de roles (`03-brecha-repo.md`, req. 9).
5. **El plan de Vercel gratuito no admite uso comercial.** Términos de Vercel, sección 4: «You shall only use the Services under a Hobby plan for your personal or non-commercial use.» (https://vercel.com/legal/terms). Una herramienta interna de una comercializadora es uso comercial (interpretación; ver sección 7). Seguir en Vercel con costo cero no es una base legítima para el producto.
6. **El dominio y los stores son multiempresa** (`company-gate`, `CompanySwitcher`, claves `swc:<id>:…`), lo que P-03 descarta.
7. **El asistente de IA usa proveedores de pago** (`.env.example`: OpenAI / OpenRouter con clave). Choca con «costo cero» salvo que se use un cupo gratuito (sección 2.6).

Lo que sí ayuda: `src/core` es puro y probado por `src/core/architecture.test.ts`; los puertos (`src/core/ports/source-adapter.ts`, `clock.ts`, `logger.ts`) permiten añadir repositorios sin tocar el dominio; el `Dockerfile` standalone ya existe.

---

## 2. Opciones de arquitectura de costo cero

### 2.1 Límites gratuitos verificados

| Servicio | Límite gratuito citado | Fuente |
|---|---|---|
| Cloudflare Workers | «100,000 per day» peticiones; «10 milliseconds of CPU time per invocation» | https://developers.cloudflare.com/workers/platform/pricing/ |
| Workers: CPU | «CPU time per HTTP request: 10 ms»; «CPU time per Cron Trigger: 10 ms». La misma página: «Heavier workloads that handle authentication, server-side rendering, or parse large payloads typically use 10-20 ms.» | https://developers.cloudflare.com/workers/platform/limits/ |
| Workers: tamaño | Página de límites: «Worker size 64 MiB» (Free y Paid). OpenNext: «limits the size of each Worker to 3 MiB» en Free, y cuenta el tamaño comprimido. **Contradicción** (sección 7). | https://developers.cloudflare.com/workers/platform/limits/ ; https://opennext.js.org/cloudflare/troubleshooting |
| Cron Triggers | «5» por cuenta en Free | https://developers.cloudflare.com/workers/platform/limits/ |
| D1 | «5 million / day» filas leídas; «100,000 / day» filas escritas; «5 GB (total)»; base máxima «500 MB (Free)»; 10 bases | https://developers.cloudflare.com/workers/platform/pricing/ ; https://developers.cloudflare.com/d1/platform/limits/ |
| D1 Time Travel | «any minute within the last 7 days on the Workers Free plan» | https://developers.cloudflare.com/d1/reference/time-travel/ |
| D1 export | `npx wrangler d1 export <database_name> --remote --output=./database.sql` | https://developers.cloudflare.com/d1/best-practices/import-export-data/ |
| R2 | «10 GB-month / month»; Clase A «1 million requests / month»; Clase B «10 million requests / month» | https://developers.cloudflare.com/workers/platform/pricing/ |
| Queues | «10,000 operations/day included»; retención «24 hours (non-configurable)» | https://developers.cloudflare.com/workers/platform/pricing/ |
| Durable Objects | «100,000 / day» peticiones; «13,000 GB-s / day»; solo backend SQLite en Free | https://developers.cloudflare.com/workers/platform/pricing/ |
| Workers KV | lecturas «100,000 / day»; escrituras «1,000 / day»; «1 GB» | https://developers.cloudflare.com/workers/platform/pricing/ |
| Workers AI | «10,000 Neurons per day» (Free y Paid) | https://developers.cloudflare.com/workers-ai/platform/pricing/ |
| Cloudflare Zero Trust (Access) | Free: «$0», «50 users» | https://www.cloudflare.com/plans/sase-zero-trust.md |
| OpenNext Cloudflare | «All minor and patch versions of Next.js 16 … are supported»; «Node Middleware (i.e. `proxy.ts` in Next.js 16)» con «experimental support since `@opennextjs/cloudflare` 1.20.3» | https://opennext.js.org/cloudflare |
| Vercel Hobby | Uso solo personal o no comercial (términos, sección 4); cron «Once per day», precisión «Per-hour (±59 min)»; duración máxima de función «300s (5 minutes)»; «Active CPU 4 CPU-hrs»/mes | https://vercel.com/legal/terms ; https://vercel.com/docs/cron-jobs/usage-and-pricing ; https://vercel.com/docs/plans/hobby |
| Neon Free | «1 GB/project»; «100 CU-hours/project»; suspende cómputo tras 5 min; sin pausa de proyecto por inactividad; historia «6 hours (1 GB limit)»; un snapshot manual, sin programados | https://neon.com/pricing |
| Supabase Free | «500 MB database size per project»; «Free projects are paused after 1 week of inactivity»; sin backups automáticos; «Limit of 2 active projects» | https://supabase.com/pricing |
| Turso Free | 5GB; 500 millones de filas leídas/mes; 10 millones escritas/mes; restauración a un punto «1 day» | https://turso.tech/pricing |
| GitHub Actions | Gratis en repos públicos con runners estándar; repos privados en GitHub Free: «$12 USD» de cómputo incluido al mes; artefactos «500 MB» | https://docs.github.com/en/actions/concepts/billing-and-usage ; https://docs.github.com/en/billing/concepts/product-billing/github-actions |
| GitHub `schedule` | «can be delayed during periods of high loads»; mínimo «once every 5 minutes»; en repos públicos se desactiva tras «60 days» sin actividad | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows |
| Dokploy | Backups programados por cron para «Postgres, MySQL, MariaDB, MongoDB and libSQL» a destinos S3, con retención «latest N»; «Schedule Jobs» con expresiones cron y log por ejecución | https://docs.dokploy.com/docs/core/databases/backups ; https://docs.dokploy.com/docs/core/schedule-jobs |
| Oracle Cloud Always Free (VPS si no hay uno) | A1: «2 OCPUs and 12 GB of memory»; «200 GB» de bloque; reclamo de instancias ociosas si en 7 días el p95 de CPU, red y memoria está bajo 20 % | https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm |

### 2.2 Opción A: todo en Cloudflare (OpenNext en Workers + D1 + R2 + Cron Triggers)

- **App**: Next.js con `@opennextjs/cloudflare` en un Worker. Exige agregar wrangler y adaptar el build.
- **Cron de captura**: Cron Trigger (5 por cuenta). CPU por ejecución: 10 ms en Free. Parsear el PDF diario de la FNC (`02`, sección e) probablemente supera 10 ms de CPU (la espera de red no cuenta, el parseo sí). Mitigación: Queue o Durable Object para trocear, o parsear en GitHub Actions.
- **Base**: D1 (SQLite). 500 MB por base en Free; sobra para <10 usuarios y series diarias. Sin tipo `numeric` exacto: el dinero va en enteros (centavos) en el dominio.
- **Archivos crudos**: R2 (10 GB-mes).
- **Autorización por rol**: Access delante del Worker + validación del JWT en `proxy.ts` (soporte experimental en OpenNext) + tabla `usuarios` en D1 + proyecciones por rol en los casos de uso (ADR-002, opción A).
- **Riesgo de pérdida**: Time Travel de 7 días; un error no detectado en una semana es irreversible.
- **Backups gratuitos**: `wrangler d1 export` programado (por ejemplo desde GitHub Actions) hacia R2.
- **Trade-offs**: sin servidor que operar y Access nativo (no hay URL que se salte Access). En contra: **10 ms de CPU por petición** contra SSR de Next.js que Cloudflare mismo estima en 10-20 ms; tamaño del Worker en duda (3 MiB según OpenNext); `proxy.ts` experimental; reescritura del arnés de despliegue; dos sistemas de límites diarios (D1 escritura 100 000/día) a vigilar. Es la opción con más incertidumbre técnica para costo cero.

### 2.3 Opción B: Vercel Hobby + Neon / Supabase / Turso

- **Descartada para producción por términos**: Hobby es «personal or non-commercial use» (https://vercel.com/legal/terms).
- Además, cron una vez al día con ±59 min, sin reintento propio. Supabase pausa a la semana sin actividad y no trae backups en Free; Neon guarda 6 h de historia; Turso 1 día.
- **Autorización**: igual que A (JWT + tabla de usuarios + proyecciones), con la URL `*.vercel.app` como vía de bypass que ya mitiga `proxy.ts`.
- **Backups**: `pg_dump` desde GitHub Actions a R2. Sirve solo como prototipo personal.

### 2.4 Opción C: servidor propio con Docker y Dokploy (recomendada, sección 3)

- **App**: la imagen `Dockerfile` standalone que ya existe, desplegada por Dokploy. Sin límite de CPU por petición ni de tamaño de bundle.
- **Cron de captura**: Dokploy Schedule Jobs (cron con log por ejecución) que llama a un comando o endpoint interno de captura. Respaldo: GitHub Actions `schedule`.
- **Base**: PostgreSQL como servicio de Dokploy en el mismo servidor (`numeric` exacto, coincide con ADR-001 opción A).
- **Autorización por rol**: Access delante del servidor; el contenedor no se expone a internet directamente (solo a través de Cloudflare). `proxy.ts` sigue validando el JWT; el rol sale de la tabla `usuarios`.
- **Riesgo de pérdida**: disco único. Si el servidor muere sin backup externo, se pierde el histórico FNC, que no se puede volver a descargar (`02`, sección e).
- **Backups gratuitos**: backups programados de Dokploy a un destino S3; R2 es compatible y da 10 GB-mes gratis. Más una copia lógica semanal a otro destino (artefacto de GitHub privado, 500 MB, o almacenamiento local del administrador).
- **Costo**: cero **solo si el servidor ya existe y se paga por otro motivo**, o si se usa Oracle Always Free (con riesgo de reclamo por inactividad: una app de <10 usuarios puede quedar bajo el 20 %).
- **Trade-offs**: se opera un servidor (parches, disco, monitoreo); a cambio no hay límites diarios por petición, se reusa el `Dockerfile` y el `src/proxy.ts` sin cambios de runtime.

### 2.5 Opción D: GitHub Actions como programador de capturas (complemento)

- Corre la captura, sube el crudo a R2 y escribe en la base vía un endpoint protegido (token de servicio de Access) o conexión directa.
- Gratis en repos públicos; en privados $12 USD de cómputo incluido al mes en GitHub Free. Un job diario de pocos minutos cabe (estimación, no medida).
- Riesgos: retrasos en horas de carga; en repos públicos se desactiva a los 60 días sin actividad; credenciales de la base como secretos de GitHub (superficie adicional). Útil como **respaldo** del cron principal o como lugar para parsear el PDF si se elige la opción A.

### 2.6 Asistente IA con costo cero

Los proveedores configurados (OpenAI, OpenRouter) cobran. Alternativa verificada: Workers AI, «10,000 Neurons per day» gratis (https://developers.cloudflare.com/workers-ai/platform/pricing/). Cuántas conversaciones caben en 10 000 neuronas y si el AI SDK actual se conecta sin cambios: **no verificado**. Regla de rol (ADR-002): el contexto del asistente en sesión de Usuario no recibe costos ni márgenes.

### 2.7 Comparación

| Criterio | A. Cloudflare | B. Vercel + BD | C. Dokploy | D. GH Actions |
|---|---|---|---|---|
| Legítimo para uso de empresa a costo cero | Sí (sin cláusula no comercial encontrada) | **No** (Hobby no comercial) | Sí, si el servidor ya existe | Complemento |
| Cron captura | Cron Trigger, 10 ms CPU | 1/día, ±59 min | Schedule Jobs, sin límite de CPU | `schedule`, puede retrasarse |
| Base | D1 500 MB | Neon 1 GB / Supabase 500 MB / Turso 5 GB | Postgres local | Ninguna propia |
| Rol en servidor | JWT + tabla + proyecciones | Igual | Igual | N/A |
| Recuperación incluida | 7 días | 6 h / ninguna / 1 día | La que se configure | N/A |
| Cambios al despliegue | Altos (OpenNext, wrangler, `proxy.ts` experimental) | Bajos | Bajos (Dockerfile existe) | Bajos |
| Riesgo principal | CPU 10 ms en SSR y cron | Términos | Servidor único / disco | Retrasos, desactivación |

---

## 3. Recomendación única

**Opción C con D como respaldo**: Next.js standalone en el servidor Dokploy existente, PostgreSQL en Dokploy, captura diaria con Dokploy Schedule Jobs, archivo crudo y backups en Cloudflare R2 (gratis), Cloudflare Access como única puerta (sin puerto expuesto), y un workflow de GitHub Actions que verifica cada día que la captura existe y la relanza si falta.

Justificación:

1. Es la única opción sin una cláusula que la invalide (B) ni un límite que choque con la carga conocida (A: 10 ms de CPU por petición frente a 10-20 ms de SSR según Cloudflare; parseo de PDF en cron de 10 ms).
2. Reusa lo que existe: `Dockerfile`, `src/proxy.ts` y la validación JWT, sin cambiar el runtime.
3. PostgreSQL coincide con ADR-001 (opción A) y con `numeric` para dinero.
4. El dato irrecuperable (PDF FNC que se sobrescribe) queda en dos lugares: Postgres y R2.
5. El usuario ya tiene herramientas Dokploy (supuesto del encargo; el servidor concreto no se inspeccionó).

Condición de entrada: confirmar que el servidor existe a costo marginal cero. Si no existe, la segunda opción es la A, después de una prueba técnica que mida CPU y tamaño del bundle en Workers Free; no Oracle Always Free como primera opción por el reclamo de instancias ociosas.

```mermaid
flowchart LR
  subgraph Usuarios
    U[Navegador<br/>Administrador / Usuario]
  end
  subgraph Cloudflare["Cloudflare (plan Free)"]
    ACC[Access<br/>login, JWT]
    R2[(R2<br/>PDF/JSON crudos<br/>backups de Postgres)]
  end
  subgraph VPS["Servidor existente con Dokploy"]
    APP[Next.js standalone<br/>proxy.ts valida JWT<br/>casos de uso con Actor y rol]
    JOB[Schedule Job diario<br/>captura FNC, TRM, noticias]
    PG[(PostgreSQL<br/>compras, ventas, catálogo,<br/>contratos, cotizaciones point-in-time,<br/>usuarios y roles, auditoría)]
    BK[Backup programado Dokploy]
  end
  subgraph Externos
    FNC[PDF diario FNC]
    TRM[datos.gov.co TRM]
    RSS[RSS / Google News]
    AI[Workers AI u otro LLM]
  end
  GHA[GitHub Actions<br/>verificación diaria y reintento]

  U --> ACC --> APP
  APP --> PG
  APP -->|solo vista por rol| AI
  JOB --> FNC & TRM & RSS
  JOB --> PG
  JOB --> R2
  BK --> R2
  PG --> BK
  GHA -->|token de servicio Access| APP
```

---

## 4. Plan por fases (orden de dependencia)

No se escribe código en este documento. Cada fase cierra con lint, typecheck, test y build verdes.

### Fase 0. Decisiones y prueba técnica (sin código de producto)

- Confirmar servidor Dokploy y costo marginal cero; confirmar Cloudflare Access en el dominio nuevo.
- Prueba del parser del PDF FNC sobre 5 días reales (viabilidad de la fuente, P-08).
- Actualizar ADRs (sección 5).
- **Riesgos**: el PDF cambia de formato; la FNC restringe el reuso.
- **Salida**: ADR-001, 002, 004 aceptados; parser extrae precio interno, contrato C y TRM en los 5 días.

### Fase 1. Limpieza a mono-empresa (eliminar)

- Eliminar lo listado en `03-brecha-repo.md`, sección 1: SECOP, Supersociedades, XM, regulación, PESTEL, Briefing, Decisiones, macro no usada, landing SWC.
- Eliminar multiempresa: selector, `/empresas`, gate por empresa activa, claves `swc:<id>`.
- **Se conserva**: shell, navegación, `ChartPanel`, eventos, fuentes y `source-health`, preferencias con barra única, TRM, pipeline de noticias, `proxy.ts` + `access-*`, `src/core` y su prueba de arquitectura, `Dockerfile`, CI.
- **Riesgos**: pruebas acopladas que se borran con el código; romper `architecture.test.ts`.
- **Salida**: app arranca con una empresa fija; ninguna referencia a SECOP/XM/PESTEL en `src`; suite verde.

### Fase 2. Plataforma: despliegue y persistencia

- Servicio Postgres y app en Dokploy; contenedor sin puerto público, solo detrás de Cloudflare Access.
- Puertos de repositorio en `src/core/ports`, implementación en `src/infrastructure`, migraciones versionadas.
- Backups Dokploy a R2 y **una restauración probada**.
- Retirar el deploy de Vercel (o dejarlo solo como vista previa personal).
- **Riesgos**: migraciones irreversibles; secreto de conexión filtrado; backup que no restaura.
- **Salida**: restauración de backup comprobada en una base vacía; `*.vercel.app` ya no sirve la app de producción.

### Fase 3. Identidad y roles

- Tabla `usuarios` (email de Access → rol). `Actor` en cada caso de uso. Proyecciones por rol.
- Prueba de contrato: serializa cada respuesta de Usuario y falla si aparece un campo prohibido (`02`, sección d).
- **Riesgos**: fuga de costos en props de Server Components, exportaciones o el asistente.
- **Salida**: prueba de contrato verde; un Usuario no obtiene costos ni márgenes por ninguna ruta `/api`.

### Fase 4. Catálogo, operaciones e importación Excel

- Catálogo de tipos de café con unidad y factor (RF-08). Compras y ventas (RF-04). Plantilla Excel propia (P-09) con validación zod, deduplicación y reporte de errores.
- **Riesgos**: factor 94 y carga 125 kg siguen «A VALIDAR» (P-05); dependencia nueva para leer xlsx.
- **Salida**: importar la plantilla con filas válidas, duplicadas y erróneas da el resultado esperado en pruebas.

### Fase 5. Captura diaria e histórico point-in-time

- Adaptadores FNC (PDF) y TRM sobre `SourceAdapter`; Schedule Job diario; crudo a R2; `fechaValor`, `publicadoEn`, `fetchedAt` (ADR-004). Carga manual del Administrador como respaldo. GitHub Actions verifica y reintenta.
- Carga única del histórico previo (si el cliente lo tiene).
- **Riesgos**: días perdidos sin aviso; formato del PDF cambia.
- **Salida**: 14 días seguidos de captura sin huecos o con hueco señalado en el tablero de fuentes.

### Fase 6. Gráficas, estacionalidad y noticias en fecha

- Series largas desde la base propia; vista estacional; noticias de café (ES/EN) como marcadores (RF-02, RF-03).
- **Salida**: gráfica con FNC, contrato C (del PDF FNC) y TRM, con noticias por fecha.

### Fase 7. Precio máximo pagable

- `FormulaDePrecio` como unión tipada (ADR-003), costos fijos y porcentuales (P-06), banda para el Usuario (P-07).
- **Riesgos**: sin contrato real para validar (P-04).
- **Salida**: pruebas con casos calculados a mano; el Usuario ve solo la banda.

### Fase 8. Motor de alertas y backtesting

- Modelo explicable con walk-forward (ADR-005); umbral de aceptación pendiente (P-02); «sin señal» si no bate la línea base.
- **Riesgos**: histórico corto; con pocos meses de captura propia el backtest no es concluyente.
- **Salida**: reporte de backtest reproducible; ninguna regla activa sin aprobación del Administrador.

### Fase 9. Asistente IA por rol

- Prompt y herramientas de café; contexto filtrado por `Actor`; proveedor de costo cero (sección 2.6) o desactivado.
- **Salida**: prueba que verifica que el contexto del asistente en sesión de Usuario no contiene costos ni márgenes.

---

## 5. ADRs de `02-dominio-y-arquitectura.md` a actualizar

| ADR | Cambio |
|---|---|
| ADR-001 Persistencia | Fijar PostgreSQL **autoalojado en Dokploy**, no gestionado. Retirar Neon/Supabase como opción de producción (límites y backups en Free, sección 2.1). Agregar backups a R2 y restauración probada como consecuencia obligatoria. Dinero en `numeric`. |
| ADR-002 Autorización | Mantener opción A. Agregar: el contenedor solo es alcanzable a través de Cloudflare Access (sin bypass tipo `*.vercel.app`); token de servicio de Access para jobs y GitHub Actions; el `Actor` también aplica al job y al asistente. Quitar `empresaId` obligatorio por P-03 o dejarlo fijo. |
| ADR-004 Ingesta | Reemplazar «cron de Vercel o del contenedor» por Dokploy Schedule Jobs + verificación en GitHub Actions. Crudo en R2. Registrar que Vercel Hobby limita a un cron diario con ±59 min y no admite uso comercial. |
| ADR-005 Señales | Agregar que la IA generativa debe tener costo cero (Workers AI u otro) o desactivarse; el umbral de backtest sigue pendiente (P-02). |
| ADR candidato licencia contrato C | Cerrar para el MVP: se usa el cierre del contrato C del PDF FNC (P-08), con consulta pendiente a la FNC sobre reuso. |
| ADR nuevo: Despliegue | Nuevo ADR-006 «Despliegue de costo cero en servidor propio con Dokploy detrás de Cloudflare Access», con las opciones A-D de la sección 2 y la retirada de Vercel. |
| ADR nuevo: Mono-empresa | Nuevo ADR-007 «Retirar multiempresa» (P-03): eliminar selector, gate y claves por empresa. |
| `01`, sección 11, RNF-01 | Quitar «Contraseñas con almacenamiento seguro»: no hay contraseñas propias, el login lo hace Cloudflare Access. |

---

## 6. Riesgos transversales

1. **Servidor único**: sin backup externo probado, se pierde el histórico FNC irrecuperable.
2. **Fuente FNC frágil**: PDF que se sobrescribe y sin términos (`02`, sección e).
3. **Costo cero frente a IA**: con cupo gratuito limitado, el asistente puede quedar indisponible a diario.
4. **Fuga de margen**: el riesgo principal del producto (ADR-002); se cubre con prueba de contrato, no con UI.

---

## 7. No verificado

- Que el usuario tenga un servidor Dokploy en marcha y su costo marginal: no se inspeccionó la infraestructura.
- Si una herramienta interna de una empresa cuenta como «commercial use» en Vercel: los términos no definen el término (https://vercel.com/legal/terms). Se interpreta que sí.
- Contradicción del tamaño de Worker en Free: 64 MiB según https://developers.cloudflare.com/workers/platform/limits/ frente a 3 MiB comprimidos según https://opennext.js.org/cloudflare/troubleshooting. No se midió el bundle de este repo.
- CPU real del SSR de este repo en Workers y del parseo del PDF FNC: no medidos.
- Costo de Cloudflare Tunnel (para no exponer el puerto del servidor): no se encontró la cifra en esta sesión.
- Si R2 Free sirve como destino S3 de Dokploy sin ajustes: no probado.
- Si Turso Free permite uso comercial: su página de precios no lo dice (https://turso.tech/pricing).
- Cuántas conversaciones del asistente caben en 10 000 neuronas de Workers AI y si funcionan con el AI SDK actual.
- Si `next build` de Next 16 en modo standalone corre `src/proxy.ts` igual que en Vercel: no se ejecutó la imagen.
- No se ejecutaron `pnpm test`, `lint`, `build` ni la imagen Docker.
