# Smart Work Core: comercializadora de café

[English](./README.en.md) | Español

Herramienta interna para comprar y vender café con datos. Responde primero una pregunta: **¿cuánto le pago hoy al caficultor?**
Junta el precio interno de la FNC, el cierre del contrato C de Nueva York, la TRM y las noticias del sector, y los convierte en
un precio máximo pagable y en avisos con reglas visibles. Es multiempresa y tiene dos roles (Administrador y Usuario).
**Herramienta independiente:** no tiene relación con las entidades que publican los datos.

Nació como un encargo universitario. Jorge Velásquez ([@jevg2003](https://github.com/jevg2003)) creó el repositorio inicial y Nicolas Arbelaez diseñó y desarrolló la aplicación. La arquitectura está en [docs/architecture.md](docs/architecture.md).

**Documentación:** [guía general](docs/guia-general.md) · [documentación técnica](docs/documentacion-tecnica.md).

## Qué hace hoy

- **Precio máximo** (`/precio`, página de entrada): la banda de compra con semáforo. El administrador ve además el cálculo, los contratos y los costos.
- **Mercado** (`/mercado`): precio interno FNC, cierre del contrato C y TRM, con fecha, fuente y origen del dato; histórico y estacionalidad desde 2003.
- **Operaciones** y **Competencia**: compras y ventas propias, y precios de otras compradoras (Almacafé por ciudad llega solo).
- **Avisos y noticias** (`/entorno`): lo que cambió en el entorno del café.
- **Configuración** (solo Administrador): reglas, usuarios, documentos del asistente y fuentes.
- **Asistente** (panel lateral): responde con los datos de la app, verifica sus cifras y propone registros (una compra, un precio) que la persona aplica con un clic.

El acceso pasa por Cloudflare Access; el rol sale de la tabla `app_user` (ver `docs/usuarios.md`).

## Datos automáticos

Con `FEATURE_FNC_PDF=true` el servidor lee solo la hoja diaria de la FNC (precio interno, cierre del contrato C, pasilla y Almacafé),
y una vez al mes el histórico diario desde 2003; al arrancar corre una vez, así un despliegue nuevo ya tiene historia.
La TRM y las noticias son automáticas siempre. Detalle y variables en [docs/deploy.md](docs/deploy.md).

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

Dokploy: contenedor de la app (`Dockerfile`, Node 24, migra la base al arrancar) y servicio PostgreSQL.
Pasos, variables y lista de revisión: [docs/deploy.md](docs/deploy.md).

## Stack

Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4. UI con shadcn/ReUI. TanStack Query y Form, Zustand
para el estado local, Recharts para los gráficos, zod en todas las fronteras, Drizzle + PostgreSQL y pg-boss.
Las reglas viven en `src/core` (sin dependencias de framework), los adaptadores en `src/infrastructure`, el servidor
en `src/server` y las pantallas en `src/features`.
