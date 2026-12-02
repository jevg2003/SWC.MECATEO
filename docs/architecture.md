# Arquitectura de Smart Work Core

[English](./architecture.en.md) | Español

## Contexto

Aplicación Next.js 16 con PostgreSQL. El servidor captura datos públicos del café (hoja diaria y libro histórico de la FNC, TRM, noticias), los guarda con su fuente y su fecha, calcula el precio máximo pagable y atiende a un asistente de IA que solo lee y propone. Cloudflare Access protege el acceso y la tabla `app_user` da el rol.

```mermaid
flowchart LR
  user["Usuario"] --> cf["Cloudflare Access (JWT)"] --> ui["features: precio, mercado, operaciones, competencia, entorno, asistente"]
  ui --> api["app/api (defineEndpoint: rol + validación zod)"]
  api --> server["server: mercado, precio, operaciones, competencia, salud, resumen, propuestas"]
  server --> db[("PostgreSQL + pgvector")]
  jobs["pg-boss: capturas y trabajos programados"] --> server
  jobs --> fnc["FNC: PDF diario y Excel histórico"]
  jobs --> trm["datos.gov.co: TRM"]
  jobs --> rss["RSS de medios"]
  jobs --> ny["API Ninjas: bolsa de Nueva York (opcional)"]
  api --> ai["asistente: herramientas de lectura y de propuesta"]
  ai --> llm["OpenAI u OpenRouter"]
```

## Capas

- `src/core`: reglas puras (banda de precio, factores, calendario hábil), sin framework.
- `src/contracts`: esquemas zod de todas las fronteras (entradas, salidas y propuestas).
- `src/server`: acceso a datos, trabajos y fuentes (`sources/fnc`, `sources/trm`, `sources/ninjas`). Cada empresa ve solo sus filas.
- `src/infrastructure`: IA (herramientas, prompt, alcance), banderas de fuentes y lector RSS.
- `src/features` y `src/components`: pantallas y piezas compartidas.

## Datos

El precio de cada día se guarda por versiones (`quote`), con su origen: `manual`, `pdf_auto`, `fnc_history` o `api_kc`. La hoja de la FNC gana a un primer valor manual del día; una corrección manual posterior se conserva. El histórico desde 2003 llega como migración (`0014`) y se mantiene con un trabajo mensual.

## Trabajos (pg-boss, hora de Bogotá)

| Cola | Cuándo | Qué hace |
|---|---|---|
| `capture.trm` | 07:00 | TRM del día |
| `capture.fnc` | 09:00, 12:00, 16:00 hábiles | Precio interno, contrato C, pasilla y Almacafé (`FEATURE_FNC_PDF`) |
| `capture.fnc.history` | día 2, 06:00 | Histórico diario del Excel de la FNC |
| `capture.ny` | 17:30 hábiles | Cierre de Nueva York (`NINJAS_API_KEY`) |
| `news.capture` | 06:00 y 15:00 | Titulares |
| `band.publish` | 17:00 hábiles | Banda de precio para el Usuario |
| `data.health` | cada hora hábil | Qué dato falta o está atrasado |
| `briefing.daily` | 17:05 hábiles | Resumen del día, con cifras verificadas |

## Asistente

Dos clases de herramientas: **lectura** (precios, historial, alertas, competencia, noticias, documentos) y **propuesta** (`propose_*`), que nunca escriben: crean una fila pendiente que la persona aplica o descarta con el mismo endpoint y los mismos permisos de siempre. Cada respuesta se verifica cifra por cifra contra lo que consultó.
