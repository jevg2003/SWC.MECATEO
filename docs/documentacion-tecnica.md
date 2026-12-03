# Documentación técnica de Smart Work Core

Punto de entrada para quien instala, opera o mantiene la aplicación. Resume y enlaza los documentos de detalle. El uso diario está en la [guía general](./guia-general.md).

## 1. Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, shadcn/ReUI, TanStack Query y Form, Zustand, Recharts, zod, Drizzle, PostgreSQL 17 con pgvector y pg-boss.

## 2. Estructura del código

| Carpeta | Contenido |
|---|---|
| `src/core` | Reglas puras, sin framework |
| `src/contracts` | Esquemas zod de las fronteras |
| `src/server` | Datos, trabajos y fuentes; cada empresa ve solo sus filas |
| `src/infrastructure` | IA, banderas de fuentes y lector RSS |
| `src/features`, `src/components` | Pantallas y piezas compartidas |
| `src/app` | Rutas de páginas y API |
| `drizzle` | Migraciones SQL |
| `e2e` | Pruebas de extremo a extremo |

Diagrama y flujo de datos: [arquitectura](./architecture.md).

## 3. Instalación local

Requiere Node 24, pnpm y Docker.

```bash
pnpm install
cp .env.example .env.local
docker compose up -d && node --env-file=.env.local scripts/migrate.mjs
pnpm dev   # http://localhost:3000
```

PostgreSQL local queda en el puerto 5433. En desarrollo, `DEV_ACCESS_EMAIL` simula la identidad; ponga ese correo en `BOOTSTRAP_ADMIN_EMAILS` para entrar como primer administrador. El script de migración no carga `.env.local` por sí solo; por eso se usa `--env-file`.

## 4. Calidad

```bash
pnpm lint
pnpm typecheck
pnpm test       # Vitest; las pruebas de base de datos usan DATABASE_URL
pnpm test:e2e   # Playwright
pnpm build
```

## 5. Configuración

Las variables se leen solo en el servidor. La referencia es [`.env.example`](../.env.example) junto con [despliegue](./deploy.md).

| Grupo | Variables |
|---|---|
| Base y origen | `DATABASE_URL`, `APP_ORIGIN` |
| Acceso | `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, `BOOTSTRAP_ADMIN_EMAILS`, `PLATFORM_OPERATOR_EMAILS` |
| Fuentes | `FEATURE_NEWS_RSS`, `FEATURE_GOOGLE_NEWS`, `FEATURE_FNC_PDF`, `FEATURE_NY_COFFEE`, `NINJAS_API_KEY` |
| IA | `AI_PROVIDER`, `AI_MODEL`, `AI_FALLBACK_PROVIDER`, `AI_FALLBACK_MODEL`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `RAG_MODEL_CACHE` |

`FEATURE_FNC_PDF` solo debe activarse con autorización de la FNC. Revise su valor en `.env.example` antes de copiarlo.

## 6. Acceso y seguridad

- Cloudflare Access identifica a la persona; la aplicación autoriza con `app_user` y `company_member`. Ver [usuarios y roles](./usuarios.md).
- En producción, sin las variables de Access la aplicación responde 503.
- `CF_ACCESS_ENFORCE=off` desactiva la validación: solo para emergencias.
- Una ruta privada nueva debe agregarse en `src/lib/access-destinations.ts` y en Cloudflare. Ver [Cloudflare Access](./cloudflare-access.md).
- El asistente limita las peticiones en memoria (20 cada 5 minutos; ver `src/server/assistant/route.ts`).

## 7. Trabajos programados

Corren con pg-boss en hora de Bogotá. La tabla de horarios está en [arquitectura](./architecture.md#datos).

## 8. Despliegue

Dokploy con el contenedor de la app (`Dockerfile`, aplica las migraciones al arrancar) y PostgreSQL con pgvector. Reserve al menos 1,5 GB para el contenedor. Antes de migrar, haga copia de la base. Pasos y reversión: [despliegue](./deploy.md).

Pendiente: la guía completa de copia diaria y restauración que anuncia ese documento.
