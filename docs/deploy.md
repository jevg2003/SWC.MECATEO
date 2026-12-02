# Despliegue

La app es un proyecto Next.js 16 (Node 24, pnpm) con PostgreSQL 17 y la extensión pgvector. En producción corre en Dokploy como dos piezas: el contenedor de la app (desde el `Dockerfile`, una réplica) y el servicio Postgres. Cloudflare Access protege el acceso.

> La guía completa de Dokploy, el backup diario a R2 y la restauración ensayada se escriben en la tarea F1-9 del plan (`docs/requerimientos-cafe/12-plan-mvp-v2.md`).

## Variables de entorno

Todas se leen solo en el servidor. Ninguna lleva el prefijo `NEXT_PUBLIC_`. Se copian de `.env.example`.

| Variable | Para qué sirve | Obligatoria | Valor por defecto |
|---|---|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL | Sí | — |
| `APP_ORIGIN` | Origen público de la app; las escrituras sin `Sec-Fetch-Site` deben traer este `Origin` | Sí | — |
| `BOOTSTRAP_ADMIN_EMAILS` | Correos de Administrador separados por comas; solo se usan si no existe ningún `ADMIN` | No | vacía |
| `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` | Validación del JWT de Cloudflare Access (ver `docs/cloudflare-access.md`) | En producción | — |
| `FEATURE_NEWS_RSS` | Titulares de medios | No | activa |
| `FEATURE_GOOGLE_NEWS` | Búsqueda de Google News (términos de uso personal; DEC-09) | No | inactiva |
| `FEATURE_FNC_PDF` | Captura automática de la FNC: precio interno, cierre del contrato C y pasilla (3 veces por día hábil) y su historial desde 2003 (una vez al mes). Es el único interruptor; enciéndalo con la autorización de la FNC a mano | No | inactiva |

`FEATURE_NEWS_RSS` está activa salvo que valga `false`, `0`, `off` o `no`. `FEATURE_GOOGLE_NEWS` y `FEATURE_FNC_PDF` están inactivas salvo que valgan `true`, `1`, `on` o `yes`.

## Contenedor

El `Dockerfile` usa varias etapas con Node 24, genera la salida `standalone` de Next.js y corre con un usuario sin privilegios (`node`). Al arrancar aplica las migraciones (`scripts/migrate.mjs`) y luego inicia el servidor; si una migración falla, el contenedor no arranca.

```bash
docker build -t cafe-mvp .
docker run -d --name cafe-mvp -p 3000:3000 --env-file .env.production cafe-mvp
```

- `.env.production` se crea con las variables de la tabla. No se copia a la imagen (`.dockerignore` lo excluye).
- El contenedor escucha en el puerto 3000; usa `PORT` para cambiarlo.
- El contenedor necesita salida a internet hacia `www.datos.gov.co` (TRM) y los feeds de los medios.

## Cabeceras de seguridad

`next.config.ts` envía una política CSP estática en modo solo reporte (`Content-Security-Policy-Report-Only`), además de `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y HSTS. No se usa nonce porque obligaría a renderizar todo de forma dinámica.

Para pasar a una CSP que bloquea, cambia el nombre de la cabecera a `Content-Security-Policy` cuando la revisión de abajo no muestre violaciones.

## Lista de revisión después del despliegue

- [ ] `/` redirige a `/mercado`.
- [ ] `/configuracion?tab=fuentes`: todas las fuentes en verde (o desactivadas a propósito).
- [ ] Revisión de CSP: abra `/mercado`, `/resumen`, `/noticias` y `/configuracion` con la consola abierta y confirme que no hay avisos de "Content Security Policy".
- [ ] El aviso "herramienta independiente, sin aval de las entidades que publican los datos" se ve al pie de cada pantalla.
- [ ] `curl -I https://tu-dominio/mercado` muestra las cabeceras de seguridad.
- [ ] Un Usuario no ve Configuración en el menú; un Administrador sí.

## Variables added by multi-company and onboarding

