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
| T1 F0 spike (F0-1..F0-6) | S1,S2,S3,S5 | delegated (context backstop) | in progress | |
| T2 F1-1 prune | S1,S6 | pending | pending | |
| T3 F1-2..F1-8 platform + /mercado | S1,S2,S6 | pending | pending | |
| T4 F1-9 production DB + deploy | S3,S6 | pending | pending | |
| T5 F2..F6a | S1 | pending | pending | |

## Log

- L1 (2026-11-30, user): "Arranca con las fases usando sub agentes" — client-only inputs annotated as "esperados a futuro" (plan §17).
- L2: Route note: writers are delegated by the context backstop (parent context is long); F0 runs first because F1+ depend on its spike results.
