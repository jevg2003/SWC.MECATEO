# Smart Work Core: coffee trading

English | [Español](./README.md)

Internal tool for buying and selling coffee with data. It answers one question first: **how much can I pay the grower today?** It brings together the FNC internal price, the New York contract C close, the TRM and sector news, and turns them into a maximum payable price. Multi-company, two roles (Administrator and User). It began as a university commission: Jorge Velásquez ([@jevg2003](https://github.com/jevg2003)) created the initial repository and Nicolas Arbelaez designed and built the application.

## What it does

- **Maximum price** (`/precio`, entry page): the buying band with a traffic light; the Administrator also sees the calculation, contracts and costs.
- **Market** (`/mercado`): FNC price, contract C and TRM with date, source and origin; history and seasonality since 2003.
- **Operations** and **Competition**; **Alerts and news** (`/entorno`); **Settings** (Administrator only).
- **Assistant** (side panel): answers from the app's data, checks its own figures and proposes records a person applies with one click.

## Run it

```bash
pnpm install
cp .env.example .env.local
docker compose up -d && node scripts/migrate.mjs
pnpm dev                     # http://localhost:3000
```

Variables and deployment: [docs/deploy.md](docs/deploy.md). Architecture: [docs/architecture.en.md](docs/architecture.en.md).