- `PLATFORM_OPERATOR_EMAILS`: comma-separated emails allowed to create companies and write shared data (falls back to `BOOTSTRAP_ADMIN_EMAILS`).
- `AI_PROVIDER`, `AI_MODEL`, `AI_FALLBACK_PROVIDER`, `AI_FALLBACK_MODEL`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`: onboarding AI and assistant (`/asistente`); without keys onboarding uses the non-AI flow and the assistant answers "no configurado". The assistant sends the questions and the data its tools read (prices, operations; costs for an Administrator) to that provider. `/api/chat` has no rate limit.
- Before applying migration 0006: back up the database and stop the old container.

## Documents of the assistant (RAG)

- Documents (PDF, TXT, Markdown, up to 5 MB), their chunks and vectors live in the same Postgres (pgvector). No object storage.
- Embeddings are local (`Xenova/multilingual-e5-small`, int8). The image uses Debian (`node:24-slim`; Alpine cannot load `onnxruntime-node`) and carries the model in `/app/models` (`RAG_MODEL_CACHE`). The build needs internet access to Hugging Face.
- RAM: the app process grows by roughly 500 MB the first time it embeds. Leave at least 1.5 GB for the container on the shared VPS.
- PDFs are read one at a time in a child process (`scripts/pdf-extract.mjs`), killed after 8 s or above 512 MB of resident memory; that document is marked failed and not retried.
- Ingestion is the `rag.ingest` pg-boss queue (one at a time; failures after the retries go to `rag.ingest.dead`).

### Dokploy: change the Postgres image (needed before deploying migration 0007)

Needs explicit authorization. Not done yet; the VPS has not been inspected.

1. Confirm the Postgres service belongs only to this app.
2. In the current container check `cat /etc/os-release` and `SHOW server_version;`. The commands below assume Debian trixie and a 17.x version not newer than the one in `pgvector/pgvector:0.8.7-pg17-trixie` (17.12). If it is bookworm, use the `-bookworm` tag instead.
3. Stop the app, so nothing writes during the swap. Then back up with `pg_dump -Fc` and restore it into a throwaway container of the new image. Keep that dump for the rollback.
4. In Dokploy, database > Advanced > Custom Docker Image: `pgvector/pgvector:0.8.7-pg17-trixie`. Same volume. Redeploy (short outage).
5. Deploy the app. Migration 0007 runs `CREATE EXTENSION IF NOT EXISTS vector`: the role in `DATABASE_URL` must be allowed to create it (a superuser, as the Dokploy default; otherwise create the extension once as superuser first).
6. If the logs show a collation version mismatch: `REINDEX DATABASE <db>;` then `ALTER DATABASE <db> REFRESH COLLATION VERSION;`.

Rollback: after migration 0007 the database needs the `vector` library, so going back to plain `postgres:17` on the same volume breaks. Stop the app, set the previous image on an empty database (new volume; keep the old one until verified), restore the dump of step 3 with `pg_restore`, and deploy the previous app version. Writes made after the dump are lost.

## News (migration 0008)

- The `news.capture` pg-boss queue reads the media RSS feeds at 06:00 and 15:00 (Bogota) and once on start; failures after the retries go to `news.capture.dead`. Only title, outlet, date and link are stored.
- `/noticias`, the history chart marks and the assistant read the stored headlines. A feed that fails keeps its last headlines and says since when. History starts with the first capture: there is no backfill.
- `FEATURE_NEWS_RSS` and `FEATURE_GOOGLE_NEWS` (off by default, DEC-09) apply to the capture and to what is served.
- Headlines are not indexed in the assistant's document search.

## Cup score, competition and FNC capture (migrations 0011, 0012)

- 0011 adds an optional `cup_score` to coffee types and operations. 0012 creates the competitor tables and loads the DEC-08 starting list into the companies that exist at that moment.
- Add `/competencia*` to the Cloudflare Access destinations.
- The `capture.fnc` queue runs on weekdays at 09:00, 12:00 and 16:00 (Bogota) and `capture.fnc.history` on the 2nd of each month at 06:00; both do nothing, and send no request, unless `FEATURE_FNC_PDF` is on. When it is on they also run once at start, so a new deploy has data right away. The links of the daily sheet and of the history workbook are read from the FNC statistics page (the folder changes every month), with the last known address as a fallback. A price that moves more than the warning threshold (Configuración, default 5 %) is not stored: a person loads it.
