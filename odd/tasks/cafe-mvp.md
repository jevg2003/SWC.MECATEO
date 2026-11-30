# cafe-mvp

Objective: migrate the app to the coffee trading MVP defined in `docs/requerimientos-cafe/12-plan-mvp-v2.md`.
Branch: `feat/cafe-mvp`. Delivery strategy: `ask-on-risk`. Test runner: `pnpm test` (Vitest), `pnpm typecheck`, `pnpm lint`, `pnpm build`.

## Specs

- S1: The plan is `docs/requerimientos-cafe/12-plan-mvp-v2.md` (phases F0–F6a, sections 5, 6, 9, 11). Decisions are `docs/requerimientos-cafe/11-decisiones-resueltas.md` (DEC-01..18) plus plan DEC-19..31.
- S2: User request (verbatim): "nada de reinventar la rueda. Usa patrones de diseño, arquitecturas existentes, librerías existentes. Cosas que faciliten. No importa agregarle carga. usa bien el /zod usar muy bien los workers, todo el proceso, tareas. Pero la idea es sacar la MVP lo más rápido posible."
- S3: User request (verbatim): "si vas a usar base de datos, levanta una base de datos local y en producción la configuras. También para que el despliegue de producción tenga la base de datos."
- S4: Client inputs are "esperados a futuro" (plan §17): "el cliente no me va a dar informacion hasta no temrinar el MVP". Build with the defaults of `11`; never block on them.
- S5: F0 acceptance criteria: plan §7 table F0 (F0-1..F0-6), verbatim.
- S6: F1 acceptance criteria: plan §7 table F1 (F1-1..F1-9), verbatim.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T0 | S1 | inline | done | docs commit |
| T1 F0 spike (F0-1..F0-6) | S1,S2,S3,S5 | delegated (context backstop) | done | 3992a74, 3f5da83, 5cb2207 |
| T2 F1-1 prune + F1-2 closed types/nav | S1,S6 | delegated (parallel unit A) | in progress | |
| T3 F1-3..F1-8 platform + /mercado | S1,S2,S6 | delegated (parallel unit B) | in progress | |
| T4 F1-9 production DB + deploy | S3,S6 | pending | pending | |
| T5 F2..F6a | S1 | pending | pending | |

## Log

- L1 (2026-11-30, user): "Arranca con las fases usando sub agentes" — client-only inputs annotated as "esperados a futuro" (plan §17).
- L2: Route note: writers are delegated by the context backstop (parent context is long); F0 runs first because F1+ depend on its spike results.
- L3 (2026-11-30, T1 evidence): F0-1 `docker compose up -d` (host port 5433: 5432 was taken locally) + `node scripts/migrate.mjs` created app_user/quote/trm_rate; second run applied nothing (`__drizzle_migrations` = 1). F0-2 **option A works**: `serverExternalPackages` + `outputFileTracingIncludes` (`drizzle/**`, `node_modules/drizzle-orm/**`) put the SQL and the migrator in `.next/standalone`; `CMD sh -c "node scripts/migrate.mjs && exec node server.js"`. Image on empty DB: two containers started together both migrated-or-skipped and served; with the lock held from psql for 15 s a third container logged "waiting for lock" and continued 12 s later. A migration failure exits the container (seen with the first, broken trace). F0-3: `pnpm dev`, 15 hot reloads (instrumentation and page edits) → one "pg-boss started"; image heartbeat cron ran once per minute. pg-boss 12.40 option names confirmed in its typings: queue `retryLimit`, `retryDelay`, `retryBackoff`, `deadLetter`; send `singletonKey`; `schedule(name, cron, data, { tz })`; import is `{ PgBoss }`. F0-4: `pnpm build` without DATABASE_URL exit 0; TS 7.0 + drizzle-orm 0.45.4 typecheck green and types `numeric` as string (probe assigning to number fails). F0-5: repository test inserts and reads "268.20" against local Postgres; CI workflow has the postgres:17 service, but it has not run on GitHub yet. F0-6: 9 defineEndpoint tests green (origin, multipart, opaque 500, ADMIN-only 403, DEV_ACCESS_EMAIL ignored in production). Probe lives in private folder `src/app/api/_probe` (never routed). Schema/repos placed in `src/server/db` (edit surface), not `src/infrastructure/db` as in plan §3.2. BLOCKER: pnpm 11 fails `pnpm install --frozen-lockfile` on a clean install (Docker, CI) with ERR_PNPM_IGNORED_BUILDS for esbuild (drizzle-kit dep); fix is `allowBuilds:\n  esbuild: false` in `pnpm-workspace.yaml` (outside T1 surface; image verified from a scratch copy with that change).
- L4: Parent fixed the frozen-install blocker (`allowBuilds: esbuild: false`, commit 024f571), verified with a clean `pnpm install --frozen-lockfile`. T1 done; Risk: item 5 (CI, Dockerfile, deps) -> independent verifier. T2 and T3 run in parallel with disjoint edit surfaces; the parent owns this file.
