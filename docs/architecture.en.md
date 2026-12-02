# Smart Work Core architecture

English | [Español](./architecture.md)

Next.js 16 app on PostgreSQL. The server captures public coffee data (the FNC daily sheet and historical workbook, the TRM, news), stores it with its source and date, computes the maximum payable price, and serves an AI assistant that reads and proposes but never writes. Cloudflare Access guards entry and the `app_user` table gives the role.

- `src/core`: pure rules. `src/contracts`: zod schemas for every boundary. `src/server`: data access, jobs and sources. `src/infrastructure`: AI and source flags. `src/features` and `src/components`: screens.
- Prices are versioned (`quote`) with their origin: `manual`, `pdf_auto`, `fnc_history` or `api_kc`. The FNC sheet wins over a first manual value of the day; a later manual correction is kept. History since 2003 ships as migration `0014`.
- Jobs run on pg-boss in Bogotá time: TRM, FNC sheet (`FEATURE_FNC_PDF`), FNC history, New York close (`NINJAS_API_KEY`), news, price band, data health and the daily briefing.
- The assistant has read tools and `propose_*` tools. A proposal only creates a pending row that a person applies or discards through the same endpoints and permissions; every answer is checked figure by figure against what it queried.

See the Spanish version for the diagram and the job table.
