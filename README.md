# Comercializadora de café (MVP)

Herramienta interna para comprar y vender café con datos: junta la TRM, el precio interno FNC FR 94, el cierre del
contrato C y las noticias del sector, y los convierte en avisos con reglas visibles. Una sola empresa, dos roles
(Administrador y Usuario). El plan del MVP está en `docs/requerimientos-cafe/12-plan-mvp-v2.md`.
**Herramienta independiente:** no tiene relación con las entidades que publican los datos.

## Qué hace hoy

- **Mercado** (`/mercado`, página de inicio): TRM, precio interno FNC y cierre del contrato C con fecha, fuente y marca de desactualizado.
- **Resumen**: radar de avisos nuevos, avisos con su revisión y línea de tiempo.
- **Noticias**: titulares de medios filtrados por términos de café.
- **Configuración** (solo Administrador en el menú): reglas y preferencias, estado de las fuentes y Acerca de.

El acceso pasa por Cloudflare Access; el rol sale de la tabla `app_user` (ver `docs/usuarios.md`). Las preferencias y
el estado de los avisos viven en el navegador.

## Cómo correrlo

Requiere Node 24, pnpm y Docker (PostgreSQL local).

```bash
pnpm install
cp .env.example .env.local
docker compose up -d && node scripts/migrate.mjs
pnpm dev                     # http://localhost:3000
```

```bash
pnpm test        # pruebas unitarias y de componentes (Vitest); las de base de datos usan DATABASE_URL
pnpm test:e2e    # pruebas de extremo a extremo (Playwright); usa el servidor en :3000 o lo levanta
pnpm lint        # oxlint
pnpm typecheck   # tsc --noEmit
pnpm build       # build de producción
```

Las variables de entorno se leen solo en el servidor. La tabla completa está en [docs/deploy.md](docs/deploy.md).

## Despliegue

Dokploy: contenedor de la app (`Dockerfile`, Node 24, usuario sin privilegios) y servicio PostgreSQL.
Pasos, variables y lista de revisión: [docs/deploy.md](docs/deploy.md).

## Stack

Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4. UI con shadcn/ReUI. TanStack Query y Form, Zustand
para el estado local, Recharts para los gráficos, zod en todas las fronteras, Drizzle + PostgreSQL y pg-boss.
Las reglas viven en `src/core` (sin dependencias de framework), los adaptadores en `src/infrastructure`, el servidor
en `src/server` y las pantallas en `src/features`.
