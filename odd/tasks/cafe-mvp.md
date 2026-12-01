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
| T2 F1-1 prune + F1-2 closed types/nav | S1,S6 | delegated (parallel unit A) | done | cc8d371 |
| T3 F1-3..F1-8 platform + /mercado | S1,S2,S6 | delegated (parallel unit B) | done | ae0b2ef |
| T4 F1-9 production DB + deploy | S3,S6 | inline | partial: DB + env + Access done; deploy waits for push decision | |
| T5 F2 catalog/config | S1 | delegated (parallel unit C) | done | F2+F5a/F6a commit |
| T6 F5a historial + F6a alertas sin señal | S1 | delegated (parallel unit D) | done (E2E not run) | F2+F5a/F6a commit |
| T7 F3 operations + import | S1 | delegated (parallel unit E) | done (no E2E) | F3+F4 commit |
| T8 F4 PMP | S1 | delegated (parallel unit F) | done pending verifier | F3+F4 commit |

## Log

- L1 (2026-11-30, user): "Arranca con las fases usando sub agentes" — client-only inputs annotated as "esperados a futuro" (plan §17).
- L2: Route note: writers are delegated by the context backstop (parent context is long); F0 runs first because F1+ depend on its spike results.
- L3 (2026-11-30, T1 evidence): F0-1 `docker compose up -d` (host port 5433: 5432 was taken locally) + `node scripts/migrate.mjs` created app_user/quote/trm_rate; second run applied nothing (`__drizzle_migrations` = 1). F0-2 **option A works**: `serverExternalPackages` + `outputFileTracingIncludes` (`drizzle/**`, `node_modules/drizzle-orm/**`) put the SQL and the migrator in `.next/standalone`; `CMD sh -c "node scripts/migrate.mjs && exec node server.js"`. Image on empty DB: two containers started together both migrated-or-skipped and served; with the lock held from psql for 15 s a third container logged "waiting for lock" and continued 12 s later. A migration failure exits the container (seen with the first, broken trace). F0-3: `pnpm dev`, 15 hot reloads (instrumentation and page edits) → one "pg-boss started"; image heartbeat cron ran once per minute. pg-boss 12.40 option names confirmed in its typings: queue `retryLimit`, `retryDelay`, `retryBackoff`, `deadLetter`; send `singletonKey`; `schedule(name, cron, data, { tz })`; import is `{ PgBoss }`. F0-4: `pnpm build` without DATABASE_URL exit 0; TS 7.0 + drizzle-orm 0.45.4 typecheck green and types `numeric` as string (probe assigning to number fails). F0-5: repository test inserts and reads "268.20" against local Postgres; CI workflow has the postgres:17 service, but it has not run on GitHub yet. F0-6: 9 defineEndpoint tests green (origin, multipart, opaque 500, ADMIN-only 403, DEV_ACCESS_EMAIL ignored in production). Probe lives in private folder `src/app/api/_probe` (never routed). Schema/repos placed in `src/server/db` (edit surface), not `src/infrastructure/db` as in plan §3.2. BLOCKER: pnpm 11 fails `pnpm install --frozen-lockfile` on a clean install (Docker, CI) with ERR_PNPM_IGNORED_BUILDS for esbuild (drizzle-kit dep); fix is `allowBuilds:\n  esbuild: false` in `pnpm-workspace.yaml` (outside T1 surface; image verified from a scratch copy with that change).
- L4: Parent fixed the frozen-install blocker (`allowBuilds: esbuild: false`, commit 024f571), verified with a clean `pnpm install --frozen-lockfile`. T1 done; Risk: item 5 (CI, Dockerfile, deps) -> independent verifier. T2 and T3 run in parallel with disjoint edit surfaces; the parent owns this file.
- L5 (verifier, F0 @024f571): PASS F0-1, F0-2, F0-4, F0-6, clean frozen install; PARTIAL F0-3 (dev hot-reload not re-run) and F0-5 (GitHub Actions not run yet). Advisories for F1-9: `APP_ORIGIN` is required at startup (missing -> 500 on `/`); a failed `startBoss` stays cached until restart. Probes to add: origin `Sec-Fetch-Site: none` -> 403, GET skips origin check, Origin path/port mismatch -> 403, missing APP_ORIGIN names the variable, malformed JSON -> 400 INVALID_INPUT.
- L6 (2026-11-30): native review for the F0 candidate: user chose "Skip this time" (declined). The decline invocation itself was refused (untracked files from the running F1 units); no review record exists.
- L7: unit A asked for a wider surface (src/infrastructure/ai, sources, flags, content, Dockerfile, docs/propuesta-diseno); parent approved; acceptance `rg` excludes docs/requerimientos-cafe.
- L8: Seam check after units A+B (parent): `pnpm lint` 0, `pnpm typecheck` 0, `pnpm test` with DATABASE_URL 104 files / 647 tests pass, `pnpm build` 0. Parent fixes: lazy PgBoss in daily-quotes test, removed `src/core/company` shim, manifest renamed, CSP dropped api.worldbank.org (+ its test). Risk: items 1, 2 (migrations, auth) -> F1 verifier.
- L9 (F1-9 partial): Dokploy Postgres `swc-db` (postgres:17, appName swc-db-1eamlw) created and running via Dokploy API; app env set (DATABASE_URL internal host, APP_ORIGIN, BOOTSTRAP_ADMIN_EMAILS, flags; AI keys removed). Cloudflare Access `SWC Monitor (privado)` destinations synced with PRIVATE_ACCESS_DESTINATIONS (+/mercado*, removed pruned routes). App not redeployed: Dokploy builds `main`; the coffee code is on unpushed `feat/cafe-mvp`.
- L10 (F1 verifier @75f45a9): FAIL. L8 was wrong: typecheck/build were failing; the incremental tsbuildinfo cache hid it (use `tsc --noEmit --incremental false` in seam checks). Fixed: SAME_ORIGIN_SOURCES, zero prices rejected, registration check on /api/news and /api/fuentes, /configuracion restricted to ADMIN on the server. Pending advisory: stale `/landing/` public path rule. Native review not run for this fix.
- L11: Seam check after C+D (parent, no incremental cache): lint 0, tsc 0, 115 files / 689 tests with DB, build 0. Parent fixes: news route test mocks the registration guard, nav gains Historial; Access destinations include /historial*. Open: E2E historial/alertas not run; FR yield table seeds only FR 88/94/100 (10 FNC rows missing -> pasilla 0, inTable:false; must be entered before F4 is trusted); F3 must FK operation -> coffee_type.code and keep the yield table version; no catch-up run, so alerts appear after the first 17:30 job. Risk: items 1, 2, 4.
- L12: Seam check after F3+F4 (parent): lint 0, tsc 0 (no cache), 123 files / 741 tests with DB, build 0. Parent added the /precio nav item. Open: one non-recurring flake in src/server/pricing/leak.test.ts (USER 403 case); E2E operations/precio not run; no guard against a small xlsx expanding hugely; CSV decimal point is rejected by design; FR table incomplete. Risk: items 1, 2, 4, 5 -> verifier on F3+F4.
